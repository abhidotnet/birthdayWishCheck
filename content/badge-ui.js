(function initBadgeUi(global) {
  const DWC = (global.DWC = global.DWC || {});
  const SELECTORS = DWC.SELECTORS;

  const STYLE_ID = "dwc-badge-style";
  const BADGE_ATTR = "data-dwc-badge";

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

  DWC.badgeUi = {
    clearBadges() {
      const badges = document.querySelectorAll(`[${BADGE_ATTR}]`);
      for (const badge of badges) badge.remove();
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
