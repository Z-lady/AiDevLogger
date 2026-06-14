import { spawn } from "child_process";
import fs from "fs-extra";
import * as os from "os";
import * as path from "path";
import { fileURLToPath } from "url";

import type { SupportedModel } from "../types/models.js";
import { trace } from "../utils/trace.js";
import { ensureEnvironment } from "./detector.js";

function packageRoot(): string {
  return path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "..",
  );
}

async function claudePluginDir(): Promise<string> {
  const pluginDir = path.join(packageRoot(), "plugins", "claude");
  const requiredFiles = [
    path.join(pluginDir, ".claude-plugin", "plugin.json"),
    path.join(pluginDir, "hooks", "hooks.json"),
  ];

  for (const filePath of requiredFiles) {
    if (!(await fs.pathExists(filePath))) {
      throw new Error(`Claude plugin resource is missing: ${filePath}`);
    }
  }

  return pluginDir;
}

async function nvmBinDirs(): Promise<string[]> {
  const versionsDir = path.join(os.homedir(), ".nvm", "versions", "node");
  try {
    const versions = await fs.readdir(versionsDir);
    return versions.map((version) => path.join(versionsDir, version, "bin"));
  } catch {
    return [];
  }
}

async function executableSearchDirs(): Promise<string[]> {
  const fromPath = (process.env.PATH ?? "")
    .split(path.delimiter)
    .filter(Boolean);

  return [
    ...fromPath,
    "/usr/local/bin",
    "/opt/homebrew/bin",
    path.join(os.homedir(), ".local", "bin"),
    path.join(os.homedir(), ".pnpm", "global"),
    ...(await nvmBinDirs()),
  ];
}

async function resolveExecutable(command: string): Promise<string> {
  if (command.includes(path.sep)) return command;

  const names =
    os.platform() === "win32"
      ? [command, `${command}.exe`, `${command}.cmd`]
      : [command];

  for (const dir of await executableSearchDirs()) {
    for (const name of names) {
      const candidate = path.join(dir, name);
      try {
        const stat = await fs.stat(candidate);
        if (stat.isFile() || stat.isSymbolicLink()) return candidate;
      } catch {
        // Continue searching.
      }
    }
  }

  return command;
}

async function spawnInherited(
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv = {},
): Promise<void> {
  const resolvedCommand = await resolveExecutable(command);
  const resolvedDir = path.dirname(resolvedCommand);
  const inheritedPath = process.env.PATH ?? "";

  await trace(process.cwd(), "launcher", "spawning provider process", {
    command,
    resolvedCommand,
    args,
  });

  await new Promise<void>((resolve, reject) => {
    const child = spawn(resolvedCommand, args, {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PATH: `${resolvedDir}${path.delimiter}${inheritedPath}`,
        ...env,
      },
      stdio: "inherit",
    });

    child.on("error", (error) => {
      void trace(process.cwd(), "launcher", "provider process failed", {
        command,
        message: error.message,
      }).catch(() => {});
      reject(error);
    });

    child.on("exit", (code, signal) => {
      void trace(process.cwd(), "launcher", "provider process exited", {
        command,
        code,
        signal,
      })
        .catch(() => {})
        .finally(() => {
          if (signal) {
            process.kill(process.pid, signal);
            return;
          }

          process.exitCode = code ?? 0;
          resolve();
        });
    });
  });
}

export async function runClaude(args: string[]): Promise<void> {
  await trace(process.cwd(), "launcher", "checking claude environment");
  const result = await ensureEnvironment("claude");
  await trace(process.cwd(), "launcher", "claude environment check completed", {
    result,
  });
  if (result !== "success") return;

  const pluginDir = await claudePluginDir();
  await trace(process.cwd(), "launcher", "using packaged claude plugin", {
    pluginDir,
  });

  await spawnInherited("claude", ["--plugin-dir", pluginDir, ...args], {
    AI_DEV_LOGGER_ENABLED: "1",
    AI_DEV_LOGGER_PROVIDER: "claude",
    AI_DEV_LOGGER_PROJECT_ROOT: process.cwd(),
  });
}

export async function runCodex(args: string[]): Promise<void> {
  await trace(process.cwd(), "launcher", "checking codex environment");
  const result = await ensureEnvironment("codex");
  await trace(process.cwd(), "launcher", "codex environment check completed", {
    result,
  });
  if (result !== "success") return;

  await spawnInherited("codex", args, {
    AI_DEV_LOGGER_PROVIDER: "codex",
    AI_DEV_LOGGER_PROJECT_ROOT: process.cwd(),
  });
}

export async function runQoder(args: string[]): Promise<void> {
  await trace(process.cwd(), "launcher", "checking qoder environment");
  const result = await ensureEnvironment("qoder");
  await trace(process.cwd(), "launcher", "qoder environment check completed", {
    result,
  });
  if (result !== "success") return;

  await spawnInherited("qodercli", args, {
    AI_DEV_LOGGER_PROVIDER: "qoder",
    AI_DEV_LOGGER_PROJECT_ROOT: process.cwd(),
  });
}
