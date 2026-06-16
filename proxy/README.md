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
