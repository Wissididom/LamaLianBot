import BirthdayRoleWorker from "./birthday-role-worker.ts";
import BirthdayMessageWorker from "./birthday-message-worker.ts";
import BonbonReminderWorker from "./bonbon-reminder.ts";
import MessageCleanupWorker from "./message-cleanup-worker.ts";
import RemindWorker from "./remind-worker.ts";
import TwitchLiveWorker from "./twitch-live-worker.ts";
import { schedule } from "node-cron";
import { Client } from "discord.js";
import Database from "../database/sqlite.ts";
import { getTimezone } from "../utils.ts";

const workers = [
  BirthdayRoleWorker,
  BirthdayMessageWorker,
  BonbonReminderWorker,
  MessageCleanupWorker,
  RemindWorker,
  TwitchLiveWorker,
];

export function scheduleWorkers(client: Client, db: Database) {
  for (const worker of workers) {
    try {
      schedule(
        worker.cron,
        async () => {
          try {
            await worker.run(client, db);
          } catch (err) {
            console.error(`Error running ${worker.name} worker:`, err);
          }
        },
        {
          timezone: getTimezone(),
        },
      );
      console.log(`Scheduled ${worker.name} worker for cron "${worker.cron}"`);
    } catch (err) {
      // e.g. BIRTHDAY_WISHING_HOUR or BONBON_REMINDER_HOURS not set. Skip
      // this worker instead of aborting the loop and skipping all the rest.
      console.error(
        `Not scheduling ${worker.name} worker (cron "${worker.cron}"): ${
          (err as Error).message
        }`,
      );
    }
  }
}
