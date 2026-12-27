"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { enrichSpotWithLocality } = require("./tama-localities");

const DISCORD_API = "https://discord.com/api/v10";
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const PHOTON = "https://photon.komoot.io/api/";
const OVERPASS = "https://overpass-api.de/api/interpreter";
const GSI_ADDRESS_SEARCH = "https://msearch.gsi.go.jp/address-search/AddressSearch";
const USER_AGENT = "tamadev-discord-spots/8.0 (+https://tamadev.jp/map/)";

const DATA_VERSION = "30";

const SPOTS_PATH = path.join(__dirname, "..", "map", "spots.json");

const MAX_MESSAGE_PAGES = 5;
const MAX_REACTION_PAGES = 5;
const MAP_REACTION = "🗺️";

const CITIES =
  "多摩市|八王子市|立川市|調布市|稲城市|府中市|日野市|町田市|国立市|国分寺市|小金井市|小平市|東村山市|東大和市|武蔵村山市|昭島市|福生市|羽村市|青梅市|あきる野市|西東京市|武蔵野市|三鷹市|狛江市|清瀬市|東久留米市|川崎市|相模原市|朝霞市";

const AREAS = new RegExp(
  `${CITIES}|聖蹟桜ヶ丘|多摩センター|南大沢|立川|調布|稲城|府中|永山|八王子|川崎|朝霞`,
  "u"
);

// HTML取得が不安定な公式サイトや、同名店舗が多い紹介記事の住所を補う。
// 住所は店舗の公式サイト・紹介元に掲載されている公開情報のみを使用する。
const SOURCE_ADDRESS_HINTS = [
  {
    matches: (url) =>
      (url.hostname === "tabelog.com" ||
        url.hostname === "www.tabelog.com" ||
        url.hostname === "s.tabelog.com") &&
      /\/A1327\/A132702\/13288257(?:\/|$)/u.test(url.pathname),
    name: "LATTE GRAPHIC 聖蹟桜ヶ丘",
    address: "東京都多摩市関戸1-20-2 サクテラスモール1F",
    position: [35.653062, 139.448078],
    genre: "カフェ"
  },
  {
    matches: (url) =>
      (url.hostname === "x.com" || url.hostname === "twitter.com") &&
      /^\/studiolibrairie(?:\/|$)/iu.test(url.pathname),
    name: "フォトスタジオリブレリー",
    address: "東京都多摩市永山1-8-3",
    position: [35.631973, 139.446518],
    genre: "その他"
  },
  {
    matches: (url) =>
      (url.hostname === "tokyo-park.or.jp" || url.hostname === "www.tokyo-park.or.jp") &&
      /\/sakuragaoka-hotaru\.pdf$/iu.test(url.pathname),
    name: "都立桜ヶ丘公園",
    address: "東京都多摩市連光寺5-15",
    position: [35.633114, 139.459274],
    genre: "公園・レジャー"
  },
  {
    matches: (url) =>
      (url.hostname === "ten-ants.biz" || url.hostname === "www.ten-ants.biz") &&
      /^\/free\/bbj\/?$/iu.test(url.pathname),
    name: "BEER BULK J",
    address: "東京都多摩市一ノ宮3-5-16",
    position: [35.650337, 139.443481],
    genre: "酒店"
  },
  {
    matches: (url) =>
      (url.hostname === "news.yahoo.co.jp" || url.hostname === "www.news.yahoo.co.jp") &&
      /\/171b88d5540520120379b61110add123eaa80676\/?$/iu.test(url.pathname),
    name: "レストラン アポロ",
    address: "東京都府中市晴見町1-23-19",
    position: [35.681858, 139.477737],
    genre: "洋食"
  },
  {
    matches: (url) =>
      url.hostname === "btf-428cafe.com" || url.hostname === "www.btf-428cafe.com",
    name: "428cafe+",
    address: "東京都府中市四谷2-41-3",
    position: [35.66626, 139.446686],
    genre: "カフェ"
  },
  {
    matches: (url) =>
      url.hostname === "merise-tamashin.net" || url.hostname === "www.merise-tamashin.net",
    name: "me:rise 立川",
    address: "東京都立川市曙町2-8-28",
    position: [35.700897, 139.414886],
    genre: "その他"
  },
  {
    matches: (url) =>
      (url.hostname === "tabelog.com" || url.hostname === "www.tabelog.com") &&
      /\/A1327\/A132702\/13026104(?:\/|$)/u.test(url.pathname),
    name: "特一番 聖蹟桜ケ丘店",
    address: "東京都多摩市関戸1-11-5",
    position: [35.650349, 139.447342],
    genre: "ラーメン"
  },
  {
    matches: (url) =>
      (url.hostname === "tabelog.com" || url.hostname === "www.tabelog.com" || url.hostname === "s.tabelog.com") &&
      /\/A1329\/A132904\/13061398(?:\/|$)/u.test(url.pathname),
    name: "atelier BASEL",
    address: "東京都八王子市上柚木2-7-5",
    position: [35.623096, 139.375778],
    genre: "カフェ"
  },
  {
    matches: (url) =>
      (url.hostname === "ramental.net" || url.hostname === "www.ramental.net") &&
      /^\/2026\/09\/20\/ishamori\/?$/u.test(url.pathname),
    name: "立川 石ゃ森",
    address: "東京都立川市錦町3-5-4 ウィング新井1F",
    genre: "ラーメン"
  },
  {
    matches: (url) =>
      url.hostname === "cicoute-bakery.com" ||
      url.hostname === "www.cicoute-bakery.com",
    name: "CICOUTE BAKERY（チクテベーカリー）",
    address: "東京都八王子市南大沢3-9-5-101",
    position: [35.607502, 139.378891],
    genre: "パン"
  },
  {
    matches: (url) =>
      (url.hostname === "keio-sc.jp" || url.hostname === "www.keio-sc.jp") &&
      url.pathname === "/shop/" &&
      url.searchParams.get("cd") === "000127",
    name: "Madre ハーブとスパイス料理のワイン食堂",
    address: "東京都多摩市関戸2-37-3 さくらゲート1F",
    position: [35.649821, 139.450075],
    genre: "イタリアン"
  },
  {
    matches: (url) =>
      url.hostname === "share.google" &&
      url.pathname === "/FIE0WnlfrPKODPkOF",
    name: "A-BOX",
    address: "東京都多摩市関戸1-11-3 桜ヶ丘プラザビルB1F",
    // 同じ建物の公開住所に対応する座標。地下店舗への入口位置ではありません。
    position: [35.650343, 139.447999],
    genre: "居酒屋"
  },
  {
    matches: (url) => url.hostname === "cerian.net" || url.hostname === "www.cerian.net",
    address: "東京都八王子市台町4丁目45-7"
  },
  {
    matches: (url) =>
      url.hostname === "www.tamatebakonet.jp" &&
      url.pathname === "/shop/detail/id=9664",
    address: "東京都立川市錦町1-4-7"
  },
  {
    matches: (url) =>
      (url.hostname === "instagram.com" || url.hostname.endsWith(".instagram.com")) &&
      /^\/spice_ekkyo11(?:\/|$)/i.test(url.pathname),
    address: "東京都立川市曙町3-4-3"
  },
  {
    matches: (url) => url.hostname === "kawa-sui.com" || url.hostname === "www.kawa-sui.com",
    name: "カワスイ 川崎水族館",
    address: "神奈川県川崎市川崎区日進町1-11"
  },
  {
    matches: (url) =>
      (url.hostname === "tsukui.ne.jp" || url.hostname === "www.tsukui.ne.jp") &&
      /^\/kubota(?:\/|$)/u.test(url.pathname),
    name: "久保田酒造",
    address: "神奈川県相模原市緑区根小屋702",
    position: [35.571915, 139.279922],
    genre: "酒店"
  },
  {
    matches: (url) => url.hostname === "ubriaco.ne.jp" || url.hostname === "www.ubriaco.ne.jp",
    name: "UBRIACO（ウブリアーコ）",
    address: "東京都多摩市関戸4-4-1",
    position: [35.64982312055461, 139.44815565627886]
  },
  {
    matches: (url) =>
      url.hostname === "tatonner.jp" ||
      url.hostname === "www.tatonner.jp" ||
      (
        (url.hostname === "tamapon.com" || url.hostname === "www.tamapon.com") &&
        /^\/2026\/03\/16\/tatonner-openday\/?$/u.test(url.pathname)
      ),
    name: "タトネ",
    address: "東京都多摩市関戸4-4-2",
    position: [35.6497415, 139.4485325]
  },
  {
    matches: (url) =>
      url.hostname === "artigiano-gelateria.com" ||
      url.hostname === "www.artigiano-gelateria.com",
    name: "アルティジャーノ・ジェラテリア",
    address: "東京都日野市百草329",
    position: [35.653326880200865, 139.433873915258],
    genre: "スイーツ"
  },
  {
    matches: (url) =>
      (url.hostname === "instagram.com" || url.hostname.endsWith(".instagram.com")) &&
      /^\/matoi_mogusaen(?:\/|$)/i.test(url.pathname),
    name: "まとい",
    address: "東京都日野市落川1062-1",
    position: [35.656994, 139.430054],
    genre: "ラーメン"
  }
];

// Googleマップ短縮URLは、実行環境によって名称・座標を返さないことがある。
// 投稿本文に貼られたURLそのものへ、確認済みの店舗情報を対応付ける。
const GOOGLE_MAP_PLACE_HINTS = [
  {
    matches: (url) => url.hostname === "maps.app.goo.gl" && url.pathname === "/714BFKV2E36krs4D9",
    name: "TAILWIND coffee brewers",
    address: "東京都府中市栄町2-27-10",
    position: [35.689861, 139.479706],
    area: "府中市",
    genre: "カフェ"
  },
  {
    matches: (url) => url.hostname === "maps.app.goo.gl" && url.pathname === "/hL8Y8k5MaHQ6SQvb6",
    name: "SOIGIN COFFEE",
    address: "東京都府中市本町2-20-20",
    position: [35.666134, 139.475845],
    area: "府中市",
    genre: "カフェ"
  }
];

