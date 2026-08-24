#!/usr/bin/env python3
"""Army cleanup + playbook deployment: purge old bot msgs (keep pins),
create #playbook in ARMY (read-only for soldiers), post strategy content."""
import json, re, subprocess, time

TOKEN = re.search(r"DISCORD_TOKEN=(.+)", open(r"C:\Users\omaro\discord-mcp-full\.env", encoding="utf-8").read()).group(1).strip()
BASE = "https://discord.com/api/v10"
GUILD = "1537028905335259246"
BOT_ID = "1531278553356701866"
SOLDIER = "1541413687309639692"
RECRUIT = "1541413692367835199"
EV = GUILD
ARMY_CAT = "1537028906182512730"
HQ_PLAYBOOK = "1537037286955294760"
LEADERSHIP = "1537037285168521276"

def api(method, path, payload=None):
    cmd = ["curl","-s","-X",method,f"{BASE}{path}",
           "-H",f"Authorization: Bot {TOKEN}","-H","Content-Type: application/json",
           "-w","\n%{http_code}"]
    if payload is not None: cmd += ["-d", json.dumps(payload)]
    out = subprocess.run(cmd,capture_output=True,text=True,timeout=60).stdout
    body,_,code = out.rpartition("\n")
    try: parsed = json.loads(body) if body.strip() else None
    except Exception: parsed = body[:150]
    return int(code), parsed

def chunk(t, n=1900):
    return [t[i:i+n] for i in range(0, len(t), n)]

def post(cid, text):
    for part in chunk(text):
        code,_ = api("POST", f"/channels/{cid}/messages", {"content": part})
        if code != 200: print(f"POST FAIL {cid}: {code}")
        time.sleep(0.5)

# ── 1) purge old bot messages (skip pinned) ────────────────────────────────
code, chans = api("GET", f"/guilds/{GUILD}/channels")
text_ch = [c["id"] for c in chans if c["type"] == 0]
deleted = kept = 0
for cid in text_ch:
    after = None
    for _ in range(6):  # up to 600 msgs/channel
        q = f"/channels/{cid}/messages?limit=100" + (f"&after={after}" if after else "")
        code, msgs = api("GET", q)
        if code != 200 or not msgs: break
        after = msgs[-1]["id"]
        for m in reversed(msgs):
            if m["author"]["id"] != BOT_ID: continue
            if m.get("pinned"): kept += 1; continue
            api("DELETE", f"/channels/{cid}/messages/{m['id']}")
            deleted += 1
            time.sleep(0.45)
print(f"purge: deleted={deleted} kept(pinned)={kept}")

# ── 2) create #playbook in ARMY (inherits soldier-only wall; RO for soldiers) ──
code, body = api("POST", f"/guilds/{GUILD}/channels", {
    "name": "playbook", "type": 0, "parent_id": ARMY_CAT,
    "topic": "Outreach playbook - profiles, finding targets, scripts, limits. Read-only.",
    "permission_overwrites": [
        {"id": EV, "type": 0, "allow": "0", "deny": "1024"},
        {"id": RECRUIT, "type": 0, "allow": "0", "deny": "1024"},
        {"id": SOLDIER, "type": 0, "allow": str(1024|65536|64), "deny": str(2048)},
    ]})
PLAYBOOK = body.get("id") if isinstance(body, dict) else None
print(f"#playbook: {code} id={PLAYBOOK}")

