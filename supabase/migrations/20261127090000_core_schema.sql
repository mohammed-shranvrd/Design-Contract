-- =============================================================================
-- قرارداد طراحی — core schema
-- Multi-tenant contracts with immutable versions, two-party acceptance bound to
-- an exact content hash, private client links (hashed tokens) and an audit log.
-- Isolation is enforced in the database with Row Level Security; every state
-- change goes through SECURITY DEFINER functions that check ownership.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Client IP as forwarded by the Supabase API gateway (first hop only).
create or replace function public.request_ip() returns inet
language plpgsql stable set search_path = '' as $$
declare
  h json;
  v text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    return null;
  end;
  if h is null then return null; end if;
  v := coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), h->>'x-real-ip');
  v := nullif(trim(v), '');
  if v is null then return null; end if;
  begin
    return v::inet;
  exception when others then
    return null;
  end;
end $$;

create or replace function public.request_user_agent() returns text
language plpgsql stable set search_path = '' as $$
declare h json;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    return null;
  end;
  return left(h->>'user-agent', 300);
end $$;

create or replace function public.sha256_hex(t text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(convert_to(t, 'UTF8'), 'sha256'), 'hex')
$$;

-- ---------------------------------------------------------------------------
-- Profiles (one per designer account)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 120),
  -- default provider details used to prefill new contracts
  party jsonb not null default '{}'::jsonb check (jsonb_typeof(party) = 'object' and pg_column_size(party) < 8192),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 120))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Contracts
-- ---------------------------------------------------------------------------
create type public.contract_status as enum (
  'draft',              -- only the provider works on it
  'sent',               -- a version is open for the client
  'changes_requested',  -- the client asked for changes on the open version
  'client_accepted',    -- the client accepted the open version; provider must confirm
  'agreed',             -- both parties accepted the same version
  'completed',          -- work finished (archived)
  'cancelled'           -- cancelled (archived)
);

-- Human-friendly reference (letters only: Lahzeh renders digits Persian-style).
create or replace function public.gen_ref_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ';
  b bytea := extensions.gen_random_bytes(8);
  out text := 'DC-';
  i int;
begin
  for i in 0..7 loop
    out := out || substr(alphabet, (get_byte(b, i) % 23) + 1, 1);
    if i = 3 then out := out || '-'; end if;
  end loop;
  return out;
end $$;

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ref_code text not null unique default public.gen_ref_code(),
  family text not null check (family in ('graphic', 'content', 'uiux', 'web', 'motion')),
  subtype text not null check (subtype ~ '^[a-z_]{2,32}$'),
  title text not null default '' check (char_length(title) <= 200),
  client_label text not null default '' check (char_length(client_label) <= 200),
  status public.contract_status not null default 'draft',
  draft jsonb not null default '{}'::jsonb check (jsonb_typeof(draft) = 'object' and pg_column_size(draft) < 262144),
  draft_rev integer not null default 0,
  current_version_id uuid,
  agreed_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  agreed_at timestamptz,
  closed_at timestamptz
);

create index contracts_owner_idx on public.contracts (owner_id, updated_at desc);

-- Users may only edit draft fields; workflow columns change through functions.
create or replace function public.contracts_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.owner_id is distinct from auth.uid() then
        raise exception 'forbidden' using errcode = '42501';
      end if;
      new.status := 'draft';
      new.current_version_id := null;
      new.agreed_version_id := null;
      new.sent_at := null; new.agreed_at := null; new.closed_at := null;
      new.draft_rev := 0;
      new.ref_code := public.gen_ref_code();
      return new;
    end if;
    if new.owner_id is distinct from old.owner_id
       or new.ref_code is distinct from old.ref_code
       or new.status is distinct from old.status
       or new.current_version_id is distinct from old.current_version_id
       or new.agreed_version_id is distinct from old.agreed_version_id
       or new.sent_at is distinct from old.sent_at
       or new.agreed_at is distinct from old.agreed_at
       or new.closed_at is distinct from old.closed_at
       or new.created_at is distinct from old.created_at then
      raise exception 'workflow fields can only change through contract actions' using errcode = '42501';
    end if;
    if old.status in ('completed', 'cancelled') then
      raise exception 'archived contracts are read-only' using errcode = '42501';
    end if;
    -- family/subtype are fixed once a version exists
    if old.current_version_id is not null and (new.family <> old.family or new.subtype <> old.subtype) then
      raise exception 'service type cannot change after sending' using errcode = '42501';
    end if;
    -- optimistic concurrency: the client must send the revision it edited
    if new.draft is distinct from old.draft then
      if new.draft_rev <> old.draft_rev + 1 then
        raise exception 'draft_conflict' using errcode = '40001', hint = 'The draft was changed in another tab or device.';
      end if;
    else
      new.draft_rev := old.draft_rev;
    end if;
  end if;
  return new;
