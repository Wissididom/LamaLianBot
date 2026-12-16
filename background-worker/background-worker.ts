import BirthdayRoleWorker from "./birthday-role-worker.ts";
import BirthdayMessageWorker from "./birthday-message-worker.ts";
import BonbonReminderWorker from "./bonbon-reminder.ts";
import RemindWorker from "./remind-worker.ts";
import { schedule } from "node-cron";
import { Client } from "discord.js";
import Database from "../database/sqlite.ts";
import { getTimezone } from "../utils.ts";

const workers = [
  BirthdayRoleWorker,
  BirthdayMessageWorker,
  BonbonReminderWorker,
  RemindWorker,
];

export function scheduleWorkers(client: Client, db: Database) {
  for (const worker of workers) {
    console.log(`Schedule ${worker.name} worker for cron "${worker.cron}"`);
    schedule(
      worker.cron,
      async () => {
        try {
          await worker.run(client, db);
        } catch (err) {
          console.error(`Error running ${worker.name} worker: ${err}`);
        }
      },
      {
        timezone: getTimezone(),
      },
    );
  }
}
