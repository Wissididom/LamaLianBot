import { AuditLogEvent, EmbedBuilder, Events, Role } from "discord.js";
import { getChannelByEventName, isIgnored } from "../logging.ts";
import { fetchAuditLogEntry } from "../utils.ts";

export default async function handleGuildRoleUpdate(
  oldRole: Role,
  newRole: Role,
) {
  const logChannel = await getChannelByEventName(
    newRole.client,
    Events.GuildRoleUpdate,
  );
  if (!logChannel) return; // Don't handle event, if logChannel is not set
  if (await isIgnored(Events.GuildRoleUpdate, { roleIds: [newRole.id] })) {
    return;
  }
  let fieldsAdded = false;
  const embed = new EmbedBuilder()
    .setTitle("Rolle bearbeitet")
    .setDescription(`**Rolle <@&${newRole.id}> (${newRole.name}) bearbeitet**`)
    .setFooter({ text: `Rollen-ID: ${newRole.id}` })
    .setTimestamp();
  if (oldRole.hexColor != newRole.hexColor) {
    embed.addFields({
      name: "Farbe",
      value: `${oldRole.hexColor} -> ${newRole.hexColor}`,
      inline: true,
    });
    fieldsAdded = true;
  }
  if (oldRole.hoist != newRole.hoist) {
    embed.addFields({
      name: "Separat angezeigt",
      value: `${oldRole.hoist ? "Ja" : "Nein"} -> ${
        newRole.hoist ? "Ja" : "Nein"
      }`,
      inline: true,
    });
    fieldsAdded = true;
  }
  if (oldRole.icon != newRole.icon) {
    embed.addFields({
      name: "Icon",
      value:
        `[altes Icon](${oldRole.iconURL()}) -> [neues Icon](${newRole.iconURL()})`,
      inline: true,
    });
    fieldsAdded = true;
  }
  if (oldRole.managed != newRole.managed) {
    embed.addFields({
      name: "Von einer Anwendung verwaltet",
      value: `${oldRole.managed ? "Ja" : "Nein"} -> ${
        newRole.managed ? "Ja" : "Nein"
      }`,
      inline: true,
    });
    fieldsAdded = true;
  }
  if (oldRole.mentionable != newRole.mentionable) {
    embed.addFields({
      name: "Von jedem erwähnbar",
      value: `${oldRole.mentionable ? "Ja" : "Nein"} -> ${
        newRole.mentionable ? "Ja" : "Nein"
      }`,
      inline: true,
    });
    fieldsAdded = true;
  }
  if (oldRole.name != newRole.name) {
    embed.addFields({
      name: "Name",
      value: `\`${oldRole.name}\` -> \`${newRole.name}\``,
      inline: true,
    });
    fieldsAdded = true;
  }
  if (oldRole.position != newRole.position) {
    embed.addFields({
      name: "Position",
      value: `#${oldRole.position} -> #${newRole.position}`,
      inline: true,
    });
    fieldsAdded = true;
  }
  if (oldRole.permissions != newRole.permissions) {
    const oldArray = oldRole.permissions.toArray();
    const newArray = newRole.permissions.toArray();
    const oldJoined = oldArray.join(", ");
    const newJoined = newArray.join(", ");
    if (oldJoined != newJoined) {
      embed.addFields({
        name: "Rechte",
        value: `${
          oldArray && oldArray.length > 0 ? oldJoined : "Keine Rechte"
        } -> ${newArray && newArray.length > 0 ? newJoined : "Keine Rechte"}`,
        inline: false,
      });
      fieldsAdded = true;
    }
  }
  const updater = (await fetchAuditLogEntry(
    newRole.guild,
    AuditLogEvent.RoleUpdate,
    newRole.id,
  ))?.executor ?? null;
  if (updater) {
    embed.addFields({
      name: "Moderator",
      value:
        `<@${updater.id}> (\`${updater.displayName}\` - \`${updater.username}\`)`,
      inline: false,
    });
    embed.setFooter({
      text: `Rollen-ID: ${newRole.id}; Moderator-ID: ${updater.id}`,
    });
    fieldsAdded = true;
  }
  if (!fieldsAdded) return;
  await logChannel.send({
    embeds: [embed],
  });
}
