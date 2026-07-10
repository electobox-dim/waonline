const STORAGE_KEY = "activeChat";

let lastActiveChat = {
  name: "",
  subtitle: ""
};
let observer = null;
let pollerId = null;

function visibleText(element) {
  if (!element) {
    return "";
  }

  return (element.textContent || "").replace(/\s+/g, " ").trim();
}

function isContactInfoText(text) {
  return /^click here for contact info$/i.test(text);
}

function isSubtitleText(text) {
  return (
    isContactInfoText(text) ||
    /^(online|typing|last seen)/i.test(text)
  );
}

function isValidNameText(text, subtitle) {
  if (!text || isSubtitleText(text)) {
    return false;
  }

  if (subtitle && text.includes(subtitle)) {
    return false;
  }

  return true;
}

function titleOrText(element) {
  return element.getAttribute("title")?.trim() || visibleText(element);
}

function uniqueTexts(elements) {
  const seen = new Set();
  const texts = [];

  for (const element of elements) {
    const text = titleOrText(element);

    if (text && !seen.has(text)) {
      seen.add(text);
      texts.push(text);
    }
  }

  return texts;
}

function firstMatchingText(elements, predicate) {
  return uniqueTexts(elements).find(predicate) || "";
}

function hasExtensionRuntime() {
  return typeof chrome !== "undefined" && Boolean(chrome.runtime?.id);
}

function safeStorageSet(values) {
  if (!hasExtensionRuntime()) {
    return;
  }

  try {
    chrome.storage.local.set(values, () => {
      void chrome.runtime.lastError;
    });
  } catch (_error) {
    // Chrome can invalidate an old content-script context after extension reloads.
  }
}

function safeSendMessage(message) {
  if (!hasExtensionRuntime()) {
    return;
  }

  try {
    chrome.runtime.sendMessage(message, () => {
      void chrome.runtime.lastError;
    });
  } catch (_error) {
    // Keep polling even if the background service worker is unavailable.
  }
}

function simulateMouseActivity() {
  const eventOptions = {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: Math.floor(window.innerWidth / 2),
    clientY: Math.floor(window.innerHeight / 2),
    movementX: 1,
    movementY: 1
  };
  const mouseMoveEvent = new MouseEvent("mousemove", eventOptions);
  const targets = [
    window,
    document,
    document.documentElement,
    document.body,
    document.querySelector("#main header"),
    document.querySelector("#main")
  ];

  for (const target of targets) {
    if (target) {
      target.dispatchEvent(mouseMoveEvent);
    }
  }
}

function getChatInfoFromHeader() {
  const main = document.querySelector("#main");
  const header = main?.querySelector("header");

  if (!header) {
    return { name: "", subtitle: "" };
  }

  const subtitle =
    uniqueTexts([...header.querySelectorAll("*")]).find(isContactInfoText) ||
    firstMatchingText(
      [...header.querySelectorAll("span[title], span[dir='auto'], h1, div")],
      isSubtitleText
    ) ||
    "";

  const titleName = firstMatchingText(
    [...header.querySelectorAll("span[title], h1[title]")],
    (text) => isValidNameText(text, subtitle)
  );

  if (titleName) {
    return { name: titleName, subtitle };
  }

  const visibleName = firstMatchingText(
    [
      ...header.querySelectorAll(
        "[data-testid='conversation-info-header-chat-title'], [data-icon='default-user'] + span, h1, span[dir='auto']"
      )
    ],
    (text) => isValidNameText(text, subtitle)
  );

  if (visibleName || subtitle) {
    return { name: visibleName, subtitle };
  }

  return { name: "", subtitle };
}

function publishChatInfo(activeChat) {
  if (
    activeChat.name === lastActiveChat.name &&
    activeChat.subtitle === lastActiveChat.subtitle
  ) {
    return;
  }

  lastActiveChat = activeChat;
  safeStorageSet({
    [STORAGE_KEY]: activeChat,
    lastUpdatedAt: new Date().toISOString()
  });
}

function pingStatusEndpoint(activeChat) {
  if (!activeChat.name) {
    return;
  }

  safeSendMessage({
    type: "PING_CONTACT_STATUS",
    activeChat
  });
}

function detectActiveChatInfo(options = {}) {
  let activeChat;

  try {
    simulateMouseActivity();
    activeChat = getChatInfoFromHeader();
  } catch (_error) {
    return lastActiveChat;
  }

  publishChatInfo(activeChat);

  if (options.pingEndpoint) {
    pingStatusEndpoint(activeChat);
  }

  return activeChat;
}

function schedulePolling() {
  if (pollerId) {
    clearTimeout(pollerId);
  }

  const tick = () => {
    detectActiveChatInfo({ pingEndpoint: true });
    pollerId = setTimeout(tick, 1000);
  };

  tick();
}

function startObserver() {
  if (observer) {
    observer.disconnect();
  }

  observer = new MutationObserver(() => {
    window.requestAnimationFrame(() => {
      detectActiveChatInfo();
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["title", "aria-label", "data-testid"]
  });

  schedulePolling();
}

if (hasExtensionRuntime()) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== "GET_ACTIVE_CHAT") {
      return false;
    }

    detectActiveChatInfo();
    sendResponse(lastActiveChat);
    return false;
  });
}

startObserver();
