/**
 * Gets an app access token (client credentials flow).
 *
 * An app token is enough for everything this bot does on Twitch:
 * - Send Chat Message and Send Chat Announcement, once the sending account
 *   has authorized user:write:chat, moderator:manage:announcements and
 *   user:bot, and the streamer channel:bot (links: /bonbon-reminder-auth).
 * - Get Authorization By User, which only accepts app tokens.
 */
export async function getTwitchToken(clientId: string, clientSecret: string) {
  const params = new URLSearchParams(
    {
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    },
  );
  const res = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    body: params,
  });
  if (!res.ok) {
    throw new Error(`failed to get token: ${res.status} ${await res.text()}`);
  }
  return await res.json() as {
    access_token: string;
    expires_in: number;
    token_type: string;
  };
}
