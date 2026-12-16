import { Client, EmbedBuilder } from "discord.js";
import Database from "../database/sqlite.ts";
import { getCachedAppToken, getLiveStreams } from "../twitch.ts";
import {
  formatNotification,
  LiveTracker,
  loadTwitchNotifiers,
  streamUrl,
} from "../twitch-notifications.ts";

const tracker = new LiveTracker();

const exportObj = {
  name: "twitch-live",
  description: "background worker that announces Twitch streams going live",
  cron: "*/30 * * * * *", // Every 30 seconds
  run: async (client: Client, _db: Database) => {
    const clientId = Deno.env.get("TWITCH_CLIENT_ID");
    const clientSecret = Deno.env.get("TWITCH_CLIENT_SECRET");
    if (!clientId || !clientSecret) return;
    const notifiers = await loadTwitchNotifiers();
    if (notifiers.length == 0) return;
    const logins = [
      ...new Set(notifiers.map((n) => n.twitchLogin.toLowerCase())),
    ];
    const token = await getCachedAppToken(clientId, clientSecret);
    const live = await getLiveStreams(token, clientId, logins);
    for (const stream of tracker.update(live)) {
      const embed = new EmbedBuilder()
        .setTitle(stream.title || stream.user_name)
        .setURL(streamUrl(stream))
        .setAuthor({ name: stream.user_name, url: streamUrl(stream) })
        .addFields({ name: "Kategorie", value: stream.game_name || "N/A" })
        .setImage(
          // Cache buster, so Discord doesn't show an old thumbnail.
          `${
            stream.thumbnail_url.replace("{width}x{height}", "1280x720")
          }?t=${Date.now()}`,
        )
        .setTimestamp(new Date(stream.started_at));
      for (const notifier of notifiers) {
        if (notifier.twitchLogin.toLowerCase() != stream.user_login) continue;
        try {
          const channel = await client.channels.fetch(
            notifier.discordChannelId,
          );
          if (!channel?.isSendable()) {
            console.error(
              `Twitch notification channel ${notifier.discordChannelId} is not a text channel`,
            );
            continue;
          }
          await channel.send({
            content: formatNotification(notifier.message, stream),
            embeds: [embed],
            // The message is written by the bot's operator and is meant to
            // ping the roles it mentions.
            allowedMentions: { parse: ["roles", "everyone"] },
          });
        } catch (err) {
          console.error(
            `Failed to send Twitch notification for ${stream.user_login} to ${notifier.discordChannelId}:`,
            err,
          );
        }
      }
    }
  },
};

export default exportObj;
