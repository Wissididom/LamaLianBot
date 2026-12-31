// This file is shared: keep it identical in all bots that use it. The CI of the
// other bots compares it with the one in Wissididom/VorarlbergBots.
import {
  ApplicationCommandType,
  type REST,
  type RESTGetAPIApplicationCommandsResult,
  type RESTPostAPIApplicationCommandsJSONBody,
  Routes,
} from "discord.js";

export type SyncResult = "unchanged" | "updated" | "failed";

/** Fields Discord assigns or derives, which the bot never sends. */
const SERVER_FIELDS = new Set([
  "id",
  "application_id",
  "guild_id",
  "version",
  "dm_permission", // Deprecated, Discord derives it from `contexts`
]);

/** Fields Discord fills in with the settings of the app if they aren't sent. */
const APP_DEFAULT_FIELDS = ["integration_types", "contexts"];

/** Whether Discord leaves out a field with this value. */
function isEmpty(value: unknown): boolean {
  if (value === undefined || value === null || value === false) return true;
  return typeof value === "object" && Object.keys(value).length === 0;
}

/**
 * Brings a command into the form Discord stores it in: without empty and
 * default values and with trimmed strings. The order of options and choices is
 * kept, because Discord shows them in that order.
 */
function normalize(value: unknown): unknown {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(normalize);
  if (value === null || typeof value !== "object") return value;
  const normalized: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    if (SERVER_FIELDS.has(key)) continue;
    const field = normalize((value as Record<string, unknown>)[key]);
    if (!isEmpty(field)) normalized[key] = field;
  }
  return normalized;
}

function isSameCommand(registered: object, desired: object): boolean {
  const type = ApplicationCommandType.ChatInput; // Default if it isn't sent
  const a = normalize({ type, ...registered }) as Record<string, unknown>;
  const b = normalize({ type, ...desired }) as Record<string, unknown>;
  for (const field of APP_DEFAULT_FIELDS) {
    if (!(field in b)) delete a[field];
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Names of the commands that are new, changed or no longer exist. */
export function changedCommands(
  registered: readonly { name: string }[],
  desired: readonly { name: string }[],
): string[] {
  const old = new Map(registered.map((command) => [command.name, command]));
  const changed: string[] = [];
  for (const command of desired) {
    const oldCommand = old.get(command.name);
    if (!oldCommand || !isSameCommand(oldCommand, command)) {
      changed.push(command.name);
    }
    old.delete(command.name);
  }
  return [...changed, ...old.keys()];
}

/**
 * Registers the slash commands at Discord if they differ from the ones Discord
 * has. A normal restart only reads them. Otherwise the whole list is replaced,
 * which also removes commands the bot no longer has. Never throws: if it fails,
 * the bot keeps running with the commands Discord already has.
 */
export async function syncCommands(
  rest: Pick<REST, "get" | "put">,
  applicationId: string,
  desired: RESTPostAPIApplicationCommandsJSONBody[],
): Promise<SyncResult> {
  const route = Routes.applicationCommands(applicationId);
  try {
    // Without this, Discord leaves out localizations and every localized
    // command would look changed
    const query = new URLSearchParams({ with_localizations: "true" });
    const registered = await rest.get(route, { query });
    const changed = changedCommands(
      registered as RESTGetAPIApplicationCommandsResult,
      desired,
    );
    if (changed.length === 0) {
      console.log(`Slash commands are up to date (${desired.length})`);
      return "unchanged";
    }
    await rest.put(route, { body: desired });
    const names = changed.join(", ");
    console.log(
      `Registered ${desired.length} slash commands, changed: ${names}`,
    );
    return "updated";
  } catch (err) {
    console.error("Could not sync the slash commands with Discord", err);
    return "failed";
  }
}
