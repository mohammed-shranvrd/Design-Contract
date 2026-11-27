// Provider (designer) edge function. JWT-verified by the gateway (verify_jwt=true);
// the caller's JWT is forwarded so SECURITY DEFINER functions see auth.uid().
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const auth = req.headers.get("Authorization") ?? "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: auth } },
  });

  let payload: { action: string; [k: string]: unknown };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const { action } = payload;
  if (typeof action !== "string") return json({ error: "missing_action" }, 400);

  // Confirm the JWT is real (auth.uid() would be null otherwise).
  const { data: me } = await client.auth.getUser();
  if (!me.user) return json({ error: "unauthenticated" }, 401);

  try {
    if (action === "send") {
      const { id, data, docs, client_label } = payload as any;
      const { data: vid, error } = await client.rpc("contract_send", {
        p_id: id,
        p_data: data,
        p_docs: docs,
        p_client_label: client_label ?? null,
      });
      if (error) return json({ error: error.message }, 400);
      return json({ version_id: vid });
    }
    if (action === "create_link") {
      const { id, expires_hours } = payload as any;
      const { data: token, error } = await client.rpc("create_share_link", {
        p_id: id,
        p_expires_hours: expires_hours ?? 720,
      });
      if (error) return json({ error: error.message }, 400);
      return json({ token });
    }
    if (action === "revoke_link") {
      const { token } = payload as any;
      const { error } = await client.rpc("revoke_share_link", { p_token: token });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    if (action === "accept_provider") {
      const { version_id, option_key, accepted_name } = payload as any;
      const { error } = await client.rpc("accept_version", {
        p_version_id: version_id,
        p_party: "provider",
        p_option_key: option_key,
        p_accepted_name: String(accepted_name).slice(0, 150),
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    if (action === "archive") {
      const { contract_id, status } = payload as any;
      const { error } = await client.rpc("set_archive", { p_contract: contract_id, p_status: status });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    if (action === "comment") {
      const { contract_id, version_id, article_key, body, kind } = payload as any;
      const { error } = await client.rpc("add_comment", {
        p_contract: contract_id,
        p_version: version_id,
        p_author: "provider",
        p_article_key: article_key ?? null,
        p_body: String(body).slice(0, 4000),
        p_kind: kind === "change_request" ? "change_request" : "comment",
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
