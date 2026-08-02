# 🤖 Discord MCP Full — AI-Powered Discord Server Management

A **fully functional** MCP (Model Context Protocol) server that gives AI agents complete control over Discord servers. Create channels, send messages, manage roles, moderate members — all through natural language.

## ✨ Features (30 Tools)

| Category | Tools |
|----------|-------|
| **Server** | `list-servers`, `get-server-info` |
| **Channels** | `list-channels`, `get-channel-info`, `create-channel`, `delete-channel`, `edit-channel`, `set-channel-permissions` |
| **Messages** | `send-message`, `send-embed`, `read-messages`, `delete-message`, `pin-message`, `unpin-message`, `list-pinned-messages`, `react-to-message` |
| **Threads** | `create-thread`, `list-threads` |
| **Roles** | `list-roles`, `create-role`, `delete-role`, `assign-role`, `remove-role` |
| **Moderation** | `list-members`, `get-member-info`, `set-nickname`, `kick-member`, `ban-member`, `unban-member`, `list-bans` |

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- A Discord bot with proper permissions ([invite link](https://discord.com/api/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=8&scope=bot))

### Installation

```bash
git clone https://github.com/Omarinho12345/discord-mcp-full.git
cd discord-mcp-full
npm install
npm run build
```

### Configure

```bash
cp .env.example .env
# Edit .env and add your bot token
```

### Run

```bash
npm start
```

## 🏗️ Auto Server Setup

Want to set up a full server structure instantly? Use the Python setup script:

```bash
pip install requests
python setup_server.py
```

This creates:
- 6 categories (Information, General, Development, Voice, Staff, AI Zone)
- 18 text channels with topics
- 4 voice channels
- 6 roles (Admin, Moderator, Developer, Member, Bot, AI Agent)
- Welcome & rules embed messages

## 🔌 Connect to AI Clients

### Claude Desktop

Add to `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "discord": {
      "command": "node",
      "args": ["/path/to/discord-mcp-full/build/index.js"],
      "env": {
        "DISCORD_TOKEN": "your_token"
      }
    }
  }
}
```

### Cursor / Other MCP Clients

See `mcp-configs/` directory for templates.

## 🐳 Docker

```bash
docker compose run --rm discord-mcp
```

## 🔐 Security

- **NEVER** commit your `.env` file (it's in `.gitignore`)
- Use environment variables for tokens
- Give your bot only the permissions it needs
- Keep your bot token private — reset it if exposed

## 📋 Bot Permissions Needed

For full functionality, your bot needs:
- Manage Channels
- Manage Roles
- Manage Messages
- Send Messages
- Read Message History
- Kick Members
- Ban Members
- Manage Threads
- Add Reactions
- Embed Links
- Pin Messages

Or simply use **Administrator** permission for development.

## 🛠️ Development

```bash
npm run dev      # Watch mode
npm run build    # Compile TypeScript
npm run inspect  # MCP Inspector (debugging)
```

## 📁 Project Structure

```
.
├── src/
│   └── index.ts          # MCP server (30 tools)
├── mcp-configs/          # Client configuration templates
├── setup_server.py       # Auto server setup script
├── Dockerfile            # Container support
├── docker-compose.yml
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

## 📄 License

MIT
