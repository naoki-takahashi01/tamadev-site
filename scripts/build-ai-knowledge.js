#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const EVENTS_DIR = path.join(ROOT, "events");
const OUTPUT_DIR = path.join(ROOT, "ai");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "knowledge.json");

const SPEAKER_ALIASES = {
  "Steve Aoki": ["スティーブ", "スティーブさん", "Steve", "Solti"],
  "スティーブ": ["Steve Aoki", "Steve", "Solti"],
  "nikkie": ["ftnext"],
  "高橋直規": ["髙橋直規", "幡ヶ谷亭直吉", "asagayanaoki"],
  "髙橋直規（幡ヶ谷亭直吉）": [
    "髙橋直規",
    "高橋直規",
    "直規",
    "幡ヶ谷亭直吉",
    "asagayanaoki",
  ],
  "ナカグチ｜しょっち": ["ナカグチ", "しょっち"],
  "Daichi KUDO": ["Daichi", "KUDO", "工藤"],
};

const RELATED_COMMUNITIES = [
  {
    id: "community-tachikawa-any",
    type: "community",
    name: "Tachikawa.any",
    aliases: ["tachikawa.any", "立川.any", "tachikawaany"],
    area: "立川・国立・国分寺・八王子・東大和など",
    description:
      "中央線・多摩モノレール沿線に住む、または働くテックな人たちが気軽に集まれるコミュニティです。",
    connpassUrl: "https://tachikawaany.connpass.com/",
  },
];

