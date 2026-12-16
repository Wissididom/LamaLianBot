import assert from "node:assert/strict";
import type { Guild, GuildMember } from "discord.js";
import { getMembershipAtBan, rememberRemovedMember } from "./member-history.ts";

function fakeGuild(cached: Record<string, number | null> = {}) {
  return {
    id: "g",
    members: {
      cache: {
        get: (id: string) =>
          id in cached ? { joinedTimestamp: cached[id] } : undefined,
      },
    },
  } as unknown as Guild;
}
const fakeMember = (guild: Guild, id: string, joinedTimestamp: number | null) =>
  ({ guild, id, joinedTimestamp }) as unknown as GuildMember;

Deno.test({
  name: "getMembershipAtBan: member still cached",
  sanitizeOps: false,
  fn: async () => {
    const guild = fakeGuild({ u1: 1000 });
    assert.deepEqual(await getMembershipAtBan(guild, "u1", 0), {
      wasMember: true,
      joinedTimestamp: 1000,
    });
  },
});

Deno.test({
  name: "getMembershipAtBan: removal event came first",
  sanitizeOps: false,
  fn: async () => {
    const guild = fakeGuild();
    rememberRemovedMember(fakeMember(guild, "u2", 2000));
    assert.deepEqual(await getMembershipAtBan(guild, "u2", 0), {
      wasMember: true,
      joinedTimestamp: 2000,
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
    });
  },
});

Deno.test("getMembershipAtBan: not a member", async () => {
  assert.deepEqual(await getMembershipAtBan(fakeGuild(), "u4", 10), {
    wasMember: false,
  });
});
