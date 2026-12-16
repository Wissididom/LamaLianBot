import assert from "node:assert/strict";
import { isLeapYear } from "./utils.ts";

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