function findGoogleMapPlaceHint(value) {
  try {
    const url = new URL(value);
    return GOOGLE_MAP_PLACE_HINTS.find((hint) => hint.matches(url)) || null;
  } catch {
    return null;
  }
}

function findSourcePlaceHint(value) {
  try {
    const url = new URL(value);
    return SOURCE_ADDRESS_HINTS.find((hint) => hint.matches(url)) || null;
  } catch {
    return null;
  }
}

function findSourceAddressHint(value) {
  return findSourcePlaceHint(value)?.address || "";
}

function normalizeAreaHint(value) {
  const hint = String(value || "").trim();

  const aliases = {
    聖蹟桜ヶ丘: "多摩市",
    多摩センター: "多摩市",
    永山: "多摩市",
    南大沢: "八王子市",
    西八王子: "八王子市",
    八王子: "八王子市",
    立川: "立川市",
    調布: "調布市",
    稲城: "稲城市",
    府中: "府中市",
    川崎: "川崎市",
    朝霞: "朝霞市"
  };

  return aliases[hint] || hint;
}

function matchesAreaHint(result, areaHint) {
  const expected = normalizeAreaHint(areaHint).replace(/市$/u, "");

  if (!expected) {
    return true;
  }

  const address = result?.address || {};
  const actual = [
    address.city,
    address.town,
    address.village,
    address.county,
    address.municipality,
    result?.display_name,
    result?.properties?.title,
    result?.properties?.city,
    result?.properties?.district,
    result?.properties?.county
  ]
    .filter(Boolean)
    .join(" ");

  return actual.includes(expected);
}

function extractNearbyStation(message) {
  const content = String(message.content || "");
  return content.match(/(?:最寄り(?:駅)?(?:が|は|：|:)?\s*|(?:近く|付近|周辺|そば)の?\s*)([一-龠ぁ-んァ-ヶー]{2,12}駅)/u)?.[1] ||
    content.match(/([一-龠ぁ-んァ-ヶー]{2,12}駅)(?:の近く|近く|付近|周辺|から徒歩)/u)?.[1] || "";
}

// 公開地図データで店舗が見つからない場合の、出典を確認した最小限の補完。
// 店名だけでは同名店を誤認するため、投稿中の最寄り駅も一致した場合に限る。
const VERIFIED_STATION_PLACES = [
  {
    name: "春夏冬",
    station: "中河原駅",
    area: "府中市",
    address: "東京都府中市住吉町5-17-36",
    position: [35.657317, 139.45639],
    // 出典: NAVITIMEの「春夏冬」店舗情報（住所・緯度経度）
    genre: "中華"
  }
];

// URLも住所もない過去投稿は、本文だけから同名店を推測すると誤登録になる。
// 投稿内容と公式情報を照合できたものだけ、Discordの投稿IDで補完する。
// 2026-12-25: 承認済み投稿の誤抽出を補正。新規に住所から求めた座標は街区代表点。
// URL付きの投稿は、編集後も確認済みのリンク先が一致する場合に限り補正する。
const VERIFIED_MESSAGE_PLACES = new Map([
  // 確認元: https://tokyofuchu.goguynet.jp/2026/04/07/noelfuchu/
  ["1571037777989210153", {"name":"Noël（ノエル）","area":"府中市","address":"東京都府中市美好町3-6-33","position":[35.670074,139.467728],"genre":"パン","type":"shop","sourceUrl":"https://www.instagram.com/noel_fuchu?vrfl=MWVyMWN5NXEzODJ1OQ==","sourceMatch":{"host":"www.instagram.com","path":"/noel_fuchu"}}],
  // 確認元: https://takagicoffee.com/shops/vita-mall-seiseki/
  ["1566750955796697210", {"name":"髙木珈琲 VITAMALL SEISEKI店","area":"多摩市","address":"東京都多摩市関戸4-72","position":[35.649632,139.447052],"genre":"コーヒー","type":"shop","sourceUrl":"https://takagicoffee.com/shops/vita-mall-seiseki/","sourceMatch":{"host":"takagicoffee.com","path":"/shops/vita-mall-seiseki/"}}],
  // 確認元: https://interview.itot.jp/279
  ["1565572922238705674", {"name":"トラットリア ピチコラージョ！","area":"多摩市","address":"東京都多摩市一ノ宮2-11-18","position":[35.650574,139.445877],"genre":"イタリアン","type":"shop","sourceUrl":"https://interview.itot.jp/279","sourceMatch":{"host":"interview.itot.jp","path":"/279"}}],
  // 確認元: https://x.com/cf_wakabadai/status/2095094641406464419
  ["1544691087094849598", {"name":"コーチャンフォー若葉台店","area":"稲城市","position":[35.623409,139.473785],"genre":"書店・図書館","type":"spot","sourceUrl":"https://x.com/cf_wakabadai/status/2095094641406464419","sourceMatch":{"host":"x.com","path":"/cf_wakabadai/status/2095094641406464419"}}],
  // 確認元: https://sushiemon.jp/shop/takao/
  ["1543840098024431636", {"name":"すしえもん イーアス高尾店","area":"八王子市","address":"東京都八王子市東浅川町550-1 イーアス高尾","position":[35.643543,139.289185],"genre":"和食","type":"shop","sourceUrl":"https://sushiemon.jp/shop/takao/","sourceMatch":{"host":"sushiemon.jp","path":"/shop/takao/"}}],
  // 確認元: http://www.sancoffee.co.jp/
  ["1542433893616193587", {"name":"サンコーヒー","area":"多摩市","position":[35.650349,139.447342],"genre":"コーヒー","type":"shop","sourceUrl":"http://www.sancoffee.co.jp/","sourceMatch":{"host":"www.sancoffee.co.jp","path":"/"}}],
  // 確認元: https://www.google.com/maps/place/cafe+%26+atelier+re:ku/
  ["1516007303990480977", {"name":"cafe & atelier re:ku","area":"日野市","position":[35.6671066,139.4074624],"genre":"カフェ","type":"shop","sourceUrl":"https://www.google.com/maps/place/cafe+%26+atelier+re:ku/","sourceMatch":{"host":"www.google.com","path":"/maps/place/cafe+%26+atelier+re:ku/@35.6670964,139.4075339,3a,75y,90t/data=!3m8!1e2!3m6!1sCIABIhBY2uDeTGmkRD8tmOh-kJ3J!2e10!3e12!6shttps:%2F%2Flh3.googleusercontent.com%2Fgps-cs-s%2FAPNQkAHvqgbM6Dy47BG6iEcR8nOU2AwHvYWjhYp4AnIfNwF0yquTT8vUyYnl0NkqUyVZ-w-_kt8zRCG4MXfgj1E8WWMk9GmBlwOr3cB1nvUCtOa85xcXB0rmM_eOXW4CgpGr2wuGqxkvxTTiYGAR%3Dw137-h195-k-no!7i1076!8i1522!4m8!3m7!1s0x6018e3bd65fa01cb:0x5d8256708d2882b!8m2!3d35.6671066!4d139.4074624!10e9!15sChLjgqvjg5Xjgqfjg7vllqvojLZaEiIQ44Kr44OV44KnIOWWq-iMtpIBBGNhZmWaAURDaTlEUVVsUlFVTnZaRU5vZEhsalJqbHZUMjFXVUZKdWJIUlRNazV1VWxka2FWZHNTWGxhVlZKcFdsaENXRTB6WXhBQuABAPoBBAgAECI!16s%2Fg%2F11z7dj454p"}}],
  // 確認元: https://ginryu.net/
  ["1513848006779342989", {"name":"銀龍","area":"多摩市","address":"東京都多摩市関戸5-9-11","position":[35.641861,139.451431],"genre":"中華","type":"shop","sourceUrl":"https://ginryu.net/"}],
  // 確認元: https://ginryu.net/
  ["1497763770305613874", {"name":"銀龍","area":"多摩市","address":"東京都多摩市関戸5-9-11","position":[35.641861,139.451431],"genre":"中華","type":"shop","sourceUrl":"https://ginryu.net/","sourceMatch":{"host":"ginryu.net","path":"/"}}],
  // 確認元: https://www.taketorinoyu.com/
  ["1496344020253675701", {"name":"永山健康ランド 竹取の湯","area":"多摩市","position":[35.631168,139.447861],"genre":"その他","type":"spot","sourceUrl":"https://www.taketorinoyu.com/","sourceMatch":{"host":"www.taketorinoyu.com","path":"/"}}],
  // 確認元: https://www.machida-risuen.com/
  ["1479795474985779355", {"name":"町田リス園","area":"町田市","position":[35.577477,139.450027],"genre":"公園・レジャー","type":"spot","sourceUrl":"https://www.machida-risuen.com/","sourceMatch":{"host":"www.machida-risuen.com","path":"/"}}],
  // 確認元: https://vitamallseiseki.jp/
  ["1476499629309956126", {"name":"BOOKOFFヴィータモールせいせき店","area":"多摩市","position":[35.649632,139.447052],"genre":"書店・図書館","type":"spot","sourceUrl":"https://vitamallseiseki.jp/shop/bookoff%E3%83%B4%E3%82%A3%E3%83%BC%E3%82%BF%E3%83%A2%E3%83%BC%E3%83%AB%E3%81%9B%E3%81%84%E3%81%9B%E3%81%8D/","sourceMatch":{"host":"vitamallseiseki.jp","path":"/shop/bookoff%E3%83%B4%E3%82%A3%E3%83%BC%E3%82%BF%E3%83%A2%E3%83%BC%E3%83%AB%E3%81%9B%E3%81%84%E3%81%9B%E3%81%8D/"}}],
  // 確認元: https://kusabiya.jp/
  ["1464277337590993107", {"name":"おむすびカフェ くさびや","area":"多摩市","address":"東京都多摩市関戸4-34-15","position":[35.6478826,139.447162],"genre":"カフェ","type":"event","sourceUrl":"https://kusabiya.jp/","sourceMatch":{"host":"kusabiya.jp","path":"/"}}],
  // 確認元: https://cafeshirokuma.wordpress.com/
  ["1564891340360130690", {"name":"カフェしろくま","area":"日野市","address":"東京都日野市高幡2-16 佐藤ビル2F","position":[35.662411,139.411407],"genre":"カフェ","type":"shop","sourceUrl":"https://www.instagram.com/cafe_shirokuma3/","sourceMatch":{"host":"www.instagram.com","path":"/cafe_shirokuma3/"}}],
  // 確認元: https://tabelog.com/tokyo/A1327/A132702/13170610/dtlmap/
  ["1564848388770504747", {"name":"MASCOT.（マスコット）","area":"多摩市","address":"東京都多摩市関戸2-23-18","position":[35.651287,139.450089],"genre":"イタリアン","type":"shop","sourceUrl":"https://tamashi-oka.jp/story/mascot","sourceMatch":{"host":"tamashi-oka.jp","path":"/story/mascot"}}]
]);

