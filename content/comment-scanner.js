(function initCommentScanner(global) {
  const DWC = (global.DWC = global.DWC || {});
  const SELECTORS = DWC.SELECTORS;
  const utils = DWC.utils;
  const postDetector = DWC.postDetector;

  function parseNameFromAriaLabel(label) {
    if (!label) return "";
    const match =
      label.match(/comment as\s+(.+)$/i) ||
      label.match(/write a comment as\s+(.+)$/i) ||
      label.match(/you are commenting as\s+(.+)$/i);
    return match ? utils.normalize(match[1]) : "";
  }

  function parseAuthorFromCommentAria(label) {
    if (!label) return "";
    const match = label.match(/comment by\s+(.+?)(?:\.|$)/i);
    return match ? utils.normalize(match[1]) : "";
  }

  function extractCurrentUserName() {
    for (const node of document.querySelectorAll('[aria-label*="Comment as" i]')) {
      const fromAria = parseNameFromAriaLabel(node.getAttribute("aria-label") || "");
      if (fromAria) return fromAria;
    }

    for (const selector of SELECTORS.currentUserNameHints) {
      const nodes = document.querySelectorAll(selector);
      for (const node of nodes) {
        const aria = node.getAttribute("aria-label") || "";
        const fromAria = parseNameFromAriaLabel(aria);
        if (fromAria) return fromAria;

        const placeholder = node.getAttribute("aria-placeholder") || node.getAttribute("placeholder") || "";
        const placeholderMatch = placeholder.match(/comment as\s+(.+)$/i);
        if (placeholderMatch) return utils.normalize(placeholderMatch[1]);

        const labelledBy = node.getAttribute("aria-labelledby");
        if (labelledBy) {
          const labelNode = document.getElementById(labelledBy);
          const labelText = labelNode ? labelNode.textContent : "";
          const labelMatch = labelText.match(/comment as\s+(.+)$/i);
          if (labelMatch) return utils.normalize(labelMatch[1]);
        }
      }
    }

    for (const node of document.querySelectorAll('[aria-placeholder*="Comment as" i], [placeholder*="Comment as" i]')) {
      const placeholder = node.getAttribute("aria-placeholder") || node.getAttribute("placeholder") || "";
      const match = placeholder.match(/comment as\s+(.+)$/i);
      if (match) return utils.normalize(match[1]);
    }

    return "";
  }

  async function expandCollapsedComments(commentRoot) {
    let expandedCount = 0;
    for (const triggerSelector of SELECTORS.expandCommentTriggers) {
      const triggers = commentRoot.querySelectorAll(triggerSelector);
      for (const trigger of triggers) {
        const triggerText = utils.lower(trigger.textContent);
        if (!triggerText) continue;
        const shouldExpand = SELECTORS.expandCommentLabels.some((label) => triggerText.includes(label));
        if (!shouldExpand) continue;

        try {
          trigger.click();
          expandedCount += 1;
        } catch (error) {
          // Keep scanning even when Facebook blocks synthetic click in some states.
        }
      }
    }

    if (expandedCount > 0) {
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    return expandedCount;
  }

  function isLikelyCommentNode(node, postElement) {
    if (!node || node === postElement) return false;
    if (!postElement.contains(node)) return false;

    const text = utils.normalize(node.textContent);
    if (!text || text.length > 800) return false;

    const aria = node.getAttribute("aria-label") || "";
    if (/comment by/i.test(aria)) return true;

    const hasAuthor = Boolean(node.querySelector('a[role="link"][href*="facebook.com"], a[href*="facebook.com"]'));
    const hasBody = Boolean(node.querySelector('[dir="auto"], span, div'));
    return hasAuthor && hasBody;
  }

  function collectCommentNodes(commentRoot, postElement) {
    const items = [];
    const seen = new Set();

    function add(node) {
      if (!node || seen.has(node)) return;
      if (!isLikelyCommentNode(node, postElement)) return;
      seen.add(node);
      items.push(node);
    }

    for (const selector of SELECTORS.commentItems) {
      for (const node of commentRoot.querySelectorAll(selector)) add(node);
    }

    commentRoot.querySelectorAll('[aria-label*="Comment by" i]').forEach(add);

    return items;
  }

  function extractCommentAuthor(commentNode) {
    const aria = commentNode.getAttribute("aria-label") || "";
    const fromAria = parseAuthorFromCommentAria(aria);
    if (fromAria) return fromAria;

    for (const selector of SELECTORS.commentAuthor) {
      const authorNode = commentNode.querySelector(selector);
      if (authorNode) {
        const value = utils.normalize(authorNode.textContent);
        if (value && !utils.isSkippedLabel(value)) return value;
      }
    }
    return "";
  }

  function extractCommentText(commentNode) {
    for (const selector of SELECTORS.commentText) {
      const textNode = commentNode.querySelector(selector);
      if (textNode) {
        const value = utils.extractNodeText(textNode);
        if (value) return value;
      }
    }
    return utils.extractNodeText(commentNode);
  }

  function hasCommentSectionIndicators(commentRoot) {
    const text = utils.lower(commentRoot.innerText || "");
    return /\d+\s+comments?/.test(text) || SELECTORS.expandCommentLabels.some((label) => text.includes(label));
  }

  function debugContext(post, currentUserName) {
    return `author="${post.postAuthor || "?"}", body="${(post.postBody || "").slice(0, 40)}", you="${currentUserName || "?"}"`;
  }

  function resolvePostHeader(post) {
    if (!postDetector) return null;
    return (
      post.headerContainer ||
      postDetector.findPostHeaderByTwoLinks(post.element) ||
      postDetector.findPostHeaderContainer(post.element)
    );
  }

  function hasWishContent(post, wishBody) {
    if (wishBody && utils.isBirthdayWish(wishBody)) return true;
    return utils.isBirthdayWish(post.element);
  }

  function checkWallPostWish(post, currentUserName) {
    if (!postDetector) return null;

    const wishBody = post.postBody || postDetector.extractPostBody(post.element);
    const header = resolvePostHeader(post);

    if (header) {
      const links = postDetector.collectProfileLinks(header);
      if (links.length >= 2 && utils.namesMatch(links[0].name, currentUserName) && hasWishContent(post, wishBody)) {
        return {
          status: "already",
          reason: "Found your timeline birthday post.",
          commentText: wishBody
        };
      }
    }

    const author = post.postAuthor || "";
    if (author && utils.namesMatch(author, currentUserName) && hasWishContent(post, wishBody)) {
      return {
        status: "already",
        reason: "Found your birthday wall post.",
        commentText: wishBody
      };
    }

    const links = postDetector.collectProfileLinks(post.element);
    const userLink = links.find((link) => utils.namesMatch(link.name, currentUserName));
    if (userLink && hasWishContent(post, wishBody)) {
      return {
        status: "already",
        reason: "Found your birthday wish on this timeline.",
        commentText: wishBody
      };
    }

    return null;
  }

  DWC.commentScanner = {
    getCurrentUserName: extractCurrentUserName,
    async scanPost(post, currentUserName) {
      if (!post || !post.element) {
        return { status: "unknown", reason: "Missing post element." };
      }
      if (!currentUserName) {
        return { status: "unknown", reason: "Unable to determine your Facebook name from page DOM." };
      }

      const wallPostResult = checkWallPostWish(post, currentUserName);
      if (wallPostResult) return wallPostResult;

      const commentRoot = post.commentRoot || post.element;
      const expandedCount = await expandCollapsedComments(commentRoot);
      const comments = collectCommentNodes(commentRoot, post.element);

      if (comments.length === 0) {
        if (hasCommentSectionIndicators(commentRoot)) {
          return {
            status: "unknown",
            reason: `Comments present but unreadable. ${debugContext(post, currentUserName)}`
          };
        }
        return {
          status: "notYet",
          reason: `No wish found. ${debugContext(post, currentUserName)}`
        };
      }

      for (const comment of comments) {
        const author = extractCommentAuthor(comment);
        if (!utils.namesMatch(author, currentUserName)) continue;

        const text = extractCommentText(comment);
        if (utils.isBirthdayWish(text)) {
          return { status: "already", reason: "Found your birthday wish in comments.", commentText: text };
        }
      }

      return {
        status: "notYet",
        reason: `No matching wish from you. ${debugContext(post, currentUserName)}`
      };
    }
  };
})(window);
