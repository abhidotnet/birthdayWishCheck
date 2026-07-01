(function initSelectors(global) {
  const DWC = (global.DWC = global.DWC || {});

  DWC.SELECTORS = {
    postContainers: [
      '[role="article"]',
      'article',
      'div[data-pagelet*="FeedUnit"]',
      'div[data-pagelet*="MainFeed"]',
      'div[data-pagelet*="ProfileTimeline"]',
      'div[data-pagelet*="Timeline"]',
      'div[data-pagelet*="Profile"]'
    ],
    commentRegionHints: [
      '[aria-label*="comment" i]',
      '[aria-label*="comments" i]',
      '[id*="comment" i]'
    ],
    commentItems: [
      'ul li[role="article"]',
      'ul[role="list"] > li',
      'ul > li',
      'div[aria-label*="Comment by" i]',
      'div[role="article"][aria-label*="comment" i]',
      '[aria-label^="Comment by" i]'
    ],
    postBodyHints: [
      '[data-ad-comet-preview="message"]',
      'div[data-ad-preview="message"]',
      'div[dir="auto"]',
      'span[dir="auto"]',
      'div:has(img[src*="emoji.php"])',
      'span:has(img[src*="emoji.php"])'
    ],
    facebookEmojiImageSelector: 'img[src*="emoji.php"][alt]',
    birthdayEmojiAlts: ["🎂", "🥳", "🎉", "🎈", "🥂", "💐"],
    postAuthorSkipLabels: [
      "like",
      "comment",
      "share",
      "photo",
      "video",
      "see more",
      "view more"
    ],
    commentAuthor: [
      'h3 a[role="link"]',
      'a[role="link"][href*="/user/"]',
      'a[role="link"][href*="facebook.com/"]'
    ],
    commentText: [
      'div[dir="auto"]',
      'span[dir="auto"]',
      'div[data-ad-comet-preview="message"]'
    ],
    currentUserNameHints: [
      '[aria-label*="Comment as" i]',
      '[aria-label*="Write a comment as" i]',
      '[aria-label*="You are commenting as" i]',
      '[aria-label*="Your profile" i]',
      '[aria-placeholder*="Comment as" i]',
      '[placeholder*="Comment as" i]',
      'div[contenteditable="true"][role="textbox"]'
    ],
    expandCommentTriggers: [
      'button',
      'div[role="button"]',
      'span[role="button"]'
    ],
    birthdayKeywords: [
      "happy birthday",
      "wish",
      "birthday",
      "wishes",
      "send birthday wishes",
      "birthday to"
    ],
    wishRegexes: [
      /\bhappy\s*birthday\b/i,
      /\bhbd\b/i,
      /\bmany\s+many\s+happy\s+returns\b/i,
      /\bbirthday\s+wishes?\b/i,
      /🎂|🥳|🎉|🎈|🥂|💐/
    ],
    expandCommentLabels: [
      "view more comments",
      "see more comments",
      "more comments",
      "view previous comments",
      "show more"
    ],
    expandPostLabels: [
      "see 3 more",
      "see more",
      "see more posts",
      "view more posts"
    ],
    statusLabels: {
      already: "Already wished",
      notYet: "Not wished yet",
      unknown: "Couldn't verify",
      checking: "Checking..."
    }
  };

  DWC.utils = DWC.utils || {};

  DWC.utils.normalize = function normalize(value) {
    return (value || "").replace(/\s+/g, " ").trim();
  };

  DWC.utils.lower = function lower(value) {
    return DWC.utils.normalize(value).toLowerCase();
  };

  DWC.utils.firstName = function firstName(value) {
    return DWC.utils.normalize(value).split(" ")[0].toLowerCase();
  };

  DWC.utils.namesMatch = function namesMatch(candidate, currentUserName) {
    const left = DWC.utils.lower(candidate);
    const right = DWC.utils.lower(currentUserName);
    if (!left || !right) return false;
    if (left === right) return true;
    const leftFirst = DWC.utils.firstName(left);
    return leftFirst && leftFirst === DWC.utils.firstName(right);
  };

  DWC.utils.extractNodeText = function extractNodeText(node) {
    if (!node) return "";
    let text = DWC.utils.normalize(node.textContent || "");
    const emojiParts = [];

    node.querySelectorAll(DWC.SELECTORS.facebookEmojiImageSelector).forEach((img) => {
      const alt = img.getAttribute("alt") || "";
      if (alt) emojiParts.push(alt);
    });

    if (emojiParts.length > 0) {
      text = DWC.utils.normalize(text + " " + emojiParts.join(" "));
    }

    return text;
  };

  DWC.utils.hasBirthdayEmojiImages = function hasBirthdayEmojiImages(node) {
    if (!node) return false;
    return Array.from(node.querySelectorAll(DWC.SELECTORS.facebookEmojiImageSelector)).some((img) => {
      const alt = img.getAttribute("alt") || "";
      return DWC.SELECTORS.birthdayEmojiAlts.includes(alt);
    });
  };

  DWC.utils.isBirthdayWish = function isBirthdayWish(textOrNode) {
    const text =
      typeof textOrNode === "string" ? textOrNode : DWC.utils.extractNodeText(textOrNode);

    if (DWC.SELECTORS.wishRegexes.some((pattern) => pattern.test(text || ""))) {
      return true;
    }

    if (typeof textOrNode !== "string" && DWC.utils.hasBirthdayEmojiImages(textOrNode)) {
      return /\bhappy\s*birthday\b/i.test(text || "") || /\bhbd\b/i.test(text || "");
    }

    return false;
  };

  DWC.utils.isSkippedLabel = function isSkippedLabel(text) {
    const value = DWC.utils.lower(text);
    return DWC.SELECTORS.postAuthorSkipLabels.some((label) => value === label);
  };
})(window);
