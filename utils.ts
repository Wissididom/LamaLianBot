import {
  AuditLogEvent,
  Guild,
  GuildMemberManager,
  UserResolvable,
} from "discord.js";
import { DateTime } from "luxon";

/**
 * Timezone used for scheduling background workers and birthday dates.
 * BIRTHDAY_TIMEZONE is the old name and is still accepted.
 */
export function getTimezone(): string | undefined {
  return Deno.env.get("TIMEZONE") ?? Deno.env.get("BIRTHDAY_TIMEZONE");
}

export async function fileExists(path: string): Promise<boolean> {
  try {
    await Deno.lstat(path);
    return true;
  } catch (err) {
    if (!(err instanceof Deno.errors.NotFound)) {
      throw err;
    }
    return false;
  }
}

export async function fetchMember(
  memberManager: GuildMemberManager,
  user: UserResolvable,
) {
  try {
    return await memberManager.fetch(user);
  } catch (err) {
    if ((err as Error).name == "DiscordAPIError[10007]") {
      return null;
    }
    throw err;
  }
}

/**
 * Fetches the most recent audit log entry of the given type and returns it
 * only if it targets `targetId`; otherwise returns null.
 */
export async function fetchAuditLogEntry<Event extends AuditLogEvent>(
  guild: Guild,
  type: Event,
  targetId: string,
) {
  const fetchedLogs = await guild.fetchAuditLogs({ limit: 1, type });
  const entry = fetchedLogs.entries.first();
  const target = entry?.target as { id?: string } | null | undefined;
  return entry && target?.id == targetId ? entry : null;
}

export function isLeapYear(year: number): boolean {
  return year % 100 === 0 ? year % 400 === 0 : year % 4 === 0;
}

export function isLeapYearFallbackToday(
  currentDate: DateTime,
): boolean {
  return isLeapYear(currentDate.year) && currentDate.month === 3 &&
    currentDate.day === 1;
}
