import { EmbedBuilder, Interaction, SlashCommandBuilder } from "discord.js";
import { DateTime } from "luxon";
import Database from "../database/sqlite.ts";
import { getTimezone } from "../utils.ts";
import { getUpcomingBirthdays } from "../birthday.ts";

const exportObj = {
  name: "next-birthdays",
  description: "Die nächsten Geburtstage auf dem Server abrufen",
  permissions: [],
  registerObject: () =>
    new SlashCommandBuilder()
      .setName(exportObj.name)
      .setDescription(exportObj.description),
  runInteraction: async (interaction: Interaction, db: Database) => {
    if (interaction.guild?.available && interaction.isChatInputCommand()) {
      await interaction.deferReply();
      const birthdays = await db.getBirthdays();
      if (birthdays) {
        if (birthdays.length < 1) {
          await interaction.editReply({
            embeds: [
              new EmbedBuilder().setDescription(
                `Ich kenne **noch** keine Geburtstage! Es müssen erst welche mit /remember-birthday oder /set-user-birthday hinzugefügt werden!`,
              ),
            ],
            allowedMentions: { parse: [] }, // Prevent pings of other people
          });
          return;
        }
        const groups = getUpcomingBirthdays(
          birthdays,
          DateTime.now().setZone(getTimezone()),
        );
        await interaction.editReply({
          embeds: [
            new EmbedBuilder().setTitle("Bevorstehende Geburtstage").addFields(
              groups.slice(0, 10).map(({ date, birthdays }) => ({
                name: date.toFormat("dd.MM.yyyy"),
                value: birthdays
                  .map(({ birthday, age }) =>
                    age == null
                      ? `<@${birthday.userId}>`
                      : `<@${birthday.userId}> (${age})`
                  )
                  .join("\n"),
                inline: false,
              })),
            ),
          ],
          allowedMentions: { parse: [] }, // Prevent pings of other people
        });
      } else {
        await interaction.editReply({
          embeds: [
            new EmbedBuilder().setDescription(
              `Es konnten keine Geburtstage geladen werden!`,
            ),
          ],
          allowedMentions: { parse: [] }, // Prevent pings of other people
        });
      }
    }
  },
};

export default exportObj;
