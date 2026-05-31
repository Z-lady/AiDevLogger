import { appendEvent, writeErrorLog } from "../storage/index.js";
import type { SupportedModel } from "../types/models.js";
import { normalizeHookEvent } from "./normalize.js";

async function readStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";

    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", reject);
  });
}

export async function runHookCollector(
  provider: SupportedModel,
): Promise<void> {
  const rawText = await readStdin();
  const cwd = process.cwd();

  try {
    if (!rawText.trim()) return;

    const raw = JSON.parse(rawText) as unknown;
    const event = normalizeHookEvent(provider, raw);
    if (!event) return;

    await appendEvent(event);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await writeErrorLog(cwd, `[hook:${provider}] ${message}`).catch(() => {});
    process.stderr.write(`[ai-dev-logger] hook error: ${message}\n`);
  }
}
