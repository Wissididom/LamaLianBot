import Database from "./database/sqlite.ts";

import Ban from "./commands/ban.ts";
import Birthday from "./commands/birthday.ts";
import BonbonReminderAuth from "./commands/bonbon-reminder-auth.ts";
import Clear from "./commands/clear.ts";
import ForgetBirthday from "./commands/forget-birthday.ts";
import Kick from "./commands/kick.ts";
import Levels from "./commands/levels.ts";
import LookupUser from "./commands/lookup-user.ts";
import Mute from "./commands/mute.ts";
import NextBirthdays from "./commands/next-birthdays.ts";
import Ping from "./commands/ping.ts";
import Rank from "./commands/rank.ts";
import RememberBirthday from "./commands/remember-birthday.ts";
import Remind from "./commands/remind.ts";
import RoleInfo from "./commands/roleinfo.ts";
import ServerInfo from "./commands/serverinfo.ts";
import SetAvatar from "./commands/set-avatar.ts";
import SetBanner from "./commands/set-banner.ts";
import SetUserBirthday from "./commands/set-user-birthday.ts";
import SetUsername from "./commands/set-username.ts";
import Setup from "./commands/setup.ts";
import Unban from "./commands/unban.ts";
import Unmute from "./commands/unmute.ts";
import UnsetUserBirthday from "./commands/unset-user-birthday.ts";
import UserInfo from "./commands/userinfo.ts";
import Warn from "./commands/warn.ts";
import { GuildMember, Interaction } from "discord.js";

const db = new Database();

export function getDatabase() {
  return db;
}

const commands = [
  Ban,
  Birthday,
  BonbonReminderAuth,
  Clear,
  ForgetBirthday,
  Kick,
  Levels,
  LookupUser,
  Mute,
  NextBirthdays,
  Ping,
  Rank,
  RememberBirthday,
  Remind,
  RoleInfo,
  ServerInfo,
  SetAvatar,
  SetBanner,
  SetUserBirthday,
  SetUsername,
  Setup,
  Unban,
  Unmute,
  UnsetUserBirthday,
  UserInfo,
  Warn,
];

export async function handleApplicationCommands(interaction: Interaction) {
  if (interaction.isCommand()) {
    const command = commands.find((c) => c.name === interaction.commandName);
    if (!command) {
      console.error(`Unknown command: ${interaction.commandName}`);
      return;
    }
    const { name, permissions, runInteraction } = command;
    if (permissions.length < 1) {
      return await runInteraction(interaction, db);
    }
    for (const permission of permissions) {
      if (!interaction.channel) break;
      if (!(interaction.member instanceof GuildMember)) break;
      if (
        !interaction.channel.isDMBased() &&
        interaction.channel.permissionsFor(interaction.member).has(permission)
      ) {
        return await runInteraction(interaction, db);
      }
    }
    return await interaction.reply({
      content:
        `Du hast keine Berechtigung für den Befehl ${name} in diesem Kanal oder auf diesem Server!`,
    });
  }
  /*if (interaction.isAutocomplete()) {
    const command = commands.find((c) => c.name === interaction.commandName);
    return command?.runAutocomplete(interaction, db);
  }*/
}

export function getRegisterArray() {
  return commands.map((command) => command.registerObject().toJSON());
}
