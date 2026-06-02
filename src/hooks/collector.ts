import { appendEvent, writeErrorLog } from "../storage/index.js";
import type { SupportedModel } from "../types/models.js";
import { trace } from "../utils/trace.js";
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

function preview(value: string, limit = 4000): string {
  return value.length > limit ? `${value.slice(0, limit)}...[truncated]` : value;
}

export async function runHookCollector(
  provider: SupportedModel,
  input?: string,
): Promise<void> {
  const rawText = input ?? await readStdin();
  const cwd = process.cwd();

  await trace(cwd, "hook.collector", "stdin received", {
    provider,
    bytes: Buffer.byteLength(rawText),
    raw: preview(rawText),
  });

  try {
    if (!rawText.trim()) {
      await trace(cwd, "hook.collector", "empty stdin ignored", { provider });
      return;
    }

    const raw = JSON.parse(rawText) as unknown;
    await trace(cwd, "hook.collector", "stdin parsed", { provider });

    const event = normalizeHookEvent(provider, raw);
    if (!event) {
      await trace(cwd, "hook.collector", "hook event ignored by normalizer", {
        provider,
      });
      return;
    }

    await trace(event.cwd, "hook.collector", "hook event normalized", {
      provider,
      sessionId: event.sessionId,
      type: event.type,
      rawEventName: event.rawEventName,
    });

    await appendEvent(event);
    await trace(event.cwd, "hook.collector", "event appended", {
      provider,
      sessionId: event.sessionId,
      type: event.type,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await trace(cwd, "hook.collector", "hook collector failed", {
      provider,
      message,
    }).catch(() => {});
    await writeErrorLog(cwd, `[hook:${provider}] ${message}`).catch(() => {});
    process.stderr.write(`[ai-dev-logger] hook error: ${message}\n`);
  }
}
