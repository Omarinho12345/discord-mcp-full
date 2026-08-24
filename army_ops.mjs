// Clipars Army bot extensions: positive reports -> tracker + #handoffs,
// daily 21:00 summary collection + leaderboard post to #wins.
// Loaded by src/index.ts (imported at top).
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const ROOT = path.join(os.homedir(), "clipars-army");
const LEADS = path.join(ROOT, "leads.json");
const REPORTS = path.join(ROOT, "reports.json");
const SUMMARIES = path.join(ROOT, "summaries.json");

export const ARMY_GUILD = "1537028905335259246";
export const HANDOFFS_CH = "1541414586581000386";
export const WINS_CH = "1541414574040031304";
export const CHAT_CH = null; // set after creation if needed

const load = (p, d) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : d);
const save = (p, v) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const t = p + ".tmp";
  fs.writeFileSync(t, JSON.stringify(v, null, 1));
  fs.renameSync(t, p);
};

export function recordPositive(soldier, handle, proof, note) {
  const reps = load(REPORTS, []);
  reps.push({ ts: Date.now(), date: new Date().toISOString().slice(0, 10),
              soldier, handle, proof: !!proof, note: note || "" });
  save(REPORTS, reps);
}

export function markHandedOff(handle) {
  if (!fs.existsSync(LEADS)) return;
  const leads = load(LEADS, []);
  for (const l of leads) {
    if ((l.handle || "").toLowerCase() === handle.toLowerCase()) {
      l.status = "positive"; l.positive_at = new Date().toISOString();
    }
  }
  save(LEADS, leads);
}

export function recordSummary(soldier, sent, replies, dead) {
  const sums = load(SUMMARIES, []);
  const today = new Date().toISOString().slice(0, 10);
  const i = sums.findIndex((s) => s.date === today && s.soldier === soldier);
  const rec = { date: today, soldier, sent, replies, dead };
  if (i >= 0) sums[i] = rec; else sums.push(rec);
  save(SUMMARIES, sums);
}
