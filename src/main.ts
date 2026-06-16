// Main plugin logic

figma.showUI(__html__, { width: 420, height: 640 });

// Message types from UI
interface PluginMessage {
  type: string;
  json?: Types.JSONInput;
  clearSelection?: boolean;
  // clientStorage bridge fields
  requestId?: string;
  key?: string;
  value?: string;
  // call-opencode bridge fields (UI -> main thread to invoke the AI)
  apiKey?: string;
  model?: string;
  messages?: { role: string; content: string }[];
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
}

// Persistent storage for the API key.
// figma.clientStorage is the only Figma-supported way to persist data
// across plugin sessions from the UI iframe. window.localStorage is NOT
// reliable inside the plugin iframe (sandboxed origin, often ephemeral).
const CLIENT_STORAGE_KEY = "opencode_go_api_key";
const MODEL_STORAGE_KEY = "opencode_go_model";

async function handleStorageGet(key: string): Promise<string | undefined> {
  try {
    return await figma.clientStorage.getAsync(key);
  } catch (e) {
    console.error("[PromptToFigma] clientStorage.getAsync failed:", e);
    return undefined;
  }
}

async function handleStorageSet(key: string, value: string): Promise<void> {
  try {
    await figma.clientStorage.setAsync(key, value);
  } catch (e) {
    console.error("[PromptToFigma] clientStorage.setAsync failed:", e);
    throw e;
  }
}

async function handleStorageDelete(key: string): Promise<void> {
  try {
    await figma.clientStorage.deleteAsync(key);
  } catch (e) {
    console.error("[PromptToFigma] clientStorage.deleteAsync failed:", e);
  }
}

