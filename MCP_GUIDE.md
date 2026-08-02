# Discord MCP Server — Complete AI Agent Guide

> **Repo:** `github.com/Omarinho12345/discord-mcp-full` (private)
> **Version:** 2.1.0
> **Protocol:** Model Context Protocol (MCP) over stdio
> **Runtime:** Node.js 18+ / TypeScript
> **Discord library:** discord.js v14

---

## 1. What This Is

This repository is a **fully functional MCP (Model Context Protocol) server** that gives any AI agent (Claude Desktop, Cursor, Windsurf, Cline, Continue, etc.) **complete control over a Discord server** through 30 tools.

The AI agent connects to this MCP server via **stdio** (standard input/output). Once connected, the agent can call any of the 30 tools to manage channels, send messages, moderate users, manage roles, create threads, send rich embeds, and more — all through natural language.

**Architecture:**

```
AI Agent (Claude, Cursor, etc.)
    │
    │  MCP protocol (JSON-RPC over stdio)
    ▼
discord-mcp-full (this repo)
    │
    │  discord.js v14 (WebSocket gateway)
    ▼
Discord API
    │
    ▼
Your Discord Server
```

---

## 2. Installation & Build

### Prerequisites
- Node.js 18 or higher
- npm or yarn
- A Discord bot token (from https://discord.com/developers/applications)

### Steps

```bash
# 1. Clone the repo
git clone https://github.com/Omarinho12345/discord-mcp-full.git
cd discord-mcp-full

# 2. Install dependencies
npm install

# 3. Build TypeScript → JavaScript
npm run build
# Output goes to build/index.js

# 4. Create your .env file
cp .env.example .env
# Edit .env and set: DISCORD_TOKEN=your_bot_token_here

# 5. Test it
npm start
# You should see:
#   ✅ Discord bot logged in as YourBot#0000
#   🚀 Discord MCP Server running on stdio
```

### Docker (alternative)

```bash
docker compose up -d
# Set DISCORD_TOKEN in docker-compose.yml or via environment
```

---

## 3. Configuration

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DISCORD_TOKEN` | ✅ Yes | Your Discord bot token |

The `.env` file is gitignored. **Never commit your token.**

### Discord Bot Requirements

Your bot needs these **Privileged Gateway Intents** enabled in the Discord Developer Portal:

- ✅ **Server Members Intent** (for member management tools)
- ✅ **Message Content Intent** (for reading messages)
- ✅ **Presence Intent** (optional)

Your bot needs these **permissions** (invite URL scope: `bot`):

- Administrator (simplest), OR individually:
  - Manage Channels
  - Manage Roles
  - Manage Messages
  - Send Messages
  - Read Message History
  - Kick Members
  - Ban Members
  - Manage Threads
  - Embed Links
  - Add Reactions
  - Manage Nicknames

**Invite URL template:**
```
https://discord.com/oauth2/authorize?client_id=YOUR_APP_ID&permissions=8&scope=bot
```
(`permissions=8` = Administrator)

---

## 4. Connecting to an AI Client

### Claude Desktop

Edit `claude_desktop_config.json`:
- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "discord": {
      "command": "node",
      "args": ["/absolute/path/to/discord-mcp-full/build/index.js"],
      "env": {
        "DISCORD_TOKEN": "your_bot_token_here"
      }
    }
  }
}
```

### Cursor / Windsurf / Cline

In your MCP settings, add:

```json
{
  "discord": {
    "command": "node",
    "args": ["/absolute/path/to/discord-mcp-full/build/index.js"],
    "env": {
      "DISCORD_TOKEN": "your_bot_token_here"
    }
  }
}
```

### Testing with MCP Inspector

```bash
npm run inspect
# Opens a browser UI to test all 30 tools interactively
```

---

## 5. Complete Tool Reference (30 Tools)

Every tool accepts an optional `server` parameter (server name or ID). If the bot is in only one server, it auto-selects it. If in multiple, you must specify.

Channels and members can be referenced by **name** or **ID**. Names are case-insensitive. The `#` prefix on channel names is optional.

---

### 5.1 Server Tools

#### `list-servers`
List all Discord servers the bot is in.

| Parameter | Type | Required | Description |
|---|---|---|---|
| *(none)* | | | |

**Returns:** JSON array of `{ name, id, memberCount, owner, createdAt }`

**Example call:**
```json
{ "name": "list-servers", "arguments": {} }
```

---

#### `get-server-info`
Get detailed info about a specific server.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |

**Returns:** JSON with `{ name, id, ownerId, memberCount, channelCount, roleCount, emojiCount, createdAt, verificationLevel, description, features }`

---

### 5.2 Channel Tools

#### `list-channels`
List all channels in a server.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |

**Returns:** JSON array of `{ name, id, type, parentId, position }`

---

#### `get-channel-info`
Get detailed info about a channel.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |

**Returns:** JSON with name, id, type, topic, nsfw, slowmode (text) or bitrate, userLimit (voice).

---

#### `create-channel`
Create a new channel.

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `server` | string | No | auto | Server name or ID |
| `name` | string | ✅ Yes | — | Channel name (no # prefix) |
| `type` | enum | No | `"text"` | `"text"`, `"voice"`, `"category"`, `"announcement"`, `"forum"` |
| `topic` | string | No | — | Channel topic (text/announcement only) |
| `category` | string | No | — | Parent category name or ID |
| `nsfw` | boolean | No | `false` | Mark as NSFW |
| `slowmode` | number | No | — | Slowmode in seconds |
| `bitrate` | number | No | — | Voice bitrate (voice only) |
| `user_limit` | number | No | — | Max users (voice only, 0 = unlimited) |

**Example — create a text channel under a category:**
```json
{
  "name": "create-channel",
  "arguments": {
    "name": "project-updates",
    "type": "text",
    "topic": "Automated project status updates",
    "category": "💻 DEVELOPMENT"
  }
}
```

**Example — create a voice channel:**
```json
{
  "name": "create-channel",
  "arguments": {
    "name": "Meeting Room",
    "type": "voice",
    "category": "🔊 VOICE CHANNELS",
    "bitrate": 96000,
    "user_limit": 20
  }
}
```

**Example — create a category:**
```json
{
  "name": "create-channel",
  "arguments": {
    "name": "🎮 GAMING",
    "type": "category"
  }
}
```

---

#### `delete-channel`
Delete a channel permanently.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |
| `reason` | string | No | Audit log reason |

---

#### `edit-channel`
Modify a channel's properties.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID to edit |
| `name` | string | No | New name |
| `topic` | string | No | New topic |
| `nsfw` | boolean | No | Toggle NSFW |
| `slowmode` | number | No | New slowmode (seconds) |
| `category` | string | No | Move to a different category |
| `position` | number | No | New sort position |
| `bitrate` | number | No | New bitrate (voice) |
| `user_limit` | number | No | New user limit (voice) |

**Example — rename and set topic:**
```json
{
  "name": "edit-channel",
  "arguments": {
    "channel": "general",
    "name": "main-chat",
    "topic": "The main hangout spot"
  }
}
```

---

#### `set-channel-permissions`
Set permission overwrites for a role or member on a specific channel.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |
| `role_or_member` | string | ✅ Yes | Role name/ID or member name/ID |
| `allow` | string[] | No | Permissions to allow |
| `deny` | string[] | No | Permissions to deny |

**Permission names** (use these exact strings):
`Administrator`, `ManageGuild`, `ManageRoles`, `ManageChannels`, `KickMembers`, `BanMembers`, `CreateInstantInvite`, `ChangeNickname`, `ManageNicknames`, `ManageEmojisAndStickers`, `ManageWebhooks`, `ViewAuditLog`, `ViewChannel`, `SendMessages`, `SendMessagesInThreads`, `CreatePublicThreads`, `CreatePrivateThreads`, `EmbedLinks`, `AttachFiles`, `ReadMessageHistory`, `MentionEveryone`, `UseExternalEmojis`, `AddReactions`, `UseApplicationCommands`, `Connect`, `Speak`, `MuteMembers`, `DeafenMembers`, `MoveMembers`, `UseVAD`, `ManageMessages`, `ManageThreads`, `ModerateMembers`

**Example — make a channel read-only for @everyone:**
```json
{
  "name": "set-channel-permissions",
  "arguments": {
    "channel": "announcements",
    "role_or_member": "@everyone",
    "deny": ["SendMessages"]
  }
}
```

---

### 5.3 Message Tools

#### `send-message`
Send a plain text message.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |
| `message` | string | ✅ Yes | Message content (supports Discord markdown) |

**Returns:** Confirmation with the message ID.

---

#### `send-embed`
Send a rich embed message.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |
| `title` | string | No | Embed title |
| `description` | string | No | Embed body text |
| `color` | string | No | Hex color e.g. `"#5865F2"` |
| `fields` | array | No | `[{ "name": "...", "value": "...", "inline": true }]` |
| `footer` | string | No | Footer text |
| `thumbnail` | string | No | Thumbnail image URL |
| `image` | string | No | Large image URL |
| `author` | string | No | Author name |

**Example:**
```json
{
  "name": "send-embed",
  "arguments": {
    "channel": "announcements",
    "title": "🚀 v2.0 Released!",
    "description": "We just shipped a massive update.",
    "color": "#2ECC71",
    "fields": [
      { "name": "New Features", "value": "Threads, Embeds, Moderation", "inline": true },
      { "name": "Bug Fixes", "value": "12 bugs squashed", "inline": true }
    ],
    "footer": "Changelog: link-here"
  }
}
```

---

#### `read-messages`
Read recent messages from a channel.

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `server` | string | No | auto | Server name or ID |
| `channel` | string | ✅ Yes | — | Channel name or ID |
| `limit` | number | No | `50` | Number of messages (1–100) |

**Returns:** JSON array of `{ id, author, content, timestamp, pinned, reactions }` sorted oldest → newest.

---

#### `delete-message`
Delete a specific message by ID.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |
| `message_id` | string | ✅ Yes | The message ID to delete |

---

#### `pin-message`
Pin a message in a channel.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |
| `message_id` | string | ✅ Yes | Message ID to pin |

---

#### `unpin-message`
Unpin a message.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |
| `message_id` | string | ✅ Yes | Message ID to unpin |

---

#### `list-pinned-messages`
List all pinned messages in a channel.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |

**Returns:** JSON array of `{ id, author, content, timestamp }`

---

#### `react-to-message`
Add an emoji reaction to a message.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |
| `message_id` | string | ✅ Yes | Message ID |
| `emoji` | string | ✅ Yes | Emoji (unicode `"👍"` or custom `"name:id"`) |

---

### 5.4 Thread Tools

#### `create-thread`
Create a thread, either standalone or attached to a message.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Parent channel name or ID |
| `name` | string | ✅ Yes | Thread name |
| `message_id` | string | No | If provided, thread is created from this message |
| `auto_archive_duration` | enum | No | `"60"`, `"1440"`, `"4320"`, `"10080"` (minutes) |

---

#### `list-threads`
List active threads in a channel.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `channel` | string | ✅ Yes | Channel name or ID |

**Returns:** JSON array of `{ name, id, archived, createdAt, messageCount }`

---

### 5.5 Role Tools

#### `list-roles`
List all roles in a server.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |

**Returns:** JSON array of `{ name, id, color, hoist, mentionable, position, permissions }`

---

#### `create-role`
Create a new role.

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `server` | string | No | auto | Server name or ID |
| `name` | string | ✅ Yes | — | Role name |
| `color` | string | No | — | Hex color e.g. `"#E74C3C"` |
| `hoist` | boolean | No | `false` | Display separately in member list |
| `mentionable` | boolean | No | `false` | Allow @mention |
| `permissions` | string[] | No | — | Permission names (same list as set-channel-permissions) |

**Example:**
```json
{
  "name": "create-role",
  "arguments": {
    "name": "Senior Dev",
    "color": "#2ECC71",
    "hoist": true,
    "mentionable": true,
    "permissions": ["SendMessages", "EmbedLinks", "AttachFiles"]
  }
}
```

---

#### `delete-role`
Delete a role.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `role` | string | ✅ Yes | Role name or ID |

---

#### `assign-role`
Give a role to a member.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `member` | string | ✅ Yes | Member username, tag, or ID |
| `role` | string | ✅ Yes | Role name or ID |

---

#### `remove-role`
Remove a role from a member.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `member` | string | ✅ Yes | Member username, tag, or ID |
| `role` | string | ✅ Yes | Role name or ID |

---

### 5.6 Member & Moderation Tools

#### `list-members`
List server members.

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `server` | string | No | auto | Server name or ID |
| `limit` | number | No | `100` | Max members to return (1–1000) |

**Returns:** JSON array of `{ username, id, nickname, roles, joinedAt }`

---

#### `get-member-info`
Get detailed info about a specific member.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `member` | string | ✅ Yes | Member username, tag, or ID |

**Returns:** JSON with `{ username, id, nickname, roles, joinedAt, createdAt, bot, avatar }`

---

#### `set-nickname`
Set or reset a member's server nickname.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `member` | string | ✅ Yes | Member username, tag, or ID |
| `nickname` | string | ✅ Yes | New nickname (empty string resets) |

---

#### `kick-member`
Kick a member from the server.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `member` | string | ✅ Yes | Member username, tag, or ID |
| `reason` | string | No | Audit log reason |

---

#### `ban-member`
Ban a member from the server.

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `server` | string | No | auto | Server name or ID |
| `member` | string | ✅ Yes | — | Member username, tag, or ID |
| `reason` | string | No | — | Audit log reason |
| `delete_message_days` | number | No | `0` | Delete messages from last N days (0–7) |

---

#### `unban-member`
Unban a previously banned user.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |
| `user_id` | string | ✅ Yes | The user's Discord ID |

---

#### `list-bans`
List all banned users.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `server` | string | No | Server name or ID |

**Returns:** JSON array of `{ user, id, reason }`

---

## 6. Quick-Start Setup Script

The repo includes `setup_server.py` — a standalone Python script that sets up a full server structure in one run. It uses the Discord REST API directly (no MCP needed).

```bash
pip install requests
python setup_server.py
```

**What it creates:**

| Type | Items |
|---|---|
| **Categories (6)** | 📋 INFORMATION, 💬 GENERAL, 💻 DEVELOPMENT, 🔊 VOICE CHANNELS, 🛡️ STAFF ONLY, 🤖 AI ZONE |
| **Text Channels (18)** | #welcome, #rules, #announcements, #get-roles, #general, #off-topic, #media, #memes, #dev-chat, #help, #showcase, #resources, #bug-reports, #ai-chat, #ai-commands, #ai-logs, #staff-chat, #mod-logs, #bot-commands |
| **Voice Channels (4)** | General Voice, Gaming, Music, AFK |
| **Roles (6)** | Admin, Moderator, Developer, Member, Bot, AI Agent |
| **Messages** | Welcome embed in #welcome, Rules embed in #rules |

⚠️ **Note:** The script currently has a hardcoded token. Replace the `BOT_TOKEN` variable at the top of `setup_server.py` with your own, or better yet, read it from an environment variable.

---

## 7. Common Workflows (Recipes for AI Agents)

### Build a server from scratch
```
1. list-servers → find your server
2. create-channel (type: "category") → create categories
3. create-channel (type: "text", category: "...") → create text channels under categories
4. create-channel (type: "voice", category: "...") → create voice channels
5. create-role → create roles
6. set-channel-permissions → lock down staff channels
7. send-embed → send welcome message
```

### Daily moderation check
```
1. list-members → see who's online
2. read-messages (channel: "general", limit: 100) → scan for issues
3. delete-message → remove rule-breaking messages
4. kick-member / ban-member → take action if needed
5. send-message (channel: "mod-logs") → log the action
```

### Post an announcement
```
1. send-embed (channel: "announcements", title: "...", description: "...", color: "#5865F2")
2. pin-message → pin it
3. react-to-message → add a 🎉 reaction
```

### Create a project workspace
```
1. create-channel (type: "category", name: "📁 Project X")
2. create-channel (name: "project-x-chat", category: "📁 Project X")
3. create-channel (name: "project-x-files", category: "📁 Project X")
4. create-channel (name: "Project X Voice", type: "voice", category: "📁 Project X")
5. create-role (name: "Project X Team")
6. set-channel-permissions → restrict to the role
7. assign-role → add members to the role
```

### Clean up old channels
```
1. list-channels → see everything
2. get-channel-info → check each channel's details
3. delete-channel (reason: "Cleanup - no longer needed") → remove
```

---

## 8. File Structure

```
discord-mcp-full/
├── src/
│   └── index.ts          # Main MCP server (30 tools, ~700 lines)
├── build/                 # Compiled JS output (after npm run build)
│   └── index.js
├── mcp-configs/           # Ready-made client configs
├── setup_server.py        # One-click server setup script (Python)
├── package.json           # Dependencies & scripts
├── tsconfig.json          # TypeScript config
├── Dockerfile             # Container build
├── docker-compose.yml     # Container orchestration
├── .env.example           # Token template
├── .gitignore             # Protects .env
├── README.md              # Project readme
└── MCP_GUIDE.md           # ← This file
```

---

## 9. Troubleshooting

| Problem | Solution |
|---|---|
| `DISCORD_TOKEN environment variable is not set` | Create `.env` with `DISCORD_TOKEN=...` or pass via MCP config `env` |
| `Used disallowed intents` | Enable **Message Content Intent** and **Server Members Intent** in Discord Developer Portal → Bot → Privileged Gateway Intents |
| `Missing Permissions` | Re-invite the bot with `permissions=8` (Administrator) |
| `Unknown tool: xyz` | Check the tool name matches exactly (kebab-case, e.g. `send-message` not `sendMessage`) |
| Bot is in multiple servers | Pass the `server` parameter with the server name or ID |
| Channel not found | Use `list-channels` first to see exact names, or use the channel ID |
| Rate limited | The MCP server handles this internally; the setup script retries automatically |
| Build errors | Run `npm install` again, ensure Node.js ≥ 18, delete `build/` and re-run `npm run build` |

---

## 10. Security Notes

- **Never commit `.env`** — it's gitignored, but double-check before pushing.
- **Bot tokens are secrets.** If exposed, reset immediately at https://discord.com/developers/applications → your app → Bot → Reset Token.
- The MCP server runs locally over stdio — it does **not** open any network ports.
- The `setup_server.py` script should read the token from an env var, not hardcoded.

---

## 11. npm Scripts Reference

| Command | What it does |
|---|---|
| `npm run build` | Compile TypeScript → `build/index.js` |
| `npm start` | Run the MCP server |
| `npm run dev` | Watch mode — auto-recompile on changes |
| `npm run setup` | Run `setup_server.py` (requires Python + requests) |
| `npm run inspect` | Open MCP Inspector in browser for testing |

---

*This guide was generated for AI agent consumption. All 30 tools are fully implemented and functional in `src/index.ts`.*
