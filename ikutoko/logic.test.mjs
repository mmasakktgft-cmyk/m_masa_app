import test from "node:test";
import assert from "node:assert/strict";
import { parseInput, destinationText, isGoogleMapsUrl, routeUrl, placeUrl, cleanPlace, cleanPlaces, CATEGORIES, search, sortPlaces, makeBackup, mergeBackup } from "./logic.js";

const P = (o) => cleanPlace({ id: "a", name: "x", ...o });
const q = (u) => Object.fromEntries(new URL(u).searchParams);

test("Google マップのリンクだけを受け付ける", () => {
  for (const u of ["https://maps.app.goo.gl/AbC?g_st=ic", "https://goo.gl/maps/abc", "https://www.google.com/maps/place/x", "https://www.google.co.jp/maps?q=x", "https://maps.google.com/?q=x"])
    assert.equal(isGoogleMapsUrl(u), true, u);
  for (const u of ["javascript:alert(1)", "https://evil.com/maps", "https://google.com.evil.com/maps", "https://goo.gl/abc", "https://www.google.com/url?q=x", "", undefined])
    assert.equal(isGoogleMapsUrl(u), false, String(u));
});

test("共有文を店名・住所・リンクに分ける", () => {
  assert.deepEqual(parseInput("喫茶まる\n〒150-0002 東京都渋谷区渋谷1-1\nhttps://maps.app.goo.gl/AbC"),
    { url: "https://maps.app.goo.gl/AbC", name: "喫茶まる", address: "〒150-0002 東京都渋谷区渋谷1-1" });
});

test("長いリンクから店名と場所の座標を読む（表示中心の @ は使わない）", () => {
  const u = "https://www.google.com/maps/place/%E6%9D%B1%E4%BA%AC%E9%A7%85/@35.1,139.1,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d35.6812362!4d139.7671248!16zL20";
  const r = parseInput(u);
  assert.equal(r.name, "東京駅");
  assert.deepEqual(r.coords, { lat: 35.6812362, lng: 139.7671248 });
  assert.equal(parseInput("https://www.google.com/maps/@35.1,139.1,17z").coords, undefined);
  assert.deepEqual(parseInput("https://maps.google.com/?q=35.5,139.5").coords, { lat: 35.5, lng: 139.5 });
});

test("座標・住所・無関係なリンク", () => {
  assert.deepEqual(parseInput("35.6812, 139.7671"), { coords: { lat: 35.6812, lng: 139.7671 } });
  assert.deepEqual(parseInput("神奈川県横浜市西区1-2"), { address: "神奈川県横浜市西区1-2" });
  assert.deepEqual(parseInput("京都府京都市1"), { address: "京都府京都市1" });
  assert.deepEqual(parseInput("https://example.com/a"), { unknownUrl: true });
  assert.deepEqual(parseInput(""), {});
});

test("経路の行き先は 座標 → 住所 → リンク → 名前 の順", () => {
  const url = "https://maps.app.goo.gl/a";
  assert.deepEqual(q(routeUrl(P({ latitude: 35.5, longitude: 139.5, address: "住所", url }))), { api: "1", destination: "35.5,139.5", travelmode: "driving" });
  assert.equal(q(routeUrl(P({ address: "東京都 1&2 #3", url, travelModeId: "transit" }))).destination, "東京都 1&2 #3");
  assert.equal(q(routeUrl(P({ travelModeId: "transit" }))).travelmode, "transit");
  assert.equal(routeUrl(P({ url })), url);
  assert.equal(q(routeUrl(P({ name: "東京タワー" }))).destination, "東京タワー");
  assert.equal(q(placeUrl(P({ name: "東京タワー" }))).query, "東京タワー");
});

test("壊れた値や危険なリンクは取り除く", () => {
  assert.equal(cleanPlace(null), null);
  assert.equal(cleanPlace({ id: "a" }), null);
  const p = P({ url: "javascript:alert(1)", categoryId: "constructor", travelModeId: "zz", latitude: 999, longitude: 0, isFavorite: "yes" });
  assert.deepEqual([p.url, p.categoryId, p.travelModeId, p.latitude, p.longitude, p.isFavorite], ["", "other", "driving", null, null, false]);
});

test("検索はかな・カナ・全角半角を区別しない", () => {
  const list = [P({ name: "らーめん太郎" }), P({ id: "b", name: "カフェ", address: "渋谷区１−１" })];
  assert.equal(search(list, "ラーメン").length, 1);
  assert.equal(search(list, "かふぇ 渋谷").length, 1);
  assert.equal(search(list, "").length, 2);
});

test("並び順", () => {
  const list = [P({ id: "1", name: "い", createdAt: 1, lastOpenedAt: 9 }), P({ id: "2", name: "あ", createdAt: 5 })];
  const ids = (by) => sortPlaces(list, by).map((p) => p.id).join("");
  assert.deepEqual([ids("used"), ids("new"), ids("name")], ["12", "21", "21"]);
});

test("バックアップは往復でき、新しいほうを残す", () => {
  const a = P({ id: "1", name: "旧", updatedAt: 1 }), b = P({ id: "2", name: "B", updatedAt: 1 });
  assert.deepEqual(mergeBackup([], makeBackup([a, b])).places, [a, b]);
  const r = mergeBackup([a, { ...b, name: "手元が新しい", updatedAt: 5 }], makeBackup([{ ...a, name: "新", updatedAt: 3 }, b]));
  assert.deepEqual(r.places.map((p) => p.name), ["新", "手元が新しい"]);
  assert.deepEqual([r.added, r.updated], [0, 1]);
  assert.throws(() => mergeBackup([], "{}"), /バックアップではありません/);
  assert.throws(() => mergeBackup([], "x"), /読み取れません/);
});

test("データの整合性：主キーは一意、緯度・経度は片方だけでは持たない、名前はマスタだけが持つ", () => {
  assert.deepEqual(cleanPlaces([{ id: "1", name: "A" }, { id: "1", name: "B" }, null]).map((p) => p.name), ["A"]);
  assert.equal(P({ latitude: 35.5 }).latitude, null);
  assert.equal(new Set(CATEGORIES.map((c) => c.id)).size, CATEGORIES.length);
  const p = P({ categoryId: "food" });
  assert.equal(p.categoryId, "food");
  assert.ok(!JSON.stringify(p).includes("ごはん"));
  assert.equal(search([p], "ごはん").length, 1);
});

test("貼り付けた文字は行き先欄に入る", () => {
  const link = "https://maps.app.goo.gl/a";
  for (const [input, want] of [
    ["名古屋市中区栄1-2-3", "名古屋市中区栄1-2-3"],
    ["愛知県名古屋市中区栄1-2-3\nさかえビル 3階", "愛知県名古屋市中区栄1-2-3 さかえビル 3階"],
    ["東京タワー", "東京タワー"],
    [`喫茶まる\n名古屋市中区栄1-2-3\n${link}`, "名古屋市中区栄1-2-3"],
    [`喫茶まる\n${link}`, ""],
    [link, ""],
    ["35.5, 139.5", ""],
  ]) assert.equal(destinationText(input), want, input);
});
