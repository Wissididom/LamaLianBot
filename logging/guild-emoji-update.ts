import {
  AttachmentBuilder,
  AuditLogEvent,
  EmbedBuilder,
  Events,
  GuildEmoji,
} from "discord.js";
import { getChannelByEventName } from "../logging.ts";
import { fetchAuditLogEntry } from "../utils.ts";

export default async function handleGuildEmojiUpdate(
  oldEmoji: GuildEmoji,
  newEmoji: GuildEmoji,
) {
  const logChannel = await getChannelByEventName(
    newEmoji.client,
    Events.GuildEmojiUpdate,
  );
  if (!logChannel) return; // Don't handle event, if logChannel is not set
  const emojiUrl = newEmoji.imageURL();
  const emojiAttachment = new AttachmentBuilder(emojiUrl, {
    name: "emoji.gif",
  });
  const embed = new EmbedBuilder()
    .setTitle("Emoji bearbeitet")
    .setDescription(
      `**Emoji <${
        newEmoji.animated ? "a:" : ":"
      }${newEmoji.name}:${newEmoji.id}> ([${newEmoji.name}](${emojiUrl})) bearbeitet**`,
    )
    .setThumbnail("attachment://emoji.gif")
    .setFooter({ text: `Emoji-ID: ${newEmoji.id}` })
    .setTimestamp();
  if (oldEmoji.animated != newEmoji.animated) {
    embed.addFields({
      name: "Animiert",
      value: `${oldEmoji.animated ? "Ja" : "Nein"} -> ${
        newEmoji.animated ? "Ja" : "Nein"
      }`,
      inline: true,
    });
  }
  if (oldEmoji.identifier != newEmoji.identifier) {
    embed.addFields({
      name: "Identifier",
      value: `\`${oldEmoji.identifier}\` -> \`${newEmoji.identifier}\``,
      inline: false,
    });
  }
  if (oldEmoji.managed != newEmoji.managed) {
    embed.addFields({
      name: "Von einer Anwendung verwaltet",
      value: `${oldEmoji.managed ? "Ja" : "Nein"} -> ${
        newEmoji.managed ? "Ja" : "Nein"
      }`,
      inline: true,
    });
  }
  if (oldEmoji.name != newEmoji.name) {
    embed.addFields({
      name: "Name",
      value: `\`${oldEmoji.name}\` -> \`${newEmoji.name}\``,
      inline: true,
    });
  }
  if (oldEmoji.requiresColons != newEmoji.requiresColons) {
    embed.addFields({
      name: "Doppelpunkt erforderlich",
      value: `${oldEmoji.requiresColons ? "Ja" : "Nein"} -> ${
        newEmoji.requiresColons ? "Ja" : "Nein"
      }`,
      inline: true,
    });
  }
  const updater = (await fetchAuditLogEntry(
    newEmoji.guild,
    AuditLogEvent.EmojiUpdate,
    newEmoji.id,
  ))?.executor ?? null;
  if (updater) {
    embed.addFields({
      name: "Moderator",
      value:
        `<@${updater.id}> (\`${updater.displayName}\` - \`${updater.username}\`)`,
      inline: false,
    });
    embed.setFooter({
      text: `Emoji-ID: ${newEmoji.id}; Moderator-ID: ${updater.id}`,
    });
  }
  await logChannel.send({
    embeds: [embed],
    files: [emojiAttachment],
  });
}
