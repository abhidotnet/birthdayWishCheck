(function initPostDetector(global) {
  const DWC = (global.DWC = global.DWC || {});
  const SELECTORS = DWC.SELECTORS;
  const utils = DWC.utils;

  let generatedId = 0;
  const elementIds = new WeakMap();

  function nextElementId(element) {
    if (!elementIds.has(element)) {
      generatedId += 1;
      elementIds.set(element, "dwc-post-" + generatedId);
    }
    return elementIds.get(element);
  }

  function getPostId(postElement) {
    const ariaLabel = postElement.getAttribute("aria-label");
    const dataPagelet = postElement.getAttribute("data-pagelet");
    if (ariaLabel) return "aria-" + ariaLabel;
    if (dataPagelet) return "pagelet-" + dataPagelet;
    return nextElementId(postElement);
  }

  function collectProfileLinks(postElement) {
    const links = [];
    const seen = new Set();

    for (const link of postElement.querySelectorAll('a[role="link"][href*="facebook.com"]')) {
      const text = utils.normalize(link.textContent);
      if (!text || text.length < 2 || text.length > 80) continue;
      if (utils.isSkippedLabel(text)) continue;
      if (seen.has(text)) continue;
      seen.add(text);
      links.push({ name: text, profileLink: link.href || null });
    }

    return links;
  }

  function hasTimelineArrow(postElement) {
    const text = postElement.innerText || "";
    return text.includes("▶") || text.includes("›") || text.includes("→");
  }

  function extractFriend(postElement) {
    const links = collectProfileLinks(postElement);
    if (links.length === 0) return { name: "", profileLink: null };

    if (links.length >= 2 && hasTimelineArrow(postElement)) {
      return links[1];
    }

    return links[0];
  }

  function extractPostAuthor(postElement) {
    const aria = postElement.getAttribute("aria-label") || "";
    const postByMatch = aria.match(/post by\s+(.+?)(?:\.|$)/i);
    if (postByMatch) return utils.normalize(postByMatch[1]);

    const links = collectProfileLinks(postElement);
    if (links.length >= 1) return links[0].name;
    return "";
  }

  function isInsideCommentRegion(node, postElement) {
    if (node.closest('[aria-label*="Comment by" i]')) return true;
    if (node.closest('[aria-label^="Comment by" i]')) return true;

    for (const selector of SELECTORS.commentRegionHints) {
      const region = postElement.querySelector(selector);
      if (region && region.contains(node) && region !== postElement) return true;
    }

    return false;
  }

  function extractPostBody(postElement) {
    for (const selector of SELECTORS.postBodyHints) {
      const nodes = postElement.querySelectorAll(selector);
      for (const node of nodes) {
        if (isInsideCommentRegion(node, postElement)) continue;
        const text = utils.normalize(node.textContent);
        if (text.length < 3 || text.length > 500) continue;
        if (utils.isBirthdayWish(text)) return text;
      }
    }

    for (const selector of SELECTORS.postBodyHints) {
      const nodes = postElement.querySelectorAll(selector);
      for (const node of nodes) {
        if (isInsideCommentRegion(node, postElement)) continue;
        const text = utils.normalize(node.textContent);
        if (text.length >= 3 && text.length <= 500) return text;
      }
    }

    return "";
  }

  function isLikelyBirthdayPost(postElement) {
    const text = utils.lower(postElement.innerText || "");
    if (!text) return false;
    return SELECTORS.birthdayKeywords.some((keyword) => text.includes(keyword));
  }

  function findCommentRegion(postElement) {
    for (const selector of SELECTORS.commentRegionHints) {
      const region = postElement.querySelector(selector);
      if (region) return region.closest('div[role="article"]') ? postElement : region;
    }
    return postElement;
  }

  DWC.postDetector = {
    detectBirthdayPosts(root) {
      const scope = root || document;
      const posts = [];
      const seen = new Set();

      for (const selector of SELECTORS.postContainers) {
        const candidates = scope.querySelectorAll(selector);
        for (const postElement of candidates) {
          if (seen.has(postElement)) continue;
          seen.add(postElement);
          if (!isLikelyBirthdayPost(postElement)) continue;

          const friend = extractFriend(postElement);
          posts.push({
            id: getPostId(postElement),
            element: postElement,
            friendName: friend.name,
            profileLink: friend.profileLink,
            postAuthor: extractPostAuthor(postElement),
            postBody: extractPostBody(postElement),
            commentRoot: findCommentRegion(postElement)
          });
        }
      }

      return posts;
    }
  };
})(window);
