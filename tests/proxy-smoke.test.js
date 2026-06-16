// tests/proxy-smoke.test.js
const assert = require("assert");

const PROXY_URL = process.env.PROXY_URL || "https://prompt-to-figma-opencode-proxy.chhatbar.workers.dev";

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
