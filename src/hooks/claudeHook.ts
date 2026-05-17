import { normalizeClaudeEvent } from "../adapters/claude/normalizeEvent.js";
import { logInternalError, recordClaudeEvent } from "../storage/session.js";

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }

  return Buffer.concat(chunks).toString("utf8");
}

export async function runClaudeHook(): Promise<void> {
  let projectRoot = process.cwd();

  try {
    const rawInput = await readStdin();
    const payload: unknown = rawInput.trim() ? JSON.parse(rawInput) : {};
    const event = normalizeClaudeEvent(payload);
    projectRoot = event.cwd;
    await recordClaudeEvent(event, payload);
  } catch (error) {
    try {
      await logInternalError(projectRoot, error);
    } catch {
      // Claude Code usage must never fail because the logger could not write diagnostics.
    }
  }
}

