import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import dotenv from "dotenv";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  Client,
  GatewayIntentBits,
  TextChannel,
  VoiceChannel,
  CategoryChannel,
  GuildChannel,
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  Guild,
  GuildMember,
  Role,
  ThreadChannel,
  NewsChannel,
} from "discord.js";
import { z } from "zod";
import {
  ARMY_GUILD, HANDOFFS_CH, WINS_CH, LEADERSHIP_CH,
  recordPositive as recPos, markHandedOff, recordSummary as recSum,
  setReady, rosterActive, getRosterEntry, addStrike, resetStrikes,
  takeLeads, reassignLeads, staleBatches, activeSince, markBatchWorked,
} from "./army_ops.mjs";
import * as fs2 from "node:fs";

// ─── Load environment variables ───────────────────────────────────────────────
dotenv.config();

// ─── Discord client setup ─────────────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
  ],
});

// ─── Helper: find guild by name or ID ─────────────────────────────────────────
async function findGuild(guildIdentifier?: string): Promise<Guild> {
  if (!guildIdentifier) {
    if (client.guilds.cache.size === 1) {
      return client.guilds.cache.first()!;
    }
    const guildList = Array.from(client.guilds.cache.values())
      .map((g) => `"${g.name}" (ID: ${g.id})`)
      .join(", ");
    throw new Error(
      `Bot is in multiple servers. Please specify server name or ID. Available: ${guildList}`
    );
  }
  try {
    const guild = await client.guilds.fetch(guildIdentifier);
    if (guild) return guild;
  } catch {
    // fall through to name search
  }
  const guilds = client.guilds.cache.filter(
    (g) => g.name.toLowerCase() === guildIdentifier.toLowerCase()
  );
  if (guilds.size === 0) {
    const available = Array.from(client.guilds.cache.values())
      .map((g) => `"${g.name}" (ID: ${g.id})`)
      .join(", ");
    throw new Error(`Server "${guildIdentifier}" not found. Available: ${available}`);
  }
  if (guilds.size > 1) {
    const list = guilds.map((g) => `${g.name} (ID: ${g.id})`).join(", ");
    throw new Error(`Multiple servers match "${guildIdentifier}": ${list}. Use the ID.`);
  }
  return guilds.first()!;
}

