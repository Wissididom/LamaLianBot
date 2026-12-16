import { Client } from "discord.js";
import { DateTime } from "luxon";
import Database from "../database/sqlite.ts";
import { getTimezone } from "../utils.ts";

async function sendMessage(client: Client, userId: string, message: string) {
  if (userId) {
    const user = await client.users.fetch(userId);
    await user.send({ content: message, allowedMentions: { parse: [] } });
  } else {
    console.log(`Failed to send message to user ${userId}!`);
  }
}

const exportObj = {
  name: "remind",
  description: "background worker that sends reminder messages",
  cron: `* * * * * *`,
  // Sends every reminder that is due, so a missed tick (e.g. during a
  // restart) only delays a reminder instead of losing it.
  run: async (client: Client, db: Database) => {
    const now = DateTime.now().setZone(getTimezone());
    for (const reminder of db.getDueReminders(now)) {
      // Delete first: a slow DM must not let the next tick (one second later)
      // send it again. A failed send (e.g. closed DMs) isn't retried.
      db.deleteReminder(reminder.id);
      try {
        await sendMessage(
          client,
          reminder.userId,
          `Reminder: ${reminder.topic}`,
        );
      } catch (err) {
        console.error(`Error sending reminder ${reminder.id}:`, err);
      }
    }
  },
};

export default exportObj;