function distanceKm(left, right) {
  const lat = (left[0] - right[0]) * 111;
  const lng = (left[1] - right[1]) * 111 * Math.cos(left[0] * Math.PI / 180);
  return Math.hypot(lat, lng);
}

const GOOGLE_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "google.com",
  "www.google.com",
  "maps.google.com",
  "google.co.jp",
  "www.google.co.jp"
]);

let previousGeocodingAt = 0;

const googleMapsInformationCache = new Map();

function requiredEnvironmentVariable(name) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`${name} が未設定です。GitHub Secretsを確認してください。`);
  }

  return value;
}

function cleanText(value, length = 160) {
  return String(value || "")
    .replace(/https?:\/\/[^\s<>]+/g, "")
    .replace(/<@!?\d+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, length);
}

function decodeHtmlEntities(value) {
  return String(value || "")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(
      /&#(\d+);/g,
      (_, code) =>
        String.fromCodePoint(Number(code))
    )
    .replace(
      /&#x([\da-f]+);/gi,
      (_, code) =>
        String.fromCodePoint(Number.parseInt( code, 16 ) ));
}

function isValidPosition(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= 35.42 &&
    latitude <= 35.90 &&
    longitude >= 138.95 &&
    longitude <= 139.80
  );
}

function makePosition(latitude, longitude) {
  const lat = Number(latitude);

  const lon = Number(longitude);

  return isValidPosition(lat, lon)
    ? [lat, lon]
    : null;
}

function parseCoordinatePair(value) {
  const match = String(value || "").match(/(-?\d{1,2}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)/);

  return match
    ? makePosition(match[1], match[2])
    : null;
}

function extractCoordinatesFromUrl(value) {
  let url;

  try {
    url = new URL(value);
  } catch {
    return null;
  }

  let decoded;

  try {
    decoded = decodeURIComponent(url.toString());
  } catch {
    decoded = url.toString();
  }

  const patterns = [
    /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/
  ];

  for (const pattern of patterns) {
    const match = decoded.match(pattern);

    const position = match
      ? makePosition(match[1], match[2])
      : null;

    if (position) {
      return position;
    }
  }

  for (const key of [
    "q",
    "query",
    "destination",
    "ll",
    "center"
  ]) {
    const position = parseCoordinatePair(url.searchParams.get(key));

    if (position) {
      return position;
    }
  }

  return null;
}

function extractUrls(message) {
  const values = [
    message.content || ""
  ];

  for (const embed of message.embeds || []) {
    values.push(embed.url || "", embed.description || "");

    for (const field of embed.fields || []) {
      values.push(field.value || "");
    }
  }

  const matches = values
      .join("\n")
      .match(/https?:\/\/[^\s<>]+/g) || [];

  return [
    ...new Set(matches.map( (url) => url.replace( /[),。、]+$/, "")
      )
    )
  ];
}

function extractMapSections(message) {
  const content = message.content || "";

  const matches = [
    ...content.matchAll(/https?:\/\/[^\s<>]+/g)
  ]
    .map(
      (match) => ({
        match,
        url: match[0].replace(
            /[),。、]+$/,
            ""
          )
      })
    )
    .filter((item) => isGoogleMapsUrl(item.url));

  if (matches.length === 0) {
    return [];
  }

  const sections = [];
  const seenUrls = new Set();

  let previousUrlEnd = 0;

  for (const item of matches) {
    // 同じ短縮URLが本文と説明の両方に現れても、同じ店舗を重複登録しない。
    if (seenUrls.has(item.url)) {
      continue;
    }
    seenUrls.add(item.url);

    sections.push({
      url: item.url,
      description: cleanText(content.slice( previousUrlEnd, item.match.index ), 300)
    });

    previousUrlEnd = item.match.index +
      item.match[0].length;
  }

  const trailingText = cleanText(content.slice(previousUrlEnd), 200);

  if (trailingText) {
    const last = sections.at(-1);

    last.description = cleanText([last.description, trailingText] .filter(Boolean) .join(" "), 300);
  }

  return sections;
}

// 「【府中市】店名 → URL → 説明」が複数続く投稿を店舗単位に分割する。
// 埋め込みの別店舗URLが混ざらないよう、各区画の本文URLのみを使う。
function extractLinkedPlaceSections(message) {
  const content = String(message.content || "");
  const headings = [...content.matchAll(/(?:^|\n)[\t ]*[【［\[]\s*([^】］\]\n]{1,20})\s*[】］\]][\t ]*([^\n]*)/gu)];

  if (headings.length < 2) return [];

  return headings.map((heading, index) => {
    const start = heading.index + (heading[0].startsWith("\n") ? 1 : 0);
    const end = headings[index + 1]?.index ?? content.length;
    const sectionContent = content.slice(start, end).trim();
    const urls = [...sectionContent.matchAll(/https?:\/\/[^\s<>]+/g)]
      .map((match) => match[0].replace(/[),。、]+$/, ""));

    return {
      content: sectionContent,
      name: normalizePlaceName(heading[2]),
      urls
    };
  }).filter((section) => section.urls.length > 0);
}

function isGoogleMapsUrl(value) {
  try {
    const url = new URL(value);

    return (
      GOOGLE_HOSTS.has(url.hostname) &&
      (
        url.hostname ===
          "maps.app.goo.gl" ||

        url.hostname ===
          "maps.google.com" ||

        url.pathname.startsWith("/maps") ||

        url.pathname.startsWith("/place/")
      )
    );
  } catch {
    return false;
  }
}

function isInstagramUrl(value) {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return hostname === "instagram.com" || hostname.endsWith(".instagram.com");
  } catch {
    return false;
  }
}

function extractInstagramPlaceNames(message) {
  const names = [];

  for (const embed of message.embeds || []) {
    for (const value of [embed.title, embed.author?.name]) {
      const name = normalizePlaceName(
        String(value || "")
          .replace(/\s*[（(][@＠][^)）]+[)）].*$/u, "")
          .replace(/\s*[@＠][a-z\d_.]+.*$/iu, "")
          .replace(/\s*[・·•|｜-]\s*(?:Instagram|インスタグラム).*$/iu, "")
      );

      if (name && !names.includes(name)) names.push(name);
    }
  }

  return names;
}

function normalizePlaceName(value) {
  let name = cleanText(decodeHtmlEntities(value), 160)
    .replace(
      /\s*[|｜]\s*(食べログ|Instagram|インスタグラム|note|Google マップ|Google Maps|ラーメンデータベース).*$/iu,
      ""
    )
    .replace(/\s*[-–—]\s*(食べログ|Instagram|インスタグラム|note|ラーメンデータベース).*$/iu, "")
    .replace(/\s*[-–—]\s*(Google Maps|Google マップ|グーグルマップ)\s*$/iu, "")
    .replace(/\s*[（(][@＠][^)）]+[)）].*$/u, "")
    .replace(/\s*[@＠][a-zA-Z0-9_.]+.*$/u, "")
    .replace(
      /\s*[（(][^()（）]*(?:カフェ|グルメ|うどん|そば|レストラン|食堂|パン|ラーメン)[^()（）]*[)）]\s*$/u,
      ""
    )
    .replace(/(?:クーポン|店舗情報|公式サイト|公式ホームページ|Instagram profile)\s*$/iu, "")
    .replace(
      /^(?:東京都)?(?:多摩市|八王子市|立川市|調布市|稲城市|府中市)\s+(?:うどん|カフェ|ラーメン|グルメ)\s+/u,
      ""
    )
    .replace(/(?:を紹介します|を紹介する|をご紹介|のご紹介)\s*$/u, "")
    .trim();

  const quoted = name.match(/^([^「」『』|｜]{1,30})[「『]([^」』]{1,50})[」』]/u);

  if (quoted) {
    name = /うどん|そば|カフェ|珈琲|書店|食堂|レストラン|パン/u.test(quoted[1])
        ? `${quoted[1].trim()} ${quoted[2].trim()}`
        : quoted[2].trim();
  }

  name = cleanText(name, 80).replace(/^[「『【]+|[」』】]+$/gu, "").trim();

  if (/^(?:〒\s*)?\d{3}(?:[-−ー]\d{4})?(?:\s|$)/u.test(name)) {
    return "";
  }

  if (/^〒/u.test(name)) {
    return "";
  }

  if (/^(?:トップ|ホーム|Google|Google Maps|Google マップ|地図)$/iu.test(name)) {
    return "";
  }

  if (/^(?:日本[、,\s]*)?(?:東京都)?(?:多摩市|府中市|八王子市|立川市|調布市|稲城市|日野市|町田市)[^\s]*\d/u.test(name)) {
    return "";
  }

  return name;
}

