import {
  EmbedBuilder,
  GuildMember,
  Interaction,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";
import Database from "../database/sqlite.ts";
import { searchMembers } from "../member-search.ts";
import { fetchMember } from "../utils.ts";

const exportObj = {
  name: "lookup-user",
  description:
    "Sucht Mitglieder nach Benutzername, Anzeigename, Nickname oder ID",
  permissions: [],
  registerObject: () =>
    new SlashCommandBuilder()
      .setName(exportObj.name)
      .setDescription(exportObj.description)
      .addStringOption((option) =>
        option
          .setName("query")
          .setDescription("Name (oder Teil davon) bzw. ID des Mitglieds")
          .setRequired(true)
      ),
  runInteraction: async (interaction: Interaction, _db: Database) => {
    if (!interaction.guild?.available || !interaction.isChatInputCommand()) {
      return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const query = interaction.options.getString("query", true);
    const candidates: (GuildMember)[] = [
      ...interaction.guild.members.cache.values(),
    ];
    // A member that isn't cached can still be found by ID.
    if (
      /^\d{17,20}$/.test(query.trim()) &&
      !interaction.guild.members.cache.has(query.trim())
    ) {
      const member = await fetchMember(
        interaction.guild.members,
        query.trim(),
      );
      if (member) candidates.push(member);
    }
    const results = searchMembers(
      candidates.map((member) => ({
        id: member.id,
        username: member.user.username,
        globalName: member.user.globalName,
        nickname: member.nickname,
        member,
      })),
      query,
    );
    const embed = new EmbedBuilder().setTitle(`Suche nach „${query}“`);
    if (results.length == 0) {
      embed.setDescription("Keine passenden Mitglieder gefunden.");
    } else {
      embed.setDescription(
        results.map(({ member }) => {
          const joined = member.joinedTimestamp
            ? `, beigetreten <t:${Math.floor(member.joinedTimestamp / 1000)}:R>`
            : "";
          return `<@${member.id}> (\`${member.displayName}\` - \`${member.user.username}\`)\nID: \`${member.id}\`${joined}`;
        }).join("\n\n"),
      );
      if (results.length == 10) {
        embed.setFooter({
          text: "Nur die ersten 10 Treffer, bitte genauer suchen.",
        });
      }
    }
    await interaction.editReply({
      embeds: [embed],
      allowedMentions: { parse: [] }, // Prevent pings of other people
    });
  },
};

export default exportObj;
