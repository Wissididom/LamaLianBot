import { ChannelType, Client, TextChannel } from "discord.js";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fileExists } from "./utils.ts";

export { default as handleChannelCreate } from "./logging/channel-create.ts";
export { default as handleChannelDelete } from "./logging/channel-delete.ts";
export { default as handleChannelUpdate } from "./logging/channel-update.ts";
export { default as handleGuildEmojiCreate } from "./logging/guild-emoji-create.ts";
export { default as handleGuildEmojiDelete } from "./logging/guild-emoji-delete.ts";
export { default as handleGuildEmojiUpdate } from "./logging/guild-emoji-update.ts";
export { default as handleGuildBanAdd } from "./logging/guild-ban-add.ts";
export { default as handleGuildBanRemove } from "./logging/guild-ban-remove.ts";
export { default as handleGuildMemberAdd } from "./logging/guild-member-add.ts";
export { default as handleGuildMemberRemove } from "./logging/guild-member-remove.ts";
export { default as handleGuildMemberUpdate } from "./logging/guild-member-update.ts";
export { default as handleMessageDelete } from "./logging/message-delete.ts";
export { default as handleMessageUpdate } from "./logging/message-update.ts";
export { default as handleGuildRoleCreate } from "./logging/guild-role-create.ts";
export { default as handleGuildRoleDelete } from "./logging/guild-role-delete.ts";
export { default as handleGuildRoleUpdate } from "./logging/guild-role-update.ts";
export { default as handleUserUpdate } from "./logging/user-update.ts";
export { default as handleVoiceStateUpdate } from "./logging/voice-state-update.ts";

type IgnoreLists = {
  ignoredChannels?: string[];
  ignoredRoles?: string[];
};

type LogConfig = IgnoreLists & {
  loggingChannel: string;
  events: (IgnoreLists & { name: string; channel?: string | null })[];
};

let logConfig: Promise<LogConfig> | undefined;

// Loaded from the working directory rather than relative to this module, so
// it also works in binaries built with `deno compile`: there a relative
// import would look inside the binary, where log-config.ts doesn't exist.
function loadLogConfig(): Promise<LogConfig> {
  logConfig ??= (async () => {
    const path = resolve("log-config.ts");
    if (!(await fileExists(path))) {
      console.error(
        "log-config.ts doesn't exist! Please copy log-config.example.ts to log-config.ts and adjust it's values!",
      );
      Deno.exit(1);
    }
    return (await import(pathToFileURL(path).href)).default;
  })();
  return logConfig;
}

const logChannels: { [key: string]: TextChannel } = {};

async function fetchLogChannel(client: Client, channelId: string) {
  if (!(channelId in logChannels)) {
    const channel = await client.channels.fetch(channelId);
    if (channel instanceof TextChannel) {
      logChannels[channelId] = channel;
    }
  }
  return logChannels[channelId];
}

export async function getChannelByEventName(client: Client, eventName: string) {
  const { events, loggingChannel } = await loadLogConfig();
  const event = events.find((e) => e.name == eventName);
  if (!event) {
    return undefined; // Events not listed in log-config.ts aren't logged.
  }
  return await fetchLogChannel(client, event.channel || loggingChannel);
}

/**
 * Whether an event should not be logged because a channel or role it is
 * about is listed in ignoredChannels / ignoredRoles, either at the top level
 * of log-config.ts or on the event itself.
 */
export async function isIgnored(
  eventName: string,
  ids: {
    channelIds?: (string | null | undefined)[];
    roleIds?: (string | null | undefined)[];
  },
): Promise<boolean> {
  const config = await loadLogConfig();
  const event = config.events.find((e) => e.name == eventName);
  const ignoredChannels = [
    ...(config.ignoredChannels ?? []),
    ...(event?.ignoredChannels ?? []),
  ];
  const ignoredRoles = [
    ...(config.ignoredRoles ?? []),
    ...(event?.ignoredRoles ?? []),
  ];
  return (ids.channelIds ?? []).some((id) =>
    id != null && ignoredChannels.includes(id)
  ) ||
    (ids.roleIds ?? []).some((id) => id != null && ignoredRoles.includes(id));
}

/** Whether `eventName` is listed in log-config.ts and not ignored for `ids`. */
export async function isLogged(
  eventName: string,
  ids: Parameters<typeof isIgnored>[1],
): Promise<boolean> {
  const { events } = await loadLogConfig();
  return events.some((e) => e.name == eventName) &&
    !(await isIgnored(eventName, ids));
}

export function getChannelTypeAsString(type: ChannelType) {
  switch (type) {
    case ChannelType.AnnouncementThread:
      return "Ankündigungsthread";
    case ChannelType.DM:
      return "DM";
    case ChannelType.GroupDM:
      return "Gruppen-DM";
    case ChannelType.GuildAnnouncement:
      return "Ankündigungskanal";
    case ChannelType.GuildCategory:
      return "Kategorie";
    case ChannelType.GuildDirectory:
      return "Kanal im Student Hub";
    case ChannelType.GuildForum:
      return "Forum";
    case ChannelType.GuildMedia:
      return "Medienkanal";
    case ChannelType.GuildStageVoice:
      return "Stage-Kanal";
    case ChannelType.GuildText:
      return "Textkanal";
    case ChannelType.GuildVoice:
      return "Sprachkanal";
    case ChannelType.PrivateThread:
      return "privater Thread";
    case ChannelType.PublicThread:
      return "öffentlicher Thread";
    default:
      return "N/A";
  }
}
