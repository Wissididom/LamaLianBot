import {
  EmbedBuilder,
  Interaction,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";
import { DateTime } from "luxon";
import Database from "../database/sqlite.ts";
import { reminderTimeAt, reminderTimeIn } from "../reminder.ts";
import { getTimezone } from "../utils.ts";

const exportObj = {
  name: "remind",
  description: "Reminder verwalten",
  permissions: [],
  registerObject: () =>
    new SlashCommandBuilder()
      .setName(exportObj.name)
      .setDescription(exportObj.description)
      .addSubcommand((subcommand) =>
        subcommand
          .setName("at")
          .setDescription("zu einem gewissen Zeitpunkt erinnern")
          .addStringOption((option) =>
            option
              .setName("topic")
              .setDescription("Der Inhalt an den erinnert werden soll")
              .setRequired(true)
          )
          .addIntegerOption((option) =>
            option
              .setName("hours")
              .setDescription("Die Stunden der Uhrzeit der Erinnerung")
              .setRequired(true)
              .setMinValue(0)
              .setMaxValue(23)
          )
          .addIntegerOption((option) =>
            option
              .setName("minutes")
              .setDescription("Die Minuten der Uhrzeit der Erinnerung")
              .setRequired(true)
              .setMinValue(0)
              .setMaxValue(59)
          )
          .addIntegerOption((option) =>
            option
              .setName("seconds")
              .setDescription("Die Sekunden der Uhrzeit der Erinnerung")
              .setRequired(false)
              .setMinValue(0)
              .setMaxValue(59)
          )
          .addIntegerOption((option) =>
            option
              .setName("year")
              .setDescription("Das Jahr des Datums der Erinnerung")
              .setRequired(false)
              .setMinValue(2000)
              .setMaxValue(3000)
          )
          .addIntegerOption((option) =>
            option
              .setName("month")
              .setDescription("Der Monat des Datums der Erinnerung")
              .setRequired(false)
              .setMinValue(1)
              .setMaxValue(12)
          )
          .addIntegerOption((option) =>
            option
              .setName("day")
              .setDescription("Der Tag des Datums der Erinnerung")
              .setRequired(false)
              .setMinValue(1)
              .setMaxValue(31)
          )
      )
      .addSubcommand((subcommand) =>
        subcommand
          .setName("in")
          .setDescription("in einer gewissen Zeit erinnern")
          .addStringOption((option) =>
            option
              .setName("topic")
              .setDescription("Der Inhalt an den erinnert werden soll")
              .setRequired(true)
          )
          .addIntegerOption((option) =>
            option
              .setName("amount")
              .setDescription(
                "In welcher Menge an Einheiten soll eine Erinnerung gesendet werden",
              )
              .setRequired(true)
              .setMinValue(1)
          )
          .addStringOption((option) =>
            option
              .setName("unit")
              .setDescription(
                "Die Einheit für die Zeit in der erinnert werden soll",
              )
              .setRequired(false)
              .addChoices(
                { name: "Wochen", value: "weeks" },
                { name: "Tage", value: "days" },
                { name: "Stunden", value: "hours" },
                { name: "Minuten", value: "minutes" },
                { name: "Sekunden", value: "seconds" },
              )
          )
      ),
  runInteraction: async (interaction: Interaction, db: Database) => {
    if (!interaction.guild?.available || !interaction.isChatInputCommand()) {
      return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const { options } = interaction;
    const topic = options.getString("topic") ?? "Kein Thema angegeben";
    const now = DateTime.now().setZone(getTimezone());
    const time = options.getSubcommand() == "in"
      ? reminderTimeIn(
        now,
        options.getInteger("amount") ?? 1,
        options.getString("unit") ?? "minutes",
      )
      : reminderTimeAt(now, {
        hours: options.getInteger("hours", true),
        minutes: options.getInteger("minutes", true),
        seconds: options.getInteger("seconds"),
        year: options.getInteger("year"),
        month: options.getInteger("month"),
        day: options.getInteger("day"),
      });
    let reply: string;
    if (typeof time == "string") {
      reply = time;
    } else {
      try {
        await db.addReminder(
          interaction.user.id,
          time.day,
          time.month,
          time.year,
          time.hour,
          time.minute,
          time.second,
          topic,
        );
        reply = `Notiert! Ich werde dich am ${
          time.setLocale("de").toFormat("cccc, 'den' dd.MM.yyyy 'um' HH:mm")
        } Uhr an "${topic}" erinnern (vorausgesetzt DMs sind offen)`;
      } catch (err) {
        reply = `Konnte den Reminder nicht speichern: ${
          (err as Error).message
        }!`;
      }
    }
    await interaction.editReply({
      embeds: [new EmbedBuilder().setDescription(reply)],
      allowedMentions: { parse: [] }, // Prevent pings of other people
    });
  },
};

export default exportObj;
