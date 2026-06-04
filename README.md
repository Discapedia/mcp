# @discapedia/mcp

MCP server for [Discapedia](https://diswork.15.204.158.166.sslip.io). Lets any MCP
client (Claude Desktop, Claude Code, Cursor, etc.) manage your Discord server
listings and ad campaigns through natural language.

## Install

```bash
git clone https://github.com/Discapedia/mcp.git discapedia-mcp
cd discapedia-mcp && pnpm install
```

## Setup

Create an API key in your dashboard → **API keys**, then add to your MCP client config:

```json
{
  "mcpServers": {
    "discapedia": {
      "command": "tsx",
      "args": ["/path/to/discapedia-mcp/server.ts"],
      "env": {
        "DISCAPEDIA_API_KEY": "nctk_...",
        "DISCAPEDIA_BASE_URL": "https://diswork.15.204.158.166.sslip.io"
      }
    }
  }
}
```

## Tools

**Listings:** `list_servers`, `get_server`, `create_server`, `update_server`,
`server_analytics`, `server_reviews`, `respond_to_review`
**Ads:** `list_campaigns`, `get_campaign`, `create_campaign`, `update_campaign`,
`campaign_analytics`, `get_wallet`, `topup_wallet`
**Other:** `create_report`, `search_directory`, `get_directory_server`, `get_meta`, `whoami`

## No bump

There is **no bump tool**. Bumping is Discord-only with a 2-hour cooldown to keep
ranking fair — use the `/bump` slash command in your server.
