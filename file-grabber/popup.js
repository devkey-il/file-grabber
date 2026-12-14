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

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const r = await chrome.runtime.sendMessage({ type: "list", tabId: tab.id });
  const countEl = document.getElementById("count");
  countEl.textContent = r.list.length;

  const openResults = () => chrome.tabs.create({ url: chrome.runtime.getURL("results.html?tab=" + tab.id) });

  document.getElementById("open").onclick = openResults;

  document.getElementById("scrollopen").onclick = async () => {
    const btn = document.getElementById("scrollopen");
    btn.disabled = true;
    document.getElementById("hint").textContent = "גולל את הדף וטוען את כל הקבצים... רגע.";
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: autoScrollPage });
    } catch (e) {}
    await new Promise((s) => setTimeout(s, 700));
    openResults();
  };

  document.getElementById("clear").onclick = async () => {
    await chrome.runtime.sendMessage({ type: "clear", tabId: tab.id });
    countEl.textContent = 0;
  };
})();
