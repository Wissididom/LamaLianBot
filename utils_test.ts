import assert from "node:assert/strict";
import type { GuildMember } from "discord.js";
import { canModerate, isLeapYear } from "./utils.ts";

function fakeMember(id: string, position: number): GuildMember {
  return {
    id,
    guild: { ownerId: "owner" },
    roles: {
      highest: {
        position,
        comparePositionTo: (other: { position: number }) =>
          position - other.position,
      },
    },
  } as unknown as GuildMember;
}

Deno.test("canModerate: only members with a lower highest role", () => {
  const moderator = fakeMember("mod", 5);
  assert.equal(canModerate(moderator, fakeMember("user", 4)), true);
  assert.equal(canModerate(moderator, fakeMember("user", 5)), false);
  assert.equal(canModerate(moderator, fakeMember("user", 6)), false);
});

Deno.test("canModerate: the owner can moderate everyone", () => {
  assert.equal(
    canModerate(fakeMember("owner", 0), fakeMember("user", 9)),
    true,
  );
});

Deno.test("canModerate: nobody can moderate the owner", () => {
  assert.equal(
    canModerate(fakeMember("mod", 9), fakeMember("owner", 0)),
    false,
  );
});

Deno.test("isLeapYear: divisible by 4", () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2028), true);
});

Deno.test("isLeapYear: not divisible by 4", () => {
  assert.equal(isLeapYear(2025), false);
  assert.equal(isLeapYear(2026), false);
});

Deno.test("isLeapYear: centuries only if divisible by 400", () => {
  assert.equal(isLeapYear(1900), false);
  assert.equal(isLeapYear(2100), false);
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(2400), true);
});