// ─── Helper: find text-based channel ──────────────────────────────────────────
async function findChannel(
  channelIdentifier: string,
  guildIdentifier?: string
): Promise<TextChannel | NewsChannel | ThreadChannel> {
  const guild = await findGuild(guildIdentifier);
  try {
    const channel = await client.channels.fetch(channelIdentifier);
    if (
      (channel instanceof TextChannel ||
        channel instanceof NewsChannel ||
        channel instanceof ThreadChannel) &&
      channel.guild.id === guild.id
    ) {
      return channel;
    }
  } catch {
    // fall through
  }
  const cleanName = channelIdentifier.toLowerCase().replace(/^#/, "");
  const channels = guild.channels.cache.filter(
    (ch): ch is TextChannel | NewsChannel =>
      (ch instanceof TextChannel || ch instanceof NewsChannel) &&
      ch.name.toLowerCase() === cleanName
  );
  if (channels.size === 0) {
    const available = guild.channels.cache
      .filter((c): c is TextChannel => c instanceof TextChannel)
      .map((c) => `"#${c.name}" (ID: ${c.id})`)
      .join(", ");
    throw new Error(`Channel "${channelIdentifier}" not found in "${guild.name}". Available: ${available}`);
  }
  if (channels.size > 1) {
    const list = channels.map((c) => `#${c.name} (ID: ${c.id})`).join(", ");
    throw new Error(`Multiple channels match "${channelIdentifier}": ${list}. Use the ID.`);
  }
  return channels.first()!;
}

// ─── Helper: find any guild channel ───────────────────────────────────────────
async function findAnyChannel(
  channelIdentifier: string,
  guildIdentifier?: string
): Promise<GuildChannel> {
  const guild = await findGuild(guildIdentifier);
  try {
    const channel = await client.channels.fetch(channelIdentifier);
    if (channel && (channel as GuildChannel).guild?.id === guild.id) {
      return channel as GuildChannel;
    }
  } catch {
    // fall through
  }
  const cleanName = channelIdentifier.toLowerCase().replace(/^[#🔊]/, "");
  const channels = guild.channels.cache.filter(
    (ch) => ch.name.toLowerCase() === cleanName
  );
  if (channels.size === 0) {
    const available = guild.channels.cache
      .map((c) => `"${c.name}" (ID: ${c.id}, type: ${ChannelType[c.type]})`)
      .join(", ");
    throw new Error(`Channel "${channelIdentifier}" not found in "${guild.name}". Available: ${available}`);
  }
  return channels.first() as GuildChannel;
}

// ─── Helper: find member ──────────────────────────────────────────────────────
async function findMember(
  userIdentifier: string,
  guildIdentifier?: string
): Promise<GuildMember> {
  const guild = await findGuild(guildIdentifier);
  try {
    const member = await guild.members.fetch(userIdentifier);
    if (member) return member;
  } catch {
    // fall through
  }
  const members = await guild.members.fetch({ query: userIdentifier, limit: 10 });
  if (members.size === 0) {
    throw new Error(`Member "${userIdentifier}" not found in "${guild.name}".`);
  }
  if (members.size > 1) {
    const list = members.map((m) => `${m.user.tag} (ID: ${m.id})`).join(", ");
    throw new Error(`Multiple members match "${userIdentifier}": ${list}. Use the ID.`);
  }
  return members.first()!;
}

// ─── Helper: find role ────────────────────────────────────────────────────────
async function findRole(
  roleIdentifier: string,
  guildIdentifier?: string
): Promise<Role> {
  const guild = await findGuild(guildIdentifier);
  const role = guild.roles.cache.get(roleIdentifier);
  if (role) return role;
  if (roleIdentifier.toLowerCase() === "@everyone" || roleIdentifier.toLowerCase() === "everyone") {
    return guild.roles.everyone;
  }
  const cleanName = roleIdentifier.toLowerCase().replace(/^@/, "");
  const roles = guild.roles.cache.filter((r) => r.name.toLowerCase() === cleanName);
  if (roles.size === 0) {
    const available = guild.roles.cache.map((r) => `"@${r.name}" (ID: ${r.id})`).join(", ");
    throw new Error(`Role "${roleIdentifier}" not found in "${guild.name}". Available: ${available}`);
  }
  return roles.first()!;
}

// ─── Helper: find category ────────────────────────────────────────────────────
async function findCategory(
  categoryIdentifier: string,
  guildIdentifier?: string
): Promise<CategoryChannel> {
  const guild = await findGuild(guildIdentifier);
  try {
    const channel = await client.channels.fetch(categoryIdentifier);
    if (channel instanceof CategoryChannel && channel.guild.id === guild.id) {
      return channel;
    }
  } catch {
    // fall through
  }
  const categories = guild.channels.cache.filter(
    (ch): ch is CategoryChannel =>
      ch instanceof CategoryChannel &&
      ch.name.toLowerCase() === categoryIdentifier.toLowerCase()
  );
  if (categories.size === 0) {
    const available = guild.channels.cache
      .filter((c): c is CategoryChannel => c instanceof CategoryChannel)
      .map((c) => `"${c.name}" (ID: ${c.id})`)
      .join(", ");
    throw new Error(`Category "${categoryIdentifier}" not found. Available: ${available}`);
  }
  return categories.first()!;
}

// ─── Zod Schemas ──────────────────────────────────────────────────────────────
const ServerSchema = z.object({
  server: z.string().optional().describe("Server name or ID"),
});
const ChannelSchema = ServerSchema.extend({
  channel: z.string().describe("Channel name or ID"),
});
const SendMessageSchema = ChannelSchema.extend({
  message: z.string().describe("Message content"),
});
const SendDmSchema = ServerSchema.extend({
  member: z.string().describe("Member name or ID"),
  message: z.string().describe("Message content"),
});
const SendEmbedSchema = ChannelSchema.extend({
  title: z.string().optional(),
  description: z.string().optional(),
  color: z.string().optional().describe("Hex color e.g. #5865F2"),
  fields: z.array(z.object({ name: z.string(), value: z.string(), inline: z.boolean().optional() })).optional(),
  footer: z.string().optional(),
  thumbnail: z.string().optional().describe("Image URL"),
  image: z.string().optional().describe("Image URL"),
  author: z.string().optional(),
});
const ReadMessagesSchema = ChannelSchema.extend({
  limit: z.number().min(1).max(100).default(50),
});
const DeleteMessageSchema = ChannelSchema.extend({
  message_id: z.string(),
});
const PinMessageSchema = ChannelSchema.extend({
  message_id: z.string(),
});
const ReactSchema = ChannelSchema.extend({
  message_id: z.string(),
  emoji: z.string(),
});
const CreateChannelSchema = ServerSchema.extend({
  name: z.string(),
  type: z.enum(["text", "voice", "category", "announcement", "forum"]).default("text"),
  topic: z.string().optional(),
  category: z.string().optional(),
  nsfw: z.boolean().optional().default(false),
  slowmode: z.number().optional(),
  bitrate: z.number().optional(),
  user_limit: z.number().optional(),
});
const DeleteChannelSchema = ServerSchema.extend({
  channel: z.string(),
  reason: z.string().optional(),
});
const EditChannelSchema = ServerSchema.extend({
  channel: z.string(),
  name: z.string().optional(),
  topic: z.string().optional(),
  nsfw: z.boolean().optional(),
  slowmode: z.number().optional(),
  category: z.string().optional(),
  position: z.number().optional(),
  bitrate: z.number().optional(),
  user_limit: z.number().optional(),
});
const CreateThreadSchema = ChannelSchema.extend({
  name: z.string(),
  message_id: z.string().optional(),
  auto_archive_duration: z.enum(["60", "1440", "4320", "10080"]).optional(),
});
const CreateRoleSchema = ServerSchema.extend({
  name: z.string(),
  color: z.string().optional(),
  hoist: z.boolean().optional(),
  mentionable: z.boolean().optional().default(false),
  permissions: z.array(z.string()).optional(),
});
const DeleteRoleSchema = ServerSchema.extend({
  role: z.string(),
});
const AssignRoleSchema = ServerSchema.extend({
  member: z.string(),
  role: z.string(),
});
const KickMemberSchema = ServerSchema.extend({
  member: z.string(),
  reason: z.string().optional(),
});
const BanMemberSchema = KickMemberSchema.extend({
  delete_message_days: z.number().min(0).max(7).optional().default(0),
});
const UnbanMemberSchema = ServerSchema.extend({
  user_id: z.string(),
});
const SetNicknameSchema = ServerSchema.extend({
  member: z.string(),
  nickname: z.string(),
});
const ListMembersSchema = ServerSchema.extend({
  limit: z.number().min(1).max(1000).default(100),
});
const ChannelPermsSchema = ChannelSchema.extend({
  role_or_member: z.string(),
  allow: z.array(z.string()).optional(),
  deny: z.array(z.string()).optional(),
});

// ─── Permission resolver ──────────────────────────────────────────────────────
function resolvePermissions(perms: string[]): bigint {
  let result = 0n;
  for (const p of perms) {
    const flag = (PermissionFlagsBits as Record<string, bigint>)[p];
    if (flag === undefined) {
      throw new Error(`Unknown permission: "${p}". Available: ${Object.keys(PermissionFlagsBits).join(", ")}`);
    }
    result |= flag;
  }
  return result;
}

// ─── Channel type mapper ──────────────────────────────────────────────────────
function channelTypeFromString(type: string): ChannelType {
  switch (type) {
    case "text": return ChannelType.GuildText;
    case "voice": return ChannelType.GuildVoice;
    case "category": return ChannelType.GuildCategory;
    case "announcement": return ChannelType.GuildAnnouncement;
    case "forum": return ChannelType.GuildForum;
    default: return ChannelType.GuildText;
  }
}

// ─── MCP Server ───────────────────────────────────────────────────────────────
const server = new Server(
  { name: "discord-mcp-full", version: "2.2.0" },
  { capabilities: { tools: {} } }
);

// ─── Tool definitions ─────────────────────────────────────────────────────────
const TOOL_DEFINITIONS = [
  { name: "list-servers", description: "List all Discord servers the bot is a member of", inputSchema: { type: "object", properties: {}, required: [] } },
  { name: "get-server-info", description: "Get detailed info about a server", inputSchema: { type: "object", properties: { server: { type: "string", description: "Server name or ID" } }, required: [] } },
  { name: "list-channels", description: "List all channels in a server", inputSchema: { type: "object", properties: { server: { type: "string", description: "Server name or ID" } }, required: [] } },
  { name: "get-channel-info", description: "Get detailed info about a specific channel", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" } }, required: ["channel"] } },
  { name: "create-channel", description: "Create a new channel (text, voice, category, announcement, forum)", inputSchema: { type: "object", properties: { server: { type: "string" }, name: { type: "string" }, type: { type: "string", enum: ["text", "voice", "category", "announcement", "forum"] }, topic: { type: "string" }, category: { type: "string" }, nsfw: { type: "boolean" }, slowmode: { type: "number" }, bitrate: { type: "number" }, user_limit: { type: "number" } }, required: ["name"] } },
  { name: "delete-channel", description: "Delete a channel", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, reason: { type: "string" } }, required: ["channel"] } },
  { name: "edit-channel", description: "Edit channel name, topic, NSFW, slowmode, category, position", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, name: { type: "string" }, topic: { type: "string" }, nsfw: { type: "boolean" }, slowmode: { type: "number" }, category: { type: "string" }, position: { type: "number" }, bitrate: { type: "number" }, user_limit: { type: "number" } }, required: ["channel"] } },
  { name: "set-channel-permissions", description: "Set permission overwrites for a role or member on a channel", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, role_or_member: { type: "string" }, allow: { type: "array", items: { type: "string" } }, deny: { type: "array", items: { type: "string" } } }, required: ["channel", "role_or_member"] } },
  { name: "send-message", description: "Send a text message to a channel", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, message: { type: "string" } }, required: ["channel", "message"] } },
  { name: "send-dm", description: "Send a direct message to a member via the bot API (no web captchas — unlike Discord web DMs). Requires the bot to share a server with the target user. Use server to scope member lookup.", inputSchema: { type: "object", properties: { server: { type: "string" }, member: { type: "string" }, message: { type: "string" } }, required: ["member", "message"] } },
  { name: "send-embed", description: "Send a rich embed message", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, title: { type: "string" }, description: { type: "string" }, color: { type: "string" }, fields: { type: "array", items: { type: "object", properties: { name: { type: "string" }, value: { type: "string" }, inline: { type: "boolean" } } } }, footer: { type: "string" }, thumbnail: { type: "string" }, image: { type: "string" }, author: { type: "string" } }, required: ["channel"] } },
  { name: "read-messages", description: "Read recent messages from a channel", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, limit: { type: "number" } }, required: ["channel"] } },
  { name: "delete-message", description: "Delete a message by ID", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, message_id: { type: "string" } }, required: ["channel", "message_id"] } },
  { name: "pin-message", description: "Pin a message", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, message_id: { type: "string" } }, required: ["channel", "message_id"] } },
  { name: "unpin-message", description: "Unpin a message", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, message_id: { type: "string" } }, required: ["channel", "message_id"] } },
  { name: "list-pinned-messages", description: "List all pinned messages in a channel", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" } }, required: ["channel"] } },
  { name: "react-to-message", description: "Add a reaction emoji to a message", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, message_id: { type: "string" }, emoji: { type: "string" } }, required: ["channel", "message_id", "emoji"] } },
  { name: "create-thread", description: "Create a thread (standalone or from a message)", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" }, name: { type: "string" }, message_id: { type: "string" }, auto_archive_duration: { type: "string", enum: ["60", "1440", "4320", "10080"] } }, required: ["channel", "name"] } },
  { name: "list-threads", description: "List active threads in a channel", inputSchema: { type: "object", properties: { server: { type: "string" }, channel: { type: "string" } }, required: ["channel"] } },
  { name: "list-roles", description: "List all roles in a server", inputSchema: { type: "object", properties: { server: { type: "string" } }, required: [] } },
  { name: "create-role", description: "Create a new role", inputSchema: { type: "object", properties: { server: { type: "string" }, name: { type: "string" }, color: { type: "string" }, hoist: { type: "boolean" }, mentionable: { type: "boolean" }, permissions: { type: "array", items: { type: "string" } } }, required: ["name"] } },
  { name: "delete-role", description: "Delete a role", inputSchema: { type: "object", properties: { server: { type: "string" }, role: { type: "string" } }, required: ["role"] } },
  { name: "assign-role", description: "Assign a role to a member", inputSchema: { type: "object", properties: { server: { type: "string" }, member: { type: "string" }, role: { type: "string" } }, required: ["member", "role"] } },
  { name: "remove-role", description: "Remove a role from a member", inputSchema: { type: "object", properties: { server: { type: "string" }, member: { type: "string" }, role: { type: "string" } }, required: ["member", "role"] } },
  { name: "list-members", description: "List server members", inputSchema: { type: "object", properties: { server: { type: "string" }, limit: { type: "number" } }, required: [] } },
  { name: "get-member-info", description: "Get detailed info about a member", inputSchema: { type: "object", properties: { server: { type: "string" }, member: { type: "string" } }, required: ["member"] } },
  { name: "set-nickname", description: "Set or reset a member's nickname", inputSchema: { type: "object", properties: { server: { type: "string" }, member: { type: "string" }, nickname: { type: "string" } }, required: ["member", "nickname"] } },
  { name: "kick-member", description: "Kick a member from the server", inputSchema: { type: "object", properties: { server: { type: "string" }, member: { type: "string" }, reason: { type: "string" } }, required: ["member"] } },
  { name: "ban-member", description: "Ban a member from the server", inputSchema: { type: "object", properties: { server: { type: "string" }, member: { type: "string" }, reason: { type: "string" }, delete_message_days: { type: "number" } }, required: ["member"] } },
  { name: "unban-member", description: "Unban a user", inputSchema: { type: "object", properties: { server: { type: "string" }, user_id: { type: "string" } }, required: ["user_id"] } },
  { name: "list-bans", description: "List all banned users", inputSchema: { type: "object", properties: { server: { type: "string" } }, required: [] } },
];

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools: TOOL_DEFINITIONS };
});

