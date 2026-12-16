import assert from "node:assert/strict";
import { DateTime } from "luxon";
import { reminderTimeAt, reminderTimeIn } from "./reminder.ts";

const zone = "Europe/Berlin";
const now = DateTime.fromISO("2026-12-16T18:00:00", { zone });
const iso = (t: DateTime | string) =>
  typeof t == "string" ? t : t.toISO({ suppressMilliseconds: true });

Deno.test("reminderTimeIn: adds the amount", () => {
  assert.equal(
    iso(reminderTimeIn(now, 90, "minutes")),
    "2026-12-16T19:30:00+01:00",
  );
  assert.equal(
    iso(reminderTimeIn(now, 2, "weeks")),
    "2026-12-30T18:00:00+01:00",
  );
});

Deno.test("reminderTimeIn: rejects bad input", () => {
  assert.equal(typeof reminderTimeIn(now, 1, "years"), "string");
  assert.equal(typeof reminderTimeIn(now, 0, "minutes"), "string");
  assert.equal(typeof reminderTimeIn(now, -5, "minutes"), "string");
});

Deno.test("reminderTimeAt: later today", () => {
  assert.equal(
    iso(reminderTimeAt(now, { hours: 20, minutes: 15 })),
    "2026-12-16T20:15:00+01:00",
  );
});

Deno.test("reminderTimeAt: time already passed moves to tomorrow", () => {
  assert.equal(
    iso(reminderTimeAt(now, { hours: 9, minutes: 0 })),
    "2026-12-17T09:00:00+01:00",
  );
  assert.equal(
    iso(reminderTimeAt(now, { hours: 18, minutes: 0 })),
    "2026-12-17T18:00:00+01:00",
  );
});

Deno.test("reminderTimeAt: full date", () => {
  assert.equal(
    iso(reminderTimeAt(now, {
      hours: 8,
      minutes: 30,
      seconds: 15,
      year: 2027,
      month: 6,
      day: 1,
    })),
    "2027-06-01T08:30:15+02:00",
  );
});

Deno.test("reminderTimeAt: partial date fills in from today", () => {
  assert.equal(
    iso(reminderTimeAt(now, { hours: 12, minutes: 0, day: 24 })),
    "2026-12-24T12:00:00+01:00",
  );
});

Deno.test("reminderTimeAt: rejects invalid and past dates", () => {
  assert.equal(
    reminderTimeAt(now, {
      hours: 12,
      minutes: 0,
      year: 2027,
      month: 2,
      day: 31,
    }),
    "Dieses Datum gibt es nicht!",
  );
  assert.equal(
    reminderTimeAt(now, { hours: 12, minutes: 0, day: 1 }),
    "Dieser Zeitpunkt liegt in der Vergangenheit!",
  );
});
