import { runClaudeHook } from "../hooks/claudeHook.js";

export async function runHook(provider: string | undefined): Promise<void> {
  if (provider !== "claude") {
    return;
  }

  await runClaudeHook();
}

