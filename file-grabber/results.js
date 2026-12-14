// מוריד קבצים מהדף – עמוד התוצאות

const $ = (id) => document.getElementById(id);
const tabId = +new URLSearchParams(location.search).get("tab");
const status = (t) => { $("status").textContent = t || ""; };

let items = [];          // כל הפריטים
let selected = [];       // כתובות מסומנות, לפי סדר הסימון

// סריקה בתוך הדף עצמו (כולל מסגרות פנימיות): תמונות, רקעים, קנבסים, נגנים וקישורים למסמכים
function scanPage() {
  const out = [];
  const abs = (u) => { try { return new URL(u, location.href).href; } catch (e) { return null; } };
  document.querySelectorAll("img").forEach((i) => {
    const u = i.currentSrc || i.src;
    if (u && !u.startsWith("data:")) out.push({ url: abs(u), kind: "image", w: i.naturalWidth, h: i.naturalHeight });
  });
  document.querySelectorAll("*").forEach((el) => {
    const b = getComputedStyle(el).backgroundImage;
    if (b && b !== "none") {
      for (const m of b.matchAll(/url\(["']?(.*?)["']?\)/g)) {
        if (!m[1].startsWith("data:") && !/\.svg(\?|#|$)/i.test(m[1])) out.push({ url: abs(m[1]), kind: "image" });
      }
    }
  });
  document.querySelectorAll("a[href]").forEach((a) => {
    if (/\.(pdf|docx?|pptx?|xlsx?|epub|zip)(\?|#|$)/i.test(a.href)) out.push({ url: a.href, kind: /\.pdf/i.test(a.href) ? "pdf" : "doc" });
  });
  document.querySelectorAll("iframe[src],embed[src],object[data]").forEach((e) => {
    const u = e.src || e.data;
    if (u && /\.pdf/i.test(u)) out.push({ url: abs(u), kind: "pdf" });
  });
  document.querySelectorAll("video, audio, video source, audio source").forEach((m) => {
    const isAudio = (m.tagName === "AUDIO") || (m.parentElement && m.parentElement.tagName === "AUDIO");
    const u = m.currentSrc || m.src;
    if (!u) return;
    if (u.startsWith("blob:")) { out.push({ url: location.href + "#blob", kind: "blobmedia", page: location.href }); return; }
    if (/^https?:/.test(u)) out.push({ url: abs(u), kind: /\.(m3u8|mpd)(\?|#|$)/i.test(u) ? "stream" : (isAudio ? "audio" : "video") });
  });
  document.querySelectorAll("canvas").forEach((c) => {
    if (c.width >= 300 && c.height >= 300) {
      try { out.push({ url: c.toDataURL("image/png"), kind: "image", w: c.width, h: c.height, canvas: true }); } catch (e) {}
    }
  });
  // סריקה עמוקה: כתובות מדיה המוטמעות בטקסט הדף ובסקריפטים (קבצים שמופיעים רק בנתוני הדף, לא כקישור או נגן)
  try {
    const AUD = /\.(mp3|mpga|mp2|m4a|m4b|aac|wav|weba|ogg|oga|opus|flac|wma|aiff?)(\?|#|$)/i;
    const VID = /\.(mp4|webm|mov|m4v|mkv|avi|flv|wmv|mpe?g|ogv|3gp)(\?|#|$)/i;
    const STR = /\.(m3u8|mpd)(\?|#|$)/i;
    const kindOf = (u) => STR.test(u) ? "stream" : (AUD.test(u) ? "audio" : (VID.test(u) ? "video" : null));

    const texts = [document.documentElement.innerHTML];
    document.querySelectorAll("script").forEach((s) => { if (s.textContent) texts.push(s.textContent); });
    const seen = new Set();
    for (let t of texts) {
      t = t.replace(/\\\//g, "/");
      for (const mm of t.matchAll(/https?:\/\/[^"'`\\ \t\n)<>]+/gi)) {
        const u = mm[0];
        if (seen.has(u)) continue;
        const k = kindOf(u);
        if (k) { seen.add(u); out.push({ url: abs(u), kind: k }); }
      }
    }

    // תגיות Open Graph / Twitter עם מדיה ישירה
    document.querySelectorAll("meta[property], meta[name]").forEach((m) => {
      const p = (m.getAttribute("property") || m.getAttribute("name") || "").toLowerCase();
      const c = m.getAttribute("content") || "";
      if (/^(og:video|og:audio|twitter:player:stream)/.test(p) && /^https?:/.test(c) && !seen.has(c)) {
        seen.add(c); out.push({ url: abs(c), kind: kindOf(c) || (p.includes("audio") ? "audio" : "video") });
      }
    });

    // קישורי Dropbox -> הורדה ישירה (dl=1)
    const db = new Set();
    document.querySelectorAll("a[href], iframe[src]").forEach((el) => {
      const u = el.href || el.src || "";
      if (/dropbox\.com\/(s|scl)\//i.test(u)) db.add(u.split("#")[0]);
    });
    for (const u of db) {
      const dl = u.replace(/[?&]dl=\d/i, "") + (u.includes("?") ? "&" : "?") + "dl=1";
      out.push({ url: dl, kind: kindOf(u) || "doc" });
    }

    // הטמעות של שירותי מדיה (Vimeo / SoundCloud / Wistia) -> מצוין כמקור, עם קישור
    const emb = [];
    document.querySelectorAll("iframe[src], a[href]").forEach((el) => {
      const u = el.src || el.href || "";
      let src = null;
      if (/player\.vimeo\.com\/video\/|vimeo\.com\/\d/i.test(u)) src = "Vimeo";
      else if (/soundcloud\.com|w\.soundcloud\.com/i.test(u)) src = "SoundCloud";
      else if (/wistia\.(com|net)|fast\.wistia/i.test(u)) src = "Wistia";
      if (src) emb.push({ url: abs(u), kind: "embed", source: src });
    });
    const es = new Set();
    for (const e of emb) { if (!es.has(e.url)) { es.add(e.url); out.push(e); } }
  } catch (e) {}

  // קבצים מוטמעים מ-Google Drive -> קישור הורדה רשמי של Drive
  try {
    const driveIds = new Set();
    const rx = /drive\.google\.com\/(?:file\/d\/|uc\?[^"'<> ]*?id=|open\?[^"'<> ]*?id=)([\w-]{20,})/gi;
    document.querySelectorAll("iframe[src], a[href]").forEach((el) => {
      const u = el.src || el.getAttribute("href") || "";
      const m = u.match(/drive\.google\.com\/(?:file\/d\/|uc\?[^"'<> ]*?id=|open\?[^"'<> ]*?id=)([\w-]{20,})/i);
      if (m) driveIds.add(m[1]);
    });
    const dh = document.documentElement.innerHTML.replace(/\\\//g, "/");
    for (const m of dh.matchAll(rx)) driveIds.add(m[1]);
    for (const id of driveIds) {
      out.push({ url: `https://drive.usercontent.google.com/download?id=${id}&export=download`, kind: "drive", driveId: id });
    }
  } catch (e) {}

  return out.filter((x) => x.url);
}

function scanText() { return document.body ? document.body.innerText : ""; }

// גלילה אוטומטית של הדף (וגם של מכלים נגללים פנימיים) כדי לאלץ טעינת תוכן עצל
function autoScrollPage() {
  return new Promise((resolve) => {
    const root = document.scrollingElement || document.documentElement;
    const scrollers = [root];
    document.querySelectorAll("*").forEach((el) => {
      const s = getComputedStyle(el);
      if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 200) scrollers.push(el);
    });
    let last = -1, same = 0, n = 0;
    const id = setInterval(() => {
      for (const el of scrollers) { try { el.scrollBy(0, el.clientHeight * 0.9); } catch (e) {} }
      try { window.scrollBy(0, window.innerHeight * 0.9); } catch (e) {}
      n++;
      const h = root.scrollHeight;
      if (Math.abs(h - last) < 5) { if (++same >= 10) { clearInterval(id); try { window.scrollTo(0, 0); } catch (e) {} resolve(n); } }
      else { same = 0; last = h; }
      if (n > 500) { clearInterval(id); resolve(n); }
    }, 250);
  });
}

function fileNameOf(url) {
  if (url.startsWith("data:")) return "canvas.png";
  try {
    const p = new URL(url).pathname.split("/").filter(Boolean).pop() || "file";
    return decodeURIComponent(p);
  } catch (e) { return "file"; }
}

function fmtSize(n) {
  if (!n) return "";
  if (n > 1073741824) return (n / 1073741824).toFixed(2) + " GB";
  if (n > 1048576) return (n / 1048576).toFixed(1) + " MB";
  return Math.round(n / 1024) + " KB";
}

async function collect() {
  status("סורק...");
  const r = await chrome.runtime.sendMessage({ type: "list", tabId });
  const map = new Map();
  for (const x of r.list || []) map.set(x.url, { ...x });
  let t = Date.now();
  try {
    const res = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: scanPage });
    for (const fr of res) for (const x of fr.result || []) {
      const old = map.get(x.url);
      if (old) { if (x.w) { old.w = x.w; old.h = x.h; } }
      else map.set(x.url, { ...x, t: t++ });
    }
  } catch (e) {
    status("לא ניתן לסרוק את תוך הדף (" + e.message + "). מוצגים רק הקבצים שנקלטו מהרשת.");
  }
  items = [...map.values()];
  await measure();
  render();
  if (!$("status").textContent.startsWith("לא ניתן")) status(`נמצאו ${items.length} קבצים`);
}

function measure() {
  return Promise.all(items.filter((x) => x.kind === "image" && !x.w).map((x) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { x.w = im.naturalWidth; x.h = im.naturalHeight; res(); };
    im.onerror = () => res();
    im.src = x.url;
  })));
}

function visibleImages() {
  let list = items.filter((x) => x.kind === "image");
  if ($("hideSmall").checked) list = list.filter((x) => (x.w || 0) >= 300 && (x.h || 0) >= 300);
  if ($("sort").value === "name") list.sort((a, b) => fileNameOf(a.url).localeCompare(fileNameOf(b.url), undefined, { numeric: true }));
  else list.sort((a, b) => a.t - b.t);
  return list;
}

function updateSelInfo() {
  const set = new Set(selected);
  const bytes = items.filter((x) => set.has(x.url)).reduce((a, x) => a + (x.size || 0), 0);
  $("selinfo").textContent = selected.length
    ? `${selected.length} מסומנות${bytes ? " · " + fmtSize(bytes) : ""}`
    : "";
}

function render() {
  renderMedia();

  const docs = items.filter((x) => x.kind === "pdf" || x.kind === "doc");
  $("dcount").textContent = docs.length ? `(${docs.length})` : "";
  $("docs").innerHTML = docs.length ? "" : '<div class="empty">לא נמצאו מסמכים או קובצי PDF.</div>';
  for (const d of docs) {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<b class="tag">${d.kind === "pdf" ? "PDF" : "מסמך"}</b><span class="u"></span><span>${fmtSize(d.size)}</span>`;
    row.querySelector(".u").textContent = fileNameOf(d.url);
    const b = document.createElement("button");
    b.textContent = "הורדה";
    b.className = "main";
    b.onclick = () => chrome.downloads.download({ url: d.url, filename: safe(fileNameOf(d.url)) });
    row.appendChild(b);
    $("docs").appendChild(row);
  }

  const imgs = visibleImages();
  $("icount").textContent = imgs.length ? `(${imgs.length})` : "";
  $("grid").innerHTML = imgs.length ? "" : '<div class="empty">לא נמצאו תמונות. בטל את "הסתר תמונות קטנות", או דפדף בדף ולחץ "רענון".</div>';
  for (const x of imgs) {
    const c = document.createElement("div");
    const idx = selected.indexOf(x.url);
    c.className = "card" + (idx >= 0 ? " sel" : "");
    c.innerHTML = `<span class="num">${idx + 1}</span><img loading="lazy"><div class="name"></div><div class="meta"></div>`;
    c.querySelector("img").src = x.url;
    c.querySelector(".name").textContent = x.canvas ? "תמונה מתוך הדף" : fileNameOf(x.url);
    c.querySelector(".meta").textContent = [x.w ? `${x.w}×${x.h}` : "", fmtSize(x.size)].filter(Boolean).join(" · ");
    c.onclick = () => {
      const i = selected.indexOf(x.url);
      if (i >= 0) selected.splice(i, 1); else selected.push(x.url);
      render();
    };
    $("grid").appendChild(c);
  }
  updateSelInfo();
}

const MEDIA_LABEL = { video: "וידאו", audio: "שמע", stream: "שידור HLS", blobmedia: "נגן מוגן", drive: "Google Drive" };

function renderMedia() {
  const media = items.filter((x) => MEDIA_LABEL[x.kind] || x.kind === "embed").sort((a, b) => a.t - b.t);
  $("mcount").textContent = media.length ? `(${media.length})` : "";
  const box = $("media");
  box.innerHTML = media.length ? "" : '<div class="empty">לא נמצאו קובצי וידאו או שמע. אם יש בדף סרטון, הפעל אותו לכמה שניות ולחץ "רענון".</div>';
  for (const m of media) {
    const row = document.createElement("div");
    row.className = "row";
    const tag = document.createElement("b");
    tag.className = "tag";
    tag.textContent = m.kind === "embed" ? m.source : MEDIA_LABEL[m.kind];
    row.appendChild(tag);

    if (m.kind === "video" || m.kind === "audio") {
      const player = document.createElement(m.kind);
      player.src = m.url; player.controls = true; player.preload = "none";
      row.appendChild(player);
      const u = document.createElement("span"); u.className = "u"; u.textContent = fileNameOf(m.url); row.appendChild(u);
      const sz = document.createElement("span"); sz.textContent = fmtSize(m.size); row.appendChild(sz);
      const b = document.createElement("button"); b.className = "main"; b.textContent = "הורדה";
      b.onclick = () => {
        let name = safe(fileNameOf(m.url));
        if (!/\.\w{2,4}$/.test(name)) name += m.kind === "audio" ? ".mp3" : ".mp4";
        chrome.downloads.download({ url: m.url, filename: name });
      };
      row.appendChild(b);

    } else if (m.kind === "stream") {
      const u = document.createElement("span"); u.className = "u"; u.textContent = fileNameOf(m.url); row.appendChild(u);
      if (/\.mpd(\?|#|$)/i.test(m.url)) {
        const n = document.createElement("span"); n.className = "note";
        n.textContent = "זרם מסוג DASH (mpd). כרגע נתמכת הורדה של זרמי HLS (m3u8) בלבד. אפשר להעתיק את הקישור לתוכנה חיצונית.";
        row.appendChild(n);
      } else {
        const b = document.createElement("button"); b.className = "main"; b.textContent = "זהה איכויות";
        b.onclick = () => exploreStream(m, row, b);
        row.appendChild(b);
      }
      const cp = document.createElement("button"); cp.textContent = "העתק קישור";
      cp.onclick = async () => { try { await navigator.clipboard.writeText(m.url); status("הקישור הועתק"); } catch (e) {} };
      row.appendChild(cp);

    } else if (m.kind === "drive") {
      const u = document.createElement("span"); u.className = "u"; u.textContent = "קובץ מוטמע מ-Google Drive"; row.appendChild(u);
      const b = document.createElement("button"); b.className = "main"; b.textContent = "הורדה";
      b.onclick = () => chrome.downloads.download({ url: m.url });
      row.appendChild(b);
      const cp = document.createElement("button"); cp.textContent = "העתק קישור";
      cp.onclick = async () => { try { await navigator.clipboard.writeText(m.url); status("הקישור הועתק"); } catch (e) {} };
      row.appendChild(cp);
      const n = document.createElement("span"); n.className = "note";
      n.textContent = "קובץ זה יושב ב-Google Drive. ההורדה היא דרך הקישור הרשמי של Drive. קבצים גדולים מאוד (מעל ~100MB) עשויים לדרוש אישור נוסף מ-Drive.";
      row.appendChild(n);
    } else if (m.kind === "embed") {
      const u = document.createElement("span"); u.className = "u"; u.textContent = `סרטון מוטמע מ-${m.source}`; row.appendChild(u);
      const open = document.createElement("button"); open.textContent = "פתח את המקור";
      open.onclick = () => chrome.tabs.create({ url: m.url });
      row.appendChild(open);
      const cp = document.createElement("button"); cp.textContent = "העתק קישור";
      cp.onclick = async () => { try { await navigator.clipboard.writeText(m.url); status("הקישור הועתק"); } catch (e) {} };
      row.appendChild(cp);
      const n = document.createElement("span"); n.className = "note";
      n.textContent = `זוהה נגן של ${m.source}. ההורדה תלויה בהגדרות של בעל התוכן באותו שירות; התוסף מצביע על המקור ולא מחלץ וידאו מוגן.`;
      row.appendChild(n);
    } else { // blobmedia
      const n = document.createElement("span"); n.className = "note";
      n.textContent = "בדף יש נגן שמוזן בצורה פנימית (blob) ולא מקובץ או מזרם שאפשר לקרוא. לרוב זה סרטון יוטיוב/וימאו מוטמע או וידאו מוגן, ואי אפשר להוריד אותו כאן.";
      row.appendChild(n);
    }
    box.appendChild(row);
  }
}

// ---- HLS ----

const resolveUrl = (u, base) => { try { return new URL(u, base).href; } catch (e) { return u; } };

function parseMaster(text, base) {
  const lines = text.split(/\r?\n/);
  const variants = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith("#EXT-X-STREAM-INF")) {
      const bw = +(lines[i].match(/BANDWIDTH=(\d+)/) || [])[1] || 0;
      const res = (lines[i].match(/RESOLUTION=([0-9]+x[0-9]+)/) || [])[1] || "";
      let j = i + 1;
      while (j < lines.length && (!lines[j].trim() || lines[j].startsWith("#"))) j++;
      if (j < lines.length) variants.push({ url: resolveUrl(lines[j].trim(), base), bandwidth: bw, resolution: res });
    }
  }
  return variants;
}

function parseMedia(text, base) {
  const lines = text.split(/\r?\n/);
  const segments = []; let key = null; let map = null;
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith("#EXT-X-KEY")) { const m = l.match(/METHOD=([A-Z0-9-]+)/); if (m && m[1] !== "NONE") key = m[1]; }
    else if (l.startsWith("#EXT-X-MAP")) { const u = (l.match(/URI="([^"]+)"/) || [])[1]; if (u) map = resolveUrl(u, base); }
    else if (!l.startsWith("#")) segments.push(resolveUrl(l, base));
  }
  return { segments, key, map };
}

function qualityLabel(v) {
  const h = v.resolution ? +v.resolution.split("x")[1] : 0;
  const name = h ? `${h}p` : (v.bandwidth ? Math.round(v.bandwidth / 1000) + "kbps" : "איכות");
  return v.bandwidth ? `${name} · ${(v.bandwidth / 1000000).toFixed(1)} Mbps` : name;
}

async function exploreStream(m, row, btn) {
  btn.disabled = true;
  status("בודק את הזרם...");
  let text;
  try { text = await (await fetch(m.url)).text(); }
  catch (e) { status("לא הצלחתי לקרוא את הזרם: " + e.message); btn.disabled = false; return; }
  if (!text.includes("#EXTM3U")) { status("זה לא נראה כמו זרם HLS תקין."); btn.disabled = false; return; }

  const variants = parseMaster(text, m.url);
  btn.remove();

  if (variants.length) {
    variants.sort((a, b) => b.bandwidth - a.bandwidth);
    const sel = document.createElement("select");
    for (const v of variants) {
      const o = document.createElement("option");
      o.value = v.url; o.textContent = qualityLabel(v);
      sel.appendChild(o);
    }
    row.appendChild(sel);
    const dl = document.createElement("button"); dl.className = "main"; dl.textContent = "הורד באיכות שנבחרה";
    dl.onclick = () => downloadHls(sel.value, m, dl);
    row.appendChild(dl);
    status(`נמצאו ${variants.length} איכויות. בחר איכות והורד.`);
  } else {
    // רשימת קטעים ישירה – איכות אחת
    const dl = document.createElement("button"); dl.className = "main"; dl.textContent = "הורד את הסרטון";
    dl.onclick = () => downloadHls(m.url, m, dl);
    row.appendChild(dl);
    status("זרם באיכות אחת. לחץ 'הורד את הסרטון'.");
  }
}

async function downloadHls(mediaUrl, m, btn) {
  btn.disabled = true;
  try {
    status("קורא את רשימת הקטעים...");
    const text = await (await fetch(mediaUrl)).text();
    let { segments, key, map } = parseMedia(text, mediaUrl);

    // אם קיבלנו שוב master (קורה לעיתים), ניקח את האיכות הראשונה
    if (!segments.length && text.includes("#EXT-X-STREAM-INF")) {
      const v = parseMaster(text, mediaUrl)[0];
      if (v) ({ segments, key, map } = parseMedia(await (await fetch(v.url)).text(), v.url));
    }
    if (key) { status(`הסרטון מוצפן (${key}) ולכן לא ניתן להורדה כאן.`); btn.disabled = false; return; }
    if (!segments.length) { status("לא נמצאו קטעים בזרם."); btn.disabled = false; return; }

    const parts = [];
    if (map) { try { parts.push(new Uint8Array(await (await fetch(map)).arrayBuffer())); } catch (e) {} }
    let failed = 0;
    for (let i = 0; i < segments.length; i++) {
      status(`מוריד קטע ${i + 1} מתוך ${segments.length}${failed ? ` (${failed} נכשלו)` : ""}...`);
      try { parts.push(new Uint8Array(await (await fetch(segments[i])).arrayBuffer())); }
      catch (e) { failed++; }
    }
    if (!parts.length) { status("לא הצלחתי להוריד אף קטע."); btn.disabled = false; return; }

    const blob = new Blob(parts, { type: "video/mp2t" });
    const url = URL.createObjectURL(blob);
    const name = (baseName() || safe(fileNameOf(m.url)).replace(/\.m3u8.*$/i, "")) + ".ts";
    await chrome.downloads.download({ url, filename: name });
    setTimeout(() => URL.revokeObjectURL(url), 180000);
    status(`הסרטון ירד (${fmtSize(blob.size)}${failed ? `, ${failed} קטעים חסרים` : ""}). הקובץ בפורמט .ts — נפתח ב-VLC, ואפשר להמיר ל-MP4.`);
  } catch (e) {
    status("שגיאה בהורדת הזרם: " + e.message);
  }
  btn.disabled = false;
}

// ---- פעולות כלליות ----

const safe = (s) => s.replace(/[\\/:*?"<>|]/g, "_");
const baseName = () => safe($("name").value.trim() || "חוברת");

try { const saved = localStorage.getItem("fg_name"); if (saved) $("name").value = saved; } catch (e) {}
$("name").addEventListener("input", () => { try { localStorage.setItem("fg_name", $("name").value); } catch (e) {} });

$("hideSmall").onchange = render;
$("sort").onchange = render;
$("rescan").onclick = collect;
$("scrollall").onclick = async () => {
  status("גולל את הדף כדי לטעון את כל הקבצים... אל תסגור את הלשונית של הדף המקורי.");
  try {
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: autoScrollPage });
  } catch (e) { status("לא ניתן לגלול את הדף: " + e.message); }
  await new Promise((r) => setTimeout(r, 900));
  await collect();
};
$("selAll").onclick = () => { selected = visibleImages().map((x) => x.url); render(); };
$("selNone").onclick = () => { selected = []; render(); };

$("dlallmedia").onclick = async () => {
  const med = items.filter((x) => x.kind === "audio" || x.kind === "video" || x.kind === "drive");
  if (!med.length) return status("לא נמצאו קובצי שמע או וידאו ישירים");
  const folder = baseName();
  let i = 0;
  for (const m of med) {
    i++;
    status(`מוריד ${i} מתוך ${med.length}...`);
    try {
      if (m.kind === "drive") {
        await chrome.downloads.download({ url: m.url }); // Drive נותן שם קובץ משלו
      } else {
        let n = safe(fileNameOf(m.url));
        if (!/\.\w{2,4}$/.test(n)) n += m.kind === "audio" ? ".mp3" : ".mp4";
        await chrome.downloads.download({ url: m.url, filename: `${folder}/${n}` });
      }
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 250));
  }
  status(`${med.length} קבצים נשלחו להורדה לתיקייה "${folder}"`);
};

$("copylinks").onclick = async () => {
  const set = new Set(selected);
  const links = items
    .filter((x) => set.has(x.url) || x.kind === "pdf" || x.kind === "doc" || x.kind === "video" || x.kind === "audio" || x.kind === "stream")
    .map((x) => x.url)
    .filter((u) => /^https?:/.test(u));
  if (!links.length) return status("אין קישורים להעתקה");
  try { await navigator.clipboard.writeText([...new Set(links)].join("\n")); status(`${new Set(links).size} קישורים הועתקו`); }
  catch (e) { status("לא ניתן להעתיק: " + e.message); }
};

$("dl").onclick = async () => {
  if (!selected.length) return status("לא סומנו תמונות");
  const name = baseName();
  for (let i = 0; i < selected.length; i++) {
    const u = selected[i];
    const ext = (fileNameOf(u).match(/\.(\w{2,5})$/) || [, "jpg"])[1];
    await chrome.downloads.download({ url: u, filename: `${name}/עמוד-${String(i + 1).padStart(3, "0")}.${ext}` });
  }
  status(`${selected.length} קבצים ירדו לתיקייה "${name}" בהורדות`);
};

$("txt").onclick = async () => {
  try {
    const res = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: scanText });
    const text = res.map((r) => r.result || "").filter((s) => s.trim()).join("\n\n------\n\n");
    const url = "data:text/plain;charset=utf-8," + encodeURIComponent("﻿" + text);
    await chrome.downloads.download({ url, filename: baseName() + ".txt" });
    status("הטקסט נשמר");
  } catch (e) { status("שגיאה: " + e.message); }
};

// ---- המרת וידאו/שמע ל-MP3 ----

function floatToInt16(f32) {
  const out = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i++) {
    let s = f32[i]; if (s > 1) s = 1; else if (s < -1) s = -1;
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

$("mp3go").onclick = async () => {
  const file = $("mp3file").files[0];
  if (!file) return status("בחר קודם קובץ וידאו או שמע");
  if (typeof lamejs === "undefined") return status("ספריית ההמרה לא נטענה");
  const btn = $("mp3go"); btn.disabled = true;
  try {
    status("קורא את הקובץ...");
    const buf = await file.arrayBuffer();
    status("מפענח את השמע... (אצל קבצים ארוכים זה עשוי לקחת דקה)");
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const audio = await ac.decodeAudioData(buf);
    ac.close();

    const rate = audio.sampleRate;
    const mono = $("mp3mono").checked || audio.numberOfChannels === 1;
    const kbps = +$("mp3rate").value;
    const chans = mono ? 1 : 2;

    let left, right;
    if (mono) {
      if (audio.numberOfChannels === 1) left = audio.getChannelData(0);
      else { // ממזג לערוץ אחד
        const a = audio.getChannelData(0), b = audio.getChannelData(1), m = new Float32Array(a.length);
        for (let i = 0; i < a.length; i++) m[i] = (a[i] + b[i]) / 2;
        left = m;
      }
    } else { left = audio.getChannelData(0); right = audio.getChannelData(1); }

    const L = floatToInt16(left), R = right ? floatToInt16(right) : null;
    const enc = new lamejs.Mp3Encoder(chans, rate, kbps);
    const block = 1152, data = [], total = L.length;
    for (let i = 0; i < total; i += block) {
      const lchunk = L.subarray(i, i + block);
      const mp3 = chans === 2 ? enc.encodeBuffer(lchunk, R.subarray(i, i + block)) : enc.encodeBuffer(lchunk);
      if (mp3.length) data.push(new Uint8Array(mp3));
      if ((i / block) % 200 === 0) { status(`ממיר ל-MP3... ${Math.round(i / total * 100)}%`); await new Promise((r) => setTimeout(r)); }
    }
    const end = enc.flush();
    if (end.length) data.push(new Uint8Array(end));

    const blob = new Blob(data, { type: "audio/mpeg" });
    const url = URL.createObjectURL(blob);
    const name = safe(file.name.replace(/\.[^.]+$/, "")) + ".mp3";
    await chrome.downloads.download({ url, filename: name });
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    status(`ה-MP3 נשמר בהורדות (${fmtSize(blob.size)}).`);
  } catch (e) {
    status("ההמרה נכשלה: " + e.message + " — ייתכן שסוג הקובץ לא נתמך לפענוח בדפדפן.");
  }
  btn.disabled = false;
};

// ---- יצירת PDF מהתמונות ----

async function toJpeg(url) {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob);
  const cv = new OffscreenCanvas(bmp.width, bmp.height);
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, bmp.width, bmp.height);
  ctx.drawImage(bmp, 0, 0);
  const out = await cv.convertToBlob({ type: "image/jpeg", quality: 0.95 });
  return { bytes: new Uint8Array(await out.arrayBuffer()), w: bmp.width, h: bmp.height };
}

function buildPdf(pages) {
  const enc = new TextEncoder();
  const chunks = []; const offsets = []; let len = 0;
  const push = (d) => { const b = typeof d === "string" ? enc.encode(d) : d; chunks.push(b); len += b.length; };
  push(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const n = pages.length, total = 2 + 3 * n, pageNum = (i) => 3 + 3 * i;
  offsets[1] = len;
  push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  offsets[2] = len;
  push(`2 0 obj\n<< /Type /Pages /Kids [${pages.map((_, i) => `${pageNum(i)} 0 R`).join(" ")}] /Count ${n} >>\nendobj\n`);
  pages.forEach((p, i) => {
    const pn = pageNum(i), cn = pn + 1, imn = pn + 2;
    const W = 595.28, H = +(W * p.h / p.w).toFixed(2);
    offsets[pn] = len;
    push(`${pn} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${imn} 0 R >> >> /Contents ${cn} 0 R >>\nendobj\n`);
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    offsets[cn] = len;
    push(`${cn} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
    offsets[imn] = len;
    push(`${imn} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`);
    push(p.bytes);
    push("\nendstream\nendobj\n");
  });
  const xref = len;
  let x = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= total; i++) x += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  push(x);
  push(`trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

$("pdf").onclick = async () => {
  if (!selected.length) return status("לא סומנו תמונות");
  const pages = []; let failed = 0;
  for (let i = 0; i < selected.length; i++) {
    status(`מעבד עמוד ${i + 1} מתוך ${selected.length}...`);
    try { pages.push(await toJpeg(selected[i])); } catch (e) { failed++; }
  }
  if (!pages.length) return status("לא הצלחתי לעבד את התמונות");
  const blob = new Blob([buildPdf(pages)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  await chrome.downloads.download({ url, filename: baseName() + ".pdf" });
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  status(`ה-PDF נשמר בהורדות (${pages.length} עמודים${failed ? `, ${failed} תמונות לא עובדו` : ""})`);
};

collect();