// 紹介記事の見出しには、紹介対象だけでなく修業元・系列店・会場名なども
// 含まれることがある。見出し中の引用部分を店舗名候補として取り出し、
// 「○○出身『紹介対象』が開店」のような形では後ろの名称を優先する。
function extractPagePlaceNames(pages = []) {
  const names = [];

  const add = (value) => {
    const name = normalizePlaceName(value);

    if (
      name &&
      name.length <= 50 &&
      !names.includes(name) &&
      !/^(?:おすすめ|こちら|お店|店舗|施設|スポット)$/u.test(name)
    ) {
      names.push(name);
    }
  };

  for (const page of pages) {
    const title = String(page?.name || "");
    const quotedMatches = [
      ...title.matchAll(/[「『“"]([^」』”"]{1,50})[」』”"]/gu)
    ];
    const quoted = quotedMatches
      .filter((match) => {
        const suffix = title.slice((match.index || 0) + match[0].length);
        return !/^\s*(?:出身|修業|修行|プロデュース|監修)/u.test(suffix);
      })
      .map((match) => match[1]);

    // ニュース・紹介記事では、後ろの引用名ほど主語（紹介対象）であることが多い。
    for (const value of quoted.reverse()) {
      add(value);
    }

    // 引用された名称を取れない公式ページでは、従来どおりページ名を使う。
    if (quoted.length === 0) {
      add(title);
    }
  }

  return names;
}

function isPreviousSpotCompatible(message, spot) {
  const previewNames = extractPagePlaceNames(
    (message.embeds || []).map((embed) => ({ name: embed.title || "" }))
  );

  if (previewNames.length === 0) {
    return true;
  }

  const previousName = normalizeSearchName(spot.name);
  return previewNames.some((name) => {
    const expectedName = normalizeSearchName(name);
    return previousName.includes(expectedName) || expectedName.includes(previousName);
  });
}

// 店名を取得できなかったときに作られた説明用の仮タイトルは、
// 実在する施設名として地図へ掲載しない。
function isPlaceholderPlaceName(value) {
  const name = cleanText(value, 100);

  return (
    /(?:駅周辺|周辺)のおすすめスポット(?:\s*\d+)?$/u.test(name) ||
    /^(?:多摩地域|おすすめスポット)(?:のおすすめスポット)?(?:\s*\d+)?$/u.test(name)
  );
}

function extractAddressFromText(value) {
  const text = decodeHtmlEntities(String(value || ""))
    .replace(/<\/(?:p|div|li|td|th|address)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[０-９]/g, (character) => String.fromCharCode( character.charCodeAt(0) - 0xfee0)
    );

  const patterns = [
    new RegExp(
      `(?:〒\\s*\\d{3}[-ー]\\d{4}\\s*)?((?:東京都)?(?:${CITIES})[一-龠ぁ-んァ-ヶー]{1,20}(?:\\d{1,4}丁目)?\\d{1,4}(?:[-−ー丁目番地号]\\d{1,4}){1,4}(?:号)?)`,
      "u"
    ),
    new RegExp(
      `(?:〒\\s*\\d{3}[-ー]\\d{4}\\s*)?((?:東京都)?(?:${CITIES})[一-龠ぁ-んァ-ヶー]{1,20}\\d{1,4}丁目\\d{1,4}(?:番(?:地)?\\d{1,4})?(?:号)?)`,
      "u"
    )
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);

    if (match) {
      return cleanText(match[1], 100 ).replace( /[−ー]/g, "-");
    }
  }

  return "";
}

function getMeta(html, names) {
  const wanted = new Set(names.map( (name) => name.toLowerCase() ));

  const tags = html.match(/<meta\b[^>]*>/gi) || [];

  for (const tag of tags) {
    const key = tag
      .match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1]
      ?.toLowerCase();

    if (!wanted.has(key)) {
      continue;
    }

    const content = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);

    if (content) {
      return decodeHtmlEntities(content[1] || content[2]);
    }
  }

  return "";
}

function jsonLdEntries(html) {
  const results = [];

  const visit = (
    value,
    depth = 0
  ) => {
    if (
      !value ||
      depth > 7
    ) {
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((item) => visit( item, depth + 1 ));

      return;
    }

    if (typeof value !== "object") {
      return;
    }

    results.push(value);

    for (const key of [
      "@graph",
      "mainEntity",
      "itemListElement",
      "item",
      "location",
      "about"
    ]) {
      visit(value[key], depth + 1);
    }
  };

  const pattern = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  for (
    const match
    of html.matchAll(pattern)
  ) {
    try {
      visit(JSON.parse(match[1] .trim() .replace( /^<!--|-->$/g, ""))
      );
    } catch {
      continue;
    }
  }

  return results;
}

function structuredAddress(value) {
  if (typeof value === "string") {
    return (
      extractAddressFromText(value) ||

      cleanText(value, 100 ));
  }

  if (
    !value ||
    typeof value !== "object"
  ) {
    return "";
  }

  const address = [value.addressRegion, value.addressLocality, value.streetAddress]
    .filter(Boolean)
    .join("");

  return (
    extractAddressFromText(address) ||

    (
      /\d/.test(address)
        ? cleanText(address, 100 ) : "" ));
}

function extractCoordinatesFromHtml(html) {
  const latitude = getMeta(html, [ "place:location:latitude", "latitude" ]);

  const longitude = getMeta(html, [ "place:location:longitude", "longitude" ]);

  const metaPosition = latitude &&
    longitude &&
    makePosition(latitude, longitude);

  if (metaPosition) {
    return metaPosition;
  }

  const geoPosition = parseCoordinatePair(getMeta(html, [ "geo.position", "icbm" ]));

  if (geoPosition) {
    return geoPosition;
  }

  const patterns = [
    /"latitude"\s*:\s*"?(-?\d+(?:\.\d+)?)"?[\s\S]{0,120}?"longitude"\s*:\s*"?(-?\d+(?:\.\d+)?)/i,

    /"lat"\s*:\s*"?(-?\d+(?:\.\d+)?)"?[\s\S]{0,100}?"(?:lng|lon)"\s*:\s*"?(-?\d+(?:\.\d+)?)/i,

    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,

    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);

    const position = match
      ? makePosition(match[1], match[2])
      : null;

    if (position) {
      return position;
    }
  }

  const mapPattern =
    /(?:src|href)\s*=\s*["']([^"']+(?:google\.com\/maps|google\.co\.jp\/maps)[^"']*)["']/gi;

  for (
    const match
    of html.matchAll(mapPattern)
  ) {
    const position = extractCoordinatesFromUrl(decodeHtmlEntities(match[1]));

    if (position) {
      return position;
    }
  }

  return null;
}

function decodePage(buffer, contentType) {
  const bytes = new Uint8Array(buffer);

  const initial = new TextDecoder("ascii").decode(bytes.slice( 0, 8192 ));

  const charset = contentType.match(/charset\s*=\s*([^;\s]+)/i)?.[1] ||

    initial.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1] ||

    initial.match(/encoding\s*=\s*["']([^"']+)/i)?.[1] ||

    "utf-8";

  let decoded;

  try {
    decoded = new TextDecoder(charset).decode(bytes);
  } catch {
    decoded = new TextDecoder("utf-8").decode(bytes);
  }

  const replacementCount = (
    decoded.match(/\uFFFD/g) || []
  ).length;

  if (replacementCount > 5) {
    for (const encoding of ["shift_jis", "euc-jp", "utf-8"]) {
      try {
        const candidate = new TextDecoder(encoding).decode(bytes);

        const errors = (
          candidate.match(/\uFFFD/g) || []
        ).length;

        if (
          errors <
          replacementCount
        ) {
          console.log(`文字コードを補正: ${encoding}`);

          return candidate;
        }
      } catch {
        continue;
      }
    }
  }

  console.log(`文字コード: ${charset}`);

  return decoded;
}

async function fetchPageInformation(url) {
  if (
    !url ||
    isGoogleMapsUrl(url)
  ) {
    return null;
  }

  try {
    console.log(`リンク先を確認: ${url}`);

    const response = await fetch(
      url,
      {
        redirect: "follow",
        headers: {
          "User-Agent": USER_AGENT,
          "Accept": "text/html,application/xhtml+xml",
          "Accept-Language": "ja,en;q=0.8"
        },
        signal: AbortSignal.timeout(15000)
      }
    );

    if (!response.ok) {
      console.warn(`リンク先を取得できませんでした: ${response.status} / ${url}`);

      return null;
    }

    const contentType = response.headers.get("content-type") || "";

    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      await response.body?.cancel();

      return null;
    }

    const html = decodePage(await response.arrayBuffer(), contentType ).slice( 0, 1200000);

    const entries = jsonLdEntries(html);

    const preferred = entries
      .map(
        (entry) => {
          const geo = entry.geo ||
            entry.location?.geo ||
            {};

          const position = makePosition(geo.latitude ?? geo.lat, geo.longitude ?? geo.lng ?? geo.lon);

          const address = structuredAddress(entry.address || entry.location?.address);

          const type = String(entry["@type"] || "");

          const score = (
              position
                ? 5
                : 0
            ) +

            (
              address
                ? 4
                : 0
            ) +

            (
              /Restaurant|Store|LocalBusiness|Place|Cafe|FoodEstablishment/i.test(type)
                ? 3
                : 0
            ) +

            (
              entry.name
                ? 1
                : 0
            );

          return {
            entry,
            position,
            address,
            score
          };
        }
      )
      .sort(( left, right) =>
          right.score -
          left.score
      )[0];

    const title = getMeta(html, [ "og:title", "twitter:title" ]) ||

      html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ||

      "";

    const description = getMeta(html, ["description", "og:description", "twitter:description"]);

    const address = preferred?.address ||

      extractAddressFromText(getMeta( html, ["og:street-address", "street-address", "streetaddress"] )) ||

      extractAddressFromText(description) ||

      extractAddressFromText(html.slice( 0, 500000 ));

    const information = {
      name: normalizePlaceName(preferred?.entry?.name || title),
      address,
      position: preferred?.position ||
        extractCoordinatesFromHtml(html),
      description: cleanText(description, 200)
    };

    console.log(
      `リンク先の情報: ` +
      `店名=${information.name || "不明"} / ` +
      `住所=${information.address || "不明"} / ` +
      `座標=${information.position?.join(",") || "不明"}`
    );

    return information;
  } catch (
    error
  ) {
    console.warn(`リンク先の取得に失敗しました: ${url} / ${error.message}`);

    return null;
  }
}

