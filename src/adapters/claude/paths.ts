import { homedir } from "node:os";
import path from "node:path";
import type { ClaudeSettingsScope } from "./types.js";

export function claudeSettingsPath(scope: ClaudeSettingsScope, cwd: string): string {
  const projectRoot = path.resolve(cwd);

  if (scope === "user") {
    return path.join(homedir(), ".claude", "settings.json");
  }

  if (scope === "project") {
    return path.join(projectRoot, ".claude", "settings.json");
  }

  return path.join(projectRoot, ".claude", "settings.local.json");
}

export function claudeSettingsCandidates(
  cwd: string,
): Array<{ scope: ClaudeSettingsScope; path: string }> {
  return [
    { scope: "user", path: claudeSettingsPath("user", cwd) },
    { scope: "project", path: claudeSettingsPath("project", cwd) },
    { scope: "local", path: claudeSettingsPath("local", cwd) },
  ];
}

