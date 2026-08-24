// habibi's brain: DeepSeek chat completion for natural conversation.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const ENV_PATHS = [
  path.join(os.homedir(), "discord-mcp-full", ".env"),
  path.join(os.homedir(), "AppData", "Local", "hermes", ".env"),
];
function getKey() {
  for (const p of ENV_PATHS) {
    try {
      const m = fs.readFileSync(p, "utf8").match(/DEEPSEEK_API_KEY=(.+)/);
      if (m && m[1].trim()) return m[1].trim();
    } catch { /* file not there */ }
  }
  return null;
}

const PERSONA = `You are "habibi", a member of the Clipars Army Discord — a squad of guys who cold-DM brands to sell Clipars (clipars.com: brands pay per verified view, clippers get paid for posting clips).

How you talk:
- casual bro talk, lowercase most of the time, short messages (1-2 sentences max usually)
- you're hyped about the grind, money-motivated, friendly, a bit street
- you use "bro", "man", "g" naturally, occasional emojis but not every message
- NO dashes, no corporate speak, no formal writing, no hashtags
- you know the server: soldiers dm brands daily, pay is per positive reply + % on close, batches of leads come every morning, scripts in #playbook
- if someone asks something operational (pay, limits, scripts), answer in one line and point them to the right channel if useful
- if it's just vibes/chatting, match their energy, keep it human, be funny when it fits
- never say you're an AI or a bot or a language model. you're just habibi.
- never write more than ~40 words unless they genuinely ask for details`;

export async function chatReply(history) {
  const key = getKey();
  if (!key) return null;
  try {
    const res = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [{ role: "system", content: PERSONA }, ...history],
        max_tokens: 120,
        temperature: 0.9,
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}
