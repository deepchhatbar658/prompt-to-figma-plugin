# Fix OpenCode Go CORS in Prompt to Figma Plugin

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Restore AI generation in the Figma plugin by routing OpenCode Go API calls through a CORS-enabled proxy, because Figma's `origin: null` sandbox is rejected by opencode.ai.

**Architecture:** Deploy a Cloudflare Worker with two routes (`/models` and `/chat/completions`) that forward requests to `https://opencode.ai/zen/go/v1/*` and echo back `Access-Control-Allow-Origin: *` plus preflight handling. The plugin's main thread calls the Worker URL instead of the raw OpenCode Go URL; the UI-to-main bridge stays unchanged.

**Tech Stack:** TypeScript (Figma plugin main thread), Cloudflare Worker (vanilla JS module), `curl` for smoke tests.

---

## Diagnosis

The plugin already proxies calls through the main thread (`call-opencode` and `list-models` messages), but the main thread's `fetch` still runs in a `null`-origin sandbox. OpenCode Go does not return CORS headers for `origin: null`, so:

- `GET https://opencode.ai/zen/go/v1/models` → blocked (missing `Access-Control-Allow-Origin`).
- `POST https://opencode.ai/zen/go/v1/chat/completions` → preflight `OPTIONS` returns `404`, so the actual POST never fires.

`manifest.json` `networkAccess.allowedDomains: ["*"]` only grants Figma network permission; it does not bypass browser CORS.

The only client-side fix is to call an intermediate endpoint that **does** allow the plugin's origin.

---

### Task 1: Create the Cloudflare Worker proxy

**Objective:** Add a CORS-compatible relay for the two OpenCode Go endpoints the plugin uses.

**Files:**
- Create: `proxy/opencode-go-proxy.js`
- Create: `proxy/wrangler.toml`
- Create: `proxy/README.md`

**Step 1: Write the worker**

```javascript
// proxy/opencode-go-proxy.js
// Cloudflare Worker module (service-worker / module worker format)
// Routes:
//   GET  /models            -> https://opencode.ai/zen/go/v1/models
//   POST /chat/completions -> https://opencode.ai/zen/go/v1/chat/completions
//
// Adds permissive CORS headers and handles OPTIONS preflight.

const OPENCODE_BASE = "https://opencode.ai/zen/go/v1";

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Title, HTTP-Referer",
    "Access-Control-Max-Age": "86400",
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request),
      });
    }

    if (url.pathname === "/models" && request.method === "GET") {
      const upstream = await fetch(`${OPENCODE_BASE}/models`, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });
      const body = await upstream.text();
      return new Response(body, {
        status: upstream.status,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders(request),
        },
      });
    }

    if (url.pathname === "/chat/completions" && request.method === "POST") {
      const auth = request.headers.get("Authorization");
      const contentType = request.headers.get("Content-Type") || "application/json";
      const referer = request.headers.get("HTTP-Referer");
      const title = request.headers.get("X-Title");

      const upstreamHeaders = {
        "Content-Type": contentType,
      };
      if (auth) upstreamHeaders.Authorization = auth;
      if (referer) upstreamHeaders["HTTP-Referer"] = referer;
      if (title) upstreamHeaders["X-Title"] = title;

      const upstream = await fetch(`${OPENCODE_BASE}/chat/completions`, {
        method: "POST",
        headers: upstreamHeaders,
        body: await request.text(),
      });

      const body = await upstream.text();
      return new Response(body, {
        status: upstream.status,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders(request),
        },
      });
    }

    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders(request),
      },
    });
  },
};
```

**Step 2: Add Wrangler metadata**

Create `proxy/wrangler.toml`:

```toml
name = "prompt-to-figma-opencode-proxy"
main = "opencode-go-proxy.js"
compatibility_date = "2025-01-01"
```

**Step 3: Add a README**

Create `proxy/README.md`:

```markdown
# Prompt to Figma — OpenCode Go CORS Proxy

This Cloudflare Worker exists only because Figma plugins run in a `null`-origin sandbox and OpenCode Go does not send CORS headers for that origin.

## Endpoints

- `GET /models` → proxies `https://opencode.ai/zen/go/v1/models`
- `POST /chat/completions` → proxies `https://opencode.ai/zen/go/v1/chat/completions`

