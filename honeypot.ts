// This file is shared: keep it identical in all bots that have a honeypot. The
// CI of the other bots compares it with the one in Wissididom/VorarlbergBots.
// Anything that differs between the bots belongs in HoneypotOptions.
import { Buffer } from "node:buffer";
import {
  AttachmentBuilder,
  type GuildMember,
  type Message,
  MessageReferenceType,
  type MessageSnapshot,
  PermissionsBitField,
} from "discord.js";

type DmLanguage = "de" | "en";

export interface HoneypotOptions {
  /** The honeypot channel. The honeypot is off if this is unset or empty. */
  channelId?: string;
  /** Where to log triggers. Nothing is logged if this is unset or empty. */
  logChannelId?: string;
  /** Languages of the DM sent to the user. Defaults to German and English. */
  dmLanguages?: DmLanguage[];
}

const MAX_MESSAGE_LENGTH = 2000; // Discord limit for bot messages
const BAN_REASON = "Honeypot triggered";

const DM_TEXTS = {
  de: {
    warning: (channelName: string) =>
      `Du hast eine Nachricht in den ${channelName} Channel gesendet. Falls du gehackt wurdest ändere deine Passwörter und setze dein Betriebssystem neu auf, für den Fall, dass du dir Malware eingefangen hast.`,
    softBan: "Du wirst gesoftbanned/gekickt.",
  },
  en: {
    warning: (channelName: string) =>
      `You sent a message in the ${channelName} channel. If you've been hacked, change your passwords and reset your operating system, for the case that you've gotten Malware on it.`,
    softBan: "You will be soft-banned/kicked.",
  },
};

function dmText(
  languages: DmLanguage[],
  channelName: string,
  canBan: boolean,
): string {
  return languages
    .map((language) => {
      const { warning, softBan } = DM_TEXTS[language];
      const text = warning(channelName);
      return canBan ? `${text} ${softBan}` : text;
    })
    .join("\n\n");
}

function isBannable(member: GuildMember): boolean {
  try {
    return member.bannable;
  } catch {
    return true; // Unknown because the bot itself isn't cached, so just try it
  }
}

/** Bans and unbans the member. Returns the result for the log. */
async function softBan(member: GuildMember): Promise<string> {
  try {
    await member.ban({
      deleteMessageSeconds: 60 * 60, // last hour
      reason: BAN_REASON,
    });
    console.log(`Honeypot: banned ${member.id}`);
  } catch (err) {
    console.error("Could not ban honeypot user", err);
    return `⚠️ Not banned: ${describeError(err)}`;
  }
  try {
    await member.guild.members.unban(member.id, BAN_REASON);
    console.log(`Honeypot: unbanned ${member.id}`);
  } catch (err) {
    console.error("Could not unban honeypot user", err);
    return `⚠️ Still banned, because unbanning failed: ${describeError(err)}`;
  }
  return "Soft-banned";
}

function describeError(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 200);
}

// Label for the log if a message has no text
function describeMessageWithoutText(
  message: Message | MessageSnapshot,
): string {
  if (message.reference?.type === MessageReferenceType.Forward) {
    return "<Forwarded Message>";
  }
  if (message.stickers.size > 0) {
    const names = message.stickers.map((sticker) => sticker.name).join(", ");
    return `<Sticker: ${names}>`;
  }
  if (message.poll) {
    return `<Poll: ${message.poll.question.text ?? "Unknown question"}>`;
  }
  return "<No Content>";
}

async function logTrigger(
  message: Message,
  logChannelId: string,
  result: string,
) {
  const channel = await message.guild?.channels.fetch(logChannelId);
  if (!channel?.isSendable()) {
    console.error("Could not log honeypot trigger (channel is not sendable)");
    return;
  }
  const { id, username } = message.author;
  const user = `<@${id}> (${username})`;
  const header = `${user} triggered honeypot:\nResult: ${result}\n`;
  // Forwards have no content themselves, only a copy of the original
  const isForward = message.reference?.type === MessageReferenceType.Forward;
  const forward = isForward ? message.messageSnapshots.first() : undefined;
  const source = forward ?? message;
  const label = forward ? "Forwarded Message" : "Message";
  const text = source.content ?? "";
  const prefix = `${header}${label}:\n\`\`\`\n`;
  const suffix = "\n```";
  const maxLength = MAX_MESSAGE_LENGTH - prefix.length - suffix.length;
  const files: AttachmentBuilder[] = [];
  let content = `${header}${label}: ${describeMessageWithoutText(source)}`;
  if (text.length > maxLength) {
    content = `${prefix}${text.slice(0, maxLength - 1)}…${suffix}`;
    const name = forward ? "full-forward.txt" : "full-message.txt";
    files.push(new AttachmentBuilder(Buffer.from(text), { name }));
  } else if (text) {
    content = `${prefix}${text}${suffix}`;
  }
  // Show mentions without pinging anyone, as the text comes from the user
  await channel.send({ content, files, allowedMentions: { parse: [] } });
  // Sent separately, so the text is still logged if this fails and the text
  // file does not count towards the limit of 10 files per message
  if (source.attachments.size > 0) {
    await channel.send({
      content: `Attachments from ${username}:`,
      files: [...source.attachments.values()],
    });
  }
}

/**
 * Soft-bans (bans, then immediately unbans) anyone but administrators who
 * posts in the honeypot channel. Returns whether the honeypot was triggered,
 * in which case the message should not be processed any further.
 */
export async function handleHoneypot(
  message: Message,
  options: HoneypotOptions,
): Promise<boolean> {
  const { channelId, logChannelId, dmLanguages = ["de", "en"] } = options;
  if (!channelId || message.channelId !== channelId) return false;
  console.log("Honeypot post");
  const { member, channel } = message;
  if (!member) return false;
  if (member.permissions.has(PermissionsBitField.Flags.Administrator, false)) {
    return false;
  }
  // The DM has to be sent before the ban, as it may not arrive afterwards
  const canBan = isBannable(member);
  const channelName = channel.isDMBased() ? "DM" : channel.name;
  try {
    await member.send({ content: dmText(dmLanguages, channelName, canBan) });
  } catch (err) {
    console.error("Could not send honeypot DM", err);
  }
  let result =
    "⚠️ Not banned: missing permission or the user's role is too high";
  if (canBan) {
    result = await softBan(member);
  } else {
    console.error(`Honeypot: not allowed to ban ${member.id}`);
  }
  if (logChannelId) {
    try {
      await logTrigger(message, logChannelId, result);
    } catch (err) {
      console.error("Could not log honeypot trigger", err);
    }
  }
  return true;
}
