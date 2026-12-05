import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import app from "../api/[...route].js";

async function withServer(run) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

const board = {
  nodes: [
    { id: "a", type: "sticky", text: "Research user needs", x: 0, y: 0 },
    { id: "b", type: "sticky", text: "Build onboarding flow", x: 200, y: 0 },
  ],
  links: [],
};

test("health endpoint reports available AI mode", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/health`);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).ok, true);
  });
});

test("AI endpoint returns a valid demo result without a provider key", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "plan", board }),
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.source, "demo");
    assert.equal(body.mode, "plan");
    assert.ok(body.result.phases.length > 0);
  });
});

test("AI endpoint rejects malformed boards with JSON error", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "invalid", board: {} }),
    });
    assert.equal(response.status, 400);
    assert.equal(typeof (await response.json()).error, "string");
  });
});

test("completion endpoint safely returns an empty suggestion in demo mode", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/ai/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Prioritize launch risks", neighbors: [] }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).suggestion, "");
  });
});
