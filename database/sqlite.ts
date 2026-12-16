import { DatabaseSync } from "node:sqlite";
import type { DateTime } from "luxon";

export type Birthday = {
  id: number;
  userId: string;
  year: number | null;
  month: number;
  day: number;
};

export type Levelling = {
  id: number;
  userId: string;
  lastMessageTimestamp: number;
  xp: number;
  lvl: number;
  nextLvlXp: number;
};

export type Reminder = {
  id: number;
  userId: string;
  day: number;
  month: number;
  year: number;
  hour: number;
  minute: number;
  second: number;
  topic: string;
};

export type StoredMessage = {
  id: string;
  channelId: string;
  authorId: string;
  content: string;
  /** When the message was created on Discord (ms). */
  createdTimestamp: number;
  /** When it was stored or last edited (ms); used for expiry. */
  storedAt: number;
};

// Reminders are stored as wall-clock time in TIMEZONE. Zero-padded, they
// compare correctly as text.
const REMINDER_TIME =
  "printf('%04d-%02d-%02d %02d:%02d:%02d', year, month, day, hour, minute, second)";

// node:sqlite is synchronous, so none of these methods need to return
// promises. Existing `await db.x()` calls keep working unchanged.
export default class Database {
  private db: DatabaseSync | null;

  constructor(path = "./database/sqlite.db") {
    this.db = new DatabaseSync(path);
    console.log("Connected to the SQLite database.");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS birthdays (id INTEGER PRIMARY KEY AUTOINCREMENT, userId TEXT UNIQUE, year INT, month INT, day INT);
      CREATE TABLE IF NOT EXISTS levelling (id INTEGER PRIMARY KEY AUTOINCREMENT, userId TEXT UNIQUE, lastMessageTimestamp INT, xp INT, lvl INT, nextLvlXp INT);
      CREATE TABLE IF NOT EXISTS reminder (id INTEGER PRIMARY KEY AUTOINCREMENT, userId TEXT, day INT, month INT, year INT, hour INT, minute INT, second INT, topic TEXT);
      CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, channelId TEXT, authorId TEXT, content TEXT, createdTimestamp INT, storedAt INT);
      CREATE INDEX IF NOT EXISTS messages_storedAt ON messages (storedAt);
    `);
    console.log("Successfully made sure all tables exist");
  }

  private get conn(): DatabaseSync {
    if (!this.db) throw new Error("Database is closed!");
    return this.db;
  }

  getBirthday(userId: string): Birthday | undefined {
    return this.conn.prepare("SELECT * FROM birthdays WHERE userId = ?;")
      .get(userId) as Birthday | undefined;
  }

  getBirthdays(): Birthday[] {
    return this.conn.prepare("SELECT * FROM birthdays;").all() as Birthday[];
  }

  setBirthday(
    userId: string,
    year: number | null,
    month: number,
    day: number,
  ) {
    this.conn.prepare(
      "INSERT INTO birthdays (userId, year, month, day) VALUES (?, ?, ?, ?) ON CONFLICT (userId) DO UPDATE SET year = excluded.year, month = excluded.month, day = excluded.day;",
    ).run(userId, year, month, day);
  }

  deleteBirthday(userId: string) {
    this.conn.prepare("DELETE FROM birthdays WHERE userId = ?;").run(userId);
  }

  getLevelling(userId: string | null = null): Levelling[] {
    if (userId) {
      return this.conn.prepare(
        "SELECT * FROM levelling WHERE userId = ? ORDER BY xp DESC;",
      ).all(userId) as Levelling[];
    }
    return this.conn.prepare("SELECT * FROM levelling ORDER BY xp DESC;")
      .all() as Levelling[];
  }

  deleteLevelling(userId: string | null = null) {
    if (userId) {
      this.conn.prepare("DELETE FROM levelling WHERE userId = ?;").run(userId);
    } else {
      this.conn.prepare("DELETE FROM levelling;").run();
    }
  }

  updateLevelling(
    userId: string,
    lastMessageTimestamp: number,
    xp: number,
    lvl: number,
    nextLvlXp: number,
  ) {
    this.conn.prepare(
      "INSERT INTO levelling (userId, lastMessageTimestamp, xp, lvl, nextLvlXp) VALUES (?, ?, ?, ?, ?) ON CONFLICT(userId) DO UPDATE SET lastMessageTimestamp = excluded.lastMessageTimestamp, xp = excluded.xp, lvl = excluded.lvl, nextLvlXp = excluded.nextLvlXp;",
    ).run(userId, lastMessageTimestamp, xp, lvl, nextLvlXp);
  }

  /**
   * Reminders whose time has come (or passed), oldest first. `now` must be
   * in the same timezone the reminders were stored in (TIMEZONE).
   */
  getDueReminders(now: DateTime): Reminder[] {
    return this.conn.prepare(
      `SELECT * FROM reminder WHERE ${REMINDER_TIME} <= ? ORDER BY year, month, day, hour, minute, second;`,
    ).all(now.toFormat("yyyy-MM-dd HH:mm:ss")) as Reminder[];
  }

  addReminder(
    userId: string,
    day: number,
    month: number,
    year: number,
    hour: number,
    minute: number,
    second: number,
    topic: string,
  ) {
    this.conn.prepare(
      "INSERT INTO reminder (userId, day, month, year, hour, minute, second, topic) VALUES (?, ?, ?, ?, ?, ?, ?, ?);",
    ).run(userId, day, month, year, hour, minute, second, topic);
  }

  deleteReminder(id: number) {
    this.conn.prepare("DELETE FROM reminder WHERE id = ?;").run(id);
  }

  /** Inserts or replaces a stored message. */
  storeMessage(message: StoredMessage) {
    this.conn.prepare(
      "INSERT INTO messages (id, channelId, authorId, content, createdTimestamp, storedAt) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET content = excluded.content, storedAt = excluded.storedAt;",
    ).run(
      message.id,
      message.channelId,
      message.authorId,
      message.content,
      message.createdTimestamp,
      message.storedAt,
    );
  }

  getStoredMessage(id: string): StoredMessage | undefined {
    return this.conn.prepare("SELECT * FROM messages WHERE id = ?;").get(
      id,
    ) as StoredMessage | undefined;
  }

  deleteStoredMessage(id: string) {
    this.conn.prepare("DELETE FROM messages WHERE id = ?;").run(id);
  }

  /** Deletes messages stored or last edited before `timestamp` (ms). */
  deleteMessagesStoredBefore(timestamp: number): number {
    return Number(
      this.conn.prepare("DELETE FROM messages WHERE storedAt < ?;").run(
        timestamp,
      ).changes,
    );
  }

  close() {
    this.db?.close();
    this.db = null;
  }
}
