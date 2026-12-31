import test from "node:test";
import assert from "node:assert/strict";
import { extractUrl, parseVideo } from "./logic.js";

test("文章からリンクを取り出す", () => {
  assert.equal(extractUrl("これ見て https://youtu.be/abcdefghijk?si=x いいよ"), "https://youtu.be/abcdefghijk?si=x");
  assert.equal(extractUrl("リンクなし"), null);
  assert.equal(extractUrl("javascript:alert(1)"), null);
  assert.equal(extractUrl(undefined), null);
});

const embed = (u) => parseVideo(u).embedUrl;
test("Instagram", () => {
  const want = "https://www.instagram.com/reel/DAbc_12-xYz/embed/";
  for (const p of ["reel/DAbc_12-xYz/?igsh=a", "reels/DAbc_12-xYz/", "someone/reel/DAbc_12-xYz/"])
    assert.equal(embed(`https://www.instagram.com/${p}`), want);
  assert.equal(embed("https://www.instagram.com/p/DAbc_12-xYz/"), "https://www.instagram.com/p/DAbc_12-xYz/embed/");
  assert.equal(embed("https://www.instagram.com/share/reel/BAabcdefg"), null);
  assert.equal(embed("https://www.instagram.com/someone/"), null);
});
test("YouTube", () => {
  const want = "https://www.youtube.com/embed/abcdefghijk?playsinline=1";
  for (const u of ["https://youtu.be/abcdefghijk?si=1", "https://www.youtube.com/watch?v=abcdefghijk&t=3", "https://m.youtube.com/shorts/abcdefghijk"])
    assert.equal(embed(u), want);
  assert.equal(embed("https://www.youtube.com/@channel"), null);
});
test("TikTok", () => {
  assert.equal(embed("https://www.tiktok.com/@a.b/video/7412345678901234567?x=1"), "https://www.tiktok.com/player/v1/7412345678901234567");
  assert.equal(embed("https://vt.tiktok.com/ZSabc/"), null);
});
test("その他・似た名前のサイトは埋め込まない", () => {
  assert.deepEqual(parseVideo("https://example.com/reel/DAbc_12-xYz/"), { service: "example.com", embedUrl: null });
  assert.equal(embed("https://notinstagram.com/reel/DAbc_12-xYz/"), null);
});

import * as L from "./logic.js";
const day = (n) => new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10);
const vids = (...ids) => ids.map((id, i) => ({ id, url: `https://example.com/${id}`, name: id, createdAt: i }));
const rec = (n, videoId, seconds = 30, result = "done", at = 0) => ({ id: `${n}-${videoId}-${at}`, date: day(n), videoId, seconds, result, at });
/** 毎日おすすめどおりに「できた」を押したときの動画の順番 */
function simulate(videos, days) {
  const records = [], picks = [];
  for (let n = 1; n <= days; n++) {
    const v = L.rankVideos(videos, records)[0];
    picks.push(v.id);
    records.push(rec(n, v.id, L.targetOf(L.progressOf(records).get(v.id))));
  }
  return { records, picks: picks.join("") };
}

