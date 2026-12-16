import assert from "node:assert/strict";
import { searchMembers } from "./member-search.ts";

const members = [
  { id: "1", username: "lamalian", globalName: "LamaLian", nickname: null },
  { id: "2", username: "lama_fan", globalName: null, nickname: "Lamafan 🦙" },
  { id: "3", username: "bob", globalName: "Bobby", nickname: "der lama" },
  { id: "4", username: "alice", globalName: "Alice", nickname: null },
];
const ids = (query: string, limit?: number) =>
  searchMembers(members, query, limit).map((m) => m.id);

Deno.test("searchMembers: exact, then prefix, then substring", () => {
  assert.deepEqual(ids("lamalian"), ["1"]);
  assert.deepEqual(ids("lama"), ["2", "1", "3"]);
});

Deno.test("searchMembers: case-insensitive, matches all name kinds", () => {
  assert.deepEqual(ids("BOBBY"), ["3"]);
  assert.deepEqual(ids("Der Lama"), ["3"]);
  assert.deepEqual(ids("🦙"), ["2"]);
});

Deno.test("searchMembers: by ID and with leading @", () => {
  assert.deepEqual(ids("4"), ["4"]);
  assert.deepEqual(ids("@alice"), ["4"]);
});

Deno.test("searchMembers: no or empty match, limit", () => {
  assert.deepEqual(ids("zzz"), []);
  assert.deepEqual(ids("   "), []);
  assert.deepEqual(ids("a", 2).length, 2);
});
