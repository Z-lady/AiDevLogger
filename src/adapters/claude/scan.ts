import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { containsLoggerHook } from "./hookConfig.js";
import { claudeSettingsCandidates } from "./paths.js";
import type { ClaudeScanResult, CommandScanResult, SettingsScanResult } from "./types.js";

const execFileAsync = promisify(execFile);

async function runCommand(command: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  const result = await execFileAsync(command, args, { windowsHide: true });
  return {
    stdout: String(result.stdout ?? ""),
    stderr: String(result.stderr ?? ""),
  };
}

async function getCommandVersion(command: string): Promise<string | undefined> {
  try {
    const { stdout, stderr } = await runCommand(command, ["--version"]);
    return (stdout || stderr).trim() || undefined;
  } catch {
    return undefined;
  }
}

async function findClaudeCommand(): Promise<CommandScanResult> {
  const lookupCommand = process.platform === "win32" ? "where" : "which";

  try {
    const { stdout } = await runCommand(lookupCommand, ["claude"]);
    const commandPath = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)[0];

    if (!commandPath) {
      return { name: "claude", exists: false, error: "claude was not found in PATH" };
    }

    const version = await getCommandVersion("claude");
    return {
      name: "claude",
      exists: true,
      path: commandPath,
      ...(version !== undefined ? { version } : {}),
    };
  } catch (error) {
    return {
      name: "claude",
      exists: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function scanSettingsFile(scope: SettingsScanResult["scope"], filePath: string): SettingsScanResult {
  if (!existsSync(filePath)) {
    return {
      scope,
      path: filePath,
      exists: false,
      readable: false,
      parseable: false,
      hasLoggerHook: false,
    };
  }

  try {
    const raw = readFileSync(filePath, "utf8");
    const parsed: unknown = raw.trim() ? JSON.parse(raw) : {};

    return {
      scope,
      path: filePath,
      exists: true,
      readable: true,
      parseable: true,
      hasLoggerHook: containsLoggerHook(parsed),
    };
  } catch (error) {
    return {
      scope,
      path: filePath,
      exists: true,
      readable: true,
      parseable: false,
      hasLoggerHook: false,
      parseError: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function scanClaude(cwd: string): Promise<ClaudeScanResult> {
  const projectRoot = path.resolve(cwd);
  const command = await findClaudeCommand();
  const settings = claudeSettingsCandidates(projectRoot).map((candidate) =>
    scanSettingsFile(candidate.scope, candidate.path),
  );
  const warnings: string[] = [];

  if (!command.exists) {
    warnings.push("Claude Code command was not found in PATH.");
  }

  for (const setting of settings) {
    if (setting.exists && !setting.parseable) {
      warnings.push(`Settings file is not parseable: ${setting.path}`);
    }
  }

  return {
    provider: "claude",
    cwd: projectRoot,
    command,
    settings,
    recommendedScope: "local",
    canEnable: command.exists && !settings.some((setting) => setting.hasLoggerHook),
    warnings,
  };
}