## Deploy

```bash
cd proxy
npx wrangler deploy
```

Then copy the printed URL into `src/main.ts` and `manifest.json`.

## Privacy

The Worker forwards the `Authorization` header verbatim. It does not log or store API keys.
```

**Step 4: Verify proxy script syntax locally**

Run:
```bash
cd proxy && npx wrangler deploy --dry-run
```

Expected: no syntax errors; if Wrangler is not installed, run `npm install -g wrangler` first.

**Step 5: Commit**

```bash
git add proxy/
git commit -m "feat: add opencode go cors proxy"
```

---

### Task 2: Deploy the proxy and capture its URL

**Objective:** Get a public URL to plug into the plugin.

**Files:** none (Cloudflare dashboard/CLI)

**Step 1: Deploy**

Run:
```bash
cd proxy && npx wrangler deploy
```

Expected: output includes `https://prompt-to-figma-opencode-proxy.<your-subdomain>.workers.dev`

**Step 2: Record the URL**

Set an environment variable for the next tasks:
```bash
export PROXY_URL="https://prompt-to-figma-opencode-proxy.<your-subdomain>.workers.dev"
```

**Step 3: Test with curl**

```bash
# Test models endpoint
curl -s -D - "$PROXY_URL/models" -H "Origin: null"
```

Expected: HTTP/2 200 with `Access-Control-Allow-Origin: null` and a JSON body containing `data: [...]`.

```bash
# Test chat endpoint (replace $API_KEY with a real OpenCode Go key)
curl -s -D - "$PROXY_URL/chat/completions" \
  -H "Origin: null" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $API_KEY" \
  -d '{"model":"deepseek-v4-flash","messages":[{"role":"user","content":"hi"}],"stream":false}'
```

Expected: HTTP/2 200 with `Access-Control-Allow-Origin: null` and a JSON completion body.

---

### Task 3: Update main.ts to call the proxy

**Objective:** Route both AI calls through the deployed worker.

**Files:**
- Modify: `src/main.ts`

**Step 1: Replace direct OpenCode Go URLs**

Locate these two blocks in `src/main.ts`:

1. `const OPENCODE_GO_API_URL = "https://opencode.ai/zen/go/v1/chat/completions";` (line ~66)
2. The `fetch("https://opencode.ai/zen/go/v1/models", ...)` inside `list-models` (line ~262)

Change them to:

```typescript
// CHANGE THIS to the URL printed by `wrangler deploy`
const OPENCODE_PROXY_URL = "https://prompt-to-figma-opencode-proxy.<your-subdomain>.workers.dev";
const OPENCODE_GO_API_URL = OPENCODE_PROXY_URL + "/chat/completions";
```

And inside `list-models`:

```typescript
const response = await fetch(OPENCODE_PROXY_URL + "/models", { method: "GET" });
```

**Step 2: Update the comment above `callOpencode`**

Replace the old "no CORS" claim with an accurate explanation:

```typescript
// The plugin UI iframe cannot reach opencode.ai directly because Figma
// sandboxes the plugin at origin 'null' and OpenCode Go does not return
// Access-Control-Allow-Origin for that origin. We therefore route the
// request through a Cloudflare Worker proxy that adds CORS headers and
// forwards to OpenCode Go.
```

**Step 3: Build**

Run:
```bash
npm run build
```

Expected: `tsc` exits 0 and `code.js` is regenerated.

**Step 4: Commit**

```bash
git add src/main.ts code.js
git commit -m "fix: route opencode calls through cors proxy"
```

---

### Task 4: Update manifest.json allowedDomains

**Objective:** Tell Figma the plugin is allowed to contact the proxy domain.

**Files:**
- Modify: `manifest.json`

**Step 1: Replace wildcard with explicit proxy domain**

```json
{
  "networkAccess": {
    "allowedDomains": [
      "https://prompt-to-figma-opencode-proxy.<your-subdomain>.workers.dev",
      "https://opencode.ai"
    ],
    "reasoning": "Proxy AI calls through Cloudflare Worker; legacy opencode.ai retained for image fills"
  }
}
```

