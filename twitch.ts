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

let cachedAppToken: { token: string; expiresAt: number } | undefined;

/** Like getTwitchToken, but reuses the token until shortly before it expires. */
export async function getCachedAppToken(
  clientId: string,
  clientSecret: string,
): Promise<string> {
  if (!cachedAppToken || Date.now() >= cachedAppToken.expiresAt) {
    const token = await getTwitchToken(clientId, clientSecret);
    cachedAppToken = {
      token: token.access_token,
      expiresAt: Date.now() + (token.expires_in - 60) * 1000,
    };
  }
  return cachedAppToken.token;
}

export type TwitchStream = {
  id: string;
  user_id: string;
  user_login: string;
  user_name: string;
  game_name: string;
  title: string;
  started_at: string;
  thumbnail_url: string;
};

/** Live streams of the given logins (Get Streams, up to 100 logins). */
export async function getLiveStreams(
  accessToken: string,
  clientId: string,
  logins: string[],
): Promise<TwitchStream[]> {
  if (logins.length == 0) return [];
  const params = new URLSearchParams([
    ...logins.map((login) => ["user_login", login]),
    ["first", "100"],
  ]);
  const res = await fetch(`https://api.twitch.tv/helix/streams?${params}`, {
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Client-ID": clientId,
    },
  });
  if (!res.ok) {
    throw new Error(`failed to get streams: ${res.status} ${await res.text()}`);
  }
  return (await res.json() as { data: TwitchStream[] }).data;
}
