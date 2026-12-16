import { Interaction, MessageFlags, SlashCommandBuilder } from "discord.js";
import Database from "../database/sqlite.ts";

const exportObj = {
  name: "bonbon-reminder-auth",
  description: "Gibt die Links zum Autorisieren der Bonbon-Erinnerung aus",
  permissions: [],
  registerObject: () =>
    new SlashCommandBuilder()
      .setName(exportObj.name)
      .setDescription(exportObj.description),
  runInteraction: async (interaction: Interaction, _db: Database) => {
    if (interaction.guild?.available && interaction.isChatInputCommand()) {
      const clientId = Deno.env.get("TWITCH_CLIENT_ID");
      const streamerAuthUrl =
        `https://id.twitch.tv/oauth2/authorize?client_id=${clientId}&redirect_uri=http://localhost&response_type=code&scope=${
          encodeURIComponent("channel:bot")
        }`;
      const chatterAuthUrl =
        `https://id.twitch.tv/oauth2/authorize?client_id=${clientId}&redirect_uri=http://localhost&response_type=code&scope=${
          encodeURIComponent(
            "user:write:chat moderator:manage:announcements user:bot",
          )
        }`;
      await interaction.reply({
        content:
          `Streamer-Account: [Autorisieren](<${streamerAuthUrl}>)\nChatter-Account: [Autorisieren](<${chatterAuthUrl}>)\nNach der Autorisierung kommt eine Seite, die nicht geladen werden kann. Wenn in der URL nichts von error steht, hat alles geklappt.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};

export default exportObj;