test("日付は午前4時に切り替わる", () => {
  assert.equal(L.dayOf(new Date(2026, 4, 1, 3, 59)), "2026-04-30");
  assert.equal(L.dayOf(new Date(2026, 4, 1, 4, 0)), "2026-05-01");
});
test("2本を交互に出し、5日目に最初のクリアになる", () => {
  assert.equal(L.summarize(simulate(vids("A", "B", "C"), 4).records, day(4)).cleared, 0);
  const { records, picks } = simulate(vids("A", "B", "C"), 9);
  assert.equal(picks.slice(0, 7), "ABABACB"); // クリアの翌日は、次の未着手の動画が出る
  assert.equal(L.summarize(records.slice(0, 5), day(5)).cleared, 1);
});
test("残り1本でも同じ動画が続かず、必ず順番が回ってくる", () => {
  const { picks, records } = simulate(vids("A", "B", "C"), 12);
  assert.ok(!/(.)\1/.test(picks), picks);
  assert.equal(L.summarize(records, day(12)).cleared, 3);
  assert.equal(simulate(vids("A"), 5).picks, "AAAAA");
  assert.deepEqual(L.rankVideos([], []), []);
});
test("きつかったは1段階戻り、短くした日は段階を変えない", () => {
  const stage = (...r) => L.progressOf(r).get("A").stage;
  assert.equal(stage(rec(1, "A", 30, "hard")), 0);
  assert.equal(stage(rec(1, "A"), rec(2, "A", 60, "hard")), 0);
  assert.equal(stage(rec(1, "A"), rec(2, "A", 30)), 1);
  assert.equal(stage(rec(1, "A"), rec(2, "A", 60), rec(3, "A", 120), rec(4, "A", 120, "hard")), 3);
});
test("もう1本は通算にも段階にも数えない", () => {
  const r = [rec(1, "A", 30, "done", 1), rec(1, "B", 30, "done", 2)];
  assert.equal(L.summarize(r, day(1)).total, 1);
  assert.equal(L.progressOf(r).has("B"), false);
});
test("1日の休みは休み明けにせず、2日休んだら迎える", () => {
  assert.equal(L.summarize([rec(1, "A")], day(3)).welcomeBack, false);
  assert.equal(L.summarize([rec(1, "A")], day(4)).welcomeBack, true);
  assert.equal(L.summarize([], day(4)).welcomeBack, false);
  assert.equal(L.summarize([rec(1, "A"), rec(4, "A")], day(4)).returns, 1);
});
test("レベル", () => {
  const f = (t) => { const x = L.levelOf(t); return [x.level, x.toNext, x.mountains]; };
  assert.deepEqual([0, 1, 3, 54, 55, 66, 209, 210, 239, 240].map(f),
    [[0, 1, 0], [1, 2, 0], [2, 3, 0], [9, 1, 0], [10, 11, 0], [11, 12, 0], [19, 1, 0], [20, 30, 0], [20, 1, 0], [20, 30, 1]]);
  assert.equal(L.STORY.length, L.MAX_LEVEL + 1);
});
test("動画を消しても通算は減らない", () => {
  const { records } = simulate(vids("A", "B"), 4);
  assert.equal(L.summarize(records, day(4)).total, 4);
  assert.equal(L.rankVideos(vids("B"), records)[0].id, "B");
});
test("壊れたデータを除き、バックアップで元に戻せる", () => {
  const data = { videos: vids("A", "B"), records: [rec(1, "A")], rewards: { 2: { text: "本", claimedAt: 5 } } };
  assert.deepEqual(L.mergeBackup(L.emptyData(), L.makeBackup(data)), data);
  assert.deepEqual(L.mergeBackup(data, L.makeBackup(data)), data);
  const c = L.cleanData({ videos: [null, { id: "x", url: "javascript:1" }], records: [{ id: "r", date: "2026-99-99", videoId: "A", result: "done" }], rewards: { 3: { text: "z" } } });
  assert.deepEqual(c, L.emptyData());
  assert.throws(() => L.cleanData([]));
  assert.throws(() => L.mergeBackup(data, "{}"));
});
test("別の端末で同じリンクを登録していても1本にまとめる", () => {
  const a = { ...L.emptyData(), videos: [{ id: "1", url: "https://youtu.be/abcdefghijk", name: "a", createdAt: 0 }] };
  const b = { ...L.emptyData(), videos: [{ id: "2", url: "https://www.youtube.com/shorts/abcdefghijk", name: "b", createdAt: 0 }], records: [rec(1, "2")] };
  const m = L.mergeBackup(a, L.makeBackup(b));
  assert.equal(m.videos.length, 1);
  assert.equal(m.records[0].videoId, "1");
});
test("名前は重ならない番号を付ける", () => {
  assert.equal(L.autoName([{ name: "YouTube の動画 1" }], "https://youtu.be/abcdefghijk"), "YouTube の動画 2");
});
