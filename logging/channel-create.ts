import { AuditLogEvent, EmbedBuilder, Events, GuildChannel } from "discord.js";
import {
  getChannelByEventName,
  getChannelTypeAsString,
  isIgnored,
} from "../logging.ts";
import { fetchAuditLogEntry } from "../utils.ts";

export default async function handleChannelCreate(channel: GuildChannel) {
  const logChannel = await getChannelByEventName(
    channel.client,
    Events.ChannelCreate,
  );
  if (!logChannel) return; // Don't handle event, if logChannel is not set
  if (await isIgnored(Events.ChannelCreate, { channelIds: [channel.id] })) {
    return;
  }
  const createdTimestamp = Math.floor(
    new Date(channel.createdTimestamp).getTime() / 1000,
  );
  let parent = "Keine Kategorie";
  if (channel.parent) {
    parent = `${channel.parent.name} (${channel.parent.id})`;
  }
  const embed = new EmbedBuilder()
    .setTitle("Kanal erstellt")
    .setDescription(`**Kanal <#${channel.id}> (${channel.name}) erstellt**`)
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
  const creator = (await fetchAuditLogEntry(
    channel.guild,
    AuditLogEvent.ChannelCreate,
    channel.id,
  ))?.executor ?? null;
  if (creator) {
    embed.addFields({
      name: "Moderator",
      value:
        `<@${creator.id}> (\`${creator.displayName}\` - \`${creator.username}\`)`,
      inline: false,
    });
    embed.setFooter({
      text: `Kanal-ID: ${channel.id}; Moderator-ID: ${creator.id}`,
    });
  }
  await logChannel.send({
    embeds: [embed],
  });
}
