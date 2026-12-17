import assert from "node:assert/strict";
import { getLevel, getXpForLevel } from "./levelling.ts";

Deno.test("getXpForLevel: matches the table of Mee6", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 10, 20].map(getXpForLevel),
    [0, 100, 255, 475, 4675, 23850],
  );
});

Deno.test("getLevel: changes exactly at the required XP", () => {
  assert.deepEqual([0, 99, 100, 254, 255].map(getLevel), [0, 0, 1, 1, 2]);
});
