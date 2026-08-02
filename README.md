# Discord MCP Full 🤖💬

A **fully functional** Model Context Protocol (MCP) server that gives AI agents (Claude, GPT, etc.) complete control over Discord servers — channels, messages, roles, moderation, embeds, threads, and more.

Built on [discord.js](https://discord.js.org/) v14 and the [MCP SDK](https://modelcontextprotocol.io).

---

## ✨ Features (30 Tools)

### 🏠 Server Management
| Tool | Description |
|------|-------------|
| `list-servers` | List all servers the bot is in |
| `get-server-info` | Detailed server info (members, channels, roles, features) |

### 📁 Channel Management
| Tool | Description |
|------|-------------|
| `list-channels` | List all channels (text, voice, categories) |
| `get-channel-info` | Detailed info about a specific channel |
| `create-channel` | Create text / voice / category / announcement / forum channels |
| `delete-channel` | Delete any channel |
| `edit-channel` | Rename, set topic, NSFW, slowmode, move to category, etc. |
| `set-channel-permissions` | Set permission overwrites for roles/members |

### 💬 Messaging
| Tool | Description |
|------|-------------|
| `send-message` | Send a text message |
| `send-embed` | Send rich embed messages (title, fields, images, colors) |
| `read-messages` | Read recent messages (up to 100) |
| `delete-message` | Delete a message by ID |
| `pin-message` | Pin a message |
| `unpin-message` | Unpin a message |
| `list-pinned-messages` | List all pinned messages |
| `react-to-message` | Add emoji reactions |

### 🧵 Threads
| Tool | Description |
|------|-------------|
| `create-thread` | Create a thread (standalone or from a message) |
| `list-threads` | List active threads in a channel |

### 🎭 Roles
| Tool | Description |
|------|-------------|
| `list-roles` | List all roles with permissions |
| `create-role` | Create a role (color, hoist, mentionable, permissions) |
| `delete-role` | Delete a role |
| `assign-role` | Assign a role to a member |
| `remove-role` | Remove a role from a member |

### 👥 Members & Moderation
| Tool | Description |
|------|-------------|
| `list-members` | List server members |
| `get-member-info` | Detailed member info (roles, join date, avatar) |
| `set-nickname` | Set or reset a member's nickname |
| `kick-member` | Kick a member |
| `ban-member` | Ban a member (with message deletion) |
| `unban-member` | Unban a user |
| `list-bans` | List all banned users |

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js 18+
- A Discord bot with these **privileged intents** enabled in the [Developer Portal](https://discord.com/developers/applications):
  - ✅ Server Members Intent
  - ✅ Message Content Intent
- Bot permissions: Administrator (or granular: Manage Channels, Manage Roles, Send Messages, Read History, Kick/Ban Members, Manage Messages, Create Threads, etc.)

### 2. Install
```bash
git clone https://github.com/YOUR_USERNAME/discord-mcp-full.git
cd discord-mcp-full
npm install
npm run build
```

### 3. Configure
```bash
cp .env.example .env
# Edit .env and paste your bot token
```

### 4. Run
```bash
npm start
```

---

## 🔌 Use with Claude Desktop

Add to `claude_desktop_config.json`:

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

Restart Claude Desktop. You can now say things like:

- *"Create a text channel called #announcements under the Info category"*
- *"Read the last 20 messages from #general"*
- *"Send an embed to #welcome with a title and description"*
- *"Create a role called Moderator with ManageMessages permission"*
- *"Ban user X for spamming"*
- *"Create a thread from the latest message in #dev"*

---

## 🔌 Use with any MCP client

This server speaks standard MCP over **stdio**, so it works with any MCP-compatible client:

```bash
npx @modelcontextprotocol/inspector node build/index.js
```

---

## 🔒 Security

- **Never** commit your `.env` file or bot token.
- The `.gitignore` is pre-configured to exclude `.env`.
- Use the least-privilege permissions your bot needs.
- All destructive operations (delete, ban, kick) are logged to stderr.

---

## 📁 Project Structure

```
discord-mcp-full/
├── src/
│   └── index.ts        # All MCP tools & Discord logic
├── build/              # Compiled JS (after npm run build)
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
└── README.md
```

---

## 🛠 Development

```bash
npm run dev       # Watch mode
npm run build     # Compile
npm run inspect   # MCP Inspector
```

---

## 📜 License

MIT
