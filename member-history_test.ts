import assert from "node:assert/strict";
import type { Guild, GuildMember } from "discord.js";
import { getMembershipAtBan, rememberRemovedMember } from "./member-history.ts";

// Every member has the @everyone role, whose ID is the guild's ID ("g").
const roles = (ids: string[]) => ({
  cache: new Map(["g", ...ids].map((id) => [id, {}])),
});

function fakeGuild(cached: Record<string, number | null> = {}) {
  const guild = {
    id: "g",
    members: {
      cache: {
        get: (id: string) =>
          id in cached
            ? { guild, joinedTimestamp: cached[id], roles: roles(["mod"]) }
            : undefined,
      },
    },
  };
  return guild as unknown as Guild;
}
const fakeMember = (
  guild: Guild,
  id: string,
  joinedTimestamp: number | null,
  roleIds: string[] = [],
) =>
  ({
    guild,
    id,
    joinedTimestamp,
    roles: roles(roleIds),
  }) as unknown as GuildMember;

Deno.test({
  name: "getMembershipAtBan: member still cached",
  sanitizeOps: false,
  fn: async () => {
    const guild = fakeGuild({ u1: 1000 });
    assert.deepEqual(await getMembershipAtBan(guild, "u1", 0), {
      wasMember: true,
      joinedTimestamp: 1000,
      roleIds: ["mod"],
    });
  },
});

Deno.test({
  name: "getMembershipAtBan: removal event came first",
  sanitizeOps: false,
  fn: async () => {
    const guild = fakeGuild();
    rememberRemovedMember(fakeMember(guild, "u2", 2000, ["vip", "sub"]));
    assert.deepEqual(await getMembershipAtBan(guild, "u2", 0), {
      wasMember: true,
      joinedTimestamp: 2000,
      roleIds: ["vip", "sub"],
    });
  },
});

Deno.test({
  name: "getMembershipAtBan: removal event arrives while waiting",
  sanitizeOps: false,
  fn: async () => {
    const guild = fakeGuild();
    setTimeout(() => rememberRemovedMember(fakeMember(guild, "u3", null)), 10);
    assert.deepEqual(await getMembershipAtBan(guild, "u3", 50), {
      wasMember: true,
      joinedTimestamp: null,
      roleIds: [],
    });
  },
});

Deno.test("getMembershipAtBan: not a member", async () => {
  assert.deepEqual(await getMembershipAtBan(fakeGuild(), "u4", 10), {
    wasMember: false,
  });
});
