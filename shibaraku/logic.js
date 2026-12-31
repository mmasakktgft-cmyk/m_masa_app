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
