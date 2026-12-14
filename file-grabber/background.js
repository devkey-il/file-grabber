// מוריד קבצים מהדף – רקע: רושם כל קובץ שהלשונית טוענת מהרשת

const MAX = 3000;
const mem = {};
const timers = {};

async function load(tabId) {
  if (mem[tabId]) return mem[tabId];
  const k = "t" + tabId;
  const r = await chrome.storage.session.get(k);
  mem[tabId] = r[k] || [];
  return mem[tabId];
}

function save(tabId) {
  clearTimeout(timers[tabId]);
  timers[tabId] = setTimeout(() => {
    chrome.storage.session.set({ ["t" + tabId]: mem[tabId] }).catch(() => {});
  }, 400);
  // עדכון המונה על האייקון — בשקט, גם אם הלשונית כבר נסגרה
  chrome.tabs.get(tabId).then(() => {
    chrome.action.setBadgeBackgroundColor({ color: "#1a5fb4", tabId }).catch(() => {});
    chrome.action.setBadgeText({ text: String(mem[tabId].length || ""), tabId }).catch(() => {});
  }).catch(() => {});
}

const DOC_EXT = /\.(pdf|docx?|pptx?|xlsx?|epub|zip|rar|txt|rtf|odt)(\?|#|$)/i;
const IMG_EXT = /\.(jpe?g|png|webp|gif|bmp|avif|tiff?)(\?|#|$)/i;

const VID_EXT = /\.(mp4|webm|mov|m4v|mkv|avi|flv|wmv|mpe?g|ogv|3gp)(\?|#|$)/i;
const AUD_EXT = /\.(mp3|mpga|mp2|m4a|m4b|aac|wav|weba|ogg|oga|opus|flac|wma|aiff?)(\?|#|$)/i;
const STREAM_EXT = /\.(m3u8|mpd)(\?|#|$)/i;
const SEGMENT = /\.(ts|m4s|aac\d*)(\?|#|$)|[?&](range|rn|rbuf)=|\/seg-?\d+|segment|fragment|chunk-?\d+/i;

function classify(url, ct, type) {
  if (STREAM_EXT.test(url) || /mpegurl|dash\+xml/.test(ct)) return "stream";
  if (ct.startsWith("video/") || ct.startsWith("audio/") || type === "media" || VID_EXT.test(url) || AUD_EXT.test(url)) {
    if (SEGMENT.test(url) || ct === "video/mp2t" || ct === "video/iso.segment") return null; // קטעים של שידור – לא קובץ שלם
    if (ct.startsWith("audio/") || AUD_EXT.test(url)) return "audio";
    return "video";
  }
  if (ct === "application/pdf" || /\.pdf(\?|#|$)/i.test(url)) return "pdf";
  if (ct.startsWith("image/") && ct !== "image/svg+xml") return "image";
  if (type === "image" && !/\.svg(\?|#|$)/i.test(url)) return "image";
  if (IMG_EXT.test(url)) return "image";
  if (DOC_EXT.test(url) || /msword|officedocument|epub|zip|octet-stream/.test(ct)) return "doc";
  return null;
}

chrome.webRequest.onCompleted.addListener(async (d) => {
  if (d.tabId < 0 || !/^https?:/.test(d.url)) return;
  const h = {};
  for (const x of d.responseHeaders || []) h[x.name.toLowerCase()] = x.value;
  const ct = (h["content-type"] || "").split(";")[0].trim().toLowerCase();
  const kind = classify(d.url, ct, d.type);
  if (!kind) return;
  const list = await load(d.tabId);
  if (list.some((x) => x.url === d.url)) return;
  // בבקשה חלקית (וידאו) הגודל המלא מופיע ב-content-range
  const total = (h["content-range"] || "").match(/\/(\d+)\s*$/);
  const size = total ? +total[1] : (+h["content-length"] || 0);
  list.push({ url: d.url, ct, kind, size, t: Date.now() });
  if (list.length > MAX) list.shift();
  save(d.tabId);
}, { urls: ["<all_urls>"] }, ["responseHeaders"]);

chrome.tabs.onRemoved.addListener((tabId) => {
  delete mem[tabId];
  chrome.storage.session.remove("t" + tabId).catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === "list") return { ok: true, list: await load(msg.tabId) };
    if (msg.type === "clear") {
      mem[msg.tabId] = [];
      save(msg.tabId);
      return { ok: true };
    }
    return { ok: false };
  })().then(sendResponse);
  return true;
});
