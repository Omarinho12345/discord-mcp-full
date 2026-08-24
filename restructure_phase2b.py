#!/usr/bin/env python3
"""Phase 2b - harden category walls: @everyone deny-View on ARMY/VOICE/HQ,
@everyone deny-Send on bot-only channels, clean stale HQ overwrites."""
import json, re, subprocess, time

TOKEN = re.search(r"DISCORD_TOKEN=(.+)", open(r"C:\Users\omaro\discord-mcp-full\.env", encoding="utf-8").read()).group(1).strip()
BASE = "https://discord.com/api/v10"
GUILD = "1537028905335259246"
FOUNDER = "1541413680275529869"; BOTR = "1541413683849334784"
SOLDIER = "1541413687309639692"; RECRUIT = "1541413692367835199"; EV = GUILD
V,S,H,E,A,R,C,SP,SIT = 1024,2048,65536,16384,32768,64,1048576,2097152,268435456

def api(method, path, payload=None):
    cmd = ["curl","-s","-X",method,f"{BASE}{path}","-H",f"Authorization: Bot {TOKEN}",
           "-H","Content-Type: application/json","-w","\n%{http_code}"]
    if payload is not None: cmd += ["-d", json.dumps(payload)]
    out = subprocess.run(cmd,capture_output=True,text=True,timeout=30).stdout
    body,_,code = out.rpartition("\n")
    try: parsed = json.loads(body) if body.strip() else None
    except Exception: parsed = body[:150]
    return int(code), parsed

def patch(cid, ows):
    code,_ = api("PATCH", f"/channels/{cid}", {"permission_overwrites": ows})
    print(f"{cid}: {code}")
    time.sleep(0.3)

def ow(tid, allow=0, deny=0):
    return {"id": tid, "type": 0, "allow": str(allow) if allow else "0", "deny": str(deny) if deny else "0"}

# ARMY: invisible to everyone except Soldier-grant (admins bypass)
patch("1537028906182512730", [ow(EV, deny=V), ow(SOLDIER, allow=V|S|H|E|A)])
# VOICE: same wall
patch("1537028906182512731", [ow(EV, deny=V), ow(SOLDIER, allow=V|C|SP)])
# HQ: founders+bot only (admin bypass); everyone else incl listing-bots blocked
patch("1541414558390816798", [ow(EV, deny=V)])
# HQ children: drop stale overwrites entirely (inherit HQ wall)
for cid in ["1537037285168521276","1537037286955294760","1541414586581000386"]:
    patch(cid, [])
# Bot/founder-post-only channels: block member sends, keep reactions/replies where allowed
for cid in ["1541414563885350952","1537037283881132163","1537040461976440963"]:
    api("PATCH", f"/channels/{cid}", {"permission_overwrites": [
        ow(RECRUIT, allow=V|H), ow(SOLDIER, allow=V|H|R, deny=S),
        ow(EV, deny=S)]})
    print(f"start/rules/payouts {cid}: done")
patch("1541414574040031304", [ow(SOLDIER, allow=V|H|R|SIT, deny=S), ow(EV, deny=S)])  # wins
print("WALLS SET")
