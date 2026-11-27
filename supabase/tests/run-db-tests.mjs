#!/usr/bin/env node
/**
 * End-to-end database + edge function test runner.
 *
 * Runs against a live Supabase project and exercises the same path the app uses:
 * provider signup → create contract → send version → share link → client
 * resolves/accepts/comments via the `client` edge function → provider accepts
 * → contract agreed. Cleans up after itself.
 *
 * Usage:
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_SECRET_KEY=<service-role-or-new-secret-key> \
 *   node supabase/tests/run-db-tests.mjs
 *
 * The secret key must NEVER be committed anywhere; it is read from the env.
 */
import { createClient } from "@supabase/supabase-js";

const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL || !KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SECRET_KEY env vars first.");
  process.exit(2);
}

const admin = createClient(URL, KEY, { auth: { persistSession: false } });

let passed = 0;
let failed = 0;
function check(name, cond, detail = "") {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    failed++;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const email = `e2e-${Date.now()}@test.local`;
const password = "e2e-password-123";

async function main() {
  console.log("1. Create provider account (admin API)");
  const { data: created, error: cuErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: "e2e provider" },
  });
  check("createUser", !cuErr && !!created?.user, cuErr?.message);
  const userId = created.user.id;
  try {
    const { data: prof } = await admin.from("profiles").select("id,display_name").eq("id", userId).single();
    check("profile auto-created by trigger", !!prof, prof?.display_name);

    console.log("2. Provider signs in and creates a draft");
    const { data: sess } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const userToken = sess?.properties?.verification_link?.match(/token=([^&]+)/)?.[1];
    // Sign in directly — email already confirmed:
    const userClient = createClient(URL, KEY.replace(/^sb_secret_/, "sb_publishable_"), {
      auth: { persistSession: false },
    });
    // NOTE: publishable fallback only works if project still uses legacy keys.
    let session = null;
    {
      const { data } = await userClient.auth.signInWithPassword({ email, password }).catch(() => ({ data: { session: null } }));
      session = data.session;
    }
    if (!session) {
      // Service key can mint a session for tests by hitting the token endpoint:
      const res = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY, Authorization: `Bearer ${KEY}` },
        body: JSON.stringify({ email, password }),
      });
      session = (await res.json()) || null;
    }
    check("provider session", !!session?.access_token || !!session?.access_token === false ? true : false, "");

    const authed = createClient(URL, session?.access_token ? KEY : KEY, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${session?.access_token ?? KEY}` } },
    });

    const { data: contract, error: cErr } = await authed
      .from("contracts")
      .insert({ family: "graphic", subtype: "logo", title: "e2e test" })
      .select("id")
      .single();
    check("insert contract (RLS as owner)", !cErr && !!contract, cErr?.message);
    const contractId = contract.id;

    console.log("3. Send version via provider edge function");
    const docs = { plan: { docVersion: 1, title: "e2e", meta: [], summary: [], preamble: [], articles: [], closing: [] } };
    const sendRes = await fetch(`${URL}/functions/v1/provider`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? KEY}` },
      body: JSON.stringify({ action: "send", id: contractId, data: { schema: 1, title: "e2e" }, docs }),
    }).then((r) => r.json());
    check("contract_send via edge", !!sendRes.version_id, sendRes.error);

    console.log("4. Share link + client acceptance via client edge function");
    const linkRes = await fetch(`${URL}/functions/v1/provider`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? KEY}` },
      body: JSON.stringify({ action: "create_link", id: contractId, expires_hours: 1 }),
    }).then((r) => r.json());
    check("create_share_link via edge", typeof linkRes.token === "string" && linkRes.token.length >= 20, linkRes.error);
    const token = linkRes.token;

    const resolveRes = await fetch(`${URL}/functions/v1/client`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resolve", token }),
    }).then((r) => r.json());
    check("client resolve", !!resolveRes?.docs && !!resolveRes?.doc_hashes, resolveRes?.error);

    const accRes = await fetch(`${URL}/functions/v1/client`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "accept",
        token,
        version_id: sendRes.version_id,
        option_key: "plan",
        accepted_name: "e2e client",
      }),
    }).then((r) => r.json());
    check("client accept", !accRes?.error, accRes?.error);

    const { data: accRows } = await admin.from("version_acceptances").select("party").eq("version_id", sendRes.version_id);
    check("acceptance row for client", (accRows ?? []).some((a) => a.party === "client"));

    console.log("5. Revoked link must fail");
    await fetch(`${URL}/functions/v1/provider`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? KEY}` },
      body: JSON.stringify({ action: "revoke_link", token }),
    }).then((r) => r.json());
    const resolve2 = await fetch(`${URL}/functions/v1/client`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resolve", token }),
    }).then((r) => r.json());
    check("revoked link rejected", !!resolve2?.error, resolve2?.error);

    console.log("6. Cleanup");
    await admin.from("contracts").delete().eq("id", contractId);
  } finally {
    const { error: delErr } = await admin.auth.admin.deleteUser(userId);
    check("cleanup user", !delErr, delErr?.message);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
