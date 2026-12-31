import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import {
  type AttachmentBuilder,
  Collection,
  type Message,
  MessageReferenceType,
} from "discord.js";
import { handleHoneypot, type HoneypotOptions } from "./honeypot.ts";

interface SentMessage {
  content: string;
  files?: AttachmentBuilder[];
  allowedMentions?: { parse: string[] };
}

type Overrides = Record<string, unknown>;

const HEADER = "<@9> (user) triggered honeypot:\n";
const LONG_TEXT = "äö🌞x".repeat(800);
let errors: string[];

console.log = () => {};
console.error = (...args) => errors.push(args.map(String).join(" "));

function attachments(count: number) {
  return new Collection(
    Array.from({ length: count }, (_, id) => [String(id), { id }]),
  );
}

function stickers(...names: string[]) {
  return new Collection(names.map((name, id) => [String(id), { name }]));
}

function forward(snapshot?: Overrides): Overrides {
  return {
    reference: { type: MessageReferenceType.Forward },
    messageSnapshots: new Collection(
      snapshot
        ? [
          [
            "1",
            {
              content: "",
              attachments: attachments(0),
              stickers: stickers(),
              ...snapshot,
            },
          ],
        ]
        : [],
    ),
  };
}

async function trigger(
  overrides: Overrides,
  {
    administrator = false,
    channelId = "5",
    failAttachments = false,
    options = {} as HoneypotOptions,
  } = {},
) {
  const actions: string[] = [];
  const sent: SentMessage[] = [];
  const dms: SentMessage[] = [];
  const logChannel = {
    isSendable: () => true,
    send: (message: SentMessage) => {
      if (failAttachments && message.content.startsWith("Attachments")) {
        return Promise.reject(new Error("upload failed"));
      }
      return Promise.resolve(sent.push(message));
    },
  };
  const message = {
    author: { id: "9", username: "user" },
    channelId,
    channel: { isDMBased: () => false, name: "honeypot" },
    content: "",
    attachments: attachments(0),
    stickers: stickers(),
    poll: null,
    reference: null,
    guild: {
      members: { unban: () => Promise.resolve(actions.push("unban")) },
      channels: { fetch: () => Promise.resolve(logChannel) },
    },
    member: {
      id: "9",
      permissions: { has: () => administrator },
      send: (dm: SentMessage) => Promise.resolve(dms.push(dm)),
      ban: () => Promise.resolve(actions.push("ban")),
    },
    ...overrides,
  };
  const triggered = await handleHoneypot(message as unknown as Message, {
    channelId: "5",
    logChannelId: "6",
    ...options,
  });
  for (const { content, files } of sent) {
    assert.ok(content.length <= 2000);
    assert.ok((files ?? []).length <= 10);
  }
  return { actions, dms, sent, triggered };
}

describe("handleHoneypot", () => {
  beforeEach(() => {
    errors = [];
  });

  it("soft-bans and logs the message", async () => {
    const { actions, sent, triggered } = await trigger({ content: "scam" });
    assert.equal(triggered, true);
    assert.deepEqual(actions, ["ban", "unban"]);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].content, `${HEADER}Message:\n\`\`\`\nscam\n\`\`\``);
    assert.deepEqual(sent[0].files, []);
    assert.deepEqual(sent[0].allowedMentions, { parse: [] });
  });

  it("ignores administrators and other channels", async () => {
    for (const options of [{ administrator: true }, { channelId: "1" }]) {
      const { actions, sent, triggered } = await trigger(
        { content: "hi" },
        options,
      );
      assert.equal(triggered, false);
      assert.deepEqual(actions, []);
      assert.deepEqual(sent, []);
    }
  });

  it("is off without a channel ID", async () => {
    for (const channelId of [undefined, ""]) {
      const { actions, triggered } = await trigger(
        {},
        { channelId: "", options: { channelId } },
      );
      assert.equal(triggered, false);
      assert.deepEqual(actions, []);
    }
  });

  it("soft-bans without logging if there is no log channel", async () => {
    for (const logChannelId of [undefined, ""]) {
      const { actions, sent, triggered } = await trigger(
        { content: "scam" },
        { options: { logChannelId } },
      );
      assert.equal(triggered, true);
      assert.deepEqual(actions, ["ban", "unban"]);
      assert.deepEqual(sent, []);
    }
  });

  it("sends a German and English DM unless overridden", async () => {
    const { dms } = await trigger({});
    assert.match(dms[0].content, /in den honeypot Channel/);
    assert.match(dms[0].content, /in the honeypot channel/);
    const { dms: custom } = await trigger(
      {},
      { options: { dmMessage: (channelName) => `Bye from ${channelName}` } },
    );
    assert.deepEqual(custom, [{ content: "Bye from honeypot" }]);
  });

  it("only shortens messages that exceed the limit", async () => {
    const { sent: short } = await trigger({ content: "x" });
    const maxLength = 2000 - (short[0].content.length - 1);
    const { sent: fits } = await trigger({ content: "x".repeat(maxLength) });
    assert.equal(fits[0].content.length, 2000);
    assert.deepEqual(fits[0].files, []);
    const { sent: tooLong } = await trigger({
      content: "x".repeat(maxLength + 1),
    });
    assert.equal(tooLong[0].content.length, 2000);
    assert.equal(tooLong[0].files?.length, 1);
  });

  for (
    const [type, file, message] of [
      [
        "messages",
        "full-message.txt",
        { content: LONG_TEXT, attachments: attachments(10) },
      ],
      [
        "forwards",
        "full-forward.txt",
        forward({ content: LONG_TEXT, attachments: attachments(10) }),
      ],
    ] as [string, string, Overrides][]
  ) {
    it(`attaches the full text of long ${type}`, async () => {
      const { sent } = await trigger(message);
      assert.equal(sent.length, 2);
      assert.equal(sent[0].files![0].name, file);
      assert.equal(
        (sent[0].files![0].attachment as Buffer).toString("utf8"),
        LONG_TEXT,
      );
      assert.equal(sent[1].files?.length, 10);
    });
  }

  it("still logs the text if the attachments fail", async () => {
    const { sent } = await trigger(
      { content: "scam", attachments: attachments(1) },
      { failAttachments: true },
    );
    assert.equal(sent.length, 1);
    assert.ok(errors.some((error) => error.includes("upload failed")));
  });

  for (
    const [expected, message] of [
      ["Message: <No Content>", {}],
      ["Message: <Sticker: A, B>", { stickers: stickers("A", "B") }],
      ["Message: <Poll: Nitro?>", { poll: { question: { text: "Nitro?" } } }],
      ["Message: <Forwarded Message>", forward()],
      ["Forwarded Message: <No Content>", forward({})],
      [
        "Forwarded Message: <Sticker: Wave>",
        forward({ stickers: stickers("Wave") }),
      ],
      ["Forwarded Message:\n```\nscam\n```", forward({ content: "scam" })],
    ] as [string, Overrides][]
  ) {
    it(`logs ${JSON.stringify(expected)}`, async () => {
      const { sent } = await trigger(message);
      assert.equal(sent[0].content, HEADER + expected);
    });
  }
});