// ============================================
// OpenCode Go API caller (via Cloudflare Worker)
// ============================================
// The plugin UI iframe cannot reach opencode.ai directly because the
// browser enforces CORS preflight on cross-origin fetch, and OpenCode's
// gateway does not return Access-Control-Allow-Origin headers. We use
// a Cloudflare Worker proxy deployed at OPENCODE_PROXY_URL that adds
// the appropriate CORS headers and forwards requests to OpenCode.
// The main thread is no longer the primary escape — the proxy handles
// CORS so the UI could eventually call it directly if desired.
const OPENCODE_PROXY_URL = "https://prompt-to-figma-opencode-proxy.chhatbar.workers.dev";
const OPENCODE_GO_API_URL = OPENCODE_PROXY_URL + "/chat/completions";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface CallOpencodeArgs {
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

async function callOpencode(
  args: CallOpencodeArgs,
): Promise<{ content: string; truncated: boolean; raw: any }> {
  const body = {
    model: args.model,
    messages: [{ role: "system", content: args.systemPrompt }, ...args.messages],
    stream: false,
    ...(args.temperature !== undefined ? { temperature: args.temperature } : {}),
    ...(args.maxTokens !== undefined ? { max_tokens: args.maxTokens } : {}),
  };

  // Figma sandbox fetch: signature (url, init?) -> Promise<FetchResponse>
  const response = await fetch(OPENCODE_GO_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + args.apiKey,
      // Identify the plugin as the source of the request. Many LLM
      // gateways (OpenRouter, OpenCode, etc.) honor these for
      // attribution, abuse tracking, and per-app rate limits. The
      // value is the plugin name as it would appear in a web URL.
      "HTTP-Referer": "https://prompt-to-figma.plugin",
      "X-Title": "Prompt to Figma",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const rawText = await response.text();
    let parsed: any = rawText;
    try {
      parsed = JSON.parse(rawText);
    } catch (_) {
      // keep as text
    }
    const serverMsg =
      (parsed && parsed.error && (parsed.error.message || parsed.error)) ||
      parsed.message ||
      (typeof parsed === "string" ? parsed : "") ||
      "HTTP " + response.status;
    throw new Error("API " + response.status + ": " + serverMsg);
  }

  const data = await response.json();
  const content =
    data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : "";
  const truncated =
    data.choices &&
    data.choices[0] &&
    data.choices[0].finish_reason === "length";
  return { content: String(content || ""), truncated: !!truncated, raw: data };
}

figma.ui.onmessage = async (msg: PluginMessage) => {
  // -----------------------------------------------------------------
  // clientStorage bridge — UI asks main thread to read/write the key
  // because localStorage in the Figma plugin iframe is not persistent.
  // -----------------------------------------------------------------
  if (msg.type === "get-api-key") {
    const value = await handleStorageGet(CLIENT_STORAGE_KEY);
    figma.ui.postMessage({
      type: "get-api-key-result",
      requestId: msg.requestId,
      value: value || "",
    });
    return;
  }

  if (msg.type === "set-api-key") {
    try {
      await handleStorageSet(CLIENT_STORAGE_KEY, String(msg.value || ""));
      figma.ui.postMessage({
        type: "set-api-key-result",
        requestId: msg.requestId,
        ok: true,
      });
    } catch (e) {
      figma.ui.postMessage({
        type: "set-api-key-result",
        requestId: msg.requestId,
        ok: false,
        error: e instanceof Error ? e.message : "Unknown storage error",
      });
    }
    return;
  }

  if (msg.type === "delete-api-key") {
    await handleStorageDelete(CLIENT_STORAGE_KEY);
    figma.ui.postMessage({
      type: "delete-api-key-result",
      requestId: msg.requestId,
      ok: true,
    });
    return;
  }

  if (msg.type === "get-model") {
    const value = await handleStorageGet(MODEL_STORAGE_KEY);
    figma.ui.postMessage({
      type: "get-model-result",
      requestId: msg.requestId,
      value: value || "",
    });
    return;
  }

  if (msg.type === "set-model") {
    try {
      await handleStorageSet(MODEL_STORAGE_KEY, String(msg.value || ""));
      figma.ui.postMessage({
        type: "set-model-result",
        requestId: msg.requestId,
        ok: true,
      });
    } catch (e) {
      figma.ui.postMessage({
        type: "set-model-result",
        requestId: msg.requestId,
        ok: false,
        error: e instanceof Error ? e.message : "Unknown storage error",
      });
    }
    return;
  }

  // -----------------------------------------------------------------
  // OpenCode Go API proxy — UI sends the prompt, main thread fetches
  // the AI response (no CORS in the main thread sandbox).
  // -----------------------------------------------------------------
  if (msg.type === "call-opencode") {
    const requestId = msg.requestId || "no-id";
    try {
      if (!msg.apiKey) {
        throw new Error("API key is empty");
      }
      const result = await callOpencode({
        apiKey: String(msg.apiKey),
        model: String(msg.model || "deepseek-v4-flash"),
        systemPrompt: String(msg.systemPrompt || ""),
        messages: (msg.messages || []).map(function (m): ChatMessage {
          const r = String(m.role || "user");
          const role: ChatMessage["role"] =
            r === "assistant" || r === "system" ? r : "user";
          return { role: role, content: String(m.content || "") };
        }),
        temperature: msg.temperature,
        maxTokens: msg.maxTokens,
      });
      figma.ui.postMessage({
        type: "call-opencode-result",
        requestId: requestId,
        ok: true,
        content: result.content,
        truncated: result.truncated,
      });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "Unknown API error";
      console.error("[PromptToFigma] call-opencode failed:", errMsg);
      figma.ui.postMessage({
        type: "call-opencode-result",
        requestId: requestId,
        ok: false,
        error: errMsg,
      });
    }
    return;
  }

  // -----------------------------------------------------------------
  // List models — fetches the live catalog from /v1/models (no auth
  // required). Used by the UI to populate the model dropdown so we
  // don't have to hardcode the list.
  // -----------------------------------------------------------------
  if (msg.type === "list-models") {
    const requestId = msg.requestId || "no-id";
    try {
      const response = await fetch(
        OPENCODE_PROXY_URL + "/models",
        { method: "GET" },
      );
      if (!response.ok) {
        throw new Error("GET /v1/models failed: HTTP " + response.status);
      }
      const data = await response.json();
      const ids: string[] = [];
      if (data && Array.isArray(data.data)) {
        for (const m of data.data) {
          if (m && typeof m.id === "string") ids.push(m.id);
        }
      }
      figma.ui.postMessage({
        type: "list-models-result",
        requestId: requestId,
        ok: true,
        ids: ids,
      });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "Failed to list models";
      console.error("[PromptToFigma] list-models failed:", errMsg);
      figma.ui.postMessage({
        type: "list-models-result",
        requestId: requestId,
        ok: false,
        error: errMsg,
      });
    }
    return;
  }

  // Handle AI-generated design rendering
  if (msg.type === "render-design") {
    try {
      const designJson = msg.json as Types.JSONInput;

      // Validate the JSON
      const validation = Validators.validateJSON(designJson);
      if (!validation.valid) {
        figma.ui.postMessage({
          type: "render-error",
          message:
            "Validation errors: " + validation.errors.slice(0, 3).join(", "),
        });
        return;
      }

      // Build the design
      const result = await Builders.buildHierarchy(designJson);
      figma.currentPage.selection = result.rootNodes as SceneNode[];
      figma.viewport.scrollAndZoomIntoView(result.rootNodes);

      // Get the root node name for the response
      const rootName =
        (designJson.nodes[0] && designJson.nodes[0].name) || "Design";

      figma.ui.postMessage({
        type: "render-success",
        designName: rootName,
        nodeCount: result.count,
      });
    } catch (error) {
      figma.ui.postMessage({
        type: "render-error",
        message:
          error instanceof Error ? error.message : "Unknown error occurred",
      });
    }
  }

  // Handle clear context
  if (msg.type === "clear-context") {
    console.log("Context cleared");
  }

  // Legacy: Handle direct JSON generation (for testing/backward compatibility)
  if (msg.type === "generate") {
    try {
      let input: Types.JSONInput;
      try {
        input = JSON.parse((msg.json as unknown as string) || "");
      } catch (e) {
        figma.ui.postMessage({
          type: "error",
          message: "Invalid JSON format. Please check your input.",
        });
        return;
      }

      const validation = Validators.validateJSON(input);
      if (!validation.valid) {
        figma.ui.postMessage({
          type: "error",
          message: "Validation errors:\n• " + validation.errors.join("\n• "),
        });
        return;
      }

      if (msg.clearSelection) {
        figma.currentPage.selection = [];
      }

      const result = await Builders.buildHierarchy(input);

      figma.currentPage.selection = result.rootNodes as SceneNode[];
      figma.viewport.scrollAndZoomIntoView(result.rootNodes);

      figma.ui.postMessage({
        type: "success",
        message: `Successfully created ${result.count} node${
          result.count !== 1 ? "s" : ""
        }!`,
      });
    } catch (error) {
      figma.ui.postMessage({
        type: "error",
        message: `Error: ${
          error instanceof Error ? error.message : "Unknown error occurred"
        }`,
      });
    }
  }

  if (msg.type === "cancel") {
    figma.closePlugin();
  }
};