# ── 3) post playbook (soldier edition) ─────────────────────────────────────
SECTIONS = [
("🪖 **CLIPARS OUTREACH PLAYBOOK — PART 1: FIX YOUR PROFILE FIRST**\n\n"
"Before you send ONE dm, your profile must pass the 3-second test. A brand owner who gets your dm WILL check your page.\n\n"
"✅ **Profile cure checklist (Instagram):**\n"
"• Account **PUBLIC** (private = zero trust)\n"
"• Real face photo or clean logo — no cars/money/gangster pics\n"
"• Bio formula: `We get [niche] brands 100k+ real views on TikTok/Reels | Pay per view | 👇`\n"
"• Link: clipars.com\n"
"• **9–12 posts minimum**: result screenshots, analytics, short clips you made, testimonial-style posts\n"
"• Highlights: `Results` · `How it works` · `Brands`\n"
"• Follow 50–100 accounts in your target niche (looks human)\n\n"
"🟡 **New account? WARM IT UP (non-negotiable):**\n"
"Day 1–3: scroll, like, comment on niche posts ONLY. Zero dms.\n"
"Day 4–5: 10 dms/day.\n"
"Day 6+: 20/day → 40/day max. Accounts that skip warmup get action-blocked or banned."),

("🎯 **PART 2: FINDING TARGETS (who to hunt)**\n\n"
"**Niches that PAY for attention:** supplements • fitness apps • fashion drops • music artists/labels • mobile games & apps • crypto projects • ecom gadgets • events/clubs • marketing agencies (they resell us).\n\n"
"**The sweet spot:** brands with **5k–200k followers**, posting consistently, but getting LOW views. Big enough to pay. Small enough that the owner reads dms.\n\n"
"**How to find them on IG:**\n"
"1. Search Reels by niche hashtag (#preworkout #skincarebrand #indieartist…)\n"
"2. Check followers of bigger clip pages in the niche\n"
"3. Meta Ads Library: brands already running ads HAVE budget\n"
"4. Their last 10 posts averaging <5k views while competitors hit 50k? 🎯 Perfect target\n\n"
"**LinkedIn:** filter titles = Founder, CEO, Marketing Manager, Social Media Manager, Growth • company size 1–50 • 20 connect requests/day max.\n\n"
"**Email:** grab from their website (contact/about/careers pages) or hunter.io free tier. Verify before sending. 20–30/day per inbox.\n\n"
"**QUALIFY before spending a dm:** active in last 30 days ✓ sells a real product ✓ reachable owner/decision-maker ✓"),

("💬 **PART 3: THE IG DM SYSTEM (scripts that convert)**\n\n"
"**Golden rule: COMMENT BEFORE YOU DM.** Leave a genuine comment on their latest post, wait 10–15 min, then dm. Cold dms from strangers = ignored/reported.\n\n"
"**Rotate these 3 openers (never send identical texts at scale):**\n\n"
"1️⃣ `yo [name] — your [product] actually looks solid, but your last reels barely passed 2k views. we put brands like yours in front of 100k+ REAL shortform viewers and you only pay for views that actually land. want the 1-min breakdown?`\n\n"
"2️⃣ `hey! quick q — are you guys running paid ads for [brand]? we do the same job ~10x cheaper per view (hundreds of clippers posting your content, pay-per-view model). worth a look?`\n\n"
"3️⃣ `hi [name], saw [brand] on my fyp… noticed your content deserves more eyes than it gets. we fix exactly that — clippers flood tiktok/reels/shorts with your stuff, you pay only for verified views. open to hearing numbers?`\n\n"
"⚠️ NO LINKS in the first message. Links = instant spam filter + distrust.\n\n"
"**When they reply:**\n"
"• Price question → `depends on platforms + volume, usually way under your current cpm. got 10 min this week? i'll bring my partner who runs the deals.`\n"
"• 'tell me more' → 2 sentences MAX + ask for the call\n"
"• Any real interest (price/call/how does it work) → **THAT'S A POSITIVE** → screenshot it → `!positive @handle` IMMEDIATELY. Founders take over closing — that's literally your payday, don't try to close alone.\n\n"
"**Follow-ups:** Day 2: `any thoughts on this?` · Day 4: `closing the loop — if timing's off, all good 🤝` Then stop.\n\n"
"**Daily limits:** 30–40 new dms/day MAX, spaced 5–15 min apart, never bulk-paste. Move to whatsapp/email only AFTER they reply."),

("💼 **PART 4: LINKEDIN & EMAIL CHANNELS**\n\n"
"**LINKEDIN:**\n"
"Connect note (300 char limit):\n`hey [name] — we help [niche] brands pull 100k+ real shortform views through a vetted clipper network. pay-per-view, capped budgets. happy to connect either way 🤝`\n"
"After accept: 2-liner + soft CTA (`open to a 10-min call this week?`).\n"
"Limits: 20 connects/day, 15 msgs/day. End every convo by moving to email/call.\n\n"
"**COLD EMAIL:**\n"
"Subject lines (pick one): `100k views for [Brand] — pay only for what delivers` · `quick idea for [Brand]'s reels` · `[Name] × Clipars?`\n\n"
"Body (60–90 words, plain text, NO images/attachments):\n"
"`Hi [Name], saw [Brand]'s reels — quality is there, reach isn't. We fix that: hundreds of vetted clippers post your content across TikTok/Reels/Shorts/X, and you only pay per VERIFIED view (we track everything, budgets hard-capped). Brands typically get 100k–1M views/month without touching their ad spend. Worth a 10-min call this week?\n— [Your name], Clipars · clipars.com`\n\n"
"Rules: 20–30/day per inbox • reply = positive → handoff • never argue, never oversell."),

("⚖️ **PART 5: RULES OF ENGAGEMENT + ROTATION POLICY**\n\n"
"❌ NEVER: fake screenshots · promise 'guaranteed viral' · invent metrics · dm two different soldiers' lists (we dedupe) · be rude when rejected — next month they might buy.\n\n"
"✅ ALWAYS: comment-before-dm · rotate scripts · report honestly · hand off positives FAST (speed closes deals).\n\n"
"⏱ **ROTATION & BAN POLICY (automatic, no exceptions):**\n"
"• You get **25 leads every morning** in your dms, with the script\n"
"• **First 10 dms within 24h** of receiving the batch — miss it and you're **auto-removed from rotation** (Soldier → Recruit, your leads go to someone else)\n"
"• **2 silent days** (no `!summary`) = same removal\n"
"• Fake proof = **permanent ban**\n\n"
"💰 **PAY:** per positive reply handed off + % of campaign margin when it closes. Outcomes only — sending dms alone pays nothing."),
]
for s in SECTIONS:
    post(PLAYBOOK, s)
    time.sleep(0.4)

