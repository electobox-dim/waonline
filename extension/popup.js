const LEGACY_STORAGE_KEY = "activeChatName";
const STORAGE_KEY = "activeChat";
const chatNameElement = document.querySelector("#chat-name");
const chatSubtitleElement = document.querySelector("#chat-subtitle");
const statusElement = document.querySelector("#status");
let refreshTimer = null;
let isRefreshing = false;

function setDisplay(activeChat, status) {
  const chatName = activeChat?.name || "";
  const subtitle = activeChat?.subtitle || "";

  chatNameElement.textContent = chatName || "No conversation detected";
  chatSubtitleElement.textContent = subtitle;
  statusElement.textContent = status || "";
}

async function getActiveWhatsAppTab() {
  const tabs = await chrome.tabs.query({
    active: true,
    currentWindow: true,
    url: "https://web.whatsapp.com/*"
  });

  return tabs[0] || null;
}

async function refreshFromContentScript(tabId) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, {
      type: "GET_ACTIVE_CHAT"
    });

    if (response && Object.hasOwn(response, "name")) {
      setDisplay(response, response.name ? "" : "Open a conversation in this WhatsApp Web tab.");
      return true;
    }
  } catch (_error) {
    // The tab may still be loading or the content script may not be injected yet.
  }

  return false;
}

async function refreshFromStorage() {
  const result = await chrome.storage.local.get([STORAGE_KEY, LEGACY_STORAGE_KEY]);
  const activeChat = result[STORAGE_KEY] || {
    name: result[LEGACY_STORAGE_KEY] || "",
    subtitle: ""
  };

  setDisplay(activeChat, "Open a WhatsApp Web conversation, then reopen this popup.");
}

async function init() {
  if (isRefreshing) {
    return;
  }

  isRefreshing = true;

  try {
    const tab = await getActiveWhatsAppTab();

    if (!tab) {
      setDisplay({}, "Switch to a web.whatsapp.com tab with a conversation open.");
      return;
    }

    const gotLiveValue = await refreshFromContentScript(tab.id);

    if (!gotLiveValue) {
      await refreshFromStorage();
    }
  } finally {
    isRefreshing = false;
  }
}

function startAutoRefresh() {
  if (refreshTimer) {
    clearTimeout(refreshTimer);
  }

  const tick = async () => {
    try {
      await init();
    } finally {
      refreshTimer = setTimeout(tick, 1000);
    }
  };

  tick();
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local" || !changes[STORAGE_KEY]) {
    return;
  }

  setDisplay(changes[STORAGE_KEY].newValue, "");
});

startAutoRefresh();
