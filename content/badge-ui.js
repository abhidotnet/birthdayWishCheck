(function initBadgeUi(global) {
  const DWC = (global.DWC = global.DWC || {});
  const SELECTORS = DWC.SELECTORS;

  const STYLE_ID = "dwc-badge-style";
  const BADGE_ATTR = "data-dwc-badge";
  const RESCAN_PANEL_ID = "dwc-rescan-panel";
  const RESCAN_BUTTON_ID = "dwc-rescan-button";
  const RESCAN_STATUS_ID = "dwc-rescan-status";

  const STATUS_META = {
    already: { icon: "✅", color: "#1f8b4c", background: "#eaf8ef" },
    notYet: { icon: "⬜", color: "#4b5563", background: "#f4f5f7" },
    unknown: { icon: "⚠️", color: "#9a6700", background: "#fff4e5" },
    checking: { icon: "⏳", color: "#1d4ed8", background: "#ecf3ff" }
  };

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      [${BADGE_ATTR}] {
        position: absolute;
        top: 8px;
        right: 8px;
        z-index: 3;
        pointer-events: none;
        font-size: 12px;
        line-height: 1.2;
        padding: 4px 8px;
        border-radius: 999px;
        border: 1px solid transparent;
        font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
      }

      #${RESCAN_PANEL_ID} {
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 2147483646;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 6px;
        font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      }

      #${RESCAN_BUTTON_ID} {
        border: 0;
        border-radius: 999px;
        padding: 10px 14px;
        font-size: 13px;
        font-weight: 600;
        color: #ffffff;
        background: #2563eb;
        box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
        cursor: pointer;
      }

      #${RESCAN_BUTTON_ID}:disabled {
        opacity: 0.65;
        cursor: wait;
      }

      #${RESCAN_STATUS_ID} {
        max-width: 240px;
        padding: 6px 10px;
        border-radius: 8px;
        font-size: 11px;
        line-height: 1.35;
        color: #374151;
        background: rgba(255, 255, 255, 0.96);
        border: 1px solid #e5e7eb;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      }
    `;
    document.head.appendChild(style);
  }

  function getBadge(postElement) {
    return postElement.querySelector(`[${BADGE_ATTR}]`);
  }

  function ensureBadge(postElement) {
    let badge = getBadge(postElement);
    if (badge) return badge;
    if (getComputedStyle(postElement).position === "static") {
      postElement.style.position = "relative";
    }
    badge = document.createElement("div");
    badge.setAttribute(BADGE_ATTR, "true");
    postElement.appendChild(badge);
    return badge;
  }

  function ensureRescanPanel() {
    if (!document.body) return null;
    ensureStyles();
    let panel = document.getElementById(RESCAN_PANEL_ID);
    if (panel) return panel;

    panel = document.createElement("div");
    panel.id = RESCAN_PANEL_ID;

    const status = document.createElement("div");
    status.id = RESCAN_STATUS_ID;
    status.textContent = "Duplicate Wish Checker ready.";

    const button = document.createElement("button");
    button.id = RESCAN_BUTTON_ID;
    button.type = "button";
    button.textContent = "Rescan page";

    panel.appendChild(status);
    panel.appendChild(button);
    document.body.appendChild(panel);
    return panel;
  }

  DWC.badgeUi = {
    clearBadges() {
      const badges = document.querySelectorAll(`[${BADGE_ATTR}]`);
      for (const badge of badges) badge.remove();
    },
    showRescanPanel(onRescan) {
      if (!document.body) {
        document.addEventListener("DOMContentLoaded", () => this.showRescanPanel(onRescan), { once: true });
        return;
      }

      const panel = ensureRescanPanel();
      if (!panel) return;
      panel.style.display = "flex";

      const button = document.getElementById(RESCAN_BUTTON_ID);
      if (button && button.dataset.dwcBound !== "true") {
        button.dataset.dwcBound = "true";
        button.addEventListener("click", () => onRescan());
      }
    },
    hideRescanPanel() {
      const panel = document.getElementById(RESCAN_PANEL_ID);
      if (panel) panel.style.display = "none";
    },
    setRescanStatus(text) {
      ensureRescanPanel();
      const status = document.getElementById(RESCAN_STATUS_ID);
      if (status) status.textContent = text;
    },
    setRescanBusy(isBusy) {
      const button = document.getElementById(RESCAN_BUTTON_ID);
      if (button) {
        button.disabled = Boolean(isBusy);
        button.textContent = isBusy ? "Scanning..." : "Rescan page";
      }
    },
    upsertBadge(postElement, status, extraText) {
      ensureStyles();
      const badge = ensureBadge(postElement);
      const meta = STATUS_META[status] || STATUS_META.unknown;
      const label = SELECTORS.statusLabels[status] || SELECTORS.statusLabels.unknown;

      badge.textContent = `${meta.icon} ${label}`;
      badge.title = extraText || "";
      badge.style.color = meta.color;
      badge.style.backgroundColor = meta.background;
      badge.style.borderColor = meta.color + "33";
    }
  };
})(window);
