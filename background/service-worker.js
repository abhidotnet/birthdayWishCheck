chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["dwcEnabled"], (result) => {
    if (typeof result.dwcEnabled === "undefined") {
      chrome.storage.local.set({ dwcEnabled: true });
    }
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === "DWC_GET_EXTENSION_STATE") {
    chrome.storage.local.get(["dwcEnabled"], (result) => {
      sendResponse({ ok: true, enabled: result.dwcEnabled !== false });
    });
    return true;
  }
});
