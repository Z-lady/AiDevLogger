import { disableClaudeHooks } from "../adapters/claude/settings.js";
import type { ClaudeSettingsScope } from "../adapters/claude/types.js";

function parseScope(args: string[]): ClaudeSettingsScope {
  const scopeFlagIndex = args.indexOf("--scope");
  const value = scopeFlagIndex >= 0 ? args[scopeFlagIndex + 1] : undefined;

  if (value === undefined) return "local";
  if (value === "local" || value === "project" || value === "user") return value;
  throw new Error("Scope must be one of: local, project, user.");
}

export async function runDisable(provider: string | undefined, args: string[], cwd: string): Promise<void> {
  if (provider !== "claude") {
    throw new Error("Only `disable claude` is supported in the MVP.");
  }

  const result = await disableClaudeHooks(parseScope(args), cwd);
  console.log(JSON.stringify({ ...result, emptyEventArrays: "removed" }, null, 2));
}

