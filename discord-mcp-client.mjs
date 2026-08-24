#!/usr/bin/env node
// Minimal MCP stdio client driver for discord-mcp-full.
// Usage: node discord-mcp-client.mjs "toolName" '{"arg":"val"}' ["tool2" '{"...}'] ...
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

const REPO = process.env.REPO || process.cwd();
let calls = [];
const fileIdx = process.argv.indexOf("--file");
if (fileIdx !== -1) {
  const fs = await import("node:fs");
  calls = JSON.parse(fs.readFileSync(process.argv[fileIdx + 1], "utf8")).map((c) => ({
    name: c.tool,
    arguments: c.args || {},
  }));
} else {
  const pairs = process.argv.slice(2);
  if (pairs.length === 0 || pairs.length % 2 !== 0) {
    console.error("Usage: node discord-mcp-client.mjs <tool> '<json args>' [...] | --file calls.json");
    process.exit(2);
  }
  for (let i = 0; i < pairs.length; i += 2) {
    let args = {};
    try {
      args = JSON.parse(pairs[i + 1] || "{}");
    } catch {
      console.error(`Bad JSON for tool "${pairs[i]}": ${pairs[i + 1]}`);
      process.exit(2);
    }
    calls.push({ name: pairs[i], arguments: args });
  }
}

const child = spawn("node", ["build/index.js"], {
  cwd: REPO,
  env: { ...process.env },
  stdio: ["pipe", "pipe", "inherit"],
});

const rl = createInterface({ input: child.stdout });
const pending = new Map();
let nextId = 1;

function send(obj) {
  child.stdin.write(JSON.stringify(obj) + "\n");
}

function request(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    send({ jsonrpc: "2.0", id, method, params });
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`Timeout waiting for ${method} (id ${id})`));
      }
    }, 45000);
  });
}

rl.on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  }
});

(async () => {
  try {
    const init = await request("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "hermes-driver", version: "1.0.0" },
    });
    send({ jsonrpc: "2.0", method: "notifications/initialized" });

    const results = [];
    for (const call of calls) {
      try {
        const res = await request("tools/call", call);
        const text = (res.content || [])
          .filter((c) => c.type === "text")
          .map((c) => c.text)
          .join("\n");
        results.push(`\n===== ${call.name} =====\n${text || "(no text content)"}${res.isError ? "\n[isError: true]" : ""}`);
      } catch (e) {
        results.push(`\n===== ${call.name} =====\nERROR: ${e.message}`);
      }
    }
    console.log(results.join("\n"));
  } catch (e) {
    console.error("FATAL:", e.message);
    process.exitCode = 1;
  } finally {
    child.kill();
    process.exit(process.exitCode || 0);
  }
})();
