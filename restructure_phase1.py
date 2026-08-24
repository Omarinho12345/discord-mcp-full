#!/usr/bin/env python3
"""Phase 1 - Clipars Army restructure: roles, hierarchy, assignments. (curl-backed)"""
import json, re, subprocess, time

TOKEN = re.search(r"DISCORD_TOKEN=(.+)", open(r"C:\Users\omaro\discord-mcp-full\.env", encoding="utf-8").read()).group(1).strip()
BASE = "https://discord.com/api/v10"
GUILD = "1537028905335259246"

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

# --- create roles ---
roles = {}
for name, color in [("Founder", 0x7B2FDB), ("Bot", 0x2E9BE6), ("Soldier", 0x2E9BE6), ("Recruit", 0x99AAB5)]:
    code, body = api("POST", f"/guilds/{GUILD}/roles", {"name": name, "color": color,
        "permissions": "8" if name in ("Founder", "Bot") else "0"})
    print(f"create {name}: {code}")
    if isinstance(body, dict):
        roles[name] = body["id"]
    time.sleep(0.4)

# --- reorder ladder: Bot > Founder > Soldier > old habibi/Recruit ---
code, body = api("GET", f"/guilds/{GUILD}/roles")
old = {r["name"]: r["id"] for r in body}
ladder = [
    {"id": old["Bot"], "position": 4},
    {"id": old["Founder"], "position": 3},
    {"id": old["Soldier"], "position": 2},
]
code, resp = api("PATCH", f"/guilds/{GUILD}/roles", ladder)
print(f"reorder: {code}")

# --- assignments ---
ASSIGN = [
    ("783032955018149888", "Founder"),
    ("1244568770710736896", "Founder"),
    ("1173728335403163708", "Founder"),
    ("1531278553356701866", "Bot"),
]
RECRUITS = ["1207722880893321279","1235659838965682226","1537091780577726595",
            "1537093110037880832","1537125851026686072","1537913624482422854",
            "1537913670581887007","1537915228715614358","1537915253227262062"]
ok = fail = 0
for uid, rname in ASSIGN + [(u, "Recruit") for u in RECRUITS]:
    code, resp = api("PUT", f"/guilds/{GUILD}/members/{uid}/roles/{roles[rname]}")
    if code in (200, 204): ok += 1
    else:
        fail += 1
        print(f"assign FAIL {uid} {rname}: {code} {str(resp)[:150]}")
    time.sleep(0.3)
print(f"assignments: {ok} ok, {fail} failed")

# --- remove Admin role, delete Admin + old habibi roles ---
admin_id = old.get("Admin")
if admin_id:
    for uid in ("783032955018149888", "1244568770710736896"):
        api("DELETE", f"/guilds/{GUILD}/members/{uid}/roles/{admin_id}")
        time.sleep(0.3)
    code, _ = api("DELETE", f"/guilds/{GUILD}/roles/{admin_id}")
    print(f"delete Admin role: {code}")
code, _ = api("DELETE", f"/guilds/{GUILD}/roles/{old['habibi']}")
print(f"delete old habibi role: {code}")

# --- strip @everyone server perms; set Soldier/Recruit perms ---
V=1024; S=2048; H=65536; E=16384; A=32768; R=64; C=2097152; SP=1048576
api("PATCH", f"/guilds/{GUILD}/roles/{GUILD}", {"permissions": "0"})
api("PATCH", f"/guilds/{GUILD}/roles/{roles['Soldier']}", {"permissions": str(V|S|H|E|A|R|C|SP)})
code, _ = api("PATCH", f"/guilds/{GUILD}/roles/{roles['Recruit']}", {"permissions": str(V|H)})
print(f"@everyone stripped + role perms set: {code}")
print("ROLE IDS:", json.dumps(roles))
