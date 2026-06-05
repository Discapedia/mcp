/**
 * Discapedia MCP server (stdio). Exposes server-owner + advertiser read/write
 * functions as MCP tools, backed by the Discapedia SDK + REST API.
 *
 * Run: DISCAPEDIA_API_KEY=nctk_... tsx mcp/server.ts
 *
 * There is intentionally NO bump or vote tool — bumping and voting are
 * web/Discord-only (cooldowns + anti-abuse), never exposed via the API.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { DiscapediaClient } from "../sdk/index";

const apiKey = process.env.DISCAPEDIA_API_KEY;
if (!apiKey) {
  console.error("DISCAPEDIA_API_KEY is required (create one in your dashboard → API keys).");
  process.exit(1);
}

const dp = new DiscapediaClient({ apiKey, baseUrl: process.env.DISCAPEDIA_BASE_URL });
const server = new McpServer({ name: "discapedia", version: "1.1.0" });

function text(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}
function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return { content: [{ type: "text" as const, text: `Error: ${msg}` }], isError: true };
}
const wrap =
  <A,>(fn: (args: A) => Promise<unknown>) =>
  async (args: A) => {
    try {
      return text(await fn(args));
    } catch (e) {
      return fail(e);
    }
  };

/* ---------------- account ---------------- */
server.tool("whoami", "Get the current account and the API key's scopes.", {}, wrap(() => dp.me()));

/* ---------------- listings (server owner) ---------------- */
server.tool("list_servers", "List the Discord server listings you own on Discapedia.", {}, wrap(() => dp.servers.list()));

server.tool("get_server", "Get one of your listings by id or slug.", { id: z.string() }, wrap(({ id }) => dp.servers.get(id)));

server.tool(
  "create_server",
  "Create a new Discord server listing (AI policy-reviewed before going live).",
  {
    guildId: z.string().describe("Discord guild (server) ID"),
    name: z.string(),
    tagline: z.string().describe("One-line hook"),
    description: z.string().describe("12+ chars"),
    inviteUrl: z.string().describe("https://discord.gg/..."),
    categorySlug: z.string().describe("gaming | anime | social | tech | music | art | education | roleplay | support | marketplace | crypto | bots"),
    tags: z.array(z.string()).max(8),
    language: z.string().optional(),
    nsfw: z.boolean().optional(),
  },
  wrap((a) => dp.servers.create(a))
);

server.tool(
  "update_server",
  "Edit one of your listings (triggers an AI re-scan).",
  {
    id: z.string(),
    name: z.string().optional(),
    tagline: z.string().optional(),
    description: z.string().optional(),
    inviteUrl: z.string().optional(),
    categorySlug: z.string().optional(),
    tags: z.array(z.string()).optional(),
    nsfw: z.boolean().optional(),
  },
  wrap(({ id, ...patch }) => dp.servers.update(id, patch))
);

server.tool("server_analytics", "Views, join clicks, and bumps for one of your listings.", { id: z.string() }, wrap(({ id }) => dp.servers.analytics(id)));
server.tool("server_reviews", "List reviews on one of your listings.", { id: z.string() }, wrap(({ id }) => dp.servers.reviews(id)));
server.tool("respond_to_review", "Post an owner response to a review.", { reviewId: z.string(), response: z.string() }, wrap(({ reviewId, response }) => dp.servers.respondToReview(reviewId, response)));

/* ---------------- bot listings (bot owner) ---------------- */
server.tool("list_bots", "List the Discord bots you own on Discapedia.", {}, wrap(() => dp.bots.list()));
server.tool("get_bot", "Get one of your bot listings by id or slug.", { id: z.string() }, wrap(({ id }) => dp.bots.get(id)));

server.tool(
  "create_bot",
  "List a Discord bot (AI policy-reviewed). The OAuth2 invite is built from the client ID.",
  {
    clientId: z.string().describe("Discord application (client) ID"),
    name: z.string(),
    tagline: z.string().describe("One-line hook"),
    description: z.string().describe("12+ chars"),
    prefix: z.string().optional(),
    library: z.string().optional().describe("discord.js | discord.py | JDA | ..."),
    permissions: z.string().optional().describe("Discord permissions integer, as a string"),
    categorySlug: z.string().describe("moderation | music | economy | leveling | fun | utility | social | ai | anime | logging | dashboard | roleplay"),
    tags: z.array(z.string()).max(8),
    commands: z.array(z.object({ name: z.string(), description: z.string() })).optional(),
    supportUrl: z.string().optional(),
    websiteUrl: z.string().optional(),
    githubUrl: z.string().optional(),
    serverCount: z.number().int().optional(),
    nsfw: z.boolean().optional(),
  },
  wrap((a) => dp.bots.create(a))
);

