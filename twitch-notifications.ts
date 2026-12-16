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

export function formatNotification(
  template: string,
  stream: TwitchStream,
): string {
  return template
    .replaceAll("{name}", stream.user_name)
    .replaceAll("{title}", stream.title)
    .replaceAll("{game}", stream.game_name || "N/A")
    .replaceAll("{url}", streamUrl(stream));
}

/**
 * Tracks which streams have already been announced, so each stream is
 * announced once even though it shows up in every poll. Remembers the last
 * announced stream per channel, so a stream that briefly drops out of the API
 * response isn't announced again; a new stream has a new ID and is.
 */
export class LiveTracker {
  private lastAnnounced = new Map<string, string>(); // user_id -> stream id
  private initialized = false;

  constructor(
    /**
     * On the first poll, streams that started longer ago than this are
     * assumed to have been announced already (e.g. after a bot restart).
     */
    private readonly startupGraceMs = 10 * 60 * 1000,
  ) {}

  /** Returns the streams from `live` that should be announced now. */
  update(live: TwitchStream[], now = Date.now()): TwitchStream[] {
    const toAnnounce = live.filter((stream) =>
      this.lastAnnounced.get(stream.user_id) != stream.id &&
      (this.initialized ||
        now - Date.parse(stream.started_at) <= this.startupGraceMs)
    );
    for (const stream of live) {
      this.lastAnnounced.set(stream.user_id, stream.id);
    }
    this.initialized = true;
    return toAnnounce;
  }
}
