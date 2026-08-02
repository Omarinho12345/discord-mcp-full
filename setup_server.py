#!/usr/bin/env python3
"""
Discord Server Setup Script
============================
Run this script to automatically set up a full server structure using your bot.

Usage:
    pip install requests
    python setup_server.py

This will create categories, channels, roles, and send a welcome message.
"""

import requests
import json
import time
import sys

# ─── CONFIGURATION ─────────────────────────────────────────────────────────────
BOT_TOKEN = "MTUzMTI3ODU1MzM1NjcwMTg2Ng.GNWRAG.nLEKl14CYTn7S2e6k2q89ppgvNtjZdtlV89Xy8"
BASE_URL = "https://discord.com/api/v10"
HEADERS = {
    "Authorization": f"Bot {BOT_TOKEN}",
    "Content-Type": "application/json"
}

# Rate limit helper
def api_request(method, endpoint, data=None, params=None):
    """Make a Discord API request with rate limit handling."""
    url = f"{BASE_URL}{endpoint}"
    for attempt in range(3):
        if method == "GET":
            resp = requests.get(url, headers=HEADERS, params=params, timeout=15)
        elif method == "POST":
            resp = requests.post(url, headers=HEADERS, json=data, timeout=15)
        elif method == "PATCH":
            resp = requests.patch(url, headers=HEADERS, json=data, timeout=15)
        elif method == "PUT":
            resp = requests.put(url, headers=HEADERS, json=data, timeout=15)
        elif method == "DELETE":
            resp = requests.delete(url, headers=HEADERS, timeout=15)
        else:
            raise ValueError(f"Unknown method: {method}")

        if resp.status_code == 429:
            retry_after = resp.json().get("retry_after", 1)
            print(f"  ⏳ Rate limited, waiting {retry_after}s...")
            time.sleep(retry_after)
            continue
        
        if resp.status_code >= 400:
            print(f"  ❌ Error {resp.status_code}: {resp.text[:200]}")
            return None
        
        if resp.status_code == 204:
            return {}
        return resp.json()
    
    print("  ❌ Max retries exceeded")
    return None


# ─── STEP 1: Verify bot & find server ─────────────────────────────────────────
def get_bot_info():
    print("\n🤖 Checking bot connection...")
    data = api_request("GET", "/users/@me")
    if data:
        print(f"  ✅ Logged in as: {data['username']}#{data.get('discriminator', '0')} (ID: {data['id']})")
    return data

def get_guilds():
    print("\n📋 Fetching servers...")
    data = api_request("GET", "/users/@me/guilds")
    if data:
        for g in data:
            owner_badge = " 👑" if g.get("owner") else ""
            print(f"  • {g['name']} (ID: {g['id']}){owner_badge}")
    return data or []


# ─── STEP 2: Create categories ────────────────────────────────────────────────
def create_category(guild_id, name, position=0):
    print(f"  📁 Creating category: {name}")
    data = api_request("POST", f"/guilds/{guild_id}/channels", {
        "name": name,
        "type": 4,  # GUILD_CATEGORY
        "position": position
    })
    if data:
        print(f"     ✅ Created (ID: {data['id']})")
        return data["id"]
    return None


# ─── STEP 3: Create channels ──────────────────────────────────────────────────
def create_text_channel(guild_id, name, category_id=None, topic=None, position=0):
    print(f"  💬 Creating text channel: #{name}")
    payload = {
        "name": name,
        "type": 0,  # GUILD_TEXT
        "position": position
    }
    if category_id:
        payload["parent_id"] = category_id
    if topic:
        payload["topic"] = topic
    data = api_request("POST", f"/guilds/{guild_id}/channels", payload)
    if data:
        print(f"     ✅ Created (ID: {data['id']})")
        return data["id"]
    return None

def create_voice_channel(guild_id, name, category_id=None, bitrate=64000, user_limit=0, position=0):
    print(f"  🔊 Creating voice channel: {name}")
    payload = {
        "name": name,
        "type": 2,  # GUILD_VOICE
        "bitrate": bitrate,
        "user_limit": user_limit,
        "position": position
    }
    if category_id:
        payload["parent_id"] = category_id
    data = api_request("POST", f"/guilds/{guild_id}/channels", payload)
    if data:
        print(f"     ✅ Created (ID: {data['id']})")
        return data["id"]
    return None


