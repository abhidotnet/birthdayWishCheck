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

function isFacebookUrl(url) {
  return /^https:\/\/(www|web)\.facebook\.com\//i.test(url || "");
}

function sendToTab(tabId, message) {
  if (tabId == null) return Promise.resolve(null);

  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        resolve(null);
        return;
      }
      resolve(response || null);
    });
  });
}

async function findFacebookTab() {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab && activeTab.id && isFacebookUrl(activeTab.url)) {
    return activeTab;
  }

  const tabs = await chrome.tabs.query({ currentWindow: true });
  return tabs.find((tab) => tab.id && isFacebookUrl(tab.url)) || null;
}

async function detectActiveFacebookTab() {
  const tab = await findFacebookTab();
  if (!tab || !tab.id) {
    activeTabId = null;
    return null;
  }

  activeTabId = tab.id;
  return tab;
}

async function refreshStatus() {
  const facebookTab = await detectActiveFacebookTab();
  rescanButton.disabled = false;

  if (!facebookTab) {
    setStatus("Open a Facebook tab in this window, then click Rescan.");
    return;
  }

  const response = await sendToTab(activeTabId, { type: "DWC_GET_STATUS" });
  if (!response || !response.ok) {
    setStatus("Content script not ready. Refresh the Facebook tab and try again.");
    return;
  }

  enabledToggle.checked = Boolean(response.enabled);
  setStatus(formatStats(response.stats));
}

enabledToggle.addEventListener("change", async () => {
  const enabled = enabledToggle.checked;
  await chrome.storage.local.set({ dwcEnabled: enabled });

  const tab = await detectActiveFacebookTab();
  const response = tab ? await sendToTab(activeTabId, { type: "DWC_SET_ENABLED", enabled }) : null;
  if (!response || !response.ok) {
    setStatus("Setting saved. Refresh Facebook tab if needed.");
    return;
  }

  setStatus(enabled ? "Scanning is enabled." : "Scanning is disabled.");
  if (enabled) refreshStatus();
});

rescanButton.addEventListener("click", async () => {
  rescanButton.disabled = true;
  setStatus("Rescanning...");

  const tab = await detectActiveFacebookTab();
  if (!tab) {
    setStatus("Open a Facebook tab in this window, then click Rescan.");
    rescanButton.disabled = false;
    return;
  }

  const response = await sendToTab(activeTabId, { type: "DWC_RESCAN" });
  if (!response || !response.ok) {
    setStatus("Rescan failed. Refresh the Facebook tab and try again.");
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