function extractAddress(message) {
  const values = [
    message.content || "",
    ...(message.embeds || []).flatMap(
      (embed) => [
        embed.title || "",
        embed.description || "",
        ...(embed.fields || []).map((field) => field.value || "" ) ])
  ];

  for (const value of values) {
    const address = extractAddressFromText(value);

    if (address) {
      return address;
    }
  }

  return "";
}

function extractPlaceCandidates(message, mapsUrl, pages = []) {
  const candidates = [];

  const add = (value) => {
    const name = normalizePlaceName(value);

    if (
      name &&
      !candidates.includes(name) &&
      !name.includes(" ")
    ) {
      candidates.push(name);
    }
  };

  const explicit = (
    message.content || ""
  ).match(/(?:場所|施設|会場|店名|名称|スポット)\s*[：:]\s*([^\n]+)/u);

  if (explicit) {
    add(explicit[1]);
  }

  if (mapsUrl) {
    try {
      const url = new URL(mapsUrl);

      const match = decodeURIComponent(url.pathname).match(/\/place\/([^/]+)/);

      if (match) {
        add(match[1].replace( /\+/g, " " ));
      }

      for (const key of ["query", "q", "destination"]) {
        const value = url.searchParams.get(key);

        if (
          value &&
          !parseCoordinatePair(value)
        ) {
          add(value);
        }
      }
    } catch {
      // URL解析に失敗した場合は、ほかの情報を使用します。
    }
  }

  for (const page of pages) {
    add(page.name);
  }

  for (const embed of message.embeds || []) {
    add(embed.title);
  }

  const texts = [
    message.content || "",
    ...(message.embeds || []).flatMap((embed) => [ embed.title || "", embed.description || "" ])
  ];

  for (const text of texts) {
    const matches = text.matchAll(/[「『]([^」』]{1,60})[」』]/gu);

    for (const match of matches) {
      add(match[1]);
    }
  }

  // 「最寄りが○○駅、春夏冬という中華料理のお店をおすすめ」など、
  // 店名を独立した行に書いていない投稿からも、紹介対象だけを取り出す。
  // 読点や句点を境界にして、駅名や前の文まで店名へ混ぜない。
  for (const text of texts) {
    for (const segment of String(text).split(/[、。，,\n]/u)) {
      const normalized = cleanText(segment, 160).replace(/^(?:そして|また|ちなみに|近くにある|近所の)\s*/u, "");
      const match = normalized.match(
        /(?:^|(?:は|にある|にあるのは|の))\s*[「『]?([^「」『』]{1,32}?)[」』]?\s*(?:という|っていう|と呼ばれる|という名の)\s*(?:(?:中華料理|和食|洋食|イタリアン|ラーメン|カフェ|喫茶|レストラン|飲食|料理|寿司|パン|ケーキ|コーヒー|お酒|カレー)[^。！？]{0,12}?)?(?:お店|店|カフェ|レストラン|食堂|施設|スポット)/u
      );
      if (match && !/^(?:ここ|そこ|こちら|あちら|私|僕|自分|最寄り|おすすめ)$/u.test(match[1].trim())) {
        add(match[1]);
      }
    }
  }

  const lines = (
    message.content || ""
  )
    .split(/\r?\n/)
    .map((line) => cleanText( line, 100 ))
    .filter(Boolean);

  for (const line of lines) {
    if (
      line.length <= 40 &&
      !/おすすめ|美味しい|おいしい|という|でした|です[。！!]?|ます[。！!]?|最寄り|通って|行きました/u.test(line)
    ) {
      add(line);
    }
  }

  if (
    candidates.length === 0 &&
    lines.length > 0
  ) {
    if (!/[。！？]|(?:です|ます|という|おすすめ|最寄り|通って)/u.test(lines[0])) {
      add(lines[0]);
    }
  }

  return candidates;
}

function extractAreaHint(message, pages = []) {
  const text = [
    message.content || "",
    ...(message.embeds || []).flatMap((embed) => [ embed.title || "", embed.description || "" ]),
    ...pages.flatMap((page) => [ page.address || "", page.description || "", page.name || "" ])
  ].join(" ");

  return (
    text.match(AREAS)?.[0] ||

    ""
  );
}

function extractDescription(message, name) {
  const lines = (
    message.content || ""
  )
    .split(/\r?\n/)
    .map((line) => cleanText( line, 200 ))
    .filter((line) => line && line !== name && !/^(場所|施設|会場|店名|名称|スポット|ジャンル|種類|分類)\s*[：:]/u.test(line));

  if (lines.length > 0) {
    return cleanText(lines.join(" "), 160);
  }

  const embed = (
    message.embeds || []
  ).find((item) => item.description || item.title);

  return cleanText(embed?.description || embed?.title || "コミュニティで紹介されたスポット。", 160);
}
const GENRES = [
  "中華",
  "ラーメン",
  "うどん・そば",
  "和食",
  "イタリアン",
  "洋食",
  "カレー",
  "パン",
  "スイーツ",
  "コーヒー",
  "カフェ",
  "酒店",
  "居酒屋",
  "書店・図書館",
  "公園・レジャー",
  "その他"
];

function classifyGenre(message, ...additionalTexts) {
  const messageText = [
    message.content || "",
    ...(message.embeds || []).flatMap((embed) => [ embed.title || "", embed.description || "" ]),
    ...additionalTexts
  ].join(" ");

  // Discord投稿で明示されていれば最優先。
  // 例:
  // ジャンル：中華
  // 分類: コーヒー
  const explicitGenre = messageText.match(/(?:ジャンル|種類|分類)\s*[：:]\s*([^\s、,]+)/u)?.[1];

  if (explicitGenre) {
    const matched = GENRES.find((genre) => genre === explicitGenre);

    if (matched) {
      return matched;
    }
  }

  const genrePatterns = [
    [
      "イタリアン",
      /イタリアン|イタリア料理|イタリア食堂|トラットリア|リストランテ|ピッツェリア/iu
    ],
    [
      "中華",
      /中華|中国料理|四川|広東|上海料理|台湾料理|餃子|点心/u
    ],
    [
      "ラーメン",
      /ラーメン|らーめん|拉麺|つけ麺|中華そば/u
    ],
    [
      "うどん・そば",
      /うどん|饂飩|そば|蕎麦/u
    ],
    [
      "カレー",
      /カレー|咖喱/u
    ],
    [
      "パン",
      /パン屋|ベーカリー|bakery|bread/u
    ],
    [
      "コーヒー",
      /コーヒー|珈琲|coffee|roaster|焙煎/u
    ],
    [
      "カフェ",
      /カフェ|cafe|喫茶|茶店/u
    ],
    [
      "スイーツ",
      /ケーキ|洋菓子|和菓子|スイーツ|ジェラート|アイス|パフェ/u
    ],
    [
      "酒店",
      /酒造|酒蔵|蔵元|酒店|酒屋|ワイナリー|醸造所/u
    ],
    [
      "居酒屋",
      /居酒屋|酒場|ビール|beer|日本酒|焼鳥|焼き鳥/u
    ],
    [
      "和食",
      /和食|寿司|鮨|天ぷら|天麩羅|とんかつ|定食|おにぎり|おむすび/u
    ],
    [
      "洋食",
      /洋食|イタリアン|フレンチ|パスタ|ピザ|ハンバーグ/u
    ],
    [
      "書店・図書館",
      /書店|本屋|図書館|ブック/u
    ],
    [
      "公園・レジャー",
      /公園|動物園|水族館|遊園地|レジャー|博物館|美術館/u
    ]
  ];

  // 店名・投稿本文・紹介記事の順に判定し、記事内の別料理を優先しない。
  const prioritizedTexts = [
    additionalTexts[0] || "",
    message.content || "",
    ...(message.embeds || []).map((embed) => embed.title || ""),
    ...additionalTexts.slice(1),
    ...(message.embeds || []).map((embed) => embed.description || "")
  ];

  for (const text of prioritizedTexts) {
    for (const [genre, pattern] of genrePatterns) {
      if (pattern.test(text)) return genre;
    }
  }

  return "その他";
}
function classifySpot(message) {
  const text = [
    message.content || "",
    ...(message.embeds || []).map(
      (embed) =>
        `${embed.title || ""} ${embed.description || ""}`
    )
  ].join(" ");

  if (/イベント|開催|お祭り|祭り|フェス|展示|ワークショップ|勉強会|体験会/u.test(text)) {
    return "event";
  }

  if (/お店|飲食|カフェ|珈琲|コーヒー|パン屋|レストラン|ランチ|食堂|書店|うどん|カレー|ラーメン|酒店/u.test(text)) {
    return "shop";
  }

  return "spot";
}

function wait(milliseconds) {
  return new Promise(
    (resolve) => {
      setTimeout(
        resolve,
        milliseconds
      );
    }
  );
}

async function requestDiscord(endpoint, token) {
  for (
    let attempt = 0;
    attempt < 3;
    attempt += 1
  ) {
    const response = await fetch(
      DISCORD_API + endpoint,
      {
        headers: {
          Authorization: `Bot ${token}`,
          "User-Agent": USER_AGENT
        },
        signal: AbortSignal.timeout(15000)
      }
    );

    if (
      response.status === 429 &&
      attempt < 2
    ) {
      const body = await response
          .json()
          .catch(() => ({}));

      await wait(Math.max( Number(body.retry_after || 1) * 1000, 1000 ));

      continue;
    }

    if (!response.ok) {
      throw new Error(`Discord APIへの接続に失敗しました: ${response.status}`);
    }

    return response.json();
  }

  throw new Error("Discord APIのリクエスト制限に達しました。");
}

