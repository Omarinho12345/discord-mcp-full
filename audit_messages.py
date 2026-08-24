#!/usr/bin/env python3
"""Audit all text channels in Clipars: dump every message incl. embeds (text-only reads miss embeds)."""
import json, os, re, urllib.request

TOKEN = re.search(r"DISCORD_TOKEN=(.+)", open(os.path.join(os.path.dirname(__file__), ".env"), encoding="utf-8").read()).group(1).strip()
BASE = "https://discord.com/api/v10"

CHANNELS = [
    ("1531638476141756476", "welcome"),
    ("1531638472480129115", "rules"),
    ("1531638480818540605", "announcements"),
    ("1533450798137344210", "campaign-alerts"),
    ("1533450762171191387", "wins"),
    ("1533450767237779536", "brand-briefs"),
    ("1533450800439889920", "bug-reports"),
    ("1533450799387119837", "verification-help"),
    ("1531638287587086397", "open-a-ticket"),
    ("1531638309258789088", "faq"),
    ("1531637285307814009", "payout-status"),
    ("1531637300906426430", "invoice-submission"),
    ("1531638434475802785", "campaign-list"),
    ("1531638438250418198", "submit-clips"),
    ("1531638343551422544", "clippers-chat"),
    ("1531638360332832829", "referrals"),
    ("1533450760992587948", "general"),
    ("1533450763580215399", "clip-feedback"),
    ("1533450765060800512", "off-topic"),
    ("1533450766134542487", "brand-lounge"),
    ("1533450794983227397", "staff-chat"),
]

def fetch(url):
    req = urllib.request.Request(url, headers={"Authorization": f"Bot {TOKEN}"})
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read())

for cid, label in CHANNELS:
    try:
        msgs = fetch(f"{BASE}/channels/{cid}/messages?limit=20")
    except Exception as e:
        print(f"\n== {label} [{cid}] ERROR {e}")
        continue
    print(f"\n== {label} [{cid}] — {len(msgs)} messages")
    for m in reversed(msgs):  # oldest first
        author = m["author"]["username"]
        content = (m.get("content") or "").replace("\n", " ")[:90]
        embeds = m.get("embeds") or []
        e_sum = "; ".join(
            f"[{e.get('title','?')[:40]} | {(e.get('description') or '')[:60].replace(chr(10),' ')}]"
            for e in embeds
        )
        pin = " 📌" if m.get("pinned") else ""
        sys = " [SYSTEM]" if m.get("type") not in (0, 19) else ""
        print(f"  {m['id']} {author}{pin}{sys}: {content or '«no text»'} {e_sum}")
