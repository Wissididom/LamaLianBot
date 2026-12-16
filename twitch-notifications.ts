import type { TwitchStream } from "./twitch.ts";

export type TwitchNotifier = {
  /** Twitch login name of the channel, e.g. "lamalian". */
  twitchLogin: string;
  /** Discord channel to post the notification in. */
  discordChannelId: string;
  /**
   * Message text. Placeholders: {name}, {title}, {game}, {url}. May contain
   * role or @everyone mentions, which will ping.
   */
  message: string;
  /**
   * Optional message when the stream ends. Same placeholders plus
   * {duration}. Without it, the end of a stream isn't announced.
   */
  offlineMessage?: string;
};

export async function loadTwitchNotifiers(
  path = "twitch-notifications.json",
): Promise<TwitchNotifier[]> {
  try {
    return JSON.parse(await Deno.readTextFile(path));
  } catch (err) {
    if (err instanceof Deno.errors.NotFound) return [];
    throw err;
  }
}

export function streamUrl(stream: TwitchStream): string {
  return `https://twitch.tv/${stream.user_login}`;
}

/** Stream length like "2 Std. 5 Min." */
export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} Std. ${minutes % 60} Min.` : `${minutes} Min.`;
}

export function formatNotification(
  template: string,
  stream: TwitchStream,
  now = Date.now(),
): string {
  return template
    .replaceAll(
      "{duration}",
      formatDuration(now - Date.parse(stream.started_at)),
    )
    .replaceAll("{name}", stream.user_name)
    .replaceAll("{title}", stream.title)
    .replaceAll("{game}", stream.game_name || "N/A")
    .replaceAll("{url}", streamUrl(stream));
}

/**
 * Tracks live streams between polls and decides what to announce:
 * - A stream going live is announced once. The last announced stream per
 *   channel is remembered, so a stream that briefly drops out of the API
 *   response isn't announced again; a new stream has a new ID and is.
 * - A stream counts as ended once it has been missing from `offlineAfterPolls`
 *   polls in a row, so a single incomplete API response isn't announced as
 *   the end of the stream.
 */
export class LiveTracker {
  private lastAnnounced = new Map<string, string>(); // user_id -> stream id
  private current = new Map<string, { stream: TwitchStream; missed: number }>();
  private initialized = false;

  constructor(
    /**
     * On the first poll, streams that started longer ago than this are
     * assumed to have been announced already (e.g. after a bot restart).
     */
    private readonly startupGraceMs = 10 * 60 * 1000,
    private readonly offlineAfterPolls = 2,
  ) {}

  update(
    live: TwitchStream[],
    now = Date.now(),
  ): { wentLive: TwitchStream[]; wentOffline: TwitchStream[] } {
    const wentLive = live.filter((stream) =>
      this.lastAnnounced.get(stream.user_id) != stream.id &&
      (this.initialized ||
        now - Date.parse(stream.started_at) <= this.startupGraceMs)
    );
    const liveUsers = new Set(live.map((stream) => stream.user_id));
    const wentOffline: TwitchStream[] = [];
    for (const [userId, entry] of this.current) {
      if (liveUsers.has(userId)) continue;
      entry.missed++;
      if (entry.missed >= this.offlineAfterPolls) {
        wentOffline.push(entry.stream);
        this.current.delete(userId);
      }
    }
    for (const stream of live) {
      this.lastAnnounced.set(stream.user_id, stream.id);
      this.current.set(stream.user_id, { stream, missed: 0 });
    }
    this.initialized = true;
    return { wentLive, wentOffline };
  }
}
