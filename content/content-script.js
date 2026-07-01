(function contentScriptBootstrap(global) {
  const DWC = (global.DWC = global.DWC || {});
  const badgeUi = DWC.badgeUi;
  const postDetector = DWC.postDetector;
  const commentScanner = DWC.commentScanner;

  if (!badgeUi || !postDetector || !commentScanner) return;

  let enabled = true;
  let observer = null;
  let scanTimer = null;
  let scanning = false;
  let latestStats = {
    found: 0,
    already: 0,
    notYet: 0,
    unknown: 0,
    lastScanAt: null
  };

  function updateStats(summary) {
    latestStats = {
      found: summary.found,
      already: summary.already,
      notYet: summary.notYet,
      unknown: summary.unknown,
      lastScanAt: Date.now()
    };
    try {
      chrome.runtime.sendMessage({ type: "DWC_SCAN_STATS", payload: latestStats });
    } catch (error) {
      // Popup may not be open; ignore.
    }
  }

  function debounceScan(delayMs) {
    if (!enabled) return;
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(() => runScan("auto"), delayMs);
  }

  async function runScan(trigger) {
    if (!enabled || scanning) return latestStats;
    scanning = true;

    try {
      const posts = postDetector.detectBirthdayPosts(document);
      const currentUserName = commentScanner.getCurrentUserName();

      const summary = {
        found: posts.length,
        already: 0,
        notYet: 0,
        unknown: 0
      };

      for (const post of posts) {
        badgeUi.upsertBadge(post.element, "checking", `Scanning (${trigger})...`);
        const result = await commentScanner.scanPost(post, currentUserName);
        badgeUi.upsertBadge(post.element, result.status, result.reason);

        if (result.status === "already") summary.already += 1;
        else if (result.status === "notYet") summary.notYet += 1;
        else summary.unknown += 1;
      }

      updateStats(summary);
    } finally {
      scanning = false;
    }

    return latestStats;
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver((mutations) => {
      let hasNewNodes = false;
      for (const mutation of mutations) {
        if (mutation.addedNodes && mutation.addedNodes.length > 0) {
          hasNewNodes = true;
          break;
        }
      }
      if (hasNewNodes) debounceScan(1200);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function stopObserver() {
    if (!observer) return;
    observer.disconnect();
    observer = null;
  }

  function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled);
    if (enabled) {
      startObserver();
      runScan("enabled");
    } else {
      stopObserver();
      badgeUi.clearBadges();
    }
  }

  chrome.storage.local.get(["dwcEnabled"], (result) => {
    setEnabled(result.dwcEnabled !== false);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (!changes.dwcEnabled) return;
    setEnabled(changes.dwcEnabled.newValue !== false);
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.type) return;

    if (message.type === "DWC_RESCAN") {
      runScan("manual").then((stats) => sendResponse({ ok: true, stats }));
      return true;
    }

    if (message.type === "DWC_GET_STATUS") {
      sendResponse({ ok: true, enabled, stats: latestStats });
      return false;
    }

    if (message.type === "DWC_SET_ENABLED") {
      setEnabled(Boolean(message.enabled));
      sendResponse({ ok: true, enabled });
      return false;
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      if (enabled) runScan("initial");
    });
  } else {
    runScan("initial");
  }
})(window);
