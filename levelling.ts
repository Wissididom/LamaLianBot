import type { Message } from "discord.js";
import type Database from "./database/sqlite.ts";

function randomIntFromInterval(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1) + min);
}

/**
 * Total XP needed to reach a level. Mee6 needs 5 * lvl² + 50 * lvl + 100 XP to
 * get from one level to the next, see
 * https://github.com/Mee6/Mee6-documentation/blob/master/docs/levels_xp.md
 */
export function getXpForLevel(level: number): number {
  let xp = 0;
  for (let i = 0; i < level; i++) xp += 5 * i ** 2 + 50 * i + 100;
  return xp;
}

/** Level that is reached with the given total XP. */
export function getLevel(xp: number): number {
  let level = 0;
  while (xp >= getXpForLevel(level + 1)) level++;
  return level;
}

export async function handleLevelling(db: Database, message: Message) {
  const min = 15;
  const max = 25;
  const gainedXp = Math.floor(randomIntFromInterval(min, max));
  const databaseTable = (await db.getLevelling(message.author.id))[0];
  // at max. once per minute allowed to avoid spamming
  if (
    databaseTable &&
    databaseTable.lastMessageTimestamp + 60 * 1000 >= message.createdTimestamp
  ) {
    return;
  }
  const previousXp = databaseTable?.xp ?? 0;
  const xp = previousXp + gainedXp;
  const currentLvl = getLevel(xp);
  // Save before sending the message, so that no XP are lost if that fails
  db.updateLevelling(
    message.author.id,
    message.createdTimestamp, /*milliseconds*/
    xp,
    currentLvl,
    getXpForLevel(currentLvl + 1),
  );
  // Don't compare with the stored level, it may be too high in old entries
  if (currentLvl > getLevel(previousXp)) {
    // Level-Up
    const levelupMessage = Deno.env.get("LEVELUP_MESSAGE")?.replace(
      "{player}",
      `<@${message.author.id}>`,
    )
      .replace("{level}", `${currentLvl}`)
      .replace("{xp}", `${xp}`);
    const levelupChannel = Deno.env.get("LEVELUP_CHANNEL")?.trim()
      .toUpperCase();
    switch (levelupChannel) {
      case "DM": {
        await message.author.send({
          content: levelupMessage,
        });
        break;
      }
      case "": {
        if (message.channel.isSendable()) {
          await message.channel.send({
            content: levelupMessage,
          });
        }
        break;
      }
      default: {
        if (levelupChannel) {
          const channel = await message.guild?.channels.fetch(levelupChannel);
          if (!channel) break;
          if (channel.isSendable()) {
            await channel.send({
              content: levelupMessage,
            });
          }
        }
        break;
      }
    }
  }
}
