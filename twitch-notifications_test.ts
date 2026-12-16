import assert from "node:assert/strict";
import type { TwitchStream } from "./twitch.ts";
import { formatNotification, LiveTracker } from "./twitch-notifications.ts";

const NOW = Date.parse("2026-12-16T20:00:00Z");
const stream = (
  id: string,
  userId: string,
  minutesAgo: number,
): TwitchStream => ({
  id,
  user_id: userId,
  user_login: `login${userId}`,
  user_name: `Name${userId}`,
  game_name: "Just Chatting",
  title: "Hallo!",
  started_at: new Date(NOW - minutesAgo * 60_000).toISOString(),
  thumbnail_url: "",
});
const ids = (streams: TwitchStream[]) => streams.map((s) => s.id);

Deno.test("formatNotification replaces all placeholders", () => {
  assert.equal(
    formatNotification(
      "<@&1> {name} ist live: {title} ({game}) {url} – {name}",
      stream("s", "1", 0),
    ),
    "<@&1> Name1 ist live: Hallo! (Just Chatting) https://twitch.tv/login1 – Name1",
  );
});

Deno.test("LiveTracker: first poll only announces streams that just started", () => {
  const tracker = new LiveTracker();
  assert.deepEqual(
    ids(tracker.update([stream("old", "1", 60), stream("new", "2", 2)], NOW)),
    ["new"],
  );
});

Deno.test("LiveTracker: announces each stream once", () => {
  const tracker = new LiveTracker();
  tracker.update([], NOW);
  assert.deepEqual(ids(tracker.update([stream("a", "1", 0)], NOW)), ["a"]);
  assert.deepEqual(ids(tracker.update([stream("a", "1", 0)], NOW)), []);
});

Deno.test("LiveTracker: a stream missing from one poll isn't announced again", () => {
  const tracker = new LiveTracker();
  tracker.update([], NOW);
  tracker.update([stream("a", "1", 0)], NOW);
  tracker.update([], NOW);
  assert.deepEqual(ids(tracker.update([stream("a", "1", 0)], NOW)), []);
});

Deno.test("LiveTracker: a new stream of the same channel is announced", () => {
  const tracker = new LiveTracker();
  tracker.update([], NOW);
  tracker.update([stream("a", "1", 0)], NOW);
  tracker.update([], NOW);
  assert.deepEqual(ids(tracker.update([stream("b", "1", 0)], NOW)), ["b"]);
});

Deno.test("LiveTracker: streams going live after the first poll are announced regardless of start time", () => {
  const tracker = new LiveTracker();
  tracker.update([], NOW);
  assert.deepEqual(ids(tracker.update([stream("a", "1", 30)], NOW)), ["a"]);
});
