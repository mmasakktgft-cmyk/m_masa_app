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
