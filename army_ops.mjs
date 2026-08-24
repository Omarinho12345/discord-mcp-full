// Clipars Army orchestration state: roster, batches, strikes, queue ops.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const ROOT = path.join(os.homedir(), "clipars-army");
const LEADS = path.join(ROOT, "leads.json");
const REPORTS = path.join(ROOT, "reports.json");
const SUMMARIES = path.join(ROOT, "summaries.json");
const ROSTER = path.join(ROOT, "roster.json");
const BATCHES = path.join(ROOT, "batches.json");

export const ARMY_GUILD = "1537028905335259246";
export const HANDOFFS_CH = "1541414586581000386";
export const WINS_CH = "1541414574040031304";
export const LEADERSHIP_CH = "1537037285168521276";

const load = (p, d) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : d);
const save = (p, v) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const t = p + ".tmp";
  fs.writeFileSync(t, JSON.stringify(v, null, 1));
  fs.renameSync(t, p);
};

// ── roster ───────────────────────────────────────────────────────────────────
export function setReady(userId, username) {
  const r = load(ROSTER, {});
  const existed = !!r[userId];
  r[userId] = { ...(r[userId] || {}), id: userId, username, status: "active", ready_at: r[userId]?.ready_at || new Date().toISOString(), strikes: r[userId]?.strikes ?? 0 };
  save(ROSTER, r);
  return { existed, entry: r[userId] };
}
export function rosterActive() {
  const r = load(ROSTER, {});
  return Object.values(r).filter((x) => x.status === "active");
}
export function getRosterEntry(userId) {
  return load(ROSTER, {})[userId] || null;
}
export function addStrike(userId) {
  const r = load(ROSTER, {});
  if (!r[userId]) return null;
  r[userId].strikes = (r[userId].strikes || 0) + 1;
  if (r[userId].strikes >= 2) r[userId].status = "removed";
  save(ROSTER, r);
  return r[userId];
}
export function resetStrikes(userId) {
  const r = load(ROSTER, {});
  if (r[userId]?.strikes) { r[userId].strikes = 0; save(ROSTER, r); }
}

// ── batches ──────────────────────────────────────────────────────────────────
export function takeLeads(n, userId, username) {
  const leads = load(LEADS, []);
  const taken = [];
  for (const l of leads) {
    if (taken.length >= n) break;
    if (l.status === "queued") {
      l.status = "assigned";
      l.assigned_to = username;
      l.assigned_user_id = userId;
      l.assigned_at = new Date().toISOString();
      taken.push(l);
    }
  }
  save(LEADS, leads);
  if (taken.length) {
    const b = load(BATCHES, []);
    const batch = { id: "B" + Date.now().toString(36), user_id: userId, username,
                    at: new Date().toISOString(), lead_ids: taken.map((l) => l.id),
                    worked: false };
    b.push(batch);
    save(BATCHES, b);
  }
  return taken;
}

export function reassignLeads(userId) {
  const leads = load(LEADS, []);
  let n = 0;
  for (const l of leads) {
    if (l.assigned_user_id === userId && l.status === "assigned") {
      l.status = "queued"; l.assigned_to = null; l.assigned_user_id = null; l.assigned_at = null;
      n++;
    }
  }
  save(LEADS, leads);
  return n;
}

// soldier did anything (positive or summary) since timestamp?
export function activeSince(userId, sinceIso) {
  const t = new Date(sinceIso).getTime();
  const reps = load(REPORTS, []).filter((r) => r.user_id === userId && new Date(r.at || r.ts || 0).getTime() >= t);
  const sums = load(SUMMARIES, []).filter((s) => s.user_id === userId && new Date(s.at || 0).getTime() >= t);
  return reps.length > 0 || sums.length > 0;
}

// batches older than 24h awaiting first proof-of-work
export function staleBatches() {
  const cutoff = Date.now() - 24 * 3600 * 1000;
  return load(BATCHES, []).filter((b) => new Date(b.at).getTime() < cutoff && !b.worked);
}
export function markBatchWorked(id) { const b = load(BATCHES, []); const x = b.find((x) => x.id === id); if (x) { x.worked = true; save(BATCHES, b); } }

export function recordPositive(soldier, userId, handle, proof, note) {
  const reps = load(REPORTS, []);
  reps.push({ ts: Date.now(), at: new Date().toISOString(), date: new Date().toISOString().slice(0, 10),
              soldier, user_id: userId, handle, proof: !!proof, note: note || "" });
  save(REPORTS, reps);
  // mark batches worked (proof of work achieved)
  const b = load(BATCHES, []);
  for (const x of b) if (x.user_id === userId && !x.worked) x.worked = true;
  save(BATCHES, b);
}

export function markHandedOff(handle) {
  if (!fs.existsSync(LEADS)) return;
  const leads = load(LEADS, []);
  for (const l of leads) if ((l.handle || "").toLowerCase() === handle.toLowerCase()) { l.status = "positive"; l.positive_at = new Date().toISOString(); }
  save(LEADS, leads);
}

export function recordSummary(soldier, userId, sent, replies, dead) {
  const sums = load(SUMMARIES, []);
  const today = new Date().toISOString().slice(0, 10);
  const rec = { date: today, soldier, user_id: userId, sent, replies, dead, at: new Date().toISOString() };
  const i = sums.findIndex((s) => s.date === today && s.user_id === userId);
  if (i >= 0) sums[i] = rec; else sums.push(rec);
  save(SUMMARIES, sums);
  const b = load(BATCHES, []);
  for (const x of b) if (x.user_id === userId && !x.worked) x.worked = true;
  save(BATCHES, b);
}