function decodeHtml(value = "") {
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstMatch(html, pattern) {
  const match = html.match(pattern);
  return match ? decodeHtml(match[1]) : "";
}

function getEventDirectories() {
  return fs
    .readdirSync(EVENTS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d{8}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function extractTalkCards(html, event) {
  const cards = html.match(/<li class="talkCard">[\s\S]*?<\/li>/g) || [];

  return cards.flatMap((card, index) => {
    const title = firstMatch(card, /<h4 class="talkTitle">([\s\S]*?)<\/h4>/i);
    const speakerBlock =
      card.match(/<div class="speaker">([\s\S]*?)<\/div>/i)?.[1] || "";
    // 新しいイベントページでは、プロフィールリンクがない登壇者もいる。
    const speaker =
      firstMatch(speakerBlock, /<a[\s\S]*?>([\s\S]*?)<\/a>/i) ||
      decodeHtml(speakerBlock.replace(/<span class="muted">[\s\S]*?<\/span>/gi, ""))
        .replace(/^登壇者[：:]\s*/, "").replace(/\s+さん$/, "").trim();
    const speakerUrl = speakerBlock.match(/href="([^"]+)"/i)?.[1] || "";
    const badge = firstMatch(
      card,
      /<span class="talkBadge">([\s\S]*?)<\/span>/i
    );
    const speakerDeckUrl =
      card.match(/src="(https:\/\/speakerdeck\.com\/player\/[^"]+)"/i)?.[1] ||
      "";
    const docswellUrl =
      card.match(/<div class="docswell-link">[\s\S]*?href="([^"]+)"/i)?.[1] ||
      "";
    // 関連コンテンツのリンクを登壇資料と取り違えない。
    const directMaterialUrl = [...card.matchAll(/<a\b[^>]*href="(https:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)]
      .find((match) => /^(?:登壇)?資料(?:を|[:：]|$)/.test(decodeHtml(match[2])))?.[1] || "";
    const slidePreviewUrl = card.match(/<iframe\b[^>]*class="slide-preview-iframe"[^>]*src="(https:\/\/[^"]+)"/i)?.[1] || "";
    const materialUrl = speakerDeckUrl || docswellUrl || directMaterialUrl || slidePreviewUrl;
    const unavailable = /資料：(公開なし|非公開|公開先未確認)/.test(card);

    if (!title || !speaker) return [];

    return [
      {
        id: `talk-${event.date}-${index + 1}`,
        type: "talk",
        eventName: event.name,
        eventDate: event.date,
        eventUrl: `${event.url}#talks`,
        title,
        format: badge,
        speaker,
        speakerAliases: SPEAKER_ALIASES[speaker] || [],
        speakerUrl,
        materialUrl: decodeHtml(materialUrl),
        materialStatus:
          materialUrl
            ? "published"
            : unavailable
            ? "unavailable"
            : "unknown",
      },
    ];
  });
}

// カンファレンスの公開アーカイブは通常イベントと別のカード形式。
function extractArchiveSessions(html, event) {
  const cards = [...html.matchAll(/<article\b[^>]*class="session"[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/gi)];
  return cards.flatMap(([_, id, card]) => {
    const title = firstMatch(card, /<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
    const speakerLine = firstMatch(card, /<p class="speaker">([\s\S]*?)<\/p>/i);
    const [speaker, format = ""] = speakerLine.split(/\s*·\s*/);
    const materialUrl = decodeHtml(card.match(/<a\b[^>]*class="direct"[^>]*href="(https:\/\/[^"]+)"/i)?.[1] || "");
    if (!title || !speaker) return [];
    return [{
      id: `talk-${event.date}-${id}`,
      type: "talk",
      eventName: event.name,
      eventDate: event.date,
      eventUrl: `${event.url}slides/#${id}`,
      title,
      format,
      speaker,
      speakerAliases: SPEAKER_ALIASES[speaker] || [],
      speakerUrl: "",
      materialUrl,
      materialStatus: materialUrl ? "published" : "unavailable",
    }];
  });
}

function extractEvent(directory) {
  const htmlPath = path.join(EVENTS_DIR, directory, "index.html");
  const html = fs.readFileSync(htmlPath, "utf8");
  const name =
    firstMatch(html, /<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || `多摩.dev ${directory}`;
  const date = `${directory.slice(0, 4)}-${directory.slice(4, 6)}-${directory.slice(6, 8)}`;
  // お知らせやレポートの日時を開催日と誤認しない。
  const structuredDate = html.match(/"startDate"\s*:\s*"([^"]+)"/i)?.[1];
  const visibleDate = [...html.matchAll(/<time\b[^>]*datetime="([^"]+)"/gi)]
    .map((match) => match[1]).find((value) => value.startsWith(date));
  const startDate = structuredDate?.startsWith(date) ? structuredDate : visibleDate || date;
  const venue = firstMatch(html, /<dt>会場<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i) ||
    firstMatch(html, /<div class="info-label">会場<\/div>\s*<div class="info-value">([\s\S]*?)<\/div>/i);
  const connpassUrl =
    html.match(
      /href="(https:\/\/tamadev\.connpass\.com\/event\/[^"/]+\/?)"/i
    )?.[1] || "";
  const url = `https://tamadev.jp/events/${directory}/`;
  const event = {
    id: `event-${directory}`,
    type: "event",
    name,
    date: startDate.slice(0, 10),
    startDate,
    venue,
    url,
    connpassUrl,
  };

  const archivePath = path.join(EVENTS_DIR, directory, "slides", "index.html");
  const archiveTalks = fs.existsSync(archivePath)
    ? extractArchiveSessions(fs.readFileSync(archivePath, "utf8"), event)
    : [];
  return { event, talks: archiveTalks.length ? archiveTalks : extractTalkCards(html, event) };
}

const extracted = getEventDirectories().map(extractEvent);
const knowledge = {
  generatedAt: new Date().toISOString(),
  scope: "多摩.devと東京都多摩地域に関する公開情報",
  community: {
    name: "多摩.dev",
    description:
      "多摩地域のエンジニアが、気軽に集まり、学び、つながるコミュニティです。初参加、登壇なし、多摩地域外からの参加も歓迎しています。",
    officialUrl: "https://tamadev.jp/",
    eventsUrl: "https://tamadev.jp/events/",
    mapUrl: "https://tamadev.jp/map/",
    supportUrl: "https://tamadev.jp/support/",
    connpassUrl: "https://tamadev.connpass.com/",
    discordUrl: "https://discord.com/invite/X9R3zVrtxx",
  },
  communities: RELATED_COMMUNITIES,
  events: extracted.map(({ event }) => event),
  talks: extracted.flatMap(({ talks }) => talks),
};

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
// 同じデータを再生成するだけでタイムスタンプが変わらないようにする。
try {
  const previous = JSON.parse(fs.readFileSync(OUTPUT_FILE, "utf8"));
  if (previous.generatedAt &&
      JSON.stringify({ ...previous, generatedAt: null }) ===
      JSON.stringify({ ...knowledge, generatedAt: null })) {
    knowledge.generatedAt = previous.generatedAt;
  }
} catch (_) {
  // 初回生成、または以前のJSONが壊れていれば新しく生成する。
}
fs.writeFileSync(OUTPUT_FILE, `${JSON.stringify(knowledge, null, 2)}\n`);
console.log(
  `Wrote ${knowledge.events.length} events and ${ knowledge.talks.length } talks to ${path.relative(ROOT, OUTPUT_FILE)}`
);
