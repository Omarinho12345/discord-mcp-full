#!/usr/bin/env python3
"""Phase 2 - Clipars Army: channel tree rebuild + permission overwrites. (curl-backed)"""
import json, re, subprocess, time

TOKEN = re.search(r"DISCORD_TOKEN=(.+)", open(r"C:\Users\omaro\discord-mcp-full\.env", encoding="utf-8").read()).group(1).strip()
BASE = "https://discord.com/api/v10"
GUILD = "1537028905335259246"

FOUNDER_ID = "1541413680275529869"
BOT_ROLE_ID = "1541413683849334784"
SOLDIER_ID = "1541413687309639692"
RECRUIT_ID = "1541413692367835199"
EVERYONE_ID = GUILD

V, S, H, E, A, MM, C, SP = 1024, 2048, 65536, 16384, 64, 8192, 1048576, 2097152
STAFF = V | S | H | E | A | MM          # founders/bot (admin bypasses anyway)
SOLDIER_STD = V | S | H | E | A         # read+write set
SOLDIER_RO = V | H | A                  # read-only + react
RECRUIT_SET = V | H                     # view + history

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

def ow(target_id, ttype, allow=0, deny=0):
    return {"id": target_id, "type": ttype,
            "allow": str(allow) if allow else "0", "deny": str(deny) if deny else "0"}

def make_channel(name, ctype, parent=None, topic=None, overwrites=None):
    p = {"name": name, "type": ctype}
    if parent: p["parent_id"] = parent
    if topic: p["topic"] = topic
    if overwrites: p["permission_overwrites"] = overwrites
    code, body = api("POST", f"/guilds/{GUILD}/channels", p)
    print(f"create {name}: {code}")
    time.sleep(0.4)
    return body.get("id") if isinstance(body, dict) else None

def edit_channel(cid, payload):
    code, _ = api("PATCH", f"/channels/{cid}", payload)
    print(f"edit {cid}: {code} {payload.get('name') or payload.get('parent_id') or ''}")
    time.sleep(0.3)
    return code

# ── categories ──────────────────────────────────────────────
start_cat = make_channel("📌 START", 4, overwrites=[
    ow(RECRUIT_ID, 0, allow=RECRUIT_SET),
    ow(SOLDIER_ID, 0, allow=SOLDIER_STD),
])
army_cat = edit_channel("1537028906182512730", {"name": "🪖 ARMY"})       # rename ARMY HQ
edit_channel("1537028906182512730", {"permission_overwrites": [
    ow(SOLDIER_ID, 0, allow=SOLDIER_STD),
]}) and None
code, _ = api("PATCH", "/channels/1537028906182512730", {"permission_overwrites": [
    ow(SOLDIER_ID, 0, allow=SOLDIER_STD)]})
print(f"ARMY cat overwrites: {code}")
hq_cat = make_channel("🏦 HQ", 4, overwrites=[])                          # no grants -> only admins
print(f"IDS: start={start_cat} hq={hq_cat}")
time.sleep(0.5)

# ── START channels ──────────────────────────────────────────
soldier_deny_send = [
    ow(SOLDIER_ID, 0, allow=SOLDIER_RO, deny=S),
    ow(RECRUIT_ID, 0, allow=RECRUIT_SET),
]
start_here = make_channel("start-here", 0, start_cat,
    topic="Read this first - how Clipars Army works",
    overwrites=soldier_deny_send)
edit_channel("1537037283881132163", {"parent_id": start_cat,               # rules -> START
    "permission_overwrites": soldier_deny_send})
edit_channel("1537040461976440963", {"name": "payouts",                    # pay-wall -> payouts
    "parent_id": start_cat, "topic": "How pay works - outcomes only",
    "permission_overwrites": soldier_deny_send})

# ── ARMY channels ───────────────────────────────────────────
wins = make_channel("wins", 0, "1537028906182512730",
    topic="Leaderboard + positive-reply screenshots",
    overwrites=[ow(SOLDIER_ID, 0, allow=SOLDIER_RO, deny=S)])
make_channel("chat", 0, "1537028906182512730", topic="Army chat - Soldiers only")
make_channel("support", 0, "1537028906182512730",
    topic="Questions about scripts, limits, profile setup")

# ── HQ channels (admins only by inheritance) ────────────────
handoffs = make_channel("handoffs", 0, hq_cat,
    topic="Positive replies forwarded here for founders")
edit_channel("1537037285168521276", {"parent_id": hq_cat})                 # leadership -> HQ
edit_channel("1537037286955294760", {"parent_id": hq_cat})                 # brand-playbook -> HQ

# ── VOICE ────────────────────────────────────────────────────
api("PATCH", "/channels/1537028906182512731", {"permission_overwrites": [
    ow(SOLDIER_ID, 0, allow=V | C | SP)]})

# ── deletions (explicitly ordered) ──────────────────────────
for cid, name in [("1537040607405547520", "get-campains"),
                  ("1537037290218586122", "deal-chat"),
                  ("1537028906182512732", "general")]:
    code, resp = api("DELETE", f"/channels/{cid}")
    print(f"delete {name}: {code}")
    time.sleep(0.4)

print(f"\nCATEGORY IDS: start={start_cat} army=1537028906182512730 hq={hq_cat}")
print(f"NEW CHANNEL IDS: start-here={start_here} wins={wins} handoffs={handoffs}")
