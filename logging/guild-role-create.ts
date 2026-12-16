import { AuditLogEvent, EmbedBuilder, Events, Role } from "discord.js";
import { getChannelByEventName, isIgnored } from "../logging.ts";
import { fetchAuditLogEntry } from "../utils.ts";

export default async function handleGuildRoleCreate(role: Role) {
  const logChannel = await getChannelByEventName(
    role.client,
    Events.GuildRoleCreate,
  );
  if (!logChannel) return; // Don't handle event, if logChannel is not set
  if (await isIgnored(Events.GuildRoleCreate, { roleIds: [role.id] })) return;
  const createdTimestamp = Math.floor(
    new Date(role.createdTimestamp).getTime() / 1000,
  );
  const permissionArray = role.permissions.toArray();
  const embed = new EmbedBuilder()
    .setTitle("Rolle erstellt")
    .setDescription(`**Rolle <@&${role.id}> (${role.name}) erstellt**`)
    .setFields(
      {
        name: "Farbe",
        value: role.hexColor,
        inline: true,
      },
      {
        name: "Erstellzeit",
        value: `<t:${createdTimestamp}:F> (<t:${createdTimestamp}:R>)`,
        inline: true,
      },
      {
        name: "Separat angezeigt",
        value: `${role.hoist ? "Ja" : "Nein"}`,
        inline: true,
      },
      {
        name: "Von einer Anwendung verwaltet",
        value: `${role.managed ? "Ja" : "Nein"}`,
        inline: true,
      },
      {
        name: "Von jedem erwähnbar",
        value: `${role.mentionable ? "Ja" : "Nein"}`,
        inline: true,
      },
      {
        name: "Position",
        value: `${role.position}`,
        inline: true,
      },
      {
        name: "Rechte",
        value: permissionArray && permissionArray.length > 0
          ? permissionArray.join(", ")
          : "Keine Rechte",
        inline: false,
      },
    )
    .setFooter({ text: `Rollen-ID: ${role.id}` })
    .setTimestamp();
  const creator =
    (await fetchAuditLogEntry(role.guild, AuditLogEvent.RoleCreate, role.id))
      ?.executor ?? null;
  if (creator) {
    embed.addFields({
      name: "Moderator",
      value:
        `<@${creator.id}> (\`${creator.displayName}\` - \`${creator.username}\`)`,
      inline: false,
    });
    embed.setFooter({
      text: `Rollen-ID: ${role.id}; Moderator-ID: ${creator.id}`,
    });
  }
  await logChannel.send({
    embeds: [embed],
  });
}
