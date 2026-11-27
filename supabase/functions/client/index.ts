// Client-facing edge function: no account needed, only the private share token.
// Verifies the token server-side, then calls SECURITY DEFINER functions using
// the service role. All private data only ever depends on the token.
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

const sha256hex = async (s: string): Promise<string> => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
};

interface Req {
  action: string;
  token: string;
  [k: string]: unknown;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, key, { auth: { persistSession: false } });

  let payload: Req;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const { action, token } = payload;
  if (!token || typeof token !== "string") return json({ error: "missing_token" }, 400);
  if (typeof action !== "string") return json({ error: "missing_action" }, 400);

  // Fixed-window rate limit keyed by the (already hashed) token.
  const rk = "client:" + (await sha256hex(token)).slice(0, 16);
  const { data: allowed } = await admin.rpc("rate_hit", { p_key: rk, p_max: 60, p_window: "5 minutes" });
  if (!allowed) return json({ error: "rate_limited" }, 429);

  try {
    if (action === "resolve") {
      const { data, error } = await admin.rpc("resolve_share_link", { p_token: token });
      if (error) return json({ error: error.message }, 401);
      return json(data);
    }

    const contractId = (await admin.rpc("token_contract_id", { p_token: token })) as string | null;
    if (!contractId) return json({ error: "invalid_link" }, 401);

    if (action === "accept") {
      const { version_id, option_key, accepted_name } = payload;
      if (!version_id || !option_key || !accepted_name)
        return json({ error: "missing_fields" }, 400);
      const { error } = await admin.rpc("accept_version", {
        p_version_id: version_id,
        p_party: "client",
        p_option_key: option_key,
        p_accepted_name: String(accepted_name).slice(0, 150),
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "comment") {
      const { version_id, article_key, body, kind } = payload;
      if (!version_id || !body || String(body).trim().length === 0)
        return json({ error: "missing_fields" }, 400);
      const { error } = await admin.rpc("add_comment", {
        p_contract: contractId,
        p_version: version_id,
        p_author: "client",
        p_article_key: article_key ?? null,
        p_body: String(body).slice(0, 4000),
        p_kind: kind === "change_request" ? "change_request" : "comment",
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "changes") {
      const { version_id, message } = payload;
      if (!version_id || !message || String(message).trim().length === 0)
        return json({ error: "missing_fields" }, 400);
      const { error } = await admin.rpc("request_changes", {
        p_contract: contractId,
        p_version: version_id,
        p_message: String(message).slice(0, 4000),
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
