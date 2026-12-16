import { DateTime } from "luxon";
import type { Birthday } from "./database/sqlite.ts";

type BirthDate = Pick<Birthday, "year" | "month" | "day">;

/**
 * The date on which a birthday is celebrated in the given year. Feb 29
 * birthdays are celebrated on Mar 1 in non-leap years.
 */
export function celebrationDate(
  birthday: BirthDate,
  year: number,
  zone: string,
): DateTime {
  const date = DateTime.fromObject(
    { year, month: birthday.month, day: birthday.day },
    { zone },
  );
  if (date.isValid) return date;
  return DateTime.fromObject({ year, month: 3, day: 1 }, { zone });
}

/** Whether the birthday is celebrated on the day of `now`. */
export function isBirthdayOn(birthday: BirthDate, now: DateTime): boolean {
  return celebrationDate(birthday, now.year, now.zoneName!).hasSame(now, "day");
}

/** Age reached on the birthday celebrated in `year`, or null if unknown. */
export function ageInYear(birthday: BirthDate, year: number): number | null {
  return birthday.year == null ? null : year - birthday.year;
}

export type UpcomingBirthdayGroup<T extends BirthDate> = {
  date: DateTime;
  birthdays: { birthday: T; age: number | null }[];
};

/**
 * Groups birthdays by their next celebration date (today included) and sorts
 * the groups by date.
 */
export function getUpcomingBirthdays<T extends BirthDate>(
  birthdays: T[],
  now: DateTime,
): UpcomingBirthdayGroup<T>[] {
  const today = now.startOf("day");
  const zone = now.zoneName!;
  const groups = new Map<string, UpcomingBirthdayGroup<T>>();
  for (const birthday of birthdays) {
    let date = celebrationDate(birthday, today.year, zone);
    if (date < today) date = celebrationDate(birthday, today.year + 1, zone);
    const key = date.toISODate()!;
    if (!groups.has(key)) groups.set(key, { date, birthdays: [] });
    groups.get(key)!.birthdays.push({
      birthday,
      age: ageInYear(birthday, date.year),
    });
  }
  return [...groups.values()].sort((a, b) =>
    a.date.toMillis() - b.date.toMillis()
  );
}