// ─── Tool execution handler ───────────────────────────────────────────────────
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      // ── SERVER ──
      case "list-servers": {
        const guilds = client.guilds.cache.map((g) => ({
          name: g.name, id: g.id, memberCount: g.memberCount,
          owner: g.ownerId, createdAt: g.createdAt.toISOString(),
        }));
        return { content: [{ type: "text", text: JSON.stringify(guilds, null, 2) }] };
      }

      case "get-server-info": {
        const { server: sid } = ServerSchema.parse(args);
        const guild = await findGuild(sid);
        const info = {
          name: guild.name, id: guild.id, ownerId: guild.ownerId,
          memberCount: guild.memberCount, channelCount: guild.channels.cache.size,
          roleCount: guild.roles.cache.size, emojiCount: guild.emojis.cache.size,
          createdAt: guild.createdAt.toISOString(), verificationLevel: guild.verificationLevel,
          description: guild.description, features: guild.features,
        };
        return { content: [{ type: "text", text: JSON.stringify(info, null, 2) }] };
      }

      // ── CHANNELS ──
      case "list-channels": {
        const { server: sid } = ServerSchema.parse(args);
        const guild = await findGuild(sid);
        const channels = guild.channels.cache.map((c) => ({
          name: c.name, id: c.id, type: ChannelType[c.type],
          parentId: c.parentId, position: "position" in c ? c.position : null,
        }));
        return { content: [{ type: "text", text: JSON.stringify(channels, null, 2) }] };
      }

      case "get-channel-info": {
        const { server: sid, channel: cid } = ChannelSchema.parse(args);
        const ch = await findAnyChannel(cid, sid);
        const info: Record<string, unknown> = {
          name: ch.name, id: ch.id, type: ChannelType[ch.type],
          parentId: ch.parentId, position: ch.position,
          createdAt: ch.createdAt.toISOString(),
        };
        if (ch instanceof TextChannel || ch instanceof NewsChannel) {
          info.topic = ch.topic; info.nsfw = ch.nsfw; info.slowmode = ch.rateLimitPerUser;
        }
        if (ch instanceof VoiceChannel) {
          info.bitrate = ch.bitrate; info.userLimit = ch.userLimit;
        }
        return { content: [{ type: "text", text: JSON.stringify(info, null, 2) }] };
      }

      case "create-channel": {
        const parsed = CreateChannelSchema.parse(args);
        const guild = await findGuild(parsed.server);
        const type = channelTypeFromString(parsed.type);
        const options: Record<string, unknown> = { name: parsed.name, type };
        if (parsed.topic && (type === ChannelType.GuildText || type === ChannelType.GuildAnnouncement)) options.topic = parsed.topic;
        if (parsed.nsfw !== undefined) options.nsfw = parsed.nsfw;
        if (parsed.slowmode !== undefined) options.rateLimitPerUser = parsed.slowmode;
        if (parsed.bitrate !== undefined && type === ChannelType.GuildVoice) options.bitrate = parsed.bitrate;
        if (parsed.user_limit !== undefined && type === ChannelType.GuildVoice) options.userLimit = parsed.user_limit;
        if (parsed.category) {
          const cat = await findCategory(parsed.category, parsed.server);
          options.parent = cat.id;
        }
        const newChannel = await guild.channels.create(options as any);
        return { content: [{ type: "text", text: `✅ Channel "${newChannel.name}" created!\nID: ${newChannel.id}\nType: ${ChannelType[newChannel.type]}` }] };
      }

      case "delete-channel": {
        const { server: sid, channel: cid, reason } = DeleteChannelSchema.parse(args);
        const ch = await findAnyChannel(cid, sid);
        const chName = ch.name;
        await ch.delete(reason || "Deleted via MCP");
        return { content: [{ type: "text", text: `✅ Channel "${chName}" deleted.` }] };
      }

      case "edit-channel": {
        const parsed = EditChannelSchema.parse(args);
        const ch = await findAnyChannel(parsed.channel, parsed.server);
        const updates: Record<string, unknown> = {};
        if (parsed.name !== undefined) updates.name = parsed.name;
        if (parsed.topic !== undefined) updates.topic = parsed.topic;
        if (parsed.nsfw !== undefined) updates.nsfw = parsed.nsfw;
        if (parsed.slowmode !== undefined) updates.rateLimitPerUser = parsed.slowmode;
        if (parsed.position !== undefined) updates.position = parsed.position;
        if (parsed.bitrate !== undefined) updates.bitrate = parsed.bitrate;
        if (parsed.user_limit !== undefined) updates.userLimit = parsed.user_limit;
        if (parsed.category) {
          const cat = await findCategory(parsed.category, parsed.server);
          updates.parent = cat.id;
        }
        const updated = await (ch as any).edit(updates);
        return { content: [{ type: "text", text: `✅ Channel updated!\nName: ${updated.name}\nID: ${updated.id}` }] };
      }

      case "set-channel-permissions": {
        const parsed = ChannelPermsSchema.parse(args);
        const ch = await findAnyChannel(parsed.channel, parsed.server);
        let targetId: string;
        try {
          const role = await findRole(parsed.role_or_member, parsed.server);
          targetId = role.id;
        } catch {
          const member = await findMember(parsed.role_or_member, parsed.server);
          targetId = member.id;
        }
        const allow = parsed.allow ? resolvePermissions(parsed.allow) : undefined;
        const deny = parsed.deny ? resolvePermissions(parsed.deny) : undefined;
        await (ch as TextChannel).permissionOverwrites.edit(targetId, {
          ...(allow !== undefined ? { allow } : {}),
          ...(deny !== undefined ? { deny } : {}),
        } as any);
        return { content: [{ type: "text", text: `✅ Permissions updated on #${ch.name} for ${parsed.role_or_member}.` }] };
      }

      // ── MESSAGES ──
      case "send-message": {
        const { server: sid, channel: cid, message } = SendMessageSchema.parse(args);
        const ch = await findChannel(cid, sid);
        const sent = await ch.send(message);
        return { content: [{ type: "text", text: `✅ Message sent to #${ch.name} in ${ch.guild.name}.\nMessage ID: ${sent.id}` }] };
      }

      case "send-dm": {
        const { server: sid, member: mid, message } = SendDmSchema.parse(args);
        const member = await findMember(mid, sid);
        try {
          const sent = await member.send(message);
          return { content: [{ type: "text", text: `✅ DM sent to ${member.user.tag} (${member.id}).\nMessage ID: ${sent.id}` }] };
        } catch (err: any) {
          const code = err?.code;
          if (code === 50007 || code === 50013) {
            return { content: [{ type: "text", text: `❌ Cannot DM ${member.user.tag}: they have direct messages disabled for this server / for non-friends. Skip this target.` }], isError: true };
          }
          return { content: [{ type: "text", text: `❌ Failed to DM ${member.user.tag}: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
        }
      }

      case "send-embed": {
        const parsed = SendEmbedSchema.parse(args);
        const ch = await findChannel(parsed.channel, parsed.server);
        const embed = new EmbedBuilder();
        if (parsed.title) embed.setTitle(parsed.title);
        if (parsed.description) embed.setDescription(parsed.description);
        if (parsed.color) embed.setColor(parseInt(parsed.color.replace("#", ""), 16));
        if (parsed.fields) embed.addFields(parsed.fields);
        if (parsed.footer) embed.setFooter({ text: parsed.footer });
        if (parsed.thumbnail) embed.setThumbnail(parsed.thumbnail);
        if (parsed.image) embed.setImage(parsed.image);
        if (parsed.author) embed.setAuthor({ name: parsed.author });
        embed.setTimestamp();
        const sent = await ch.send({ embeds: [embed] });
        return { content: [{ type: "text", text: `✅ Embed sent to #${ch.name}.\nMessage ID: ${sent.id}` }] };
      }

      case "read-messages": {
        const { server: sid, channel: cid, limit } = ReadMessagesSchema.parse(args);
        const ch = await findChannel(cid, sid);
        const messages = await ch.messages.fetch({ limit });
        const formatted = Array.from(messages.values())
          .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
          .map((msg) => ({
            id: msg.id, author: msg.author.tag, content: msg.content,
            timestamp: msg.createdAt.toISOString(), pinned: msg.pinned,
            reactions: msg.reactions.cache.map((r) => ({ emoji: r.emoji.name, count: r.count })),
          }));
        return { content: [{ type: "text", text: JSON.stringify(formatted, null, 2) }] };
      }

      case "delete-message": {
        const { server: sid, channel: cid, message_id } = DeleteMessageSchema.parse(args);
        const ch = await findChannel(cid, sid);
        const msg = await ch.messages.fetch(message_id);
        await msg.delete();
        return { content: [{ type: "text", text: `✅ Message ${message_id} deleted from #${ch.name}.` }] };
      }

      case "pin-message": {
        const { server: sid, channel: cid, message_id } = PinMessageSchema.parse(args);
        const ch = await findChannel(cid, sid);
        const msg = await ch.messages.fetch(message_id);
        await msg.pin();
        return { content: [{ type: "text", text: `✅ Message ${message_id} pinned in #${ch.name}.` }] };
      }

      case "unpin-message": {
        const { server: sid, channel: cid, message_id } = PinMessageSchema.parse(args);
        const ch = await findChannel(cid, sid);
        const msg = await ch.messages.fetch(message_id);
        await msg.unpin();
        return { content: [{ type: "text", text: `✅ Message ${message_id} unpinned from #${ch.name}.` }] };
      }

      case "list-pinned-messages": {
        const { server: sid, channel: cid } = ChannelSchema.parse(args);
        const ch = await findChannel(cid, sid);
        const pinned = await ch.messages.fetchPinned();
        const formatted = Array.from(pinned.values()).map((msg) => ({
          id: msg.id, author: msg.author.tag, content: msg.content,
          timestamp: msg.createdAt.toISOString(),
        }));
        return { content: [{ type: "text", text: JSON.stringify(formatted, null, 2) }] };
      }

      case "react-to-message": {
        const { server: sid, channel: cid, message_id, emoji } = ReactSchema.parse(args);
        const ch = await findChannel(cid, sid);
        const msg = await ch.messages.fetch(message_id);
        await msg.react(emoji);
        return { content: [{ type: "text", text: `✅ Reacted with ${emoji} to message ${message_id}.` }] };
      }

      // ── THREADS ──
      case "create-thread": {
        const parsed = CreateThreadSchema.parse(args);
        const ch = await findChannel(parsed.channel, parsed.server);
        let thread: ThreadChannel;
        if (parsed.message_id) {
          const msg = await ch.messages.fetch(parsed.message_id);
          thread = await msg.startThread({
            name: parsed.name,
            autoArchiveDuration: parsed.auto_archive_duration ? (parseInt(parsed.auto_archive_duration) as any) : 1440,
          });
        } else {
          thread = await (ch as TextChannel).threads.create({
            name: parsed.name,
            autoArchiveDuration: parsed.auto_archive_duration ? (parseInt(parsed.auto_archive_duration) as any) : 1440,
          });
        }
        return { content: [{ type: "text", text: `✅ Thread "${thread.name}" created!\nID: ${thread.id}` }] };
      }

      case "list-threads": {
        const { server: sid, channel: cid } = ChannelSchema.parse(args);
        const ch = (await findChannel(cid, sid)) as TextChannel;
        const threads = await ch.threads.fetchActive();
        const formatted = threads.threads.map((t) => ({
          name: t.name, id: t.id, archived: t.archived,
          createdAt: t.createdAt?.toISOString(), messageCount: t.messageCount,
        }));
        return { content: [{ type: "text", text: JSON.stringify(formatted, null, 2) }] };
      }

      // ── ROLES ──
      case "list-roles": {
        const { server: sid } = ServerSchema.parse(args);
        const guild = await findGuild(sid);
        const roles = guild.roles.cache.map((r) => ({
          name: r.name, id: r.id, color: r.hexColor, hoist: r.hoist,
          mentionable: r.mentionable, position: r.position, permissions: r.permissions.toArray(),
        }));
        return { content: [{ type: "text", text: JSON.stringify(roles, null, 2) }] };
      }

      case "create-role": {
        const parsed = CreateRoleSchema.parse(args);
        const guild = await findGuild(parsed.server);
        const options: Record<string, unknown> = { name: parsed.name };
        if (parsed.color) options.color = parseInt(parsed.color.replace("#", ""), 16);
        if (parsed.hoist !== undefined) options.hoist = parsed.hoist;
        if (parsed.mentionable !== undefined) options.mentionable = parsed.mentionable;
        if (parsed.permissions) options.permissions = resolvePermissions(parsed.permissions);
        const role = await guild.roles.create(options as any);
        return { content: [{ type: "text", text: `✅ Role "@${role.name}" created!\nID: ${role.id}` }] };
      }

      case "delete-role": {
        const { server: sid, role: rid } = DeleteRoleSchema.parse(args);
        const role = await findRole(rid, sid);
        const roleName = role.name;
        await role.delete();
        return { content: [{ type: "text", text: `✅ Role "@${roleName}" deleted.` }] };
      }

      case "assign-role": {
        const { server: sid, member: mid, role: rid } = AssignRoleSchema.parse(args);
        const member = await findMember(mid, sid);
        const role = await findRole(rid, sid);
        await member.roles.add(role);
        return { content: [{ type: "text", text: `✅ Role "@${role.name}" assigned to ${member.user.tag}.` }] };
      }

      case "remove-role": {
        const { server: sid, member: mid, role: rid } = AssignRoleSchema.parse(args);
        const member = await findMember(mid, sid);
        const role = await findRole(rid, sid);
        await member.roles.remove(role);
        return { content: [{ type: "text", text: `✅ Role "@${role.name}" removed from ${member.user.tag}.` }] };
      }

      // ── MEMBERS / MODERATION ──
      case "list-members": {
        const { server: sid, limit } = ListMembersSchema.parse(args);
        const guild = await findGuild(sid);
        const members = await guild.members.fetch({ limit });
        const formatted = members.map((m) => ({
          username: m.user.tag, id: m.id, nickname: m.nickname,
          roles: m.roles.cache.map((r) => r.name), joinedAt: m.joinedAt?.toISOString(),
        }));
        return { content: [{ type: "text", text: JSON.stringify(formatted, null, 2) }] };
      }

      case "get-member-info": {
        const { server: sid, member: mid } = ServerSchema.extend({ member: z.string() }).parse(args);
        const member = await findMember(mid, sid);
        const info = {
          username: member.user.tag, id: member.id, nickname: member.nickname,
          roles: member.roles.cache.map((r) => ({ name: r.name, id: r.id })),
          joinedAt: member.joinedAt?.toISOString(), createdAt: member.user.createdAt.toISOString(),
          bot: member.user.bot, avatar: member.displayAvatarURL(),
        };
        return { content: [{ type: "text", text: JSON.stringify(info, null, 2) }] };
      }

      case "set-nickname": {
        const { server: sid, member: mid, nickname } = SetNicknameSchema.parse(args);
        const member = await findMember(mid, sid);
        await member.setNickname(nickname || null);
        return { content: [{ type: "text", text: `✅ Nickname for ${member.user.tag} set to "${nickname || "(reset)"}".` }] };
      }

      case "kick-member": {
        const { server: sid, member: mid, reason } = KickMemberSchema.parse(args);
        const member = await findMember(mid, sid);
        const tag = member.user.tag;
        await member.kick(reason || "Kicked via MCP");
        return { content: [{ type: "text", text: `✅ ${tag} has been kicked.${reason ? ` Reason: ${reason}` : ""}` }] };
      }

      case "ban-member": {
        const { server: sid, member: mid, reason, delete_message_days } = BanMemberSchema.parse(args);
        const member = await findMember(mid, sid);
        const tag = member.user.tag;
        await member.ban({ reason: reason || "Banned via MCP", deleteMessageSeconds: (delete_message_days ?? 0) * 86400 });
        return { content: [{ type: "text", text: `✅ ${tag} has been banned.${reason ? ` Reason: ${reason}` : ""}` }] };
      }

      case "unban-member": {
        const { server: sid, user_id } = UnbanMemberSchema.parse(args);
        const guild = await findGuild(sid);
        await guild.members.unban(user_id);
        return { content: [{ type: "text", text: `✅ User ${user_id} has been unbanned.` }] };
      }

      case "list-bans": {
        const { server: sid } = ServerSchema.parse(args);
        const guild = await findGuild(sid);
        const bans = await guild.bans.fetch();
        const formatted = bans.map((b) => ({ user: b.user.tag, id: b.user.id, reason: b.reason }));
        return { content: [{ type: "text", text: JSON.stringify(formatted, null, 2) }] };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new Error(`Invalid arguments: ${error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ")}`);
    }
    throw error;
  }
});

// ─── Discord client events ────────────────────────────────────────────────────
client.once("ready", () => {
  console.error(`✅ Discord bot logged in as ${client.user?.tag}`);
  console.error(`   Serving ${client.guilds.cache.size} server(s)`);
});

client.on("error", (err) => {
  console.error("Discord client error:", err);
});

// ─── Ticket system (button interactions) ─────────────────────────────────────
const TICKET_CATEGORY_ID = "1531638270696493086"; // 🎫 SUPPORT & TICKETS
const STAFF_CHAT_ID = "1533450794983227397";      // 🛡・staff-chat
const STAFF_ROLES = ["Admin", "Mod", "Captain", "Founder", "Johan"];

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isButton()) return;
  try {
    if (interaction.customId === "open_ticket_btn") {
      await interaction.deferReply({ ephemeral: true });
      const guild = interaction.guild!;
      const slug =
        interaction.user.username.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") ||
        "user";
      const displayName = (interaction.member as any)?.nickname || interaction.user.username;

      // One open ticket per user
      const existing = guild.channels.cache.find(
        (c) => c.name === `ticket-${slug}` && c.type === ChannelType.GuildText
      );
      if (existing) {
        await interaction.editReply({ content: `You already have an open ticket: <#${existing.id}>` });
        return;
      }

      const category = guild.channels.cache.get(TICKET_CATEGORY_ID) as CategoryChannel | undefined;
      const channel = await guild.channels.create({
        name: `ticket-${slug}`,
        type: ChannelType.GuildText,
        parent: category?.id,
        topic: `Support ticket for ${interaction.user.tag} — opened ${new Date().toISOString()}`,
      });
      await channel.permissionOverwrites.create(guild.roles.everyone, { ViewChannel: false });
      await channel.permissionOverwrites.create(interaction.user.id, {
        ViewChannel: true, SendMessages: true, ReadMessageHistory: true,
        AttachFiles: true, EmbedLinks: true, AddReactions: true,
      });
      for (const roleName of STAFF_ROLES) {
        const role = guild.roles.cache.find((r) => r.name === roleName);
        if (role) {
          await channel.permissionOverwrites.create(role.id, {
            ViewChannel: true, SendMessages: true, ReadMessageHistory: true,
            AttachFiles: true, EmbedLinks: true,
          });
        }
      }

      const embed = new EmbedBuilder()
        .setTitle(`🎫 Ticket — ${displayName}`)
        .setDescription(
          "Support ticket opened. Tell us what you need and the team will respond here.\n\n" +
            "**Before you ask:**\n" +
            "• Your account must be **public** to verify and track views\n" +
            "• Payout questions: include your account email\n" +
            "• Bugs: use the template from <#1533450800439889920>"
        )
        .setColor(0x2e9be6)
        .setFooter({ text: "Clipars Support" });
      await channel.send({
        embeds: [embed],
        components: [
          {
            type: 1,
            components: [{ type: 2, style: 4, label: "Close Ticket", customId: "close_ticket_btn" }],
          },
        ],
      });
      await interaction.editReply({ content: `🎫 Your ticket is ready: <#${channel.id}>` });
    } else if (interaction.customId === "close_ticket_btn") {
      await interaction.deferReply({ ephemeral: true });
      const guild = interaction.guild!;
      const channel = interaction.channel;
      if (channel) {
        const staff = guild.channels.cache.get(STAFF_CHAT_ID) as TextChannel | undefined;
        if (staff) {
          await staff.send(`🔒 **Ticket closed:** ${"name" in channel ? channel.name : "unknown"} by ${interaction.user.tag}`);
        }
        await (channel as TextChannel).delete(`Ticket closed by ${interaction.user.tag}`);
        await interaction.editReply({ content: "Ticket closed. Thanks for contacting Clipars! 💙" });
      }
    }
  } catch (error) {
    console.error("Ticket interaction error:", error);
    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({ content: "⚠️ Something went wrong — please try again or DM the team." });
      } else {
        await interaction.reply({ content: "⚠️ Something went wrong — please try again or DM the team.", ephemeral: true });
      }
    } catch { /* ignore */ }
  }
});

