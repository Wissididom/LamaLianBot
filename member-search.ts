export type SearchableMember = {
  id: string;
  username: string;
  globalName: string | null;
  nickname: string | null;
};

/**
 * Members whose ID, username, global display name or server nickname match
 * `query` (case-insensitive). Exact matches come first, then names starting
 * with the query, then names containing it.
 */
export function searchMembers<T extends SearchableMember>(
  members: Iterable<T>,
  query: string,
  limit = 10,
): T[] {
  const q = query.trim().toLowerCase().replace(/^@/, "");
  if (!q) return [];
  const scored: { member: T; score: number }[] = [];
  for (const member of members) {
    if (member.id == q) {
      scored.push({ member, score: 0 });
      continue;
    }
    const names = [member.username, member.globalName, member.nickname]
      .filter((name): name is string => !!name)
      .map((name) => name.toLowerCase());
    const score = names.some((name) => name == q)
      ? 1
      : names.some((name) => name.startsWith(q))
      ? 2
      : names.some((name) => name.includes(q))
      ? 3
      : null;
    if (score != null) scored.push({ member, score });
  }
  return scored
    .sort((a, b) =>
      a.score - b.score || a.member.username.localeCompare(b.member.username)
    )
    .slice(0, limit)
    .map(({ member }) => member);
}
