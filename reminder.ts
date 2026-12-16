import { DateTime } from "luxon";

type Unit = "weeks" | "days" | "hours" | "minutes" | "seconds";
const UNITS: Unit[] = ["weeks", "days", "hours", "minutes", "seconds"];

/** Reminder time for `/remind in`, or an error message. */
export function reminderTimeIn(
  now: DateTime,
  amount: number,
  unit: string,
): DateTime | string {
  if (!UNITS.includes(unit as Unit)) {
    return `Ungültige Einheit angegeben (${unit})!`;
  }
  if (amount < 1) return "Die Menge muss mindestens 1 sein!";
  return now.plus({ [unit]: amount });
}

/**
 * Reminder time for `/remind at`, or an error message. Date parts that
 * aren't given default to today; if no date is given and the time has
 * already passed today, the reminder is set for tomorrow.
 */
export function reminderTimeAt(
  now: DateTime,
  options: {
    hours: number;
    minutes: number;
    seconds?: number | null;
    year?: number | null;
    month?: number | null;
    day?: number | null;
  },
): DateTime | string {
  const hasDate = options.year != null || options.month != null ||
    options.day != null;
  let time = DateTime.fromObject({
    year: options.year ?? now.year,
    month: options.month ?? now.month,
    day: options.day ?? now.day,
    hour: options.hours,
    minute: options.minutes,
    second: options.seconds ?? 0,
  }, { zone: now.zone });
  if (!time.isValid) return "Dieses Datum gibt es nicht!";
  if (time <= now) {
    if (hasDate) return "Dieser Zeitpunkt liegt in der Vergangenheit!";
    time = time.plus({ days: 1 });
  }
  return time;
}
