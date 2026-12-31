# LamaLianBot

Discord-Bot für den Server von [LamaLian](https://twitch.tv/lamalian):
Moderation, Server-Logs, Geburtstage, Level-System, Erinnerungen und eine
Bonbon-Erinnerung im Twitch-Chat.

> [!IMPORTANT]
> Bitte erwäge den Umstieg auf
> [VorarlbergBots](https://github.com/Wissididom/VorarlbergBots). Der Bot kann
> alles, was LamaLianBot kann, und dazu z. B. YouTube-Benachrichtigungen und
> geschützte Kanäle. LamaLianBot wird voraussichtlich irgendwann archiviert und
> dann nicht mehr weiterentwickelt. Siehe
> [Umstieg auf VorarlbergBots](#umstieg-auf-vorarlbergbots).

## Umstieg auf VorarlbergBots

Discord-App, Konfiguration und Datenbank lassen sich weiterverwenden:

1. VorarlbergBots nach der
   [Anleitung](https://github.com/Wissididom/VorarlbergBots#readme)
   installieren.
2. LamaLianBot beenden. Beide Bots dürfen nicht gleichzeitig mit demselben Token
   laufen.
3. `.env`, `log-config.ts`, `database/sqlite.db` und, falls vorhanden,
   `bonbon-reminder.json` und `twitch-notifications.json` in das
   Arbeitsverzeichnis von VorarlbergBots kopieren.
4. Die Konfiguration anpassen:
   - `GUILD` in der `.env` ist Pflicht.
   - `ACTIVITY_NAME=twitch.tv/lamalian` in der `.env` behält den bisherigen
     Status bei.
   - `Events.MessageBulkDelete` in der `log-config.ts` loggt auch Nachrichten,
     die auf einmal gelöscht wurden, z. B. mit `/clear` (siehe
     `log-config.example.ts` von VorarlbergBots).
5. VorarlbergBots starten. Der Bot registriert seine Slash-Commands selbst.

## Voraussetzungen

- [Deno](https://deno.com/) 2.x
- Ein Discord-Bot mit den privilegierten Intents **Server Members**,
  **Presence** und **Message Content**

## Einrichtung

1. Abhängigkeiten installieren:
   ```sh
   deno install
   ```
2. Konfiguration anlegen:
   ```sh
   cp example.env .env
   cp log-config.example.ts log-config.ts
   cp bonbon-reminder.example.json bonbon-reminder.json   # nur für die Bonbon-Erinnerung
   cp twitch-notifications.example.json twitch-notifications.json   # nur für Live-Benachrichtigungen
   ```
   Danach die Werte in den drei Dateien anpassen (siehe unten).
3. Bot starten:
   ```sh
   deno task start   # oder: deno task dev (startet bei Änderungen neu)
   ```

`--env` lädt die `.env` aus dem Arbeitsverzeichnis.

Die Slash-Commands registriert der Bot beim Start selbst, wenn sie sich von
denen bei Discord unterscheiden. `deno task register` registriert sie von Hand.

Optional: `./setup-hooks.sh` installiert einen Pre-Commit-Hook von
[dotenvx](https://dotenvx.com/), der verhindert, dass eine unverschlüsselte
`.env` committet wird.

### Fertige Binaries

Bei jedem Push auf `main` baut die CI Binaries für Linux und Windows und
veröffentlicht sie im Release
[`nightly-build`](https://github.com/Wissididom/LamaLianBot/releases/tag/nightly-build).
`log-config.ts`, `bonbon-reminder.json` und `twitch-notifications.json` müssen
im Arbeitsverzeichnis liegen, aus dem das Binary gestartet wird.

Das Binary liest **keine** `.env`-Datei. Die Variablen müssen in der Umgebung
gesetzt sein, z. B. über `EnvironmentFile=` in einer systemd-Unit. Die Datenbank
wird unter `./database/sqlite.db` angelegt.

## Konfiguration

### `.env`

| Variable                                    | Beschreibung                                                                                                                        |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `DISCORD_TOKEN`                             | Token des Discord-Bots                                                                                                              |
| `BOT_OWNER_USER_ID`                         | Discord-ID des Bot-Besitzers (für `/set-avatar`, `/set-banner`, `/set-username` u. a.)                                              |
| `GUILD`                                     | ID des Servers, auf dem der Bot läuft                                                                                               |
| `TIMEZONE`                                  | Zeitzone für alle geplanten Aufgaben und Geburtstage, z. B. `Europe/Berlin` (früher `BIRTHDAY_TIMEZONE`, wird weiterhin akzeptiert) |
| `BIRTHDAY_WISHING_CHANNEL`                  | Kanal für Geburtstagsnachrichten                                                                                                    |
| `BIRTHDAY_WISHING_HOUR`                     | Stunde (0–23), zu der gratuliert wird                                                                                               |
| `BIRTHDAY_WISHING_MESSAGE`                  | Nachricht ohne Alter; `<mention>` wird ersetzt                                                                                      |
| `BIRTHDAY_WISHING_MESSAGE_WITH_AGE`         | Nachricht mit Alter; `<mention>` und `<age>` werden ersetzt                                                                         |
| `BIRTHDAY_ROLE_ID`                          | Rolle, die Geburtstagskinder für den Tag bekommen                                                                                   |
| `EXTENDED_VOICE_LOGS`                       | `true` loggt auch Stumm/Taub/Bildschirmübertragung in Sprachkanälen                                                                 |
| `MESSAGE_RETENTION_DAYS`                    | Wie viele Tage Nachrichten für die Lösch- und Bearbeitungs-Logs gespeichert werden (Standard `30`, `0` = aus)                       |
| `USE_LEVELLING`                             | `true` aktiviert das Level-System                                                                                                   |
| `LEVELUP_MESSAGE`                           | Level-Up-Nachricht; `{player}` und `{level}` werden ersetzt                                                                         |
| `LEVELUP_CHANNEL`                           | Kanal-ID, `DM` oder leer (= Kanal der Nachricht)                                                                                    |
| `HONEYPOT_CHANNEL`                          | Kanal, in dem jede Nachricht eines Nicht-Admins zu einem Softban führt (gegen gehackte Accounts)                                    |
| `HONEYPOT_LOG_CHANNEL`                      | Kanal, in dem ausgelöste Honeypots geloggt werden (leer = kein Log)                                                                 |
| `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` | Twitch-App für die Bonbon-Erinnerung                                                                                                |
| `BONBON_REMINDER_HOURS`                     | Stunden, zu denen erinnert wird, z. B. `9,21`                                                                                       |

Nicht gesetzte Variablen deaktivieren in der Regel die jeweilige Funktion.

### `log-config.ts`

Legt fest, in welche Kanäle die Server-Logs gehen. `loggingChannel` ist der
Standardkanal. Jedes Event in `events` kann mit `channel` einen eigenen Kanal
bekommen; `null` bedeutet Standardkanal.

`ignoredChannels` und `ignoredRoles` (global oder pro Event) unterdrücken Logs
zu bestimmten Kanälen bzw. Rollen:

- Kanal-Events (erstellt, gelöscht, bearbeitet): der Kanal selbst
- Nachrichten-Events: der Kanal der Nachricht (bei Threads auch der
  übergeordnete Kanal)
- Sprachkanal-Events: der alte und der neue Kanal
- Rollen-Events: die Rolle selbst
- Mitglied bearbeitet: die hinzugefügten bzw. entfernten Rollen

Ist eine der betroffenen IDs gelistet, wird das Event nicht geloggt.

### Gespeicherte Nachrichten

Damit gelöschte und bearbeitete Nachrichten auch nach einem Neustart noch mit
Inhalt geloggt werden können, speichert der Bot Nachrichtentexte in der
Datenbank. Gespeichert wird nur, was auch geloggt würde: Nachrichten in Kanälen,
für die `MessageDelete` oder `MessageUpdate` in `log-config.ts` aktiv ist und
die nicht in `ignoredChannels` stehen. Eigene Nachrichten des Bots und DMs
werden nicht gespeichert. Einträge werden nach dem Loggen einer Löschung
entfernt und spätestens `MESSAGE_RETENTION_DAYS` Tage nach dem Senden bzw. der
letzten Bearbeitung gelöscht (täglich um 04:00).

### `twitch-notifications.json`

Liste von Live-Benachrichtigungen: Geht einer der Twitch-Kanäle live, postet der
Bot in den angegebenen Discord-Kanal. Pro Eintrag: der Twitch-Loginname
(`twitchLogin`), die Discord-Kanal-ID (`discordChannelId`) und der Text
(`message`) mit den Platzhaltern `{name}`, `{title}`, `{game}` und `{url}`.
Rollen- und `@everyone`-Erwähnungen im Text pingen.

Optional kündigt `offlineMessage` das Ende des Streams an (zusätzlicher
Platzhalter `{duration}`, z. B. „2 Std. 5 Min.“). Ein Stream gilt als beendet,
wenn er bei zwei Abfragen hintereinander fehlt, also nach etwa einer Minute.
Mehrere Einträge, auch für denselben Twitch-Kanal, sind möglich.

Der Bot fragt alle 30 Sekunden bei Twitch nach und braucht dafür nur
`TWITCH_CLIENT_ID` und `TWITCH_CLIENT_SECRET`. Nach einem Neustart werden
Streams, die schon länger als 10 Minuten laufen, nicht erneut angekündigt.

### `bonbon-reminder.json`

Liste von Erinnerungen für den Twitch-Chat. Pro Eintrag: die Twitch-IDs der
Kanäle (`channelIds`), der Account, der die Nachricht sendet (`senderId`), der
Text (`textMessage`) und ob sie als Ankündigung gesendet wird
(`useAnnouncements`).

Streamer- und Chatter-Account müssen die App einmal autorisieren. Die Links
dafür gibt `/bonbon-reminder-auth` aus. Mit

```sh
deno run --env -ERN get-authorized-user-scopes.ts
```

lässt sich prüfen, welche Accounts welche Berechtigungen erteilt haben.

## Entwicklung

```sh
deno fmt     # Formatierung
deno lint    # Linting
deno check main.ts setupCommands.ts
```

Die CI prüft Formatierung und Linting bei jedem Pull Request.

Neue Commands kommen nach `commands/` und werden in `commands.ts` im Array
`commands` eingetragen. Hintergrundaufgaben kommen nach `background-worker/` und
werden in `background-worker/background-worker.ts` eingetragen.
