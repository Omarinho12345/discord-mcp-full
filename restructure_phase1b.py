#!/usr/bin/env python3
"""Phase 1b - fixups: retry recruits, verify/reorder ladder, retire old habibi role."""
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

ROLES = {"Founder": "1541413680275529869", "Bot": "1541413683849334784",
         "Soldier": "1541413687309639692", "Recruit": "1541413692367835199"}

# --- retry the 3 rate-limited Recruits ---
for uid in ["1537913670581887007", "1537915228715614358", "1537915253227262062"]:
    for attempt in range(5):
        code, resp = api("PUT", f"/guilds/{GUILD}/members/{uid}/roles/{ROLES['Recruit']}")
        if code in (200, 204):
            print(f"recruit {uid}: ok"); break
        wait = resp.get("retry_after", 2) if isinstance(resp, dict) else 2
        print(f"recruit {uid}: {code}, retry in {wait}s")
        time.sleep(wait + 0.5)

# --- inspect ladder ---
code, body = api("GET", f"/guilds/{GUILD}/roles")
print("\nCurrent ladder:")
byid = {r["id"]: r for r in body}
for r in sorted(body, key=lambda x: -x["position"]):
    print(f"  pos {r['position']}: {r['name']} ({r['id']})")

old_habibi = next((r["id"] for r in body if r["name"] == "habibi"), None)
everyone_pos = next(r["position"] for r in body if r["id"] == GUILD)

# --- move old habibi below everyone (to position everyone_pos), one call ---
if old_habibi:
    code, resp = api("PATCH", f"/guilds/{GUILD}/roles/{old_habibi}", {"position": everyone_pos})
    print(f"\ndemote old habibi to {everyone_pos}: {code}")

# --- set Bot > Founder > Soldier above everyone, one batch ---
top = [
    {"id": ROLES["Bot"], "position": everyone_pos + 3},
    {"id": ROLES["Founder"], "position": everyone_pos + 2},
    {"id": ROLES["Soldier"], "position": everyone_pos + 1},
]
code, resp = api("PATCH", f"/guilds/{GUILD}/roles", top)
print(f"promote new ladder: {code}")
time.sleep(1)

# --- strip old habibi from bot member, then delete the role ---
BOT_UID = "1531278553356701866"
code, _ = api("GET", f"/guilds/{GUILD}/members/{BOT_UID}")
if code == 200:
    code2, _ = api("DELETE", f"/guilds/{GUILD}/members/{BOT_UID}/roles/{old_habibi}")
    print(f"remove old habibi from bot: {code2}")
    time.sleep(0.5)
    if code2 in (200, 204):
        code3, _ = api("DELETE", f"/guilds/{GUILD}/roles/{old_habibi}")
        print(f"delete old habibi role: {code3}")

# --- final ladder ---
code, body = api("GET", f"/guilds/{GUILD}/roles")
print("\nFinal ladder:")
for r in sorted(body, key=lambda x: -x["position"]):
    print(f"  pos {r['position']}: {r['name']} perms={'Administrator' if r['permissions']=='8' else ('none' if r['permissions']=='0' else r['permissions'])}")
