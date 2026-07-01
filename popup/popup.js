const enabledToggle = document.getElementById("enabledToggle");
const rescanButton = document.getElementById("rescanButton");
const statusLine = document.getElementById("statusLine");

let activeTabId = null;

function setStatus(text) {
  statusLine.textContent = text;
}

function formatStats(stats) {
  if (!stats) return "No scan data yet.";
  return `${stats.found || 0} birthday posts found, ${stats.already || 0} already wished, ${stats.notYet || 0} not wished yet, ${stats.unknown || 0} couldn't verify.`;
}

function sendToActiveTab(message) {
  if (activeTabId == null) return Promise.resolve(null);

  return new Promise((resolve) => {
    chrome.tabs.sendMessage(activeTabId, message, (response) => {
      if (chrome.runtime.lastError) {
        resolve(null);
        return;
      }
      resolve(response || null);
    });
  });
}

async function detectActiveFacebookTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs && tabs.length ? tabs[0] : null;
  if (!tab || !tab.id || !tab.url) {
    activeTabId = null;
    return null;
  }

  const isFacebook = /^https:\/\/(www|web)\.facebook\.com\//i.test(tab.url);
  activeTabId = isFacebook ? tab.id : null;
  return isFacebook ? tab : null;
}

async function refreshStatus() {
  const facebookTab = await detectActiveFacebookTab();
  if (!facebookTab) {
    rescanButton.disabled = true;
    setStatus("Open a Facebook tab to scan birthday posts.");
    return;
  }

  rescanButton.disabled = false;
  const response = await sendToActiveTab({ type: "DWC_GET_STATUS" });
  if (!response || !response.ok) {
    setStatus("Content script not ready. Refresh Facebook tab and try again.");
    return;
  }

  enabledToggle.checked = Boolean(response.enabled);
  setStatus(formatStats(response.stats));
}

enabledToggle.addEventListener("change", async () => {
  const enabled = enabledToggle.checked;
  await chrome.storage.local.set({ dwcEnabled: enabled });

  const response = await sendToActiveTab({ type: "DWC_SET_ENABLED", enabled });
  if (!response || !response.ok) {
    setStatus("Updated setting. Refresh Facebook tab if needed.");
    return;
  }

  setStatus(enabled ? "Scanning is enabled." : "Scanning is disabled.");
  if (enabled) refreshStatus();
});

rescanButton.addEventListener("click", async () => {
  rescanButton.disabled = true;
  setStatus("Rescanning current Facebook page...");

  const response = await sendToActiveTab({ type: "DWC_RESCAN" });
  if (!response || !response.ok) {
    setStatus("Rescan failed. Ensure a Facebook tab is open.");
    rescanButton.disabled = false;
    return;
  }

  setStatus(formatStats(response.stats));
  rescanButton.disabled = false;
});

chrome.storage.local.get(["dwcEnabled"], (result) => {
  enabledToggle.checked = result.dwcEnabled !== false;
});

refreshStatus();
