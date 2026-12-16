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

export default async function handleMessageDelete(
  message: OmitPartialGroupDMChannel<Message<boolean> | PartialMessage>,
) {
  const logChannel = await getChannelByEventName(
    message.client,
    Events.MessageDelete,
  );
  if (!logChannel) return; // Don't handle event, if logChannel is not set
  if (
    await isIgnored(Events.MessageDelete, {
      channelIds: [
        message.channelId,
        message.channel.isThread() ? message.channel.parentId : null,
      ],
    })
  ) return;
  const timestamp = Math.floor(
    new Date(message.createdTimestamp).getTime() / 1000,
  );
  // Not cached (e.g. sent before a restart): use the stored copy, if any.
  const stored = message.content
    ? undefined
    : getDatabase().getStoredMessage(message.id);
  const content = message.content || stored?.content;
  const authorUser = message.author ??
    (stored
      ? await message.client.users.fetch(stored.authorId).catch(() => null)
      : null);
  const author = message.member
    ? `<@${message.member.id}> (\`${message.member.displayName}\` - \`${message.member.user.username}\` - ${message.member.id})`
    : authorUser
    ? `<@${authorUser.id}> (\`${authorUser.displayName}\` - \`${authorUser.username}\` - ${authorUser.id})`
    : "N/A";
  let memberAvatarAttachment = null;
  if (message.member) {
    memberAvatarAttachment = new AttachmentBuilder(
      message.member.displayAvatarURL(),
      { name: "avatar.gif" },
    );
  } else if (authorUser) {
    memberAvatarAttachment = new AttachmentBuilder(
      authorUser.displayAvatarURL(),
      { name: "avatar.gif" },
    );
  }
  const embed = new EmbedBuilder()
    .setTitle("Nachricht gelöscht")
    .setFields(
      {
        name: "Kanal",
        value: `<#${message.channel.id}> (${
          "name" in message.channel ? message.channel.name : "N/A"
        })`,
        inline: true,
      },
      {
        name: "Nachrichten-ID",
        value: `[${message.id}](${message.url})`,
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
        (message.member ? message.member.id : authorUser?.id) ?? "N/A"
      }`,
    })
    .setTimestamp();
  if (content) {
    embed.setDescription(`**Nachricht**:\n${content}`);
  }
  const attachment = message.attachments.first();
  if (attachment && attachment.contentType?.startsWith("image/")) {
    const imageAttachment = new AttachmentBuilder(attachment.url, {
      name: attachment.name,
    });
    embed.setImage(`attachment://${attachment.name}`);
    if (memberAvatarAttachment) {
      await logChannel.send({
        embeds: [embed],
        files: [memberAvatarAttachment, imageAttachment],
      });
    } else {
      await logChannel.send({
        embeds: [embed],
        files: [imageAttachment],
      });
    }
  } else {
    if (memberAvatarAttachment) {
      await logChannel.send({
        embeds: [embed],
        files: [memberAvatarAttachment],
      });
    } else {
      await logChannel.send({
        embeds: [embed],
      });
    }
  }
}