server.tool(
  "update_bot",
  "Edit one of your bot listings (triggers an AI re-scan).",
  {
    id: z.string(),
    name: z.string().optional(),
    tagline: z.string().optional(),
    description: z.string().optional(),
    prefix: z.string().optional(),
    library: z.string().optional(),
    categorySlug: z.string().optional(),
    tags: z.array(z.string()).optional(),
    serverCount: z.number().int().optional(),
  },
  wrap(({ id, ...patch }) => dp.bots.update(id, patch))
);

server.tool(
  "post_bot_stats",
  "Push your bot's live server/shard count (top.gg-style stats).",
  { id: z.string(), serverCount: z.number().int().min(0), shardCount: z.number().int().min(0).optional() },
  wrap(({ id, ...stats }) => dp.bots.stats(id, stats))
);

/* ---------------- ad campaigns (advertiser) ---------------- */
server.tool("list_campaigns", "List your ad campaigns.", {}, wrap(() => dp.campaigns.list()));
server.tool("get_campaign", "Get one campaign by id.", { id: z.string() }, wrap(({ id }) => dp.campaigns.get(id)));

server.tool(
  "create_campaign",
  "Create an ad campaign (AI policy-reviewed). Sponsored placements are always labeled.",
  {
    name: z.string(),
    serverSlug: z.string().optional().describe("Listing to promote (omit for external URL)"),
    objective: z.enum(["impressions", "clicks", "joins", "growth"]).optional(),
    headline: z.string(),
    body: z.string(),
    cta: z.string().optional(),
    destination: z.string().optional(),
    budgetCents: z.number().int().min(100),
    bidCents: z.number().int().min(1),
    placements: z.array(z.string()).optional().describe("home, search, category, tag, similar, server_sidebar"),
    nsfw: z.boolean().optional(),
  },
  wrap((a) => dp.campaigns.create(a))
);

server.tool(
  "update_campaign",
  "Pause/resume a campaign or change its budget/bid.",
  { id: z.string(), status: z.enum(["active", "paused"]).optional(), budgetCents: z.number().int().optional(), bidCents: z.number().int().optional() },
  wrap(({ id, ...patch }) => dp.campaigns.update(id, patch))
);

server.tool("campaign_analytics", "Impressions, clicks, CTR, and spend for a campaign.", { id: z.string() }, wrap(({ id }) => dp.campaigns.analytics(id)));
server.tool("get_wallet", "Ad wallet balance and recent transactions.", {}, wrap(() => dp.wallet.get()));
server.tool("topup_wallet", "Add ad credit (returns a Stripe checkout URL, or credits in simulated mode).", { amountCents: z.number().int().min(100) }, wrap(({ amountCents }) => dp.wallet.topUp(amountCents)));

/* ---------------- reports + directory ---------------- */
server.tool(
  "create_report",
  "Report a server, review, or ad for a policy violation.",
  { objectType: z.enum(["server", "review", "user", "ad", "invite", "bot", "tag"]), objectId: z.string(), reason: z.string(), details: z.string().optional() },
  wrap((a) => dp.reports.create(a))
);

server.tool(
  "search_directory",
  "Search the public directory of Discord communities.",
  {
    q: z.string().optional(),
    category: z.string().optional(),
    tag: z.string().optional(),
    language: z.string().optional(),
    sort: z.enum(["bumped", "newest", "members", "rating", "trending", "joined"]).optional(),
    nsfw: z.enum(["hide", "show", "only"]).optional(),
    page: z.number().int().optional(),
    perPage: z.number().int().optional(),
  },
  wrap((a) => dp.directory.search(a))
);
server.tool("get_directory_server", "Get a public listing by slug.", { slug: z.string() }, wrap(({ slug }) => dp.directory.getServer(slug)));

server.tool(
  "search_bots",
  "Search the public directory of Discord bots.",
  {
    q: z.string().optional(),
    category: z.string().optional(),
    tag: z.string().optional(),
    library: z.string().optional(),
    sort: z.enum(["bumped", "votes", "trending", "newest", "servers", "rating"]).optional(),
    nsfw: z.enum(["hide", "show", "only"]).optional(),
    limit: z.number().int().optional(),
    offset: z.number().int().optional(),
  },
  wrap((a) => dp.directory.searchBots(a))
);
server.tool("get_directory_bot", "Get a public bot listing by slug.", { slug: z.string() }, wrap(({ slug }) => dp.directory.getBot(slug)));
server.tool("get_meta", "Categories, tags, and languages available in the directory.", {}, wrap(() => dp.directory.meta()));

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("Discapedia MCP server running on stdio");
