# Duplicate Wish Checker (Facebook MVP)

Chrome Extension (Manifest V3) that scans Facebook pages for birthday-related posts and flags whether you have already left a birthday-style comment on each detected post.

## What this MVP does

- Detects likely birthday posts from Facebook DOM text and structural hints.
- Infers your current account name from rendered page UI (no login/token handling).
- Treats your own birthday wall posts (timeline posts like `You ▶ Friend` with "Happy Birthday" text) as already wished.
- Scans visible/expanded comments for comments authored by you that match birthday-wish phrases.
- Injects per-post badges:
  - `✅ Already wished`
  - `⬜ Not wished yet`
  - `⚠️ Couldn't verify`
- Watches for newly loaded posts/comments using a `MutationObserver`.
- Provides popup controls for:
  - Enable/disable scanning
  - Manual rescan of current page
  - Basic status counts from latest scan

## Folder structure

```text
duplicate-wish-checker/
├── manifest.json
├── content/
│   ├── content-script.js
│   ├── post-detector.js
│   ├── comment-scanner.js
│   ├── badge-ui.js
│   └── selectors.js
├── popup/
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── background/
│   └── service-worker.js
├── icons/
│   └── icon-placeholder.svg
└── README.md
```

## Load unpacked in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder (`duplicate-wish-checker`).
5. Open Facebook in a logged-in profile and test on birthday-related surfaces.

## Important limitations (Facebook DOM volatility)

Facebook markup changes frequently and uses obfuscated class names. This extension intentionally avoids relying on class selectors as the primary strategy. Even so, future DOM changes may break detection.

When behavior degrades, update the heuristics in:

- `content/selectors.js` (all centralized selectors, labels, and regex patterns)
- `content/post-detector.js` (birthday post detection/extraction strategy)
- `content/comment-scanner.js` (comment parsing, author matching, expansion behavior)

## Privacy and storage

- No Facebook API usage.
- No external backend.
- No automated posting.
- Data persisted in `chrome.storage.local` is limited to extension state (`dwcEnabled`) and scan UI state returned at runtime.
