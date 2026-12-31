import {
  ActivityType,
  Client,
  Events,
  GatewayIntentBits,
  GuildMember,
  Interaction,
  Message,
  Partials,
} from "discord.js";

import {
  getDatabase,
  getRegisterArray,
  handleApplicationCommands,
} from "./commands.ts";
import { scheduleWorkers } from "./background-worker/background-worker.ts";
import {
  handleChannelCreate,
  handleChannelDelete,
  handleChannelUpdate,
  handleGuildBanAdd,
  handleGuildBanRemove,
  handleGuildEmojiCreate,
  handleGuildEmojiDelete,
  handleGuildEmojiUpdate,
  handleGuildMemberAdd,
  handleGuildMemberRemove,
  handleGuildMemberUpdate,
  handleGuildRoleCreate,
  handleGuildRoleDelete,
  handleGuildRoleUpdate,
  handleMessageDelete,
  handleMessageUpdate,
  handleUserUpdate,
  handleVoiceStateUpdate,
} from "./logging.ts";
import { handleLevelling } from "./levelling.ts";
import { syncCommands } from "./command-sync.ts";
import { handleHoneypot } from "./honeypot.ts";
import { rememberRemovedMember } from "./member-history.ts";
import { forgetStoredMessage, storeMessage } from "./message-store.ts";

const exitHandler = async (signal: string) => {
  console.log(`Received ${signal}`);
  await getDatabase().close();
  Deno.exit(0);
};

Deno.addSignalListener("SIGINT", () => exitHandler("SIGINT"));
Deno.addSignalListener("SIGTERM", () => exitHandler("SIGTERM"));
addEventListener("unhandledrejection", (event) => {
  // Keep the bot running if an async event handler fails (e.g. missing
  // audit-log permission or a deleted log channel).
  event.preventDefault();
  console.error("Unhandled Rejection:", event.reason);
});
addEventListener("error", async (event) => {
  console.error("Uncaught Exception:", event.error);
  await getDatabase().close();
  Deno.exit(1);
});

const client = new Client({
  intents: [
    GatewayIntentBits.AutoModerationConfiguration,
    GatewayIntentBits.AutoModerationExecution,
    GatewayIntentBits.DirectMessageReactions,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildExpressions,
    GatewayIntentBits.GuildIntegrations,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildScheduledEvents,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.Guilds,
    GatewayIntentBits.MessageContent,
  ],
  partials: [
    Partials.User,
    Partials.Channel,
    Partials.GuildMember,
    Partials.Message,
    Partials.Reaction,
  ],
});

client.on(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
  readyClient.user.setActivity({
    name: "twitch.tv/lamalian",
    type: ActivityType.Watching,
  });
  scheduleWorkers(readyClient, getDatabase());
  await syncCommands(
    readyClient.rest,
    readyClient.application.id,
    getRegisterArray(),
  );
  // Load every member once, so leave/kick/ban logs always know a member's
  // roles and join date. discord.js keeps the cache up to date afterwards.
  for (const guild of readyClient.guilds.cache.values()) {
    guild.members.fetch()
      .then((members) =>
        console.log(`Cached ${members.size} members of ${guild.name}`)
      )
      .catch((err) =>
        console.error(`Failed to fetch members of ${guild.name}:`, err)
      );
  }
});

client.on(Events.MessageCreate, async (msg: Message) => {
  storeMessage(msg).catch((err) =>
    console.error(`Failed to store message ${msg.id}:`, err)
  );
  if (msg.author.system) {
    return; // Ignore system messages
  } else if (msg.author.bot) {
    return; // Ignore bot messages
  } else {
    const honeypotTriggered = await handleHoneypot(msg, {
      channelId: Deno.env.get("HONEYPOT_CHANNEL"),
      logChannelId: Deno.env.get("HONEYPOT_LOG_CHANNEL"),
    });
    if (honeypotTriggered) return; // Don't give XP for the message
    if (Deno.env.get("USE_LEVELLING")?.toLowerCase() == "true") {
      await handleLevelling(getDatabase(), msg);
    }
  }
});

client.on(Events.InteractionCreate, async (interaction: Interaction) => {
  await handleApplicationCommands(interaction);
});

client.on(Events.ChannelCreate, handleChannelCreate);

client.on(Events.ChannelDelete, handleChannelDelete);

client.on(Events.ChannelUpdate, handleChannelUpdate);

client.on(Events.GuildEmojiCreate, handleGuildEmojiCreate);

client.on(Events.GuildEmojiDelete, handleGuildEmojiDelete);

client.on(Events.GuildEmojiUpdate, handleGuildEmojiUpdate);

client.on(Events.GuildBanAdd, handleGuildBanAdd);

client.on(Events.GuildBanRemove, handleGuildBanRemove);

client.on(Events.GuildMemberAdd, async (member: GuildMember) => {
  // TODO: Maybe Welcome messages
  return await handleGuildMemberAdd(member);
});

client.on(Events.GuildMemberRemove, rememberRemovedMember);

client.on(Events.GuildMemberRemove, handleGuildMemberRemove);

client.on(Events.GuildMemberUpdate, handleGuildMemberUpdate);

// The log handlers read the stored copy, so only update or forget it after
// they are done.
client.on(Events.MessageDelete, async (message) => {
  try {
    await handleMessageDelete(message);
  } finally {
    forgetStoredMessage(message.id);
  }
});

client.on(Events.MessageUpdate, async (oldMessage, newMessage) => {
  try {
    await handleMessageUpdate(oldMessage, newMessage);
  } finally {
    await storeMessage(newMessage);
  }
});

client.on(Events.GuildRoleCreate, handleGuildRoleCreate);

client.on(Events.GuildRoleDelete, handleGuildRoleDelete);

client.on(Events.GuildRoleUpdate, handleGuildRoleUpdate);

client.on(Events.UserUpdate, handleUserUpdate);

client.on(Events.VoiceStateUpdate, handleVoiceStateUpdate);

if (!Deno.env.has("DISCORD_TOKEN")) {
  console.log(
    "DISCORD_TOKEN not found! You must specify your Discord bot token as DISCORD_TOKEN environment variable or put it in a `.env` file.",
  );
} else {
  client.login(Deno.env.get("DISCORD_TOKEN"));
}