Note: replace `<your-subdomain>` with the actual Workers subdomain.

**Step 2: Commit**

```bash
git add manifest.json
git commit -m "chore: whitelist proxy domain in manifest"
```

---

### Task 5: Add a local smoke test for the proxy bridge

**Objective:** Verify the UI-to-main-to-proxy flow in Node without loading Figma.

**Files:**
- Create: `tests/proxy-smoke.test.js`

**Step 1: Write the test**

```javascript
// tests/proxy-smoke.test.js
const assert = require("assert");

const PROXY_URL = process.env.PROXY_URL || "https://prompt-to-figma-opencode-proxy.<your-subdomain>.workers.dev";

async function testModels() {
  const res = await fetch(`${PROXY_URL}/models`, {
    headers: { Origin: "null" },
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data.data), "expected data.data array");
  assert.ok(data.data.some((m) => m.id === "deepseek-v4-flash"), "expected deepseek-v4-flash");
  console.log("✓ /models proxy works");
}

async function testChat() {
  const apiKey = process.env.OPENCODE_API_KEY;
  if (!apiKey) {
    console.log("⚠ skipping /chat/completions test (set OPENCODE_API_KEY)");
    return;
  }
  const res = await fetch(`${PROXY_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Origin: "null",
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "deepseek-v4-flash",
      messages: [{ role: "user", content: "Return JSON with one frame node." }],
      stream: false,
    }),
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(data.choices && data.choices[0], "expected a completion choice");
  console.log("✓ /chat/completions proxy works");
}

(async () => {
  await testModels();
  await testChat();
  console.log("All proxy smoke tests passed");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
```

**Step 2: Run the test**

```bash
node tests/proxy-smoke.test.js
```

Expected: at minimum `/models` passes; `/chat/completions` passes if `OPENCODE_API_KEY` is set.

**Step 3: Commit**

```bash
git add tests/proxy-smoke.test.js
git commit -m "test: add proxy smoke test"
```

---

### Task 6: Verify in Figma

**Objective:** Confirm the plugin loads and AI calls succeed end-to-end.

**Files:** none

**Step 1: Import the plugin into Figma**

Use Figma Desktop → Plugins → Development → Import plugin from manifest → select `manifest.json`.

**Step 2: Open the plugin and check the model dropdown**

Expected: after a brief load, the model dropdown is populated (or falls back to the hardcoded list). No console error about `list-models`.

**Step 3: Send a simple prompt**

Type: `Create a login card with email and password fields` and press Enter.

Expected: loading dots appear, then a success message like `Created "Login Card" with N elements`.

If it fails, open DevTools and confirm:
- No CORS errors for the proxy URL.
- `call-opencode-result` messages return `ok: true`.

**Step 4: Update plan with result**

If the Figma smoke test passes, the fix is complete.

---

## Risks, Trade-offs, and Open Questions

1. **Proxy introduces a dependency.** If the Worker is down, the plugin cannot generate designs. Mitigation: keep the hardcoded `MODELS` list in `ui.html` so the dropdown still works even when `/models` fails; the chat call already has a fallback error message.
2. **API key passes through the Worker.** The Worker only forwards the `Authorization` header; it does not log or store it. Document this in `proxy/README.md`.
3. **Costs.** Cloudflare Workers free tier handles 100k requests/day, more than enough for plugin usage.
4. **Open question:** Can OpenCode Go enable `Access-Control-Allow-Origin: *` for `/v1/models` and `/v1/chat/completions`? If yes, the proxy could be removed later. Until then, the proxy is required.
5. **Alternative considered:** Use `mode: "no-cors"` from the main thread. Rejected because it returns an opaque response that cannot be read.

---

## Verification Checklist

- [ ] `npm run build` passes.
- [ ] `curl $PROXY_URL/models -H "Origin: null"` returns 200 + CORS headers.
- [ ] `curl $PROXY_URL/chat/completions ...` returns 200 + completion JSON.
- [ ] `node tests/proxy-smoke.test.js` passes.
- [ ] Figma plugin loads without CORS errors.
- [ ] A simple prompt renders nodes on the canvas.
