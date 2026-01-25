/*
 * IMPORTANT NOTE:
 * ===============
 * This file is kept for DEVELOPMENT REFERENCE ONLY.
 *
 * Figma plugins run in a sandboxed environment and CANNOT load external JavaScript files.
 * The actual code used by the plugin is INLINED in ui.html.
 *
 * If you make changes to this file, you MUST manually copy them into the
 * <script> section of ui.html for them to take effect.
 *
 * Future improvement: Set up a build process to automatically inline this file.
 */

// UI Controller for JSON to Design Converter Plugin

// DOM Elements
const jsonInput = document.getElementById("jsonInput");
const generateBtn = document.getElementById("generateBtn");
const cancelBtn = document.getElementById("cancelBtn");
const clearSelection = document.getElementById("clearSelection");
const messageArea = document.getElementById("messageArea");
const loading = document.getElementById("loading");

/**
 * Display a message to the user
 * @param {string} type - Message type: 'success' or 'error'
 * @param {string} message - Message content to display
 */
function showMessage(type, message) {
  messageArea.className = "message-area " + type;
  messageArea.textContent = message;
}

/**
 * Clear the message area
 */
function clearMessage() {
  messageArea.className = "message-area";
  messageArea.textContent = "";
}

/**
 * Toggle loading state
 * @param {boolean} isLoading - Whether to show loading state
 */
function setLoading(isLoading) {
  loading.classList.toggle("active", isLoading);
  generateBtn.disabled = isLoading;
}

/**
 * Send message to plugin backend
 * @param {object} message - Message object to send
 */
function sendToPlugin(message) {
  parent.postMessage(
    {
      pluginMessage: message,
    },
    "*",
  );
}

// Event Listeners

/**
 * Handle Generate button click
 */
generateBtn.addEventListener("click", () => {
  const json = jsonInput.value.trim();

  if (!json) {
    showMessage("error", "Please enter JSON data");
    return;
  }

  // Basic JSON syntax check
  try {
    JSON.parse(json);
  } catch (e) {
    showMessage("error", "Invalid JSON syntax: " + e.message);
    return;
  }

  clearMessage();
  setLoading(true);

  sendToPlugin({
    type: "generate",
    json: json,
    clearSelection: clearSelection.checked,
  });
});

/**
 * Handle Cancel button click
 */
cancelBtn.addEventListener("click", () => {
  sendToPlugin({
    type: "cancel",
  });
});

/**
 * Handle messages from plugin backend
 */
window.onmessage = (event) => {
  const msg = event.data.pluginMessage;
  setLoading(false);

  if (msg.type === "success") {
    showMessage("success", msg.message);
  } else if (msg.type === "error") {
    showMessage("error", msg.message);
  }
};

/**
 * Allow Tab key in textarea for better JSON editing
 */
jsonInput.addEventListener("keydown", (e) => {
  if (e.key === "Tab") {
    e.preventDefault();
    const start = jsonInput.selectionStart;
    const end = jsonInput.selectionEnd;
    jsonInput.value =
      jsonInput.value.substring(0, start) +
      "  " +
      jsonInput.value.substring(end);
    jsonInput.selectionStart = jsonInput.selectionEnd = start + 2;
  }
});
