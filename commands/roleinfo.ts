import {
  APIRoleTags,
  EmbedBuilder,
  Interaction,
  MessageFlags,
  RoleTagData,
  SlashCommandBuilder,
} from "discord.js";
import Database from "../database/sqlite.ts";

const listTags = (tags: RoleTagData | APIRoleTags) => {
  const tagList = [];
  if ("availableForPurchase" in tags || "available_for_purchase" in tags) {
    tagList.push("Käuflich erwerbbar");
  } else {
    tagList.push("Nicht käuflich erwerbbar");
  }
  if ("botId" in tags) {
    tagList.push(`Gehört zu <@${tags.botId}>`);
  }
  if ("bot_id" in tags) {
    tagList.push(`Gehört zu <@${tags.bot_id}>`);
  }
  if ("guildConnections" in tags || "guild_connections" in tags) {
    tagList.push("Verknüpfte Rolle des Servers");
  }
  if ("integrationId" in tags) {
    tagList.push(`Gehört zur Integration mit der ID ${tags.integrationId}`);
  }
  if ("integration_id" in tags) {
    tagList.push(`Gehört zur Integration mit der ID ${tags.integration_id}`);
  }
  if ("premiumSubscriberRole" in tags || "premium_subscriber" in tags) {
    tagList.push("Booster-Rolle dieses Servers");
  }
  if ("subscriptionListingId" in tags) {
    tagList.push(
      `Abo-SKU-ID dieser Rolle: ${tags.subscriptionListingId}`,
    );
  }
  if ("subscription_listing_id" in tags) {
    tagList.push(
      `Abo-SKU-ID dieser Rolle: ${tags.subscription_listing_id}`,
    );
  }
  return tagList.length > 0 ? tagList.join("\n") : "N/A";
};

const exportObj = {
  name: "roleinfo",
  description: "Zeigt Informationen über eine Rolle in einem Embed an",
  permissions: [],
  registerObject: () =>
    new SlashCommandBuilder()
      .setName(exportObj.name)
      .setDescription(exportObj.description)
      .addRoleOption((option) =>
        option
          .setName("role")
          .setDescription(
            "Die Rolle, dessen Informationen angezeigt werden soll",
          )
          .setRequired(true)
      ),
  runInteraction: async (interaction: Interaction, _db: Database) => {
    if (interaction.guild?.available && interaction.isChatInputCommand()) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      try {
        const role = interaction.options.getRole("role");
        if (!role) {
          await interaction.editReply({
            content:
              "Rolle nicht mitbekommen, also weiß ich nicht, über welche Rolle du Informationen erhalten willst!",
          });
          return;
        }
        const permissionsArray = typeof role.permissions === "string"
          ? [role.permissions]
          : role.permissions.toArray();
        await interaction.editReply({
          embeds: [
            new EmbedBuilder()
              .setAuthor({
                name: role.name,
              })
              .addFields(
                { name: "ID", value: role.id },
                { name: "Name", value: role.name },
                {
                  name: "Farbe",
                  value: `#${
                    role.color.toString(16).toUpperCase().padStart(6, "0")
                  }`,
                },
                {
                  name: "Separat angezeigt",
                  value: role.hoist ? "Ja" : "Nein",
                },
                {
                  name: "Icon",
                  value: role.icon
                    ? `https://cdn.discordapp.com/role-icons/${role.id}/${role.icon}.png`
                    : "N/A",
                },
                {
                  name: "Von einer Anwendung verwaltet",
                  value: role.managed ? "Ja" : "Nein",
                },
                {
                  name: "Berechtigungen",
                  value: permissionsArray.length > 0
                    ? permissionsArray.join(", ")
                    : "Keine Berechtigungen",
                },
                { name: "Position", value: `#${role.position}` },
                {
                  name: "Tags",
                  value: role.tags ? listTags(role.tags) : `N/A`,
                },
              )
              .setThumbnail(
                role.icon
                  ? `https://cdn.discordapp.com/role-icons/${role.id}/${role.icon}.png`
                  : null,
              ),
          ],
        });
      } catch (err) {
        console.error(err);
        await interaction.editReply({ content: (err as Error).toString() });
      }
    }
  },
};

export default exportObj;
