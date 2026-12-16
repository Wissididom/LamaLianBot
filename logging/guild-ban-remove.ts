import {
  AttachmentBuilder,
  AuditLogEvent,
  EmbedBuilder,
  Events,
  GuildBan,
} from "discord.js";
import { getChannelByEventName } from "../logging.ts";
import { fetchAuditLogEntry } from "../utils.ts";

export default async function handleGuildBanRemove(ban: GuildBan) {
  const logChannel = await getChannelByEventName(
    ban.client,
    Events.GuildBanRemove,
  );
  if (!logChannel) return; // Don't handle event, if logChannel is not set
  const fetchedUnbanner = await fetchAuditLogEntry(
    ban.guild,
    AuditLogEvent.MemberBanRemove,
    ban.user.id,
  );
  if (!ban.reason) {
    ban.reason = fetchedUnbanner?.reason;
  }
  const unbanner = fetchedUnbanner?.executor;
  const createdTimestamp = Math.floor(
    new Date(ban.user.createdTimestamp).getTime() / 1000,
  );
  const banUserAvatarAttachment = new AttachmentBuilder(
    ban.user.displayAvatarURL(),
    { name: "avatar.gif" },
  );
  await logChannel.send({
    embeds: [
      new EmbedBuilder()
        .setTitle("Mitglied entbannt")
        .setDescription(
          `**<@${ban.user.id}> (\`${ban.user.displayName}\` - \`${ban.user.username}\` - ${ban.user.id})**`,
        )
        .setThumbnail("attachment://avatar.gif")
        .setFields(
          {
            name: "Server",
            value: `${ban.guild.name} (${ban.guild.id})`,
            inline: true,
          },
          {
            name: "Account erstellt",
            value: `<t:${createdTimestamp}:F> (<t:${createdTimestamp}:R>)`,
            inline: true,
          },
          {
            name: "Moderator",
            value: unbanner
              ? `<@${unbanner.id}> (\`${unbanner.displayName}\` - \`${unbanner.username}\` - ${unbanner.id})`
              : "N/A",
            inline: true,
          },
          {
            name: "Begründung",
            value: ban.reason ? ban.reason : "N/A",
            inline: true,
          },
        )
        .setFooter({
          text: `Nutzer-ID: ${ban.user.id}; Moderator-ID: ${
            unbanner ? unbanner.id : "N/A"
          }`,
        })
        .setTimestamp(),
    ],
    files: [banUserAvatarAttachment],
  });
}
