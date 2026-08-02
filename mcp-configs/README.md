# MCP Client Configuration

## Claude Desktop

1. Open Claude Desktop settings
2. Go to **Developer** → **Edit Config**
3. Copy the contents of `claude_desktop_config.json` into your config
4. Replace `/path/to/discord-mcp-full/` with the actual path
5. Replace `YOUR_BOT_TOKEN_HERE` with your bot token
6. Restart Claude Desktop

## Cursor IDE

1. Open Cursor Settings → MCP
2. Add a new server using `cursor_mcp.json` as template
3. Update the path and token

## Generic MCP Client (stdio)

Any MCP-compatible client can connect via stdio:

```bash
DISCORD_TOKEN=your_token node build/index.js
```

The server communicates over stdin/stdout using the MCP protocol.
