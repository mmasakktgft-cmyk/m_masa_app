// 画面に依存しない処理（リンクの読み取り・Google マップの URL 作成・検索・バックアップ）。
// テストは logic.test.mjs（node --test ikutoko/logic.test.mjs）。

// マスタ。並び順は配列の順。場所（places）からは id だけで参照し、名前は持たせない。
// データの構造は README.md の ER 図を参照。
export const CATEGORIES = [
  { id: "food", name: "ごはん" },
  { id: "shop", name: "お店" },
  { id: "friend", name: "友だち" },
  { id: "outing", name: "おでかけ" },
  { id: "life", name: "暮らし" },
  { id: "other", name: "その他" },
];
export const TRAVEL_MODES = [
  { id: "driving", name: "車" },
  { id: "transit", name: "電車・バス" },
  { id: "walking", name: "徒歩" },
];
const has = (table, id) => table.some((r) => r.id === id);
export const nameOf = (table, id) => table.find((r) => r.id === id)?.name ?? "";
export const hasPosition = (p) => p.latitude != null && p.longitude != null;
export const APP_ID = "ikutoko";

const str = (v, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const time = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

export function isGoogleMapsUrl(s) {
  let u;
  try { u = new URL(s); } catch { return false; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  const h = u.hostname;
  if (h === "maps.app.goo.gl" || h === "maps.google.com" || h === "maps.google.co.jp") return true;
  if (h === "goo.gl" || /^(www\.)?google\.(com|co\.jp)$/.test(h)) return /^\/maps(\/|$)/.test(u.pathname);
  return false;
}

/** 「35.68, 139.76」のような文字列だけを座標とみなす */
export function parseCoords(s) {
  const m = /^\s*\(?\s*(-?\d{1,2}\.\d+)\s*[,、，]\s*(-?\d{1,3}\.\d+)\s*\)?\s*$/.exec(s || "");
  return m ? toCoords(+m[1], +m[2]) : null;
}
function toCoords(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

function readMapsUrl(raw) {
  const out = {};
  const u = new URL(raw);
  // !3d…!4d… が場所そのものの座標。@… は地図の表示中心で、場所とずれるので使わない
  const pin = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(raw);
  if (pin) out.coords = toCoords(+pin[1], +pin[2]);
  let text = "";
  const place = /\/maps\/(?:place|search)\/([^/]+)/.exec(u.pathname);
  if (place && !place[1].startsWith("@")) {
    try { text = decodeURIComponent(place[1].replace(/\+/g, " ")); } catch { /* 壊れた文字コードは無視 */ }
  }
  for (const k of ["destination", "daddr", "query", "q"]) text ||= u.searchParams.get(k) || "";
  text = text.trim();
  const c = parseCoords(text);
  if (c) out.coords ||= c;
  else if (text) out.text = text;
  return out;
}

const looksLikeAddress = (s) =>
  /^(日本、)?\s*〒?\s*\d{3}-\d{4}/.test(s) || /^(日本、)?\s*(東京都|北海道|(京都|大阪)府|.{2,3}県)/.test(s) ||
  /[市区町村郡].*[0-9０-９一二三四五六七八九十]/.test(s);

/**
 * 貼り付けられた文字（住所・店名・Google マップの共有文・リンク・座標）を項目に振り分ける。
 * 返り値は見つかった項目だけを持つ。
 */
export function parseInput(input) {
  const out = {};
  const urls = (input || "").match(/https?:\/\/[^\s<>"「」]+/g) || [];
  const url = urls.find(isGoogleMapsUrl);
  if (urls.length && !url) out.unknownUrl = true;
  let rest = input || "";
  for (const u of urls) rest = rest.replace(u, "\n");
  const lines = rest.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

  if (url) {
    out.url = url;
    const r = readMapsUrl(url);
    if (r.coords) out.coords = r.coords;
    if (r.text) lines.push(r.text);
  }
  for (const line of lines) {
    const c = parseCoords(line);
    if (c) out.coords ||= c;
    else if (looksLikeAddress(line)) out.address ||= line;
    else out.name ||= line;
  }
  return out;
}

/**
 * 貼り付けた文字のうち、行き先欄に入れる分。ふつうの文字は貼り付けたまま（改行は空白に）入れる。
 * リンクだけで位置が分からないとき店名は入れない（同じ名前の別の店へ案内しないよう、リンクを優先する）。
 */
export function destinationText(input) {
  const r = parseInput(input);
  if (r.url) return r.address || (r.coords && r.name) || "";
  if (r.coords && !r.address && !r.name) return "";
  return (input || "").replace(/https?:\/\/[^\s<>"「」]+/g, " ").replace(/\s+/g, " ").trim();
}

/** 経路の行き先に使う文字。リンクしか無いときは空 */
export function destinationOf(p) {
  if (hasPosition(p)) return `${p.latitude},${p.longitude}`;
  if (p.address) return p.address;
  return p.url ? "" : p.name || "";
}

/** タップで開く URL。行き先が分かれば経路の確認画面、リンクだけなら場所のページ */
export function routeUrl(p, mode = p.travelModeId) {
  const d = destinationOf(p);
  if (!d) return p.url || "";
  return "https://www.google.com/maps/dir/?" +
    new URLSearchParams({ api: "1", destination: d, travelmode: has(TRAVEL_MODES, mode) ? mode : "driving" });
}

export function placeUrl(p) {
  if (p.url) return p.url;
  const d = destinationOf(p);
  return d ? "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query: d }) : "";
}

/**
 * places の1行を決まった形に直す（保存データやバックアップは信用しない）。
 * 主キーか名前が無ければ null。マスタに無い id は既定値に、緯度・経度は両方そろうときだけ残す。
 */
export function cleanPlace(o) {
  if (!o || typeof o !== "object") return null;
  const name = str(o.name, 100);
  const id = str(o.id, 64);
  if (!name || !id) return null;
  const c = typeof o.latitude === "number" && typeof o.longitude === "number" ? toCoords(o.latitude, o.longitude) : null;
  return {
    id, name,
    address: str(o.address, 300),
    url: isGoogleMapsUrl(o.url) ? o.url : "",
    latitude: c ? c.lat : null,
    longitude: c ? c.lng : null,
    categoryId: has(CATEGORIES, o.categoryId) ? o.categoryId : "other",
    travelModeId: has(TRAVEL_MODES, o.travelModeId) ? o.travelModeId : "driving",
    memo: str(o.memo, 1000),
    isFavorite: o.isFavorite === true,
    createdAt: time(o.createdAt), updatedAt: time(o.updatedAt), lastOpenedAt: time(o.lastOpenedAt),
  };
}

/** places 全体を直す。主キー（id）の重複は最初の1件だけ残す */
export function cleanPlaces(rows) {
  const map = new Map();
  for (const p of rows.map(cleanPlace)) if (p && !map.has(p.id)) map.set(p.id, p);
  return [...map.values()];
}

const fold = (s) =>
  s.normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/** 名前・住所・メモを、ひらがな/カタカナ・全角/半角を区別せずに探す */
export function search(places, query) {
  const words = fold(query || "").split(/\s+/).filter(Boolean);
  return places.filter((p) => {
    const t = fold(`${p.name} ${p.address} ${p.memo} ${nameOf(CATEGORIES, p.categoryId)}`);
    return words.every((w) => t.includes(w));
  });
}

export function sortPlaces(places, by) {
  const f = by === "name"
    ? (a, b) => a.name.localeCompare(b.name, "ja")
    : by === "new"
      ? (a, b) => b.createdAt - a.createdAt
      : (a, b) => Math.max(b.lastOpenedAt, b.createdAt) - Math.max(a.lastOpenedAt, a.createdAt);
  return [...places].sort(f);
}

export function makeBackup(places, now = new Date()) {
  return JSON.stringify({ app: APP_ID, version: 1, exportedAt: now.toISOString(), places }, null, 1);
}

/** 同じ場所は更新が新しいほうを残して合わせる。読めないファイルは例外 */
export function mergeBackup(current, text) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error("ファイルを読み取れませんでした"); }
  if (d?.app !== APP_ID || d.version !== 1 || !Array.isArray(d.places)) {
    throw new Error("「いくとこ」のバックアップではありません");
  }
  const map = new Map(current.map((p) => [p.id, p]));
  let added = 0, updated = 0;
  for (const p of cleanPlaces(d.places)) {
    const old = map.get(p.id);
    if (!old) added++;
    else if (p.updatedAt > old.updatedAt) updated++;
    else continue;
    map.set(p.id, p);
  }
  return { places: [...map.values()], added, updated };
}
