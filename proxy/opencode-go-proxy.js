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
