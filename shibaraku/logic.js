// 画面に依存しない処理。テストは node --test shibaraku/logic.test.mjs

/** 貼り付けた文章から最初の http(s) リンクを取り出す。無ければ null */
export function extractUrl(text) {
  const m = String(text ?? "").match(/https?:\/\/[^\s<>"'「」『』（）、。]+/i);
  if (!m) return null;
  try { return new URL(m[0]).href; } catch { return null; }
}

/**
 * リンク先のサービスと、画面内に埋め込むための URL を求める。
 * 埋め込めない形（短縮リンク・その他のサイト）は embedUrl が null になる。
 */
export function parseVideo(href) {
  const u = new URL(href);
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const is = (d) => host === d || host.endsWith(`.${d}`);
  const seg = u.pathname.split("/").filter(Boolean);

  if (is("instagram.com")) {
    // /share/reel/… は転送用の番号なので埋め込めない
    const i = seg[0] === "share" ? -1 : seg.findIndex((s) => ["reel", "reels", "p", "tv"].includes(s));
    const id = i >= 0 ? seg[i + 1] : undefined;
    const kind = seg[i] === "p" ? "p" : "reel";
    const ok = /^[\w-]{5,}$/.test(id ?? "");
    return { service: "Instagram", embedUrl: ok ? `https://www.instagram.com/${kind}/${id}/embed/` : null };
  }
  if (is("youtube.com") || host === "youtu.be") {
    const id = host === "youtu.be" ? seg[0]
      : ["shorts", "embed", "live"].includes(seg[0]) ? seg[1]
      : u.searchParams.get("v");
    const ok = /^[\w-]{11}$/.test(id ?? "");
    return { service: "YouTube", embedUrl: ok ? `https://www.youtube.com/embed/${id}?playsinline=1` : null };
  }
  if (is("tiktok.com")) {
    const id = seg[seg.indexOf("video") + 1];
    const ok = seg.includes("video") && /^\d+$/.test(id ?? "");
    return { service: "TikTok", embedUrl: ok ? `https://www.tiktok.com/player/v1/${id}` : null };
  }
  return { service: host, embedUrl: null };
}

/* ---- 日付 ---- */
const pad = (n) => String(n).padStart(2, "0");
const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
/** その時刻が属する日。午前4時までは前の日に数える */
export function dayOf(ms) {
  const d = new Date(ms);
  d.setHours(d.getHours() - 4);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/* ---- 記録から計算するもの ---- */
export const STAGES = [30, 60, 120];
const CLEARED = STAGES.length;
export const secondsLabel = (s) => (s < 60 ? `${s}秒` : `${s / 60}分`);

/** 各日の最初の1件。2本目以降（もう1本）は通算・レベル・段階に数えない */
export function mainRecords(records) {
  const seen = new Set();
  return [...records]
    .sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at)
    .filter((r) => !seen.has(r.date) && seen.add(r.date));
}

/** 動画ごとの進み具合：Map(動画ID → { stage 0〜3, last 最後にやった日 })。3 はクリア */
export function progressOf(records) {
  const map = new Map();
  for (const r of mainRecords(records)) {
    const p = map.get(r.videoId) ?? { stage: 0, last: "" };
    p.last = r.date;
    if (p.stage < CLEARED) {
      if (r.result === "hard") p.stage = Math.max(0, p.stage - 1);
      else if (r.seconds >= STAGES[p.stage]) p.stage++;
    }
    map.set(r.videoId, p);
  }
  return map;
}
export const isCleared = (p) => (p?.stage ?? 0) >= CLEARED;
export const targetOf = (p) => STAGES[Math.min(p?.stage ?? 0, CLEARED - 1)];

/** 今日の候補を、出す順に並べる。先頭が今日の1本 */
export function rankVideos(videos, records) {
  const prog = progressOf(records);
  const last = (v) => prog.get(v.id)?.last ?? "";
  const older = (a, b) => last(a).localeCompare(last(b));
  const open = videos.filter((v) => !isCleared(prog.get(v.id)));
  const cleared = videos.filter((v) => isCleared(prog.get(v.id))).sort(older);
  const firstPlayed = [...prog.keys()];
  const order = (v) => (prog.has(v.id) ? firstPlayed.indexOf(v.id) : Infinity);
  const queue = [...open].sort((a, b) => (order(a) === order(b) ? 0 : order(a) - order(b)));
  const pair = queue.slice(0, 2).sort(older);
  const rest = queue.slice(2);
  // 残り1本だけになったら、クリア済みの動画と交互に出す
  const latest = mainRecords(records).at(-1)?.videoId;
  if (pair.length === 1 && cleared.length && pair[0].id === latest) return [cleared[0], pair[0], ...cleared.slice(1)];
  return [...pair, ...rest, ...cleared];
}

/** 休み明けか（あいだに2日以上、休んだ日があるか） */
const isReturn = (prev, day) => !!prev && daysBetween(prev, day) >= 3;

export function summarize(records, today) {
  const main = mainRecords(records);
  const total = main.length;
  return {
    total,
    ...levelOf(total),
    cleared: [...progressOf(records).values()].filter(isCleared).length,
    returns: main.filter((r, i) => isReturn(main[i - 1]?.date, r.date)).length,
    todayRecord: main.find((r) => r.date === today) ?? null,
    welcomeBack: isReturn(main.filter((r) => r.date < today).at(-1)?.date, today),
  };
}

/* ---- レベルとストーリー ---- */
export const MAX_LEVEL = 20;
export const totalForLevel = (n) => (n * (n + 1)) / 2;
/** 通算の回数 → レベル、次の節目まであと何回か。レベル20のあとは30回ごとに新しい山 */
export function levelOf(total) {
  let level = 0;
  while (level < MAX_LEVEL && total >= totalForLevel(level + 1)) level++;
  const over = total - totalForLevel(MAX_LEVEL);
  const mountains = over >= 0 ? Math.floor(over / 30) : 0;
  return { level, mountains, toNext: over >= 0 ? 30 - (over % 30) : totalForLevel(level + 1) - total };
}
export const STORY = [
  "まだ眠っている", "目を覚ました", "立ち上がった。三日坊主、卒業", "赤いバンダナを巻いた", "散歩に出た", "リュックを背負った",
  "山のふもとに着いた", "体つきがたくましくなった", "森を抜けた", "岩場を登った", "山頂に立ち、連れ合いに出会った",
  "赤ちゃん犬が生まれた", "子犬がよちよち歩いた", "子犬が父のバンダナを離さない", "子犬が自分のバンダナをもらった", "親子で散歩に出た",
  "子犬が小さなリュックを背負った", "子犬が、転んでも自分で立ち上がった", "子が父の背丈に並んだ", "子が先を歩き、父を振り返った", "親子で、あの山頂に立った",
];
export const DEFAULT_REWARDS = {
  2: "好きなコーヒー", 4: "欲しかった本やゲーム", 7: "トレーニングウェア", 10: "スニーカー",
  14: "少し良いトレーニング用品", 17: "日帰り旅行", 20: "自分で決める大きなごほうび",
};

/* ---- 保存データ ---- */
export const emptyData = () => ({ videos: [], records: [], rewards: {} });
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const uniq = (list) => [...new Map(list.map((x) => [x.id, x])).values()];

/** 保存データ・バックアップを、画面で使える形だけに整える */
export function cleanData(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("データの形式が違います");
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object" && str(x.id, 80)) : []);
  const videos = list(raw.videos).flatMap((v) => {
    const url = extractUrl(v.url);
    return url ? [{ id: str(v.id, 80), url, name: str(v.name, 60) || `${parseVideo(url).service} の動画`, createdAt: Number(v.createdAt) || 0 }] : [];
  });
  const records = list(raw.records).flatMap((r) =>
    isDay(r.date) && str(r.videoId, 80) && ["done", "hard"].includes(r.result)
      ? [{ id: str(r.id, 80), date: r.date, videoId: str(r.videoId, 80), seconds: STAGES.includes(r.seconds) ? r.seconds : STAGES[0], result: r.result, at: Number(r.at) || 0 }]
      : []);
  const rewards = {};
  for (const n of Object.keys(DEFAULT_REWARDS)) {
    const r = raw.rewards?.[n];
    if (r && typeof r === "object") rewards[n] = { text: str(r.text, 60) || DEFAULT_REWARDS[n], claimedAt: Number(r.claimedAt) || 0 };
  }
  return { videos: uniq(videos), records: uniq(records), rewards };
}

const videoKey = (href) => parseVideo(href).embedUrl ?? href;
export const findSame = (videos, href) => videos.find((v) => videoKey(v.url) === videoKey(href));
export function autoName(videos, href) {
  const base = `${parseVideo(href).service} の動画`;
  let n = 1;
  while (videos.some((v) => v.name === `${base} ${n}`)) n++;
  return `${base} ${n}`;
}

export const makeBackup = (data, date = new Date()) =>
  JSON.stringify({ app: "shibaraku", version: 1, exportedAt: date.toISOString(), ...data }, null, 1);
/** 今のデータを残したまま、バックアップにだけあるものを足す */
export function mergeBackup(data, text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error("バックアップのファイルではありません"); }
  if (raw?.app !== "shibaraku") throw new Error("「しばらく」のバックアップではありません");
  const b = cleanData(raw);
  // 同じリンクを別々に登録していたら1本にまとめ、記録もつなぎ替える
  const moved = new Map();
  const videos = [...data.videos];
  for (const v of b.videos) {
    const same = videos.find((x) => x.id === v.id) ?? findSame(videos, v.url);
    if (same) moved.set(v.id, same.id);
    else videos.push(v);
  }
  const records = uniq([...b.records.map((r) => ({ ...r, videoId: moved.get(r.videoId) ?? r.videoId })), ...data.records]);
  return { videos, records, rewards: { ...b.rewards, ...data.rewards } };
}