end $$;

create trigger contracts_guard before insert or update on public.contracts
  for each row execute function public.contracts_guard();
create trigger contracts_touch before update on public.contracts
  for each row execute function public.touch_updated_at();

alter table public.contracts enable row level security;
create policy contracts_select_own on public.contracts for select to authenticated using (owner_id = (select auth.uid()));
create policy contracts_insert_own on public.contracts for insert to authenticated with check (owner_id = (select auth.uid()));
create policy contracts_update_own on public.contracts for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
-- only never-sent drafts can be deleted
create policy contracts_delete_draft on public.contracts for delete to authenticated using (owner_id = (select auth.uid()) and status = 'draft' and current_version_id is null);

-- ---------------------------------------------------------------------------
-- Versions (immutable snapshots)
-- ---------------------------------------------------------------------------
create table public.contract_versions (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  version_no integer not null check (version_no > 0),
  kind text not null default 'original' check (kind in ('original', 'amendment')),
  data jsonb not null,
  docs jsonb not null check (jsonb_typeof(docs) = 'object'),
  doc_hashes jsonb not null default '{}'::jsonb,
  state text not null default 'open' check (state in ('open', 'superseded', 'agreed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (contract_id, version_no)
);

create index contract_versions_contract_idx on public.contract_versions (contract_id, version_no desc);

alter table public.contracts
  add constraint contracts_current_version_fk foreign key (current_version_id) references public.contract_versions (id) on delete set null,
  add constraint contracts_agreed_version_fk foreign key (agreed_version_id) references public.contract_versions (id) on delete set null;

-- Hash every DocModel variant on insert (Postgres jsonb text is canonical).
create or replace function public.versions_before_insert() returns trigger
language plpgsql set search_path = '' as $$
declare
  k text;
  hashes jsonb := '{}'::jsonb;
begin
  for k in select jsonb_object_keys(new.docs) loop
    hashes := hashes || jsonb_build_object(k, public.sha256_hex((new.docs -> k)::text));
  end loop;
  new.doc_hashes := hashes;
  new.state := 'open';
  new.created_at := now();
  new.closed_at := null;
  return new;
end $$;

create trigger versions_before_insert before insert on public.contract_versions
  for each row execute function public.versions_before_insert();

create or replace function public.versions_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if coalesce(current_setting('app.allow_purge', true), '') = 'on' then return old; end if;
    raise exception 'contract versions are immutable' using errcode = '42501';
  end if;
  if new.data is distinct from old.data or new.docs is distinct from old.docs or new.doc_hashes is distinct from old.doc_hashes
     or new.version_no <> old.version_no or new.contract_id <> old.contract_id or new.owner_id <> old.owner_id
     or new.kind <> old.kind or new.created_at <> old.created_at then
    raise exception 'contract versions are immutable' using errcode = '42501';
  end if;
  if old.state <> 'open' and new.state <> old.state then
    raise exception 'closed versions cannot change state' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger versions_immutable before update or delete on public.contract_versions
  for each row execute function public.versions_immutable();

alter table public.contract_versions enable row level security;
create policy versions_select_own on public.contract_versions for select to authenticated using (owner_id = (select auth.uid()));
-- no insert/update/delete policies: writes only via functions

-- ---------------------------------------------------------------------------
-- Acceptances (append-only). Technical evidence lives in a separate table that
-- no end user can read (privacy: IP / user agent are not shown to designers).
-- ---------------------------------------------------------------------------
create table public.version_acceptances (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.contract_versions (id) on delete cascade,
  contract_id uuid not null references public.contracts (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  party text not null check (party in ('client', 'provider')),
  option_key text not null,
  doc_hash text not null check (doc_hash ~ '^[0-9a-f]{64}$'),
  accepted_name text not null check (char_length(accepted_name) between 2 and 150),
  accepted_at timestamptz not null default now(),
  unique (version_id, party)
);

create table public.acceptance_evidence (
  acceptance_id uuid primary key references public.version_acceptances (id) on delete cascade,
  ip inet,
  user_agent text,
  recorded_at timestamptz not null default now()
);

create or replace function public.append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('app.allow_purge', true), '') = 'on' then return old; end if;
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;

create trigger acceptances_append_only before update or delete on public.version_acceptances
  for each row execute function public.append_only();
create trigger evidence_append_only before update or delete on public.acceptance_evidence
  for each row execute function public.append_only();

alter table public.version_acceptances enable row level security;
alter table public.acceptance_evidence enable row level security;
create policy acceptances_select_own on public.version_acceptances for select to authenticated using (owner_id = (select auth.uid()));
-- acceptance_evidence: intentionally no policies (service role only)

-- ---------------------------------------------------------------------------
-- Comments / change requests
-- ---------------------------------------------------------------------------
create table public.contract_comments (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  version_id uuid references public.contract_versions (id) on delete set null,
  author text not null check (author in ('client', 'provider')),
  kind text not null default 'comment' check (kind in ('comment', 'change_request')),
  article_key text check (article_key is null or article_key ~ '^[a-z_0-9]{1,40}$'),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index contract_comments_idx on public.contract_comments (contract_id, created_at);
create trigger comments_append_only before update or delete on public.contract_comments
  for each row execute function public.append_only();

alter table public.contract_comments enable row level security;
create policy comments_select_own on public.contract_comments for select to authenticated using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Private client links (only the SHA-256 of the token is stored)
-- ---------------------------------------------------------------------------
create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  token_hash bytea not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz
);

create index share_links_contract_idx on public.share_links (contract_id);

alter table public.share_links enable row level security;
create policy share_links_select_own on public.share_links for select to authenticated using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Event log (append-only; no personal data in meta)
-- ---------------------------------------------------------------------------
create table public.contract_events (
  id bigint generated always as identity primary key,
  contract_id uuid not null references public.contracts (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  version_id uuid references public.contract_versions (id) on delete set null,
  actor text not null check (actor in ('provider', 'client', 'system')),
  event text not null check (event ~ '^[a-z_]{2,40}$'),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index contract_events_idx on public.contract_events (contract_id, created_at);
create trigger events_append_only before update or delete on public.contract_events
  for each row execute function public.append_only();

alter table public.contract_events enable row level security;
create policy events_select_own on public.contract_events for select to authenticated using (owner_id = (select auth.uid()));

create or replace function public.log_event(p_contract uuid, p_version uuid, p_actor text, p_event text, p_meta jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.contract_events (contract_id, owner_id, version_id, actor, event, meta)
  select c.id, c.owner_id, p_version, p_actor, p_event, coalesce(p_meta, '{}'::jsonb)
  from public.contracts c where c.id = p_contract;
$$;
revoke all on function public.log_event(uuid, uuid, text, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Archived PDFs (written by the Edge Function with the service role)
-- ---------------------------------------------------------------------------
create table public.contract_files (
  version_id uuid primary key references public.contract_versions (id) on delete cascade,
  contract_id uuid not null references public.contracts (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  storage_path text not null unique,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  size_bytes integer not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);

alter table public.contract_files enable row level security;
create policy files_select_own on public.contract_files for select to authenticated using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Rate limiting (fixed window counters)
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);
alter table public.rate_limits enable row level security; -- no policies

-- returns true when the call is allowed
create or replace function public.rate_hit(p_key text, p_max int, p_window interval)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  r public.rate_limits;
begin
  insert into public.rate_limits as rl (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when rl.window_start < now() - p_window then 1 else rl.hits + 1 end,
        window_start = case when rl.window_start < now() - p_window then now() else rl.window_start end
  returning * into r;
  return r.hits <= p_max;
end $$;
revoke all on function public.rate_hit(text, int, interval) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Table privileges (RLS still applies on top)
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke insert, update, delete on public.contract_versions, public.version_acceptances, public.acceptance_evidence,
  public.contract_comments, public.share_links, public.contract_events, public.contract_files, public.rate_limits from authenticated;
revoke all on public.acceptance_evidence, public.rate_limits from authenticated;
