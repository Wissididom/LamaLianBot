import assert from "node:assert/strict";
import type { TwitchStream } from "./twitch.ts";
import {
  formatDuration,
  formatNotification,
  LiveTracker,
} from "./twitch-notifications.ts";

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
const live = (tracker: LiveTracker, streams: TwitchStream[]) =>
  ids(tracker.update(streams, NOW).wentLive);
const offline = (tracker: LiveTracker, streams: TwitchStream[]) =>
  ids(tracker.update(streams, NOW).wentOffline);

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
    live(tracker, [stream("old", "1", 60), stream("new", "2", 2)]),
    ["new"],
  );
});

Deno.test("LiveTracker: announces each stream once", () => {
  const tracker = new LiveTracker();
  tracker.update([], NOW);
  assert.deepEqual(live(tracker, [stream("a", "1", 0)]), ["a"]);
  assert.deepEqual(live(tracker, [stream("a", "1", 0)]), []);
});

Deno.test("LiveTracker: a stream missing from one poll isn't announced again", () => {
  const tracker = new LiveTracker();
  tracker.update([], NOW);
  tracker.update([stream("a", "1", 0)], NOW);
  tracker.update([], NOW);
  assert.deepEqual(live(tracker, [stream("a", "1", 0)]), []);
});

Deno.test("LiveTracker: a new stream of the same channel is announced", () => {
  const tracker = new LiveTracker();
  tracker.update([], NOW);
  tracker.update([stream("a", "1", 0)], NOW);
  tracker.update([], NOW);
  assert.deepEqual(live(tracker, [stream("b", "1", 0)]), ["b"]);
});

Deno.test("LiveTracker: streams going live after the first poll are announced regardless of start time", () => {
  const tracker = new LiveTracker();
  tracker.update([], NOW);
  assert.deepEqual(live(tracker, [stream("a", "1", 30)]), ["a"]);
});

Deno.test("formatNotification: {duration}", () => {
  assert.equal(
    formatNotification(
      "{name} war {duration} live",
      stream("s", "1", 125),
      NOW,
    ),
    "Name1 war 2 Std. 5 Min. live",
  );
});

Deno.test("formatDuration", () => {
  assert.equal(formatDuration(0), "0 Min.");
  assert.equal(formatDuration(59 * 60_000), "59 Min.");
  assert.equal(formatDuration(60 * 60_000), "1 Std. 0 Min.");
});

Deno.test("LiveTracker: offline only after two polls without the stream", () => {
  const tracker = new LiveTracker();
  tracker.update([stream("a", "1", 0)], NOW);
  assert.deepEqual(offline(tracker, []), []);
  assert.deepEqual(offline(tracker, []), ["a"]);
  assert.deepEqual(offline(tracker, []), []);
});

Deno.test("LiveTracker: a stream missing from one poll isn't announced as offline", () => {
  const tracker = new LiveTracker();
  tracker.update([stream("a", "1", 0)], NOW);
  tracker.update([], NOW);
  tracker.update([stream("a", "1", 0)], NOW);
  assert.deepEqual(offline(tracker, []), []);
  assert.deepEqual(offline(tracker, []), ["a"]);
});

Deno.test("LiveTracker: streams already live at startup are announced as offline later", () => {
  const tracker = new LiveTracker();
  assert.deepEqual(live(tracker, [stream("old", "1", 60)]), []);
  tracker.update([], NOW);
  assert.deepEqual(offline(tracker, []), ["old"]);
});

Deno.test("LiveTracker: offline reports the latest stream data", () => {
  const tracker = new LiveTracker();
  tracker.update([stream("a", "1", 0)], NOW);
  tracker.update([{ ...stream("a", "1", 0), title: "Neuer Titel" }], NOW);
  tracker.update([], NOW);
  const [ended] = tracker.update([], NOW).wentOffline;
  assert.equal(ended.title, "Neuer Titel");
});
