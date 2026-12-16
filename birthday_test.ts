import assert from "node:assert/strict";
import { DateTime } from "luxon";
import {
  ageInYear,
  celebrationDate,
  getUpcomingBirthdays,
  isBirthdayOn,
} from "./birthday.ts";

const zone = "Europe/Berlin";
const at = (iso: string) => DateTime.fromISO(iso, { zone });
const leapDay = { year: 2000, month: 2, day: 29 };

Deno.test("celebrationDate: normal date", () => {
  assert.equal(
    celebrationDate({ year: null, month: 5, day: 6 }, 2026, zone).toISODate(),
    "2026-05-06",
  );
});

Deno.test("celebrationDate: Feb 29 is Mar 1 in non-leap years", () => {
  assert.equal(celebrationDate(leapDay, 2026, zone).toISODate(), "2026-03-01");
  assert.equal(celebrationDate(leapDay, 2028, zone).toISODate(), "2028-02-29");
});

Deno.test("isBirthdayOn: matches day regardless of time", () => {
  const b = { year: null, month: 12, day: 16 };
  assert.equal(isBirthdayOn(b, at("2026-12-16T00:00")), true);
  assert.equal(isBirthdayOn(b, at("2026-12-16T23:59")), true);
  assert.equal(isBirthdayOn(b, at("2026-12-17T00:00")), false);
});

Deno.test("isBirthdayOn: Feb 29 celebrated exactly once per year", () => {
  // Non-leap year: Mar 1 only.
  assert.equal(isBirthdayOn(leapDay, at("2026-02-28T12:00")), false);
  assert.equal(isBirthdayOn(leapDay, at("2026-03-01T12:00")), true);
  // Leap year: Feb 29 only, not again on Mar 1.
  assert.equal(isBirthdayOn(leapDay, at("2028-02-29T12:00")), true);
  assert.equal(isBirthdayOn(leapDay, at("2028-03-01T12:00")), false);
});

Deno.test("isBirthdayOn: uses the given timezone", () => {
  // 23:30 UTC on Dec 15 is already Dec 16 in Berlin.
  const now = DateTime.fromISO("2026-12-15T23:30", { zone: "UTC" }).setZone(
    zone,
  );
  assert.equal(isBirthdayOn({ year: null, month: 12, day: 16 }, now), true);
});

Deno.test("ageInYear", () => {
  assert.equal(ageInYear({ year: 2000, month: 5, day: 6 }, 2026), 26);
  assert.equal(ageInYear({ year: null, month: 5, day: 6 }, 2026), null);
});

Deno.test("getUpcomingBirthdays: today counts as upcoming", () => {
  const groups = getUpcomingBirthdays(
    [{ year: 2000, month: 12, day: 16 }],
    at("2026-12-16T18:00"),
  );
  assert.equal(groups[0].date.toISODate(), "2026-12-16");
  assert.equal(groups[0].birthdays[0].age, 26);
});

Deno.test("getUpcomingBirthdays: past dates move to next year", () => {
  const groups = getUpcomingBirthdays(
    [{ year: 2000, month: 5, day: 6 }],
    at("2026-12-16T18:00"),
  );
  assert.equal(groups[0].date.toISODate(), "2027-05-06");
  assert.equal(groups[0].birthdays[0].age, 27);
});

Deno.test("getUpcomingBirthdays: Feb 29 in non-leap year", () => {
  const groups = getUpcomingBirthdays([leapDay], at("2026-12-16T18:00"));
  assert.equal(groups[0].date.toISODate(), "2027-03-01");
  assert.equal(groups[0].birthdays[0].age, 27);
});

Deno.test("getUpcomingBirthdays: groups same day and sorts by date", () => {
  const a = { year: null, month: 1, day: 5, userId: "a" };
  const b = { year: 1990, month: 12, day: 20, userId: "b" };
  const c = { year: null, month: 1, day: 5, userId: "c" };
  const groups = getUpcomingBirthdays([a, b, c], at("2026-12-16T18:00"));
  assert.deepEqual(
    groups.map((g) => [
      g.date.toISODate(),
      g.birthdays.map((x) => x.birthday.userId),
    ]),
    [["2026-12-20", ["b"]], ["2027-01-05", ["a", "c"]]],
  );
});
