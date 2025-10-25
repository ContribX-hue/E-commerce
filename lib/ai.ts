// Centralized AI model helper utilities
// - Reads DEFAULT_AI_MODEL from environment and exposes helper functions
// - Includes a minimal example of how to call Anthropic's completion endpoint from server-side code

export const DEFAULT_AI_MODEL =
  process.env.DEFAULT_AI_MODEL || "claude-sonnet-3.5";

/**
 * Resolve model to use for a given client/tenant.
 * Currently returns the global default. Hook here to implement per-client overrides.
 */
export function getModelForClient(clientId?: string) {
  // TODO: lookup per-client model from DB/config if needed
  return DEFAULT_AI_MODEL;
}

/**
 * Example server-side helper to call Anthropic's API. This is intentionally minimal
 * and does not implement retry/backoff or streaming. Use only from server-side code.
 *
 * Note: set ANTHROPIC_API_KEY in your environment to call Anthropic.
 */
export async function callAnthropic(prompt: string, model = DEFAULT_AI_MODEL) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY not set in environment");

  const url = "https://api.anthropic.com/v1/complete";

  const body = {
    model,
    prompt,
    // Tune other parameters as needed
    max_tokens: 300,
    temperature: 0.7,
  } as const;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  // Anthropic response shape may vary; adjust as needed for your SDK/version
  return data;
}

export default {
  DEFAULT_AI_MODEL,
  getModelForClient,
  callAnthropic,
};