async function fetchChannelMessages(channelId, token) {
  const messages = [];

  let before = "";

  for (
    let page = 0;
    page < MAX_MESSAGE_PAGES;
    page += 1
  ) {
    const parameters = new URLSearchParams({
        limit: "100"
      });

    if (before) {
      parameters.set("before", before);
    }

    const batch = await requestDiscord(
        `/channels/${encodeURIComponent(channelId)}/messages?${parameters}`,
        token
      );

    if (!Array.isArray(batch)) {
      throw new Error("Discordの投稿一覧の形式が正しくありません。");
    }

    messages.push(...batch);

    if (batch.length < 100) {
      break;
    }

    before = batch.at(-1).id;
  }

  return messages;
}

function normalizeEmoji(value) {
  return String(value || "").replace(/\uFE0F/g, "");
}

function getMapReaction(message) {
  return (
    message.reactions || []
  ).find((reaction) => normalizeEmoji(reaction.emoji?.name) === normalizeEmoji(MAP_REACTION));
}

async function wasApprovedByOwner(message, reaction, channelId, token, approverId) {
  let after = "";

  for (
    let page = 0;
    page < MAX_REACTION_PAGES;
    page += 1
  ) {
    const parameters = new URLSearchParams({
        limit: "100"
      });

    if (after) {
      parameters.set("after", after);
    }

    const users = await requestDiscord(
        `/channels/${encodeURIComponent(channelId)}` +
        `/messages/${encodeURIComponent(message.id)}` +
        `/reactions/${encodeURIComponent(reaction.emoji.name)}?${parameters}`,
        token
      );

    if (
      users.some((user) => user.id === approverId || user.id === message.author.id )) {
      return true;
    }

    if (users.length < 100) {
      return false;
    }

    after = users.at(-1).id;
  }

  return false;
}

async function expandMapsUrl(url) {
  const information = await fetchGoogleMapsInformation(url);
  return information.url || url;
}

async function fetchGoogleMapsInformation(originalUrl) {
  if (!originalUrl || !isGoogleMapsUrl(originalUrl)) {
    return { url: originalUrl || "", name: "", position: null };
  }

  if (googleMapsInformationCache.has(originalUrl)) {
    return googleMapsInformationCache.get(originalUrl);
  }

  const information = {
    url: originalUrl,
    name: "",
    address: "",
    position: extractCoordinatesFromUrl(originalUrl)
  };

  try {
    const response = await fetch(originalUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "ja,en;q=0.8",
        Accept: "text/html,application/xhtml+xml"
      },
      signal: AbortSignal.timeout(20000)
    });

    information.url = response.url || originalUrl;
    information.position = extractCoordinatesFromUrl(information.url) || information.position;

    const parsedUrl = new URL(information.url);
    const pathMatch = decodeURIComponent(parsedUrl.pathname).match(/\/place\/([^/]+)/);

    if (pathMatch) {
      const raw = pathMatch[1].replace(/\+/g, " ");
      const directName = normalizePlaceName(raw);
    
      if (directName) {
        information.name = directName;
      } else {
        const englishName = raw.match(/(?:^|[\s\u3000])([A-Za-z][A-Za-z0-9&.'’ -]{2,})$/u)?.[1];
    
        const trailingName = raw.match(/(?:丁目|番地|番|号|Chome|[−ー-]\d+)\s+([^,]+)$/iu)?.[1];
    
        information.name = normalizePlaceName(englishName || trailingName || "");
    
        information.address = raw
          .replace(/^〒\s*\d{3}[-−ー]?\d{0,4}\s*/u, "")
          .trim();
    
        if (
          information.name &&
          information.address.endsWith(information.name)
        ) {
          information.address = information.address
            .slice(0, -information.name.length)
            .trim();
        }
      }
    }
    
    const contentType = response.headers.get("content-type") || "";

    if (
      response.ok &&
      /text\/html|application\/xhtml\+xml/i.test(contentType)
    ) {
      const html = decodePage(await response.arrayBuffer(), contentType).slice(0, 1800000);

      const title = getMeta(html, ["og:title", "twitter:title"]) ||
        html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ||
        "";

      const titleCandidates = [
        title.split(/\s*[·•]\s*/u)[0],
        title,
        ...jsonLdEntries(html).map((entry) => entry.name || "")
      ];

      for (const candidate of titleCandidates) {
        const normalized = normalizePlaceName(candidate);

        if (
          normalized &&
          !/^(?:Google Maps|Google マップ|グーグルマップ)$/iu.test(normalized)
        ) {
          information.name = normalized;
          break;
        }
      }

    information.address =
      extractAddressFromText(getMeta(html, ["og:description", "description"])) || information.address;
    } else {
      await response.body?.cancel();
    }

    console.log(
      `Googleマップ: 店名=${information.name || "不明"} / ` +
      `座標=${information.position?.join(",") || "不明"}`
    );
  } catch (error) {
    console.warn(`Googleマップの解析に失敗しました: ${originalUrl} / ${error.message}`);
  }

  googleMapsInformationCache.set(originalUrl, information);
  return information;
}

async function findPlace(query, areaHint = "", stationPosition = null, expectedName = "") {
  const elapsed = Date.now() -
    previousGeocodingAt;

  if (elapsed < 1100) {
    await wait(1100 - elapsed);
  }

  previousGeocodingAt = Date.now();

  const url = new URL(NOMINATIM);

  const parameters = {
    format: "jsonv2",
    q: query,
    countrycodes: "jp",
    addressdetails: "1",
    limit: "5",
    viewbox: "138.95,35.90,139.80,35.42",
    bounded: "1"
  };

  for (
    const [key, value] of Object.entries(parameters)
  ) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(
      url,
      {
        headers: {
          "User-Agent": USER_AGENT,
          "Accept-Language": "ja"
        },
        signal: AbortSignal.timeout(15000)
      }
    );

  if (!response.ok) {
    throw new Error(`場所の検索に失敗しました: ${response.status} / ${query}`);
  }

  const results = await response.json();

  const result = results.find((candidate) => {
    if (!matchesAreaHint(candidate, areaHint)) return false;
    const name = candidate.name || candidate.display_name?.split(",")[0] || "";
    if (expectedName && !namesMatch(expectedName, name)) return false;
    if (!stationPosition) return true;
    const position = makePosition(candidate.lat, candidate.lon);
    return position && distanceKm(position, stationPosition) <= 3;
  });

  if (!result && results.length > 0 && areaHint) {
    console.warn(
      `地域の異なる検索結果を除外: ${query} / ` +
      `希望=${normalizeAreaHint(areaHint)} / ` +
      `候補=${results.map((candidate) => candidate.address?.city || candidate.display_name || "不明").join("、")}`
    );
  }

  const position = result
      ? makePosition(result.lat, result.lon)
      : null;

  if (!position) {
    return null;
  }

  const address = result.address || {};

  return {
    position,
    area: address.city ||
      address.town ||
      address.village ||
      address.county ||
      "多摩地域"
  };
}

async function findAddressWithGsi(address, areaHint = "") {
  if (!address || !/\d/u.test(address)) {
    return null;
  }

  try {
    const url = new URL(GSI_ADDRESS_SEARCH);
    url.searchParams.set("q", address);

    const response = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "ja"
      },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      console.warn(`国土地理院の住所検索に失敗: ${response.status} / ${address}`);
      return null;
    }

    const results = await response.json();
    const result = results.find((candidate) => matchesAreaHint(candidate, areaHint));
    const coordinates = result?.geometry?.coordinates;
    const position = Array.isArray(coordinates)
      ? makePosition(coordinates[1], coordinates[0])
      : null;

    if (!position) {
      return null;
    }

    const title = result.properties?.title || address;

    return {
      position,
      area: title.match(AREAS)?.[0] || normalizeAreaHint(areaHint) || "多摩地域"
    };
  } catch (error) {
    console.warn(`国土地理院の住所検索を利用できません: ${address} / ${error.message}`);
    return null;
  }
}

function normalizeSearchName(value) {
  return normalizePlaceName(value)
    .normalize("NFKC")
    .replace(/[\s・·•「」『』()（）_-]/gu, "")
    .toLowerCase();
}

function namesMatch(left, right) {
  const first = normalizeSearchName(left);
  const second = normalizeSearchName(right);
  return Boolean(first && second && (first.includes(second) || second.includes(first)));
}

async function findInstagramPlaceWithPhoton(name, areaHint) {
  try {
    const url = new URL(PHOTON);
    url.searchParams.set("q", `${normalizeAreaHint(areaHint)} ${name}`.trim());
    url.searchParams.set("limit", "10");
    url.searchParams.set("bbox", "138.95,35.42,139.80,35.90");

    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "ja" },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) return null;

    const data = await response.json();
    const feature = (data.features || []).find((item) =>
      namesMatch(name, item.properties?.name) && matchesAreaHint(item, areaHint)
    );
    const coordinates = feature?.geometry?.coordinates;
    const position = Array.isArray(coordinates)
      ? makePosition(coordinates[1], coordinates[0])
      : null;

    if (!position) return null;

    return {
      name: feature.properties.name || name,
      position,
      area: feature.properties.city || normalizeAreaHint(areaHint) || "多摩地域"
    };
  } catch (error) {
    console.warn(`店舗の補助検索に失敗しました: ${name} / ${error.message}`);
    return null;
  }
}

