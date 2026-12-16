import type { Guild, GuildMember, PartialGuildMember } from "discord.js";

// Discord sends both "member removed" and "ban added" when a member is
// banned, in no guaranteed order, and discord.js drops the member from its
// cache on removal. Remember removals briefly so the ban log can still tell
// whether the user was a member and since when.
const REMEMBER_MS = 60_000;
type RemovedMember = { joinedTimestamp: number | null; roleIds: string[] };
const recentlyRemoved = new Map<string, RemovedMember>();

function roleIdsOf(member: GuildMember | PartialGuildMember): string[] {
  // The @everyone role has the guild's ID.
  return [...member.roles.cache.keys()].filter((id) => id != member.guild.id);
}

export function rememberRemovedMember(
  member: GuildMember | PartialGuildMember,
) {
  const key = `${member.guild.id}:${member.id}`;
  recentlyRemoved.set(key, {
    joinedTimestamp: member.joinedTimestamp,
    roleIds: roleIdsOf(member),
  });
  Deno.unrefTimer(setTimeout(() => recentlyRemoved.delete(key), REMEMBER_MS));
}

export type Membership =
  | ({ wasMember: true } & RemovedMember)
  | { wasMember: false };

/**
 * Whether `userId` was a member of `guild` when they were banned. If the
 * removal event hasn't arrived yet, waits briefly for it.
 */
export async function getMembershipAtBan(
  guild: Guild,
  userId: string,
  waitMs = 3000,
): Promise<Membership> {
  const lookup = (): Membership | null => {
    const member = guild.members.cache.get(userId);
    if (member) {
      return {
        wasMember: true,
        joinedTimestamp: member.joinedTimestamp,
        roleIds: roleIdsOf(member),
      };
    }
    const removed = recentlyRemoved.get(`${guild.id}:${userId}`);
    return removed ? { wasMember: true, ...removed } : null;
  };
  const found = lookup();
  if (found) return found;
  await new Promise((resolve) => setTimeout(resolve, waitMs));
  return lookup() ?? { wasMember: false };
}
