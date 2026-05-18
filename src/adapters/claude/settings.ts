import path from "node:path";
import { addLoggerHooks, removeLoggerHooks } from "./hookConfig.js";
import { claudeSettingsPath } from "./paths.js";
import type { ClaudeSettingsScope } from "./types.js";
import { ensureDir, readJsonObject, writeJsonWithBackup } from "../../utils/json.js";

export interface SettingsChangeResult {
  path: string;
  scope: ClaudeSettingsScope;
  changed: boolean;
  events: string[];
}

function quoteForCommand(value: string): string {
  return `"${value.replace(/"/g, '\\"')}"`;
}

function hookCommandForScope(scope: ClaudeSettingsScope, cwd: string): string {
  if (scope === "user") {
    return "ai-dev-logger hook claude";
  }

  return `node ${quoteForCommand(path.join(path.resolve(cwd), "dist", "cli.js"))} hook claude`;
}

export async function enableClaudeHooks(
  scope: ClaudeSettingsScope,
  cwd: string,
): Promise<SettingsChangeResult> {
  const filePath = claudeSettingsPath(scope, cwd);
  await ensureDir(path.dirname(filePath));
  const before = await readJsonObject(filePath);
  const { settings, enabledEvents } = addLoggerHooks(
    structuredClone(before),
    hookCommandForScope(scope, cwd),
  );
  const changed = JSON.stringify(before) !== JSON.stringify(settings);

  if (changed) {
    await writeJsonWithBackup(filePath, settings);
  }

  return { path: filePath, scope, changed, events: enabledEvents };
}

export async function disableClaudeHooks(
  scope: ClaudeSettingsScope,
  cwd: string,
): Promise<SettingsChangeResult> {
  const filePath = claudeSettingsPath(scope, cwd);
  const before = await readJsonObject(filePath);
  const { settings, disabledEvents } = removeLoggerHooks(structuredClone(before));
  const changed = JSON.stringify(before) !== JSON.stringify(settings);

  if (changed) {
    await ensureDir(path.dirname(filePath));
    await writeJsonWithBackup(filePath, settings);
  }

  return { path: filePath, scope, changed, events: disabledEvents };
}