// ─── Auto-role for new members ────────────────────────────────────────────────
const AUTO_CLIPPER_ROLE_ID = "1531637331700744355"; // @Clipper
const AUTO_ROLE_SKIP_IDS = new Set([
  "783032955018149888", // omi92 (Owner)
  "1173728335403163708", // jo_ado07 (Johan)
]);
const ARMY_GUILD_ID = "1537028905335259246";
const ARMY_RECRUIT_ROLE_ID = "1541413692367835199"; // @Recruit

client.on("guildMemberAdd", async (member) => {
  try {
    if (member.user.bot) return; // never role bots
    if (AUTO_ROLE_SKIP_IDS.has(member.user.id)) return;
    let roleId: string | undefined;
    if (member.guild.id === ARMY_GUILD_ID) {
      roleId = ARMY_RECRUIT_ROLE_ID;
    } else {
      roleId = AUTO_CLIPPER_ROLE_ID;
    }
    const role = member.guild.roles.cache.get(roleId);
    if (role && !member.roles.cache.has(roleId)) {
      await member.roles.add(role, "Auto-assigned on join");
      console.error(`✅ Auto-assigned ${role.name} to ${member.user.tag} (${member.guild.name})`);
    }
  } catch (error) {
    console.error("Auto-role error:", error);
  }
});

