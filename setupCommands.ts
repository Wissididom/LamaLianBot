import {
  REST,
  RESTGetAPICurrentUserResult,
  RESTPutAPIApplicationCommandsResult,
  Routes,
} from "discord.js";
import { getRegisterArray } from "./commands.ts";

const token = Deno.env.get("DISCORD_TOKEN");
if (!token) {
  throw new Error(
    "DISCORD_TOKEN not found! You must setup the DISCORD_TOKEN before running this bot.",
  );
}

const rest = new REST().setToken(token);
const registerArray = getRegisterArray();
console.log(
  `Started refreshing ${registerArray.length} application (/) commands.`,
);
const user = await rest.get(Routes.user()) as RESTGetAPICurrentUserResult;
const data = await rest.put(Routes.applicationCommands(user.id), {
  body: registerArray,
}) as RESTPutAPIApplicationCommandsResult;
console.log(`Successfully reloaded ${data.length} application (/) commands.`);
