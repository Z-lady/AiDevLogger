import { spawn } from "child_process";
import fs from "fs-extra";
import * as os from "os";
import * as path from "path";
import { fileURLToPath } from "url";

import type { SupportedModel } from "../types/models.js";
import { ensureEnvironment } from "./detector.js";

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

function cliEntrypoint(): string {
  if (process.argv[1]) {
    return path.resolve(process.argv[1]);
  }

  return path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "cli.js",
  );
}

function localTsxBinary(entrypoint: string): string {
  const projectRoot = path.basename(path.dirname(entrypoint)) === "src"
    ? path.dirname(path.dirname(entrypoint))
    : process.cwd();
  const binaryName = os.platform() === "win32" ? "tsx.cmd" : "tsx";
  const candidate = path.join(projectRoot, "node_modules", ".bin", binaryName);

  return fs.existsSync(candidate) ? candidate : "tsx";
}

function cliHookCommand(provider: SupportedModel): string {
  const entrypoint = cliEntrypoint();
  const isTypescriptEntrypoint =
    entrypoint.endsWith(".ts") || entrypoint.endsWith(".tsx");
  const runner = isTypescriptEntrypoint
    ? localTsxBinary(entrypoint)
    : process.execPath;

  return `${shellQuote(runner)} ${shellQuote(entrypoint)} hook ${provider}`;
}

function runtimePluginDir(cwd: string, provider: SupportedModel): string {
  return path.join(cwd, ".ai-dev-logger", "runtime", `${provider}-plugin`);
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await fs.ensureDir(path.dirname(filePath));
  await fs.writeJson(filePath, value, { spaces: 2 });
}

async function prepareClaudePlugin(cwd: string): Promise<string> {
  const pluginDir = runtimePluginDir(cwd, "claude");
  const command = cliHookCommand("claude");

  await writeJson(path.join(pluginDir, ".claude-plugin", "plugin.json"), {
    name: "ai-dev-logger",
    version: "0.1.0",
    description:
      "Capture Claude Code lifecycle events as project-local Markdown.",
  });

  await writeJson(path.join(pluginDir, "hooks", "hooks.json"), {
    hooks: {
      SessionStart: [
        {
          hooks: [{ type: "command", command }],
        },
      ],
      UserPromptSubmit: [
        {
          hooks: [{ type: "command", command }],
        },
      ],
      Stop: [
        {
          hooks: [{ type: "command", command }],
        },
      ],
      SessionEnd: [
        {
          hooks: [{ type: "command", command }],
        },
      ],
    },
  });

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

    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (signal) {
        process.kill(process.pid, signal);
        return;
      }

      process.exitCode = code ?? 0;
      resolve();
    });
  });
}

export async function runClaude(args: string[]): Promise<void> {
  const result = await ensureEnvironment("claude");
  if (result !== "success") return;

  const pluginDir = await prepareClaudePlugin(process.cwd());
  await spawnInherited("claude", ["--plugin-dir", pluginDir, ...args], {
    AI_DEV_LOGGER_ENABLED: "1",
    AI_DEV_LOGGER_PROVIDER: "claude",
    AI_DEV_LOGGER_PROJECT_ROOT: process.cwd(),
  });
}

export async function runCodex(args: string[]): Promise<void> {
  const result = await ensureEnvironment("codex");
  if (result !== "success") return;

  await spawnInherited("codex", args, {
    AI_DEV_LOGGER_PROVIDER: "codex",
    AI_DEV_LOGGER_PROJECT_ROOT: process.cwd(),
  });
}

export async function runQoder(args: string[]): Promise<void> {
  const result = await ensureEnvironment("qoder");
  if (result !== "success") return;

  await spawnInherited("qodercli", args, {
    AI_DEV_LOGGER_PROVIDER: "qoder",
    AI_DEV_LOGGER_PROJECT_ROOT: process.cwd(),
  });
}
