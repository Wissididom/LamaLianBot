import {
  AuditLogEvent,
  DMChannel,
  EmbedBuilder,
  Events,
  GuildChannel,
} from "discord.js";
import {
  getChannelByEventName,
  getChannelTypeAsString,
  isIgnored,
} from "../logging.ts";
import { fetchAuditLogEntry } from "../utils.ts";

export default async function handleChannelDelete(
  channel: DMChannel | GuildChannel,
) {
  const logChannel = await getChannelByEventName(
    channel.client,
    Events.ChannelDelete,
  );
  if (!logChannel) return; // Don't handle event, if logChannel is not set
  if (await isIgnored(Events.ChannelDelete, { channelIds: [channel.id] })) {
    return;
  }
  if (channel instanceof DMChannel) return;
  const createdTimestamp = Math.floor(
    new Date(channel.createdTimestamp).getTime() / 1000,
  );
  let parent = "Keine Kategorie";
  if (channel.parent) {
    parent = `${channel.parent.name} (${channel.parent.id})`;
  }
  const embed = new EmbedBuilder()
    .setTitle("Kanal gelöscht")
    .setDescription(`**Kanal <#${channel.id}> (${channel.name}) gelöscht**`)
    .setFields(
      {
        name: "Kategorie",
        value: parent,
        inline: false,
      },
      {
        name: "Erstellzeit",
        value: `<t:${createdTimestamp}:F> (<t:${createdTimestamp}:R>)`,
        inline: false,
      },
      {
        name: "Position",
        value: `#${channel.position}`,
        inline: false,
      },
      {
        name: "Typ",
        value: `${getChannelTypeAsString(channel.type)}`,
        inline: false,
      },
    )
    .setFooter({ text: `Kanal-ID: ${channel.id}` })
    .setTimestamp();
  const deleter = (await fetchAuditLogEntry(
    channel.guild,
    AuditLogEvent.ChannelDelete,
    channel.id,
  ))?.executor ?? null;
  if (deleter) {
    embed.addFields({
      name: "Moderator",
      value:
        `<@${deleter.id}> (\`${deleter.displayName}\` - \`${deleter.username}\`)`,
      inline: false,
    });
    embed.setFooter({
      text: `Kanal-ID: ${channel.id}; Moderator-ID: ${deleter.id}`,
    });
  }
  await logChannel.send({
    embeds: [embed],
  });
}
