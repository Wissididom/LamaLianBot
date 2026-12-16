import { Events, Message } from "discord.js";
import { getDatabase } from "./commands.ts";
import { isLogged } from "./logging.ts";

// Messages are stored so that deletions and edits can be logged even when the
// message isn't in discord.js's cache (e.g. it was sent before a restart).
// Only messages that would actually show up in a log are stored, and only for
// MESSAGE_RETENTION_DAYS days after they were sent or last edited.

/** Days to keep stored messages (MESSAGE_RETENTION_DAYS, default 30, 0 = off). */
export function retentionDays(): number {
  const days = Number(Deno.env.get("MESSAGE_RETENTION_DAYS") ?? 30);
  return Number.isFinite(days) && days >= 0 ? days : 30;
}

async function shouldStore(message: Message): Promise<boolean> {
  if (retentionDays() == 0 || !message.inGuild() || message.system) {
    return false;
  }
  if (message.author.id == message.client.user.id) return false;
  const ids = {
    channelIds: [
      message.channelId,
      message.channel.isThread() ? message.channel.parentId : null,
    ],
  };
  return await isLogged(Events.MessageDelete, ids) ||
    await isLogged(Events.MessageUpdate, ids);
}

/** Stores a new or edited message (or forgets it if it has no text anymore). */
export async function storeMessage(message: Message) {
  if (!message.content) {
    getDatabase().deleteStoredMessage(message.id);
    return;
  }
  if (!(await shouldStore(message))) return;
  getDatabase().storeMessage({
    id: message.id,
    channelId: message.channelId,
    authorId: message.author.id,
    content: message.content,
    createdTimestamp: message.createdTimestamp,
    storedAt: Date.now(),
  });
}

export function forgetStoredMessage(id: string) {
  getDatabase().deleteStoredMessage(id);
}