async function findInstagramPlaceWithOverpass(name, areaHint) {
  const city = normalizeAreaHint(areaHint);
  if (!city || !/市$/u.test(city)) return null;

  const escapedName = name
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/"/g, '\\"');
  const escapedCity = city.replace(/"/g, '\\"');
  const query = `[out:json][timeout:20];` +
    `area["boundary"="administrative"]["name"="${escapedCity}"]->.a;` +
    `nwr["name"~"${escapedName}",i](area.a);out center 10;`;

  try {
    const response = await fetch(OVERPASS, {
      method: "POST",
      headers: {
        "User-Agent": USER_AGENT,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(25000)
    });

    if (!response.ok) return null;

    const data = await response.json();
    const result = (data.elements || []).find((item) => namesMatch(name, item.tags?.name));
    const position = result
      ? makePosition(result.lat ?? result.center?.lat, result.lon ?? result.center?.lon)
      : null;

    return position ? { name: result.tags.name || name, position, area: city } : null;
  } catch (error) {
    console.warn(`地図データの店舗検索に失敗しました: ${name} / ${error.message}`);
    return null;
  }
}

async function findInstagramPlace(names, areaHint) {
  for (const name of names.slice(0, 3)) {
    console.log(`Instagramの店舗を検索: ${areaHint || "多摩地域"} ${name}`);
    const result = await findInstagramPlaceWithPhoton(name, areaHint) ||
      await findInstagramPlaceWithOverpass(name, areaHint);
    if (result) return result;
  }

  return null;
}

async function findPlaceFromCandidates(candidates, addresses, areaHint, stationPosition = null) {
  const searches = [];

  const add = (
    query,
    name,
    isAddress = false
  ) => {
    const normalized = cleanText(query, 120);

    if (
      normalized &&
      !searches.some((item) => item.query === normalized )) {
      searches.push({
        query: normalized,
        name,
        isAddress
      });
    }
  };

  for (const address of addresses) {
    add(address, candidates[0] || address, true);
  }

  for (
    const candidate
    of candidates.slice(0, 4 )) {
    const simplified = candidate
        .replace(/\s*[-–—]\s*.+$/u, "")
        .replace(/\s*[（(].*?[)）]\s*/gu, "")
        .replace(/\s+(?:クーポン|公式|店舗情報).*$/u, "")
        .trim();

    for (const name of new Set([candidate, simplified])) {
      if (
        areaHint &&
        !name.includes(areaHint)
      ) {
        add(
          `${areaHint} ${name}`,
          name
        );
      }

      add(name, name);
    }
  }

  for (
    const search
    of searches.slice(0, 10 )) {
    console.log(`場所を検索: ${search.query}`);

    let result = await findPlace(search.query, areaHint, stationPosition, search.name);

    if (!result && search.isAddress) {
      console.log(`住所を国土地理院でも検索: ${search.query}`);
      result = await findAddressWithGsi(search.query, areaHint);
    }

    if (result) {
      return {
        ...result,
        name: search.name
      };
    }
  }

  return null;
}

async function readExistingSpots() {
  try {
    const value = JSON.parse(await fs.readFile( SPOTS_PATH, "utf8" ));

    if (!Array.isArray(value)) {
      throw new Error("map/spots.json は配列である必要があります。");
    }

    return value;
  } catch (
    error
  ) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

async function convertMessageToSpot(message, previousSpot) {
  const revision = `${message.edited_timestamp || message.timestamp || ""}:v${DATA_VERSION}`;

  if (
    previousSpot &&
    previousSpot.revision === revision
  ) {
    return previousSpot;
  }

  const verifiedMessagePlace = VERIFIED_MESSAGE_PLACES.get(String(message.id));
  const matchedVerifiedSource = verifiedMessagePlace?.sourceMatch
    ? extractUrls(message).find((rawUrl) => {
        try {
          const url = new URL(rawUrl);
          return url.hostname === verifiedMessagePlace.sourceMatch.host &&
            url.pathname.replace(/\/$/u, "") === verifiedMessagePlace.sourceMatch.path.replace(/\/$/u, "");
        } catch (_) {
          return false;
        }
      })
    : null;

  if (verifiedMessagePlace && (!verifiedMessagePlace.sourceMatch || matchedVerifiedSource)) {
    console.log(`投稿IDで確認済みの場所を使用: ${verifiedMessagePlace.name} / ${verifiedMessagePlace.address}`);
    return {
      id: message.id,
      name: verifiedMessagePlace.name,
      type: verifiedMessagePlace.type || classifySpot(message),
      genre: verifiedMessagePlace.genre,
      area: verifiedMessagePlace.area,
      position: verifiedMessagePlace.position,
      description: extractDescription(message, verifiedMessagePlace.name),
      sourceUrl: matchedVerifiedSource || verifiedMessagePlace.sourceUrl,
      revision
    };
  }

  const urls = extractUrls(message);

  // GoogleマップURLはDiscordの埋め込み情報ではなく、投稿者が本文へ
  // 明示的に貼ったものだけを使用する。紹介記事のプレビューに含まれる
  // 無関係なマップURLを拾うと、別の店や座標になることがあるため。
  const contentUrls = ((message.content || "").match(/https?:\/\/[^\s<>]+/g) || [])
    .map((url) => url.replace(/[),。、]+$/, ""));

  const originalMapsUrl = contentUrls.find(isGoogleMapsUrl);

  const mapsInformation = originalMapsUrl
    ? await fetchGoogleMapsInformation(originalMapsUrl)
    : null;

  const mapsUrl = mapsInformation?.url || "";

  const sourceUrls = urls
      .filter((url) => !isGoogleMapsUrl(url))
      .slice(0, 2);

  const pages = [];

  for (const url of sourceUrls) {
    const page = await fetchPageInformation(url);

    if (page) {
      pages.push(page);
    }
  }

  // 店名は紹介記事・投稿本文を優先し、Googleマップは補助情報にする。
  const candidatePages = [
    ...pages,
    ...(mapsInformation?.name ? [mapsInformation] : [])
  ];

  const instagramNames = sourceUrls.some(isInstagramUrl)
    ? extractInstagramPlaceNames(message)
    : [];
  const sourcePlaceHints = sourceUrls
    .map(findSourcePlaceHint)
    .filter(Boolean);
  const pagePlaceNames = extractPagePlaceNames(pages);
  const messagePlaceNames = extractPlaceCandidates(message, mapsUrl, candidatePages);
  const candidates = [...new Set([
    ...sourcePlaceHints.map((hint) => hint.name).filter(Boolean),
    ...instagramNames,
    ...pagePlaceNames,
    ...(pagePlaceNames.length > 0 ? [] : messagePlaceNames)
  ])];

  const addresses = [
    ...new Set(
      [
        ...sourceUrls.map(findSourceAddressHint),
        ...candidatePages.map((page) => page.address),
        extractAddress(message)
      ].filter(Boolean)
    )
  ];

  const station = !addresses.length && !mapsUrl ? extractNearbyStation(message) : "";
  const verifiedPlace = !sourceUrls.length && station
    ? VERIFIED_STATION_PLACES.find((entry) =>
      entry.station === station && candidates.some((candidate) =>
        normalizeSearchName(candidate) === normalizeSearchName(entry.name)))
    : null;
  const stationPlace = station && !verifiedPlace ? await findPlace(station, "", null, station) : null;
  const areaHint = normalizeAreaHint(addresses[0]?.match(AREAS)?.[0] || extractAreaHint(message, pages) || stationPlace?.area);

  if (
    candidates.length === 0 &&
    addresses.length === 0
  ) {
    console.warn(`投稿 ${message.id} は店名や住所を特定できませんでした。`);

    return null;
  }

  let name = candidates[0] ||
    addresses[0];

  if (verifiedPlace) {
    console.log(`確認済みの住所を使用: ${verifiedPlace.name} / ${verifiedPlace.address}`);
    return {
      id: message.id,
      name: verifiedPlace.name,
      type: classifySpot(message),
      genre: verifiedPlace.genre,
      area: verifiedPlace.area,
      position: verifiedPlace.position,
      description: extractDescription(message, verifiedPlace.name),
      sourceUrl: "",
      revision
    };
  }

  // 公式サイトなどに対して登録した補正値を最優先にする。
  // 同じ街区の別店舗へ検索結果が丸められる事故を防ぐため。
  let position = sourcePlaceHints.find((hint) => hint.position)?.position ||

    mapsInformation?.position ||

    (
      mapsUrl &&
      extractCoordinatesFromUrl(mapsUrl)
    ) ||

    pages.find((page) => page.position)?.position ||

    null;

  let area = addresses[0]?.match(AREAS)?.[0] ||

    areaHint ||

    "多摩地域";

  if (!position) {
    let place = await findPlaceFromCandidates(candidates, addresses, areaHint, stationPlace?.position || (station ? [0, 0] : null));

    if (!place && instagramNames.length > 0) {
      place = await findInstagramPlace(instagramNames, areaHint);
    }

    if (!place) {
      console.warn(
        `投稿 ${message.id} は場所を特定できませんでした。 ` +
        `候補: ${candidates.join(" / ") || "なし"} / ` +
        `住所: ${addresses.join(" / ") || "なし"}`
      );

      return null;
    }

    name = place.name ||
      name;

    position = place.position;

    area = place.area;
  }

  console.log(`掲載: ${name} / ${area} / ${position.join(",")}`);

  return {
    id: message.id,
    name,
    type: classifySpot(message),
    genre: sourcePlaceHints.find((hint) => hint.genre)?.genre || classifyGenre(
        message,
        name,
        ...pages.flatMap((page) => [ page.name || "", page.description || "" ] )),
    area,
    position,
    description: extractDescription(message, name),
    sourceUrl: sourceUrls[0] ||
      mapsUrl ||
      "",
    revision
  };
}

async function convertMessageToSpots(message, previousSpotsById) {
  const linkedSections = extractLinkedPlaceSections(message);

  if (linkedSections.length > 1) {
    console.log(`投稿 ${message.id} から${linkedSections.length}件の店舗別URLを確認します。`);

    const spots = [];

    for (let index = 0; index < linkedSections.length; index += 1) {
      const section = linkedSections[index];
      const id = `${message.id}-${index + 1}`;
      const sectionUrls = new Set(section.urls);
      const sectionMessage = {
        ...message,
        id,
        content: section.content,
        embeds: (message.embeds || []).filter((embed) => sectionUrls.has(embed.url))
      };

      try {
        const spot = await convertMessageToSpot(sectionMessage, previousSpotsById.get(id));

        if (spot) {
          spot.messageId = message.id;
          spot.sourceUrl = section.urls.find((url) => !isGoogleMapsUrl(url)) ||
            section.urls[0] || spot.sourceUrl;
          spots.push(spot);
        } else if (previousSpotsById.has(id)) {
          spots.push(previousSpotsById.get(id));
        }
      } catch (error) {
        console.warn(`投稿 ${message.id} の${index + 1}件目の処理に失敗しました: ${error.message}`);
        if (previousSpotsById.has(id)) spots.push(previousSpotsById.get(id));
      }
    }

    return spots;
  }

  const sections = extractMapSections(message);

  if (sections.length <= 1) {
    const spot = await convertMessageToSpot(message, previousSpotsById.get(message.id));

    return spot
      ? [spot]
      : [];
  }

  const revision = `${message.edited_timestamp || message.timestamp || ""}:v${DATA_VERSION}`;

  const spots = [];

  console.log(`投稿 ${message.id} から${sections.length}件のGoogleマップURLを確認します。`);

  for (
    let index = 0;
    index < sections.length;
    index += 1
  ) {
    const section = sections[index];

    const id = `${message.id}-${index + 1}`;

    const previousSpot = previousSpotsById.get(id);

    if (
      previousSpot &&
      previousSpot.revision === revision &&
      previousSpot.mapUrl === section.url
    ) {
      spots.push(previousSpot);

      continue;
    }

    const mapsInformation = await fetchGoogleMapsInformation(section.url);

    const mapPlaceHint = findGoogleMapPlaceHint(section.url);

    const mapsUrl = mapsInformation.url || section.url;

    const sectionMessage = {
      ...message,
      content: section.description,
      embeds: []
    };

    const candidates = [
      mapPlaceHint?.name,
      ...extractPlaceCandidates(sectionMessage, mapsUrl, mapsInformation.name ? [mapsInformation] : [])
    ].filter(Boolean);

    const areaHint = normalizeAreaHint(mapPlaceHint?.area || extractAreaHint(sectionMessage, []));

    let name = mapPlaceHint?.name ||
      mapsInformation.name ||
      candidates[0] ||
      `${areaHint || "多摩地域"}のおすすめスポット ${index + 1}`;

    if (!mapsInformation.name && isPlaceholderPlaceName(name)) {
      console.warn(
        `投稿 ${message.id} の${index + 1}件目は店名を取得できなかったため掲載しません。 ` +
        `仮タイトル: ${name} / URL: ${section.url}`
      );
      continue;
    }

    // GoogleマップHTML本文には画面中心など無関係な座標も多数ある。
    // リダイレクト後URLに明記された座標だけを信頼する。
    let position = mapPlaceHint?.position || extractCoordinatesFromUrl(mapsUrl);

    let area = mapPlaceHint?.area || areaHint ||
      "多摩地域";

    if (!position) {
      const addresses = [mapPlaceHint?.address, mapsInformation.address].filter(Boolean);
      
      const place = await findPlaceFromCandidates(candidates, addresses, areaHint);

      if (!place) {
        console.warn(
          `投稿 ${message.id} の${index + 1}件目は場所を特定できませんでした。 ` +
          `候補: ${candidates.join(" / ") || "なし"} / ` +
          `URL: ${section.url}`
        );

        continue;
      }

      name = place.name ||
        name;

      position = place.position;

      area = place.area;
    }

    const spot = {
      id,
      messageId: message.id,
      name,
      type: classifySpot(sectionMessage),
      genre: mapPlaceHint?.genre || classifyGenre(sectionMessage, name, mapsInformation.name || ""),
      area,
      position,
      description: section.description ||
        "コミュニティで紹介されたスポット。",
      sourceUrl: section.url,
      mapUrl: section.url,
      revision
    };

    console.log(`掲載: ${spot.name} / ${spot.area} / ${spot.position.join(",")}`);

    spots.push(spot);
  }

  return spots;
}

// 同じ店名・同じ公開URL・同じ座標の重複のみを除く。
// 元のDiscord投稿は変更しないため、承認が取り消された場合も次回同期で再評価される。
function deduplicatePublicSpots(spots) {
  const seen = new Set();
  return spots.filter((spot) => {
    if (!spot.sourceUrl) return true;
    const key = JSON.stringify([spot.name, spot.sourceUrl, spot.position]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function main() {
  const token = requiredEnvironmentVariable("DISCORD_BOT_TOKEN");

  const channelId = requiredEnvironmentVariable("DISCORD_CHANNEL_ID");

  const approverId = requiredEnvironmentVariable("DISCORD_APPROVER_USER_ID");

  const previous = new Map(( await readExistingSpots()).map((spot) => [ spot.id, spot ] ));

  const messages = await fetchChannelMessages(channelId, token);

  const selected = messages.filter((message) => !message.author?.bot && getMapReaction(message));

  const spots = [];

  console.log(
    `${messages.length}件の投稿から、` +
    `地図リアクション付きの${selected.length}件を確認します。`
  );

  for (const message of selected) {
    const reaction = getMapReaction(message);

    const approved = await wasApprovedByOwner(message, reaction, channelId, token, approverId);

    if (!approved) {
      console.log(`投稿 ${message.id} は投稿者本人または管理者の承認がありません。`);

      continue;
    }

    if (
      !message.content &&
      !(
        message.embeds || []
      ).length
    ) {
      console.warn(
        `投稿 ${message.id} の本文を取得できません。` +
        `MESSAGE CONTENT INTENTを確認してください。`
      );

      continue;
    }

    try {
      const messageSpots = await convertMessageToSpots(message, previous);

      if (messageSpots.length > 0) {
        spots.push(...messageSpots);
      } else {
        // リアクションが付いている投稿を、外部サイトの一時的な取得失敗で
        // 地図から消さない。リアクション自体が外れた投稿はselectedに入らず、
        // 従来どおり削除される。
        const previousMessageSpots = [...previous.values()].filter(
          (spot) =>
            spot.id === message.id ||
            spot.messageId === message.id ||
            String(spot.id).startsWith(`${message.id}-`)
        );

        const safePreviousSpots = previousMessageSpots.filter(
          (spot) =>
            normalizePlaceName(spot.name) &&
            spot.name !== "トップ" &&
            !isPlaceholderPlaceName(spot.name) &&
            isPreviousSpotCompatible(message, spot) &&
            // 駅名付きでURLのない投稿は、以前の検索で別の街の同名店を
            // 掲載している可能性がある。再検索失敗時にその座標を復活させない。
            !(extractNearbyStation(message) && !spot.sourceUrl)
        );

        console.warn(
          `投稿 ${message.id} を再取得できなかったため、` +
          `既存の${safePreviousSpots.length}件を維持します。`
        );
        spots.push(...safePreviousSpots);
      }
    } catch (
      error
    ) {
      console.warn(`投稿 ${message.id} の処理に失敗しました: ${error.message}`);

      const previousMessageSpots = [
        ...previous.values()
      ].filter(
        (spot) =>
          spot.id === message.id ||
          spot.messageId === message.id ||
          String(spot.id).startsWith(`${message.id}-`)
      );

      spots.push(
        ...previousMessageSpots.filter(
          (spot) =>
            normalizePlaceName(spot.name) &&
            spot.name !== "トップ" &&
            !isPlaceholderPlaceName(spot.name) &&
            isPreviousSpotCompatible(message, spot) &&
            !(extractNearbyStation(message) && !spot.sourceUrl)
        )
      );
    }
  }

  spots.sort(( left, right) => {
      const [
        leftMessageId,
        leftIndex = "0"
      ] = String(left.id).split("-");

      const [
        rightMessageId,
        rightIndex = "0"
      ] = String(right.id).split("-");

      if (
        leftMessageId !==
        rightMessageId
      ) {
        return (
          BigInt(leftMessageId) >
          BigInt(rightMessageId)
        )
          ? -1
          : 1;
      }

      return (
        Number(leftIndex) -
        Number(rightIndex)
      );
    }
  );

const publicSpots = deduplicatePublicSpots(spots)
  .filter((spot) => !isPlaceholderPlaceName(spot.name))
  .map(({ description, ...spot }) => enrichSpotWithLocality(spot));

  await fs.writeFile(
    SPOTS_PATH,
    `${JSON.stringify(publicSpots, null, 2)}\n`,
    "utf8"
  );
  console.log(`${publicSpots.length}件の承認済みスポットを map/spots.json に保存しました。`);
}

if (require.main === module) {
  main().catch(
    (error) => {
      console.error(error.message);

      process.exitCode = 1;
    }
  );
}

module.exports = {
  deduplicatePublicSpots,
  classifyGenre,
  classifySpot,
  convertMessageToSpot,
  convertMessageToSpots,
  decodePage,
  extractAddress,
  extractAddressFromText,
  extractAreaHint,
  extractCoordinatesFromHtml,
  extractCoordinatesFromUrl,
  extractDescription,
  extractMapSections,
  extractLinkedPlaceSections,
  extractInstagramPlaceNames,
  extractPagePlaceNames,
  extractPlaceCandidates,
  extractUrls,
  findAddressWithGsi,
  findInstagramPlace,
  findInstagramPlaceWithOverpass,
  findInstagramPlaceWithPhoton,
  findPlace,
  findPlaceFromCandidates,
  findSourceAddressHint,
  findSourcePlaceHint,
  getMapReaction,
  isGoogleMapsUrl,
  isInstagramUrl,
  isPreviousSpotCompatible,
  matchesAreaHint,
  normalizeEmoji,
  normalizeAreaHint,
  normalizePlaceName,
  normalizeSearchName,
  namesMatch,
  parseCoordinatePair
};
