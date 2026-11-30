import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const ROOT = process.cwd();

function parseEnv(content) {
  const result = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      result[key] = value;
    }
  }
  return result;
}

async function loadEnv() {
  const envPath = path.join(ROOT, ".env");
  try {
    const content = await fs.readFile(envPath, "utf8");
    const parsed = parseEnv(content);
    for (const [key, value] of Object.entries(parsed)) {
      process.env[key] = value;
    }
  } catch {
    // ignore
  }
}

async function listAllUsers(supabase) {
  const users = [];
  let page = 1;
  const perPage = 200;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`listUsers failed: ${error.message}`);
    }
    const batch = data?.users ?? [];
    users.push(...batch);
    if (batch.length < perPage) break;
    page += 1;
  }
  return users;
}

async function main() {
  await loadEnv();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRole) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.");
  }

  const supabase = createClient(url, serviceRole, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const users = await listAllUsers(supabase);
  const usersByEmail = new Map();
  const activeIds = new Set();
  for (const user of users) {
    if (!user.id || user.deleted_at) continue;
    activeIds.add(user.id);
    const email = (user.email ?? "").trim().toLowerCase();
    if (!email || !user.email_confirmed_at) continue;
    const matches = usersByEmail.get(email) ?? [];
    matches.push(user);
    usersByEmail.set(email, matches);
  }

  let linked = 0;
  let cursor;
  for (;;) {
    let query = supabase.from("orders").select("id, created_at, legacy_customer_id, customer_email")
      .is("customer_id", null).order("id").limit(500);
    if (cursor) query = query.gt("id", cursor);
    const result = await query;
    if (result.error) throw new Error(`select orders failed: ${result.error.message}`);
    if (!result.data?.length) break;
    for (const order of result.data) {
      cursor = order.id;
      const email = String(order.customer_email ?? "").trim().toLowerCase();
      const matches = usersByEmail.get(email) ?? [];
      const user = matches.length === 1 ? matches[0] : null;
      // The bulk importer has no pre-migration email history. An account updated
      // since purchase needs independent reconciliation before writing a durable link.
      const orderedAt = Date.parse(order.created_at);
      const verified = user && Date.parse(user.email_confirmed_at) <= orderedAt
        && Date.parse(user.updated_at) <= orderedAt;
      const userId = order.legacy_customer_id
        ? (activeIds.has(order.legacy_customer_id) ? order.legacy_customer_id : null)
        : (verified ? user.id : null);
      if (!userId) continue;
      let update = supabase.from("orders").update({ customer_id: userId }, { count: "exact" })
        .eq("id", order.id).is("customer_id", null);
      update = order.legacy_customer_id ? update.eq("legacy_customer_id", userId)
        : update.is("legacy_customer_id", null).eq("customer_email", order.customer_email);
      const applied = await update;
      if (applied.error) throw new Error(`update order ${order.id} failed: ${applied.error.message}`);
      linked += applied.count ?? 0;
    }
  }

  console.log(`Order linkage completed. linked=${linked}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