// ─── Army ops: commands + orchestration ─────────────────────────────────────
const SOLDIER_ROLE = "1541413687309639692";
const RECRUIT_ROLE = "1541413692367835199";
const FOUNDER_IDS = ["783032955018149888", "1244568770710736896", "1173728335403163708"];

async function dmUser(userId: string, content: string) {
  try {
    const user = await client.users.fetch(userId);
    await user.send(content);
    return true;
  } catch { return false; }
}

client.on("messageCreate", async (msg) => {
  try {
    if (msg.author.bot) return;
    const isArmy = msg.guild?.id === ARMY_GUILD;
    const content = msg.content.trim();
    const low = content.toLowerCase();

    // READY works in guild OR dm — that's the join trigger
    if (low === "ready" || low.startsWith("!ready")) {
      if (isArmy || !msg.guild) {
        const { existed } = setReady(msg.author.id, msg.author.username);
        resetStrikes(msg.author.id);
        // promote Recruit -> Soldier
        let promoted = false;
        if (isArmy) {
          const m = msg.member;
          if (m?.roles?.cache.has(RECRUIT_ROLE)) {
            await m.roles.remove(RECRUIT_ROLE, "READY - joined rotation");
            await m.roles.add(SOLDIER_ROLE, "READY - joined rotation");
            promoted = true;
          } else if (m && !m.roles.cache.has(SOLDIER_ROLE)) {
            await m.roles.add(SOLDIER_ROLE, "READY - joined rotation");
            promoted = true;
          }
        }
        await msg.reply(
          `🪖 **Welcome to the rotation${existed ? " back" : ""}, ${msg.author.username}!**\n` +
          `You're now a Soldier. First batch of 25 leads + script lands in your DMs tomorrow morning (9:00).\n` +
          `Rules: first 10 DMs within 24h of the batch · daily \`!summary sent replies dead\` · positives = \`!positive @handle\` with screenshot. 💰`);
        const lead = msg.client.channels.cache.get(LEADERSHIP_CH);
        if (lead && lead.isTextBased()) {
          await (lead as any).send(`🟢 **READY:** ${msg.author.username} (${msg.author.id}) joined the rotation.${promoted ? " Promoted to Soldier." : ""}`);
        }
      }
      return;
    }

    if (!isArmy) return;

    if (low.startsWith("!positive")) {
      const parts = content.split(/\s+/);
      const handle = parts[1] || "";
      if (!handle) {
        await msg.reply("Usage: `!positive @brandhandle` (attach the screenshot to this message)");
        return;
      }
      recPos(msg.author.username, handle, msg.attachments.size > 0, msg.author.id);
      markHandedOff(handle);
      markBatchWorkedByUser(msg.author.id);
      const ch = msg.client.channels.cache.get(HANDOFFS_CH);
      if (ch && ch.isTextBased()) {
        await (ch as any).send({
          content:
            `🤝 **POSITIVE HANDOFF**\n` +
            `**Lead:** ${handle}\n**By:** ${msg.author.username}\n` +
            `**Proof:** ${msg.attachments.size > 0 ? "attached ✅" : "none provided ⚠️"}\n` +
            (msg.attachments.size > 0 ? msg.attachments.map((a) => a.url).join("\n") : ""),
        });
      }
      await msg.react("💰");
      await msg.reply(`Logged ✅ ${handle} handed off to founders. 💰`);
    }

    if (low.startsWith("!summary")) {
      const p = content.split(/\s+/).slice(1).map(Number);
      const [sent = 0, replies = 0, dead = 0] = p;
      recSum(msg.author.username, sent, replies, dead);
      markBatchWorkedByUser(msg.author.id);
      await msg.reply(`Logged 📊 ${sent} sent · ${replies} replies · ${dead} dead.`);
    }

    if (low.startsWith("!mystats")) {
      const e = getRosterEntry(msg.author.id);
      await msg.reply(e
        ? `📋 ${msg.author.username}: status=${e.status}, strikes=${e.strikes}/2. Stay active!`
        : `You're not in the rotation yet — say **READY** to join.`);
    }

    // Founders: force-distribute batches right now
    if (low.startsWith("!distribute") && FOUNDER_IDS.includes(msg.author.id)) {
      const n = await distributeBatches();
      await msg.reply(`📦 Distributed ${n} batch(es). Check DMs.`);
    }

    // Founders: make the bot speak (!say #channel-or-here your text)
    if (low.startsWith("!say") && FOUNDER_IDS.includes(msg.author.id)) {
      const rest = content.slice(4).trim();
      if (rest) {
        const m = rest.match(/<#(\d+)>\s*([\s\S]+)/);
        const target = m ? msg.client.channels.cache.get(m[1]) : msg.channel;
        const text = m ? m[2] : rest;
        if (target && target.isTextBased()) {
          await (target as any).send(text);
        }
      }
      return;
    }

    // ── natural chat vibes (ARMY channels only) ──
    if (isArmy && !low.startsWith("!")) {
      const u = msg.author.username;
      const mentioned = msg.mentions.users.has(client.user?.id || "");
      const isQuestion = /\?\s*$/.test(content);
      const interesting =
        mentioned ||
        /^(yo|hey|hello|hi|wsg|wassup|sup|gm|good morning|goodnight|gn)\b/i.test(low) ||
        /\b(gg|lets go|let's go|lesgo|we up|huge|insane|crazy)\b/i.test(low) ||
        /\b(pay|payout|paid|dm|dms|lead|leads|script|scripts|brand|brands|campaign|positive|reply|views|clip|clips|clipars)\b/i.test(low);

      // always answer when mentioned or asked a direct question that's on-topic;
      // otherwise chime in ~35% of the time when it looks like our lane
      const shouldTalk = mentioned || (interesting && (isQuestion || Math.random() < 0.35));
      if (shouldTalk) {
        try {
          // build short history from recent channel messages
          const recent = await msg.channel.messages.fetch({ limit: 12 });
          const hist = [...recent.values()].reverse().map((m) => ({
            role: m.author.id === client.user?.id ? "assistant" : "user",
            content: `${m.author.username}: ${m.content.slice(0, 300)}`,
          }));
          hist.push({ role: "user", content: `${u}: ${content.slice(0, 500)}` });
          const { chatReply } = await import("./army_brain.mjs");
          const reply = await chatReply(hist);
          if (reply) {
            if (mentioned) await msg.reply(reply);
            else {
              await msg.channel.sendTyping().catch(() => {});
              await (msg.channel as any).send(reply);
            }
          }
        } catch (e) {
          console.error("brain error:", e);
        }
      }
    }
  } catch (e) {
    console.error("army command error:", e);
  }
});

function markBatchWorkedByUser(userId: string) {
  const bPath = path2.join(os2.homedir(), "clipars-army", "batches.json");
  if (!fs2.existsSync(bPath)) return;
  const b = JSON.parse(fs2.readFileSync(bPath, "utf8"));
  for (const x of b) if (x.user_id === userId && !x.worked) x.worked = true;
  fs2.writeFileSync(bPath, JSON.stringify(b, null, 1));
}

// Morning 9:00 — DM 25 leads + script to every active soldier
async function distributeBatches(): Promise<number> {
  const active = rosterActive();
  let count = 0;
  for (const s of active) {
    const leads = takeLeads(25, s.id, s.username);
    if (leads.length === 0) {
      await dmUser(s.id, "📭 No queued leads right now — more coming soon. Stand by.");
      continue;
    }
    const list = leads.map((l, i) =>
      `${i + 1}. ${l.brand} ${l.handle ? `(${l.handle})` : ""} ${l.platform ? `[${l.platform}]` : ""}`).join("\n");
    const ok = await dmUser(s.id,
      `🌅 **MORNING BATCH — ${leads.length} leads** (${new Date().toLocaleDateString("en-GB")})\n\n` +
      `${list}\n\n` +
      `📜 Script is in <#1541440354178310287> (#playbook Part 3). Comment before you DM!\n` +
      `⏱ First 10 DMs within **24h** or you're pulled from rotation.\n` +
      `📊 Tonight: \`!summary sent replied dead\`\n` +
      `💰 Positive? Screenshot + \`!positive @handle\` IMMEDIATELY.`);
    if (ok) count++;
    else {
      reassignLeads(s.id); // couldn't DM → give leads back
    }
  }
  return count;
}
new CronJob("0 9 * * *", async () => {
  try { await distributeBatches(); } catch (e) { console.error("batch error:", e); }
}, null, true, "Europe/Rome");

// 20:00 — nudges + enforcement sweep (24h stale batches)
new CronJob("0 20 * * *", async () => {
  try {
    const stale = staleBatches();
    const actions: string[] = [];
    for (const b of stale) {
      if (activeSince(b.user_id, b.at)) { markBatchWorked(b.id); continue; }
      const entry = addStrike(b.user_id);
      const n = reassignLeads(b.user_id);
      if (entry) {
        if (entry.status === "removed") {
          const g = client.guilds.cache.get(ARMY_GUILD);
          const m = g?.members.cache.get(b.user_id);
          if (m) {
            await m.roles.remove(SOLDIER_ROLE).catch(() => {});
            await m.roles.add(RECRUIT_ROLE).catch(() => {});
          }
          await dmUser(b.user_id,
            `⚠️ **Removed from rotation.** You didn't work your batch (no first 10 DMs in 24h, no summary).\n` +
            `Leads were reassigned. Want back in? Message a founder **READY** when you can commit. 🪖`);
          actions.push(`${b.username}: DEMOTED (2 strikes), ${n} leads reassigned`);
        } else {
          await dmUser(b.user_id,
            `⚠️ **Strike ${entry.strikes}/2** — your morning batch hasn't been worked (first 10 DMs within 24h).\n` +
            `Send them tonight or your leads get reassigned and you lose your slot.`);
          actions.push(`${b.username}: strike ${entry.strikes}/2`);
        }
      }
      markBatchWorked(b.id); // acted on this batch; don't double-strike
    }
    const ch = client.channels.cache.get(LEADERSHIP_CH);
    if (ch && ch.isTextBased() && actions.length) {
      await (ch as any).send(`⚖️ **Enforcement sweep:**\n` + actions.map((a) => `• ${a}`).join("\n"));
    }
  } catch (e) {
    console.error("enforcement error:", e);
  }
}, null, true, "Europe/Rome");

// 21:00 daily leaderboard
import { CronJob } from "cron";
import * as path2 from "node:path";
import * as os2 from "node:os";
new CronJob("0 21 * * *", async () => {
  try {
    const sumsFile = path2.join(os2.homedir(), "clipars-army", "summaries.json");
    const sums: Array<{date:string; soldier:string; sent:number; replies:number; dead:number}> =
      fs2.existsSync(sumsFile) ? JSON.parse(fs2.readFileSync(sumsFile, "utf8")) : [];
    const today = new Date().toISOString().slice(0, 10);
    const todays = sums.filter((s) => s.date === today);
    const ch = client.channels.cache.get(WINS_CH);
    if (!ch || !ch.isTextBased()) return;
    if (todays.length === 0) {
      await (ch as any).send("📊 No summaries logged today. Use `!summary <sent> <replies> <dead>`.");
      return;
    }
    const ranked = [...todays].sort((a, b) => b.replies - a.replies);
    const lines = ranked.map((s, i) =>
      `${["🥇","🥈","🥉"][i] || "▫️"} **${s.soldier}** — ${s.sent} sent, **${s.replies} replied**, ${s.dead} dead`);
    await (ch as any).send(`🏆 **DAILY LEADERBOARD — ${today}**\n${lines.join("\n")}`);
  } catch (e) {
    console.error("leaderboard error:", e);
  }
}, null, true, "Europe/Rome");

// ─── Main ─────────────────────────────────────────────────────────────────────
// Never let a stray async error kill the persistent bot (tickets depend on it).
process.on("unhandledRejection", (reason) => {
  console.error("⚠️ Unhandled rejection (kept alive):", reason);
});
process.on("uncaughtException", (err) => {
  console.error("⚠️ Uncaught exception (kept alive):", err);
});

async function main() {
  const token = process.env.DISCORD_TOKEN;
  if (!token) {
    console.error("❌ DISCORD_TOKEN environment variable is not set.");
    console.error("   Create a .env file with: DISCORD_TOKEN=your_token_here");
    process.exit(1);
  }
  try {
    await client.login(token);
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("🚀 Discord MCP Server running on stdio");
  } catch (error) {
    console.error("Fatal error:", error);
    process.exit(1);
  }
}

main();