# ─── STEP 4: Create roles ─────────────────────────────────────────────────────
def create_role(guild_id, name, color=0, hoist=False, mentionable=False, permissions="0"):
    print(f"  🎭 Creating role: @{name}")
    data = api_request("POST", f"/guilds/{guild_id}/roles", {
        "name": name,
        "color": color,
        "hoist": hoist,
        "mentionable": mentionable,
        "permissions": permissions
    })
    if data:
        print(f"     ✅ Created (ID: {data['id']})")
        return data["id"]
    return None


# ─── STEP 5: Send welcome message ─────────────────────────────────────────────
def send_message(channel_id, content=None, embed=None):
    payload = {}
    if content:
        payload["content"] = content
    if embed:
        payload["embeds"] = [embed]
    data = api_request("POST", f"/channels/{channel_id}/messages", payload)
    if data:
        print(f"  ✅ Message sent (ID: {data['id']})")
        return data["id"]
    return None


# ─── MAIN SETUP ────────────────────────────────────────────────────────────────
def setup_server(guild_id):
    print(f"\n{'='*60}")
    print(f"🚀 SETTING UP SERVER (ID: {guild_id})")
    print(f"{'='*60}")

    # ── Categories ──
    print("\n📁 Creating categories...")
    cat_info = create_category(guild_id, "📋 INFORMATION", 0)
    cat_general = create_category(guild_id, "💬 GENERAL", 1)
    cat_dev = create_category(guild_id, "💻 DEVELOPMENT", 2)
    cat_voice = create_category(guild_id, "🔊 VOICE CHANNELS", 3)
    cat_staff = create_category(guild_id, "🛡️ STAFF ONLY", 4)
    cat_ai = create_category(guild_id, "🤖 AI ZONE", 5)
    time.sleep(0.5)

    # ── Information channels ──
    print("\n💬 Creating information channels...")
    ch_welcome = create_text_channel(guild_id, "welcome", cat_info, "Welcome to the server! Read the rules.", 0)
    ch_rules = create_text_channel(guild_id, "rules", cat_info, "Server rules and guidelines", 1)
    ch_announcements = create_text_channel(guild_id, "announcements", cat_info, "Important announcements", 2)
    ch_roles = create_text_channel(guild_id, "get-roles", cat_info, "React to get roles", 3)
    time.sleep(0.5)

    # ── General channels ──
    print("\n💬 Creating general channels...")
    ch_general = create_text_channel(guild_id, "general", cat_general, "General chat for everyone", 0)
    ch_offtopic = create_text_channel(guild_id, "off-topic", cat_general, "Anything goes!", 1)
    ch_media = create_text_channel(guild_id, "media", cat_general, "Share images, videos, memes", 2)
    ch_memes = create_text_channel(guild_id, "memes", cat_general, "Dank memes only", 3)
    time.sleep(0.5)

    # ── Development channels ──
    print("\n💬 Creating development channels...")
    ch_dev_general = create_text_channel(guild_id, "dev-chat", cat_dev, "Development discussion", 0)
    ch_help = create_text_channel(guild_id, "help", cat_dev, "Ask for help here", 1)
    ch_showcase = create_text_channel(guild_id, "showcase", cat_dev, "Show off your projects", 2)
    ch_resources = create_text_channel(guild_id, "resources", cat_dev, "Useful links and resources", 3)
    ch_bugs = create_text_channel(guild_id, "bug-reports", cat_dev, "Report bugs here", 4)
    time.sleep(0.5)

    # ── AI Zone channels ──
    print("\n💬 Creating AI zone channels...")
    ch_ai_chat = create_text_channel(guild_id, "ai-chat", cat_ai, "Chat with AI agents", 0)
    ch_ai_commands = create_text_channel(guild_id, "ai-commands", cat_ai, "AI bot commands", 1)
    ch_ai_logs = create_text_channel(guild_id, "ai-logs", cat_ai, "AI activity logs", 2)
    time.sleep(0.5)

    # ── Voice channels ──
    print("\n🔊 Creating voice channels...")
    create_voice_channel(guild_id, "General Voice", cat_voice, 64000, 0, 0)
    create_voice_channel(guild_id, "Gaming", cat_voice, 64000, 10, 1)
    create_voice_channel(guild_id, "Music", cat_voice, 96000, 0, 2)
    create_voice_channel(guild_id, "AFK", cat_voice, 64000, 0, 3)
    time.sleep(0.5)

    # ── Staff channels ──
    print("\n💬 Creating staff channels...")
    ch_staff_chat = create_text_channel(guild_id, "staff-chat", cat_staff, "Staff discussion only", 0)
    ch_staff_logs = create_text_channel(guild_id, "mod-logs", cat_staff, "Moderation action logs", 1)
    ch_staff_commands = create_text_channel(guild_id, "bot-commands", cat_staff, "Bot management commands", 2)
    time.sleep(0.5)

    # ── Roles ──
    print("\n🎭 Creating roles...")
    role_admin = create_role(guild_id, "Admin", 0xE74C3C, True, False, "8")  # Administrator
    role_mod = create_role(guild_id, "Moderator", 0x3498DB, True, False, "268435456")  # Manage Messages etc
    role_dev = create_role(guild_id, "Developer", 0x2ECC71, True, True, "0")
    role_member = create_role(guild_id, "Member", 0x95A5A6, False, False, "0")
    role_bot = create_role(guild_id, "Bot", 0x9B59B6, True, False, "0")
    role_ai = create_role(guild_id, "AI Agent", 0xF39C12, True, True, "0")
    time.sleep(0.5)

    # ── Welcome message ──
    if ch_welcome:
        print("\n📨 Sending welcome message...")
        send_message(ch_welcome, embed={
            "title": "🎉 Welcome to the Server!",
            "description": "Hey there! Welcome to our community.\n\n"
                          "📋 **Getting Started:**\n"
                          "• Read the rules in <#rules>\n"
                          "• Grab your roles in <#get-roles>\n"
                          "• Say hi in <#general>\n\n"
                          "💻 **For Developers:**\n"
                          "• Chat in <#dev-chat>\n"
                          "• Get help in <#help>\n"
                          "• Show off in <#showcase>\n\n"
                          "🤖 **AI Zone:**\n"
                          "• Interact with AI in <#ai-chat>\n\n"
                          "Enjoy your stay! 🚀",
            "color": 0x5865F2,
            "footer": {"text": "Powered by Discord MCP Bot"},
            "timestamp": "2026-08-02T00:00:00.000Z"
        })

    # ── Rules message ──
    if ch_rules:
        print("📨 Sending rules message...")
        send_message(ch_rules, embed={
            "title": "📜 Server Rules",
            "description": "**1.** Be respectful to all members\n"
                          "**2.** No spam or self-promotion\n"
                          "**3.** No NSFW content outside designated channels\n"
                          "**4.** No harassment or hate speech\n"
                          "**5.** Keep discussions on-topic\n"
                          "**6.** No sharing of private information\n"
                          "**7.** Follow Discord's Terms of Service\n"
                          "**8.** Listen to staff members\n\n"
                          "⚠️ Breaking rules may result in warnings, mutes, kicks, or bans.",
            "color": 0xE74C3C,
            "footer": {"text": "Last updated: August 2026"}
        })

    print(f"\n{'='*60}")
    print("✅ SERVER SETUP COMPLETE!")
    print(f"{'='*60}")
    print(f"\n📊 Summary:")
    print(f"  • 6 categories created")
    print(f"  • 18 text channels created")
    print(f"  • 4 voice channels created")
    print(f"  • 6 roles created")
    print(f"  • Welcome & rules messages sent")
    print(f"\n🎉 Your server is ready!")


# ─── ENTRY POINT ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("╔══════════════════════════════════════════╗")
    print("║   🤖 Discord Server Setup Bot v2.0     ║")
    print("╚══════════════════════════════════════════╝")

    bot = get_bot_info()
    if not bot:
        print("\n❌ Failed to connect. Check your bot token.")
        sys.exit(1)

    guilds = get_guilds()
    if not guilds:
        print("\n❌ Bot is not in any servers! Invite it first.")
        sys.exit(1)

    # Pick server
    if len(guilds) == 1:
        guild_id = guilds[0]["id"]
        print(f"\n🎯 Auto-selected: {guilds[0]['name']}")
    else:
        print("\n📋 Select a server:")
        for i, g in enumerate(guilds):
            print(f"  [{i}] {g['name']} (ID: {g['id']})")
        try:
            choice = int(input("\nEnter number: "))
            guild_id = guilds[choice]["id"]
        except (ValueError, IndexError):
            print("❌ Invalid selection")
            sys.exit(1)

    confirm = input(f"\n⚠️  This will create channels & roles in '{guilds[0]['name']}'. Continue? (y/n): ")
    if confirm.lower() != 'y':
        print("Cancelled.")
        sys.exit(0)

    setup_server(guild_id)
