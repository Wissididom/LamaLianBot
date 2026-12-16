import { Client } from "discord.js";
import Database from "../database/sqlite.ts";
import { retentionDays } from "../message-store.ts";

const exportObj = {
  name: "message-cleanup",
  description: "background worker that deletes expired stored messages",
  cron: "0 0 4 * * *", // Daily at 04:00
  run: (_client: Client, db: Database) => {
    const cutoff = Date.now() - retentionDays() * 24 * 60 * 60 * 1000;
    const deleted = db.deleteMessagesStoredBefore(cutoff);
    if (deleted > 0) console.log(`Deleted ${deleted} expired stored messages`);
    return Promise.resolve();
  },
};

export default exportObj;
