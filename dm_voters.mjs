#!/usr/bin/env node
// DM every non-staff, non-bot member of Clipars asking them to vote in the payout poll.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = fs.readFileSync(path.join(__dirname, ".env"), "utf8");
const TOKEN = env.match(/DISCORD_TOKEN=(.+)/)?.[1]?.trim();
const GUILD = "1529521187737309466";
const POLL_CHANNEL = "1531638343551422544"; // clippers-chat (poll lives here)
const SKIP_IDS = new Set([
  "783032955018149888", // omi92 (Owner — the requester)
  "1173728335403163708", // jo_ado07 (Johan — co-founder)
  "1531278553356701866", // habibi (our own bot)
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, opts = {}) {
  const res = await fetch(`https://discord.com/api/v10${path}`, {
    ...opts,
    headers: { Authorization: `Bot ${TOKEN}`, "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  const body = await res.text();
  return { status: res.status, body: body ? JSON.parse(body) : null };
}

const results = { sent: [], failed: [] };
let members;
try {
  const r = await api(`/guilds/${GUILD}/members?limit=100`);
  members = r.body;
} catch (e) {
  console.error("FATAL: could not fetch members:", e.message);
  process.exit(1);
}

const targets = members.filter((m) => {
  if (m.user.bot) return false;
  if (SKIP_IDS.has(m.user.id)) return false;
  return true;
});

console.log(`Targeting ${targets.length} members (excluded staff + bots).\n`);

for (const m of targets) {
  const name = m.nickname || m.user.global_name || m.user.username;
  const msg =
    `👋 Hey ${name}! Quick heads-up from the Clipars team 💙\n\n` +
    `We're launching our **first campaign** soon, and you get to decide how it pays:\n` +
    `🗳️ **Option A:** $50 per 50K verified views  ·  **Option B:** $1 per 4K verified views\n\n` +
    `The poll is live in <#${POLL_CHANNEL}> in the Clipars server and closes in **7 days**. ` +
    `One click decides the payout — go vote! 🚀`;
  try {
    const dm = await api("/users/@me/channels", { method: "POST", body: JSON.stringify({ recipient_id: m.user.id }) });
    if (dm.status !== 200) throw new Error(`DM channel: HTTP ${dm.status} ${JSON.stringify(dm.body)}`);
    const sent = await api(`/channels/${dm.body.id}/messages`, { method: "POST", body: JSON.stringify({ content: msg }) });
    if (sent.status !== 200) throw new Error(`send: HTTP ${sent.status} ${JSON.stringify(sent.body)}`);
    results.sent.push(`${m.user.username} (${m.user.id})`);
    console.log(`✅ DM sent to ${m.user.username}`);
  } catch (e) {
    results.failed.push(`${m.user.username} (${m.user.id}) — ${e.message.slice(0, 90)}`);
    console.log(`❌ FAILED ${m.user.username}: ${e.message.slice(0, 90)}`);
  }
  await sleep(600);
}

console.log(`\n===== SUMMARY =====`);
console.log(`Sent: ${results.sent.length} | Failed: ${results.failed.length}`);
if (results.failed.length) {
  console.log("Failed details:");
  results.failed.forEach((f) => console.log("  " + f));
}
