const STATUS_PING_URL = "http://localhost:8000/contacts/status-ping";

async function pingContactStatus(activeChat) {
  const contactName = activeChat?.name?.trim() || "";
  const statusMessage = activeChat?.subtitle?.trim() || "";

  if (!contactName) {
    return { ok: false, skipped: true, reason: "missing contact name" };
  }

  const response = await fetch(STATUS_PING_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contact_name: contactName,
      status_message: statusMessage
    })
  });

  return {
    ok: response.ok,
    status: response.status
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "PING_CONTACT_STATUS") {
    return false;
  }

  pingContactStatus(message.activeChat)
    .then(sendResponse)
    .catch((error) => {
      sendResponse({
        ok: false,
        error: error.message
      });
    });

  return true;
});
