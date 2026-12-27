import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildContext, extractOutputText, topMatches } from "../src/index.js";

const knowledge = {
  community: { name: "多摩.dev" },
  events: [
    { id: "event-1", name: "多摩.dev #1", date: "2026-02-26" },
    { id: "event-5", name: "多摩.dev #5", date: "2026-10-16" }
  ],
  talks: [
    {
      id: "talk-1",
      title: "多摩ニュータウンを、味わう",
      speaker: "Steve Aoki",
      speakerAliases: ["スティーブ", "Solti"]
    },
    {
      id: "talk-2",
      title: "AIツール推進PJで学んだオーナーシップ",
      speaker: "いいづか",
      speakerAliases: []
    }
  ]
};

test("日本語の別名から登壇を検索できる", () => {
  const matches = topMatches(knowledge.talks, "スティーブさんの過去の登壇を教えて", 5);
  assert.equal(matches[0].speaker, "Steve Aoki");
});

test("次回質問では将来のイベントを含める", () => {
  const context = buildContext("次回の多摩.devはいつ？", knowledge, [], new Date("2026-08-26T00:00:00Z"));
  assert.deepEqual(context.events.map((event) => event.id), ["event-5"]);
});

test("Responses APIの出力テキストを取り出せる", () => {
  const text = extractOutputText({
    output: [{ content: [{ type: "output_text", text: "こんにちは" }] }]
  });
  assert.equal(text, "こんにちは");
});

test("実データからスティーブさんの登壇資料を4件返せる", () => {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const knowledgePath = path.resolve(currentDir, "../../ai/knowledge.json");
  const actualKnowledge = JSON.parse(fs.readFileSync(knowledgePath, "utf8"));
  const context = buildContext(
    "スティーブさんの多摩.devでの過去の登壇内容と資料を教えて！",
    actualKnowledge,
    [],
    new Date("2026-08-26T00:00:00Z")
  );
  const talks = context.talks.filter((talk) => ["Steve Aoki", "スティーブ"].includes(talk.speaker));

  assert.deepEqual(talks.map((talk) => talk.eventDate).sort(), [
    "2026-02-26", "2026-08-07", "2026-12-13", "2026-12-26"
  ]);
  assert.ok(talks.every((talk) => talk.materialStatus === "published"));
  assert.ok(talks.every((talk) => talk.materialUrl.startsWith("https://speakerdeck.com/")));
});


const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const actualKnowledge = JSON.parse(fs.readFileSync(path.join(root, "ai/knowledge.json"), "utf8"));
const actualSpots = JSON.parse(fs.readFileSync(path.join(root, "map/spots.json"), "utf8"));

test("TechTAMAの開催日と公開アーカイブ28件を検索データに含める", () => {
  const event = actualKnowledge.events.find((item) => item.id === "event-20261213");
  assert.equal(event.date, "2026-12-13");
  assert.match(event.name, /TechTAMA 2026 Conference/);
  const sessions = actualKnowledge.talks.filter((item) => item.eventDate === event.date);
  assert.equal(sessions.length, 28);
  assert.equal(new Set(sessions.map((item) => item.id)).size, sessions.length);
  for (const talk of sessions) {
    assert.match(talk.eventUrl, /^https:\/\/tamadev\.jp\/events\/20261213\/slides\/#slot-/);
    if (talk.materialStatus === "published") assert.match(talk.materialUrl, /^https:\/\//);
    else assert.equal(talk.materialUrl, "");
  }
  const query = buildContext("TechTAMA 2026 Conferenceのnikkieさんの登壇資料を教えて", actualKnowledge, []);
  assert.equal(query.talks[0].speaker, "nikkie");
  assert.equal(query.talks[0].materialUrl, "https://ftnext.github.io/2026-slides/techtama/python-rust-emily-matsuri.html#/1");
  assert.equal(topMatches(actualKnowledge.talks, "ftnextさんの登壇資料", 5)[0].speaker, "nikkie");
});

test("プロフィールリンクがない登壇者と公開資料、未掲載資料を正しく分類する", () => {
  const talks = actualKnowledge.talks.filter((item) => item.eventDate === "2026-10-16");
  assert.equal(talks.length, 5);
  assert.equal(talks.find((item) => item.speaker === "ryugen").materialUrl, "");
  assert.notEqual(talks.find((item) => item.speaker === "ryugen").materialStatus, "published");
  assert.equal(talks.find((item) => item.speaker === "daitasu").materialUrl, "https://talks.daitasu.work/talks/2026/261016_tamadev/");
  assert.equal(talks.find((item) => item.speaker === "massan").materialStatus, "published");
});

test("実際の公開スポットを地域名で検索できる", () => {
  for (const name of ["聖蹟桜ヶ丘", "多摩センター", "永山", "府中"]) {
    const context = buildContext(name + "のおすすめスポットを教えて", actualKnowledge, actualSpots);
    assert.ok(context.spots.length > 0, name);
    assert.ok(context.spots.slice(0, 5).every((spot) => spot.locality === name), name);
  }
});

test("年末の次回開催は府中の新年会を案内できる", () => {
  const context = buildContext("次回の多摩.devはいつ？", actualKnowledge, actualSpots, new Date("2026-12-27T03:44:00Z"));
  assert.equal(context.events[0].id, "event-20270115");
});
