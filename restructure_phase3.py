#!/usr/bin/env python3
"""Phase 3 - Clipars Army: content posts + pins."""
import json, re, subprocess, time

TOKEN = re.search(r"DISCORD_TOKEN=(.+)", open(r"C:\Users\omaro\discord-mcp-full\.env", encoding="utf-8").read()).group(1).strip()
BASE = "https://discord.com/api/v10"

START_HERE = "1541414563885350952"
PAYOUTS    = "1537040461976440963"
RULES      = "1537037283881132163"
WINS       = "1541414574040031304"
CHAT       = next_id = None

def api(method, path, payload=None):
    cmd = ["curl", "-s", "-X", method, f"{BASE}{path}",
           "-H", f"Authorization: Bot {TOKEN}", "-H", "Content-Type: application/json",
           "-w", "\n%{http_code}"]
    if payload is not None:
        cmd += ["-d", json.dumps(payload)]
    out = subprocess.run(cmd, capture_output=True, text=True, timeout=30).stdout
    body, _, code = out.rpartition("\n")
    try:
        parsed = json.loads(body) if body.strip() else None
    except Exception:
        parsed = body[:200]
    return int(code), parsed

def send(cid, content):
    code, body = api("POST", f"/channels/{cid}/messages", {"content": content})
    print(f"send -> {cid}: {code}")
    mid = body.get("id") if isinstance(body, dict) else None
    time.sleep(0.4)
    if mid:
        code2, _ = api("PUT", f"/channels/{cid}/pins/{mid}")
        print(f"  pin: {code2}")
        time.sleep(0.3)

# 1) start-here - verbatim onboarding (with live mentions so names render/ping)
send(START_HERE,
"Welcome to Clipars Army 🪖\n"
"How this works:\n"
"1. You get a batch of 25 leads sent by the bot in your DMs every morning, with a ready-to-copy script.\n"
"2. You send the DMs from your own account (max 30-40/day, spaced out, comment on their post before DMing).\n"
"3. Report to the bot: positives IMMEDIATELY with a screenshot, everything else in the 21:00 daily summary ('18 sent, 2 replied, 1 dead').\n"
"4. Pay: per positive reply handed off + % of the campaign if it closes. Outcomes only.\n"
"5. Rules: first 10 DMs within 24h of your first batch or you're out of rotation. 2 silent days = leads reassigned.\n"
"To join rotation: message <@783032955018149888>, <@1244568770710736896> or <@1173728335403163708> with 'READY'. You'll be promoted to Soldier and get your first batch.")

# 2) payouts - policy
send("1537040461976440963",
"💰 **PAYOUT POLICY**\n\n"
"Pay is **per outcome only**:\n"
"• **$ per positive reply** you hand off (with screenshot proof)\n"
"• **% of first campaign margin** when a deal closes\n\n"
"❌ No pay per message sent. Volume gets you shots — outcomes get you paid.\n\n"
"Payouts run weekly via Clipars (stablecoin). Track your handed-off positives in your daily 21:00 summary.")

# 3) rules - append the rotation rule
send(RULES,
"⚔️ **ROTATION RULE**\n\n"
"First 10 DMs within 24h of getting a batch **or you're removed from rotation.**\n"
"2 silent days = leads reassigned.\n\n"
"Full rules above ☝️")

# 4) wins intro
code, body = api("POST", f"/channels/{WINS}/messages", {"content":
"🏆 **WINS** — Daily leaderboard drops here every morning.\n"
"Post your positive-reply screenshots 💪 (Soldiers can react & reply)"})
print(f"wins intro: {code}")

# 5) find chat + support ids and intro them
code, chans = api("GET", "/guilds/1537028905335259246/channels")
ids = {c["name"]: c["id"] for c in chans}
for name, msg in [
    ("chat", "💬 **Chat** — Army talk. Keep deal talk for handoffs; keep it professional."),
    ("support", "🛠 **Support** — Ask about scripts, DM limits, profile setup. Founders answer here."),
]:
    if ids.get(name):
        c2, _ = api("POST", f"/channels/{ids[name]}/messages", {"content": msg})
        print(f"{name} intro: {c2}")

# 6) leadership note about HQ move
LEADERSHIP = "1537037285168521276"
c3, _ = api("POST", f"/channels/{LEADERSHIP}/messages", {"content":
"🏦 HQ restructured: #handoffs (bot forwards positives), #brand-playbook moved here. Only Founders + Bot see this category."})
print(f"leadership note: {c3}")
print("DONE")
