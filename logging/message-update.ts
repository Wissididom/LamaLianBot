import {
  AttachmentBuilder,
  EmbedBuilder,
  Events,
  Message,
  OmitPartialGroupDMChannel,
  PartialMessage,
} from "discord.js";
import { getChannelByEventName, isIgnored } from "../logging.ts";
import { getDatabase } from "../commands.ts";

export default async function handleMessageUpdate(
  oldMessage: OmitPartialGroupDMChannel<Message<boolean> | PartialMessage>,
  newMessage: OmitPartialGroupDMChannel<Message<boolean>>,
) {
  if (newMessage.author.id == newMessage.client.user.id) {
    return; // Don't handle messages sent by the bot itself
  }
  const logChannel = await getChannelByEventName(
    newMessage.client,
    Events.MessageUpdate,
  );
  if (!logChannel) return; // Don't handle event, if logChannel is not set
  if (
    await isIgnored(Events.MessageUpdate, {
      channelIds: [
        newMessage.channelId,
        newMessage.channel.isThread() ? newMessage.channel.parentId : null,
      ],
    })
  ) return;
  const timestamp = Math.floor(
    new Date(newMessage.createdTimestamp).getTime() / 1000,
  );
  const author = newMessage.member
    ? `<@${newMessage.member.id}> (\`${newMessage.member.displayName}\` - \`${newMessage.member.user.username}\` - ${newMessage.member.id})`
    : newMessage.author
    ? `<@${newMessage.author.id}> (\`${newMessage.author.displayName}\` - \`${newMessage.author.username}\` - ${newMessage.author.id})`
    : "N/A";
  // Not cached (e.g. sent before a restart): use the stored copy, if any.
  const oldContent = oldMessage.content ??
    getDatabase().getStoredMessage(newMessage.id)?.content ?? null;
  if (oldContent == newMessage.content) {
    // Don't handle event if content is the same
    return;
  }
  let description;
  if (oldContent) {
    if (newMessage.content) {
      description =
        `**alte Nachricht**:\n${oldContent}\n\n**neue Nachricht**:\n${newMessage.content}`;
    } else {
      description = `**alte Nachricht**:\n${oldContent}`;
    }
  } else {
    if (newMessage.content) {
      description = `**neue Nachricht**:\n${newMessage.content}`;
    } else {
      description = "**Beide Nachrichteninhalte sind leer**";
    }
  }
  const memberAvatarAttachment = new AttachmentBuilder(
    newMessage.member
      ? newMessage.member.displayAvatarURL()
      : newMessage.author?.displayAvatarURL(),
    { name: "avatar.gif" },
  );
  await logChannel.send({
    embeds: [
      new EmbedBuilder()
        .setTitle("Nachricht bearbeitet")
        .setDescription(description)
        .setFields(
          {
            name: "Kanal",
            value: `${
              "name" in newMessage.channel ? newMessage.channel.name : "N/A"
            } (<#${newMessage.channel.id}>)`,
            inline: true,
          },
          {
            name: "Nachrichten-ID",
            value: `[${newMessage.id}](${newMessage.url})`,
            inline: true,
          },
          {
            name: "Nachrichtenautor",
            value: author,
            inline: true,
          },
          {
            name: "Nachricht erstellt",
            value: `<t:${timestamp}:F> (<t:${timestamp}:R>)`,
            inline: true,
          },
        )
        .setThumbnail("attachment://avatar.gif")
        .setFooter({
          text: `Nutzer-ID: ${
            newMessage.member ? newMessage.member.id : newMessage.author.id
          }`,
        })
        .setTimestamp(),
    ],
    files: [memberAvatarAttachment],
  });
}
