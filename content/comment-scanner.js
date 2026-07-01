(function initCommentScanner(global) {
  const DWC = (global.DWC = global.DWC || {});
  const SELECTORS = DWC.SELECTORS;
  const utils = DWC.utils;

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
    for (const selector of SELECTORS.currentUserNameHints) {
      const nodes = document.querySelectorAll(selector);
      for (const node of nodes) {
        const aria = node.getAttribute("aria-label") || "";
        const fromAria = parseNameFromAriaLabel(aria);
        if (fromAria) return fromAria;

        const text = utils.normalize(node.textContent);
        if (text && text.length > 2 && text.length < 80 && !/comment/i.test(text)) {
          return text;
        }
      }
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

    const hasAuthor = Boolean(node.querySelector('a[role="link"][href*="facebook.com"]'));
    const hasBody = Boolean(node.querySelector('[dir="auto"]'));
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
      const nodes = commentRoot.querySelectorAll(selector);
      for (const node of nodes) add(node);
    }

    commentRoot.querySelectorAll('[aria-label*="Comment by" i]').forEach(add);

    commentRoot.querySelectorAll('[role="article"]').forEach((node) => {
      if (node !== postElement) add(node);
    });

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
        const value = utils.normalize(textNode.textContent);
        if (value) return value;
      }
    }
    return utils.normalize(commentNode.textContent);
  }

  function hasCommentSectionIndicators(commentRoot) {
    const text = utils.lower(commentRoot.innerText || "");
    return /\d+\s+comments?/.test(text) || SELECTORS.expandCommentLabels.some((label) => text.includes(label));
  }

  function checkWallPostWish(post, currentUserName) {
    const author = post.postAuthor || "";
    const body = post.postBody || "";

    if (!author || !body) return null;
    if (!utils.namesMatch(author, currentUserName)) return null;
    if (!utils.isBirthdayWish(body)) return null;

    return {
      status: "already",
      reason: "Found your birthday wall post.",
      commentText: body
    };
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
            reason: expandedCount > 0
              ? "Comments appear present but could not be read."
              : "Comments appear present but are not expanded."
          };
        }
        return {
          status: "notYet",
          reason: "No wall-post wish or visible comments from you found."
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

      return { status: "notYet", reason: "No birthday-style wish from your account found." };
    }
  };
})(window);
