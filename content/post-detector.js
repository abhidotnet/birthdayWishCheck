(function initPostDetector(global) {
  const DWC = (global.DWC = global.DWC || {});
  const SELECTORS = DWC.SELECTORS;
  const utils = DWC.utils;

  const TIMELINE_ARROW_PATTERN = /[▶›→]/;
  const MAX_POST_TEXT_LENGTH = 5000;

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

  function isProfileLink(link) {
    const text = utils.normalize(link.textContent);
    if (!text || text.length < 2 || text.length > 80) return false;
    if (utils.isSkippedLabel(text)) return false;
    return Boolean(link.href && link.href.includes("facebook.com"));
  }

  function collectProfileLinks(root) {
    const links = [];
    const seen = new Set();

    for (const link of root.querySelectorAll('a[role="link"][href*="facebook.com"], a[href*="facebook.com"]')) {
      if (!isProfileLink(link)) continue;
      const text = utils.normalize(link.textContent);
      if (seen.has(text)) continue;
      seen.add(text);
      links.push({ name: text, profileLink: link.href || null, element: link });
    }

    return links;
  }

  function hasTimelineArrow(root) {
    if (TIMELINE_ARROW_PATTERN.test(root.innerText || "")) return true;
    return Boolean(findPostHeaderByTwoLinks(root));
  }

  function isCommentArticle(element) {
    const aria = element.getAttribute("aria-label") || "";
    if (/^comment by/i.test(aria)) return true;
    if (element.closest('[aria-label*="Comment by" i]') && element.getAttribute("role") === "article") {
      return true;
    }
    return false;
  }

  function looksLikePostRoot(element) {
    if (!element || element === document.body) return false;
    const text = element.innerText || "";
    if (!text || text.length > MAX_POST_TEXT_LENGTH) return false;

    if (element.getAttribute("role") === "article") return true;
    if (element.matches("article")) return true;
    if (hasTimelineArrow(element) && collectProfileLinks(element).length >= 2) return true;
    if (element.querySelector('[aria-label*="Like" i], [aria-label*="Comment" i]')) return true;
    if (element.querySelector('div[role="button"], span[role="button"]') && extractPostBody(element)) {
      return true;
    }

    return false;
  }

  function climbToPostRoot(startNode) {
    let current = startNode;
    let best = startNode;

    while (current && current !== document.body) {
      const textLength = (current.innerText || "").length;
      if (textLength > MAX_POST_TEXT_LENGTH) break;

      if (looksLikePostRoot(current)) best = current;
      if (current.getAttribute("role") === "article" || current.matches("article")) {
        best = current;
        break;
      }

      current = current.parentElement;
    }

    return best;
  }

  function isProfilePageHeader(text) {
    return /mutual friends/i.test(text || "") || /followers/i.test(text || "");
  }

  function findPostHeaderByTwoLinks(postElement) {
    let best = null;
    let bestLength = Infinity;

    for (const node of postElement.querySelectorAll("div, span, h2, h3, h4")) {
      const text = node.innerText || "";
      if (text.length > 220 || text.length >= bestLength) continue;
      if (isProfilePageHeader(text)) continue;

      const links = collectProfileLinks(node);
      if (links.length !== 2) continue;

      best = node;
      bestLength = text.length;
    }

    return best;
  }

  function findPostHeaderContainer(postElement) {
    let best = null;
    let bestLength = Infinity;

    for (const node of postElement.querySelectorAll("div, span, h2, h3, h4")) {
      const text = node.innerText || "";
      if (text.length > 250 || text.length >= bestLength) continue;
      if (isProfilePageHeader(text)) continue;

      const links = collectProfileLinks(node);
      if (links.length < 2) continue;
      if (!TIMELINE_ARROW_PATTERN.test(text) && links.length !== 2) continue;

      best = node;
      bestLength = text.length;
    }

    return best || findPostHeaderByTwoLinks(postElement);
  }

  function findTimelineArrowElement(root) {
    for (const node of root.querySelectorAll("span, div, a, h2, h3, h4")) {
      const text = utils.normalize(node.textContent);
      if (text.length > 120) continue;
      if (TIMELINE_ARROW_PATTERN.test(text)) return node;
    }
    return null;
  }

  function splitLinksAroundArrow(root) {
    const links = collectProfileLinks(root);
    const arrowElement = findTimelineArrowElement(root);

    if (arrowElement && links.length >= 2) {
      const before = [];
      const after = [];

      for (const link of links) {
        const position = link.element.compareDocumentPosition(arrowElement);
        if (position & Node.DOCUMENT_POSITION_FOLLOWING) before.push(link);
        if (position & Node.DOCUMENT_POSITION_PRECEDING) after.push(link);
      }

      if (before.length || after.length) {
        return {
          author: before.length ? before[before.length - 1] : links[0],
          recipient: after.length ? after[0] : links[1]
        };
      }
    }

    if (links.length >= 2 && hasTimelineArrow(root)) {
      return { author: links[0], recipient: links[1] };
    }

    return null;
  }

  function extractFriend(postElement, headerContainer) {
    const header = headerContainer || findPostHeaderContainer(postElement);
    const scope = header || postElement;
    const aroundArrow = splitLinksAroundArrow(scope);

    if (aroundArrow && aroundArrow.recipient) return aroundArrow.recipient;

    const links = collectProfileLinks(scope);
    if (links.length === 0) return { name: "", profileLink: null };
    if (links.length >= 2 && hasTimelineArrow(scope)) return links[1];
    return links[0];
  }

  function extractPostAuthor(postElement, headerContainer) {
    const aria = postElement.getAttribute("aria-label") || "";
    const postByMatch = aria.match(/post by\s+(.+?)(?:\.|$)/i);
    if (postByMatch) return utils.normalize(postByMatch[1]);

    const header = headerContainer || findPostHeaderContainer(postElement);
    const scope = header || postElement;
    const aroundArrow = splitLinksAroundArrow(scope);

    if (aroundArrow && aroundArrow.author) return aroundArrow.author.name;

    const links = collectProfileLinks(scope);
    if (links.length >= 1) return links[0].name;
    return "";
  }

  function isInsideCommentRegion(node, postElement) {
    if (node.closest('[aria-label*="Comment by" i]')) return true;
    if (node.closest('[aria-label^="Comment by" i]')) return true;
    if (node.closest('[aria-label*="Comment as" i]')) return true;

    for (const selector of SELECTORS.commentRegionHints) {
      const regions = postElement.querySelectorAll(selector);
      for (const region of regions) {
        if (region.contains(node) && region !== postElement) {
          const label = (region.getAttribute("aria-label") || "").toLowerCase();
          if (label.includes("comment as")) continue;
          return true;
        }
      }
    }

    return false;
  }

  function isLikelyPostMetadata(text) {
    const value = utils.lower(text);
    if (!value) return true;
    if (/^\d+\s*[hmdw]\b/.test(value)) return true;
    if (/^\d+\s+mutual friends/.test(value)) return true;
    if (/^(like|comment|share)$/.test(value)) return true;
    if (TIMELINE_ARROW_PATTERN.test(value) && value.length < 120) return true;
    if (/^[▶›→]$/.test(value)) return true;
    return false;
  }

  function extractPostBody(postElement) {
    const candidates = [];
    const seenNodes = new Set();

    function considerNode(node) {
      if (!node || seenNodes.has(node)) return;
      if (isInsideCommentRegion(node, postElement)) return;
      seenNodes.add(node);

      const text = utils.extractNodeText(node);
      if (text.length < 3 || text.length > 500) return;
      if (isLikelyPostMetadata(text)) return;
      candidates.push({ node, text });
    }

    for (const selector of SELECTORS.postBodyHints) {
      for (const node of postElement.querySelectorAll(selector)) considerNode(node);
    }

    postElement.querySelectorAll(SELECTORS.facebookEmojiImageSelector).forEach((img) => {
      considerNode(img.closest("div, span"));
    });

    for (const node of postElement.querySelectorAll("div, span")) {
      if (node.children.length > 12) continue;
      if (!node.querySelector(SELECTORS.facebookEmojiImageSelector) && !/birthday/i.test(node.textContent || "")) {
        continue;
      }
      considerNode(node);
    }

    for (const candidate of candidates) {
      if (utils.isBirthdayWish(candidate.node) || utils.isBirthdayWish(candidate.text)) {
        return candidate.text;
      }
    }

    return candidates.length ? candidates[0].text : "";
  }

  function isLikelyBirthdayPost(postElement) {
    const body = extractPostBody(postElement);
    if (body && utils.isBirthdayWish(body)) return true;
    if (utils.isBirthdayWish(postElement)) return true;
    if (utils.hasBirthdayEmojiImages(postElement)) {
      const text = utils.lower(postElement.innerText || "");
      if (text.includes("birthday") || text.includes("happy")) return true;
    }
    if (findPostHeaderContainer(postElement) && body) return true;

    const text = utils.lower(postElement.innerText || "");
    if (!text) return false;
    return SELECTORS.birthdayKeywords.some((keyword) => text.includes(keyword));
  }

  function scorePostRoot(postElement) {
    let score = 0;
    const header = findPostHeaderContainer(postElement);

    if (header) score += 8;
    if (findPostHeaderByTwoLinks(postElement)) score += 6;
    if (hasTimelineArrow(postElement)) score += 4;

    const body = extractPostBody(postElement);
    if (body && utils.isBirthdayWish(body)) score += 10;
    if (isCommentArticle(postElement)) score -= 20;

    const textLength = (postElement.innerText || "").length;
    if (textLength > 3500) score -= 6;
    else if (textLength > 1800) score -= 3;
    else if (textLength < 1200) score += 2;

    return score;
  }

  function findCommentRegion(postElement) {
    for (const selector of SELECTORS.commentRegionHints) {
      const region = postElement.querySelector(selector);
      if (!region) continue;
      const label = (region.getAttribute("aria-label") || "").toLowerCase();
      if (label.includes("comment as")) continue;
      return region.closest('[role="article"], article') ? postElement : region;
    }
    return postElement;
  }

  function discoverFromContainers(scope) {
    const raw = [];
    const seen = new Set();

    for (const selector of SELECTORS.postContainers) {
      for (const node of scope.querySelectorAll(selector)) {
        if (seen.has(node)) continue;
        seen.add(node);
        raw.push(node);
      }
    }

    return raw;
  }

  function findMinimalPostHeadersIn(root) {
    const headers = [];

    for (const node of root.querySelectorAll("div, span, h2, h3, h4")) {
      const text = node.innerText || "";
      if (text.length > 220 || isProfilePageHeader(text)) continue;
      if (collectProfileLinks(node).length !== 2) continue;

      const hasNestedHeader = Array.from(node.querySelectorAll("div, span")).some((child) => {
        if (child === node) return false;
        const childText = child.innerText || "";
        return childText.length <= 220 && collectProfileLinks(child).length === 2;
      });
      if (hasNestedHeader) continue;

      headers.push(node);
    }

    return headers;
  }

  function climbToSinglePostRoot(headerNode) {
    let current = headerNode;

    while (current.parentElement && current.parentElement !== document.body) {
      const parent = current.parentElement;
      const headersInParent = findMinimalPostHeadersIn(parent);

      if (headersInParent.length > 1) return current;
      if ((parent.innerText || "").length > 1800) return current;

      current = parent;

      if (parent.getAttribute("role") === "article" || parent.matches("article")) {
        return parent;
      }
    }

    return current;
  }

  function discoverFromTimelineHeaders(scope) {
    const roots = [];
    const seen = new Set();
    const headers = findMinimalPostHeadersIn(scope.body || scope);

    for (const headerNode of headers) {
      const root = climbToSinglePostRoot(headerNode);
      if (!root || seen.has(root)) continue;
      seen.add(root);
      roots.push(root);
    }

    return roots;
  }

  function discoverFromBirthdayContent(scope) {
    const roots = [];
    const seen = new Set();

    scope.querySelectorAll(SELECTORS.facebookEmojiImageSelector).forEach((img) => {
      const alt = img.getAttribute("alt") || "";
      if (!SELECTORS.birthdayEmojiAlts.includes(alt)) return;

      const root = climbToPostRoot(img.closest("div, span") || img);
      if (!root || seen.has(root)) return;
      seen.add(root);
      roots.push(root);
    });

    const textNodes = [];
    const walker = document.createTreeWalker(scope.body || scope, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (/\b(happy\s+birthday|wish you happy birthday)\b/i.test(node.textContent || "")) {
        textNodes.push(node);
      }
    }

    for (const textNode of textNodes) {
      let root = climbToPostRoot(textNode.parentElement);
      const header = findPostHeaderContainer(root);
      if (header) root = climbToSinglePostRoot(header);
      if (!root || seen.has(root)) continue;
      seen.add(root);
      roots.push(root);
    }

    return roots;
  }

  function getPostFingerprint(candidate) {
    const header = findPostHeaderContainer(candidate);
    const author = extractPostAuthor(candidate, header);
    const body = extractPostBody(candidate);
    return `${author}::${body}`;
  }

  function dedupeByPostBody(candidates) {
    const byFingerprint = new Map();

    for (const candidate of candidates) {
      const fingerprint = getPostFingerprint(candidate);
      const existing = byFingerprint.get(fingerprint);
      if (!existing || scorePostRoot(candidate) > scorePostRoot(existing)) {
        byFingerprint.set(fingerprint, candidate);
      }
    }

    return Array.from(byFingerprint.values());
  }

  function dedupePostCandidates(candidates) {
    const birthdayPosts = candidates.filter((node) => isLikelyBirthdayPost(node) && !isCommentArticle(node));
    if (birthdayPosts.length === 0) return [];

    const filtered = birthdayPosts.filter((candidate) => {
      const related = birthdayPosts.filter(
        (other) => other !== candidate && (other.contains(candidate) || candidate.contains(other))
      );
      if (related.length === 0) return true;

      const candidateScore = scorePostRoot(candidate);
      return !related.some((other) => scorePostRoot(other) > candidateScore);
    });

    const survivors = filtered.length > 0 ? filtered : birthdayPosts;
    return dedupeByPostBody(survivors);
  }

  function collectPostCandidates(scope) {
    const merged = [];
    const seen = new Set();

    for (const root of [
      ...discoverFromContainers(scope),
      ...discoverFromTimelineHeaders(scope),
      ...discoverFromBirthdayContent(scope)
    ]) {
      if (seen.has(root)) continue;
      seen.add(root);
      merged.push(root);
    }

    return dedupePostCandidates(merged);
  }

  DWC.postDetector = {
    findPostHeaderContainer,
    findPostHeaderByTwoLinks,
    collectProfileLinks,
    extractPostBody,
    detectBirthdayPosts(root) {
      const scope = root || document;
      const posts = [];
      const seen = new Set();

      for (const postElement of collectPostCandidates(scope)) {
        if (seen.has(postElement)) continue;
        seen.add(postElement);

        const headerContainer = findPostHeaderContainer(postElement);
        const friend = extractFriend(postElement, headerContainer);
        const postAuthor = extractPostAuthor(postElement, headerContainer);
        const postBody = extractPostBody(postElement);

        posts.push({
          id: getPostId(postElement),
          element: postElement,
          headerContainer,
          friendName: friend.name,
          profileLink: friend.profileLink,
          postAuthor,
          postBody,
          isTimelinePost: Boolean(headerContainer) || hasTimelineArrow(postElement),
          commentRoot: findCommentRegion(postElement)
        });
      }

      return posts;
    }
  };
})(window);