# ── 4) HQ master note ───────────────────────────────────────────────────────
post(HQ_PLAYBOOK,
"📘 **MASTER PLAYBOOK (founders)**\n\n"
"Soldier-facing playbook is live in **#playbook** (ARMY category, read-only).\n"
"Covers: profile curing, target hunting (IG/LinkedIn/email), DM/LinkedIn/email scripts with limits, handoff SOP, rotation policy.\n\n"
"**Founder SOP when a handoff lands in #handoffs:**\n"
"1. Check the screenshot is a real positive (question about price/call/interested — not just an emoji)\n"
"2. Take over the conversation SAME DAY — speed closes\n"
"3. Log the deal: brand, rate agreed, margin → #leadership\n"
"4. After close: confirm payout % to the soldier in #wins\n\n"
"Full offline doc: clipars-army/outreach_playbook.md")

# pin the rotation policy part (last section) in #playbook
code, msgs = api("GET", f"/channels/{PLAYBOOK}/messages?limit=5")
if code == 200 and msgs:
    target = next((m for m in msgs if m["author"]["id"] == BOT_ID and "ROTATION" in m["content"]), None)
    if target:
        c2, _ = api("PUT", f"/channels/{PLAYBOOK}/pins/{target['id']}")
        print(f"pin rotation policy: {c2}")

# leadership heads-up
post(LEADERSHIP,
"🛠 Ops update:\n• Old bot messages purged across the server (pins kept)\n• New **#playbook** live in ARMY — soldiers can read, can't write\n• HQ master playbook refreshed\n• Rotation enforcement armed: 24h/10-DM rule + 2-silent-day rule will auto-demote once lead batches start flowing")
print("DONE")
