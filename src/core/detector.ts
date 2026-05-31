import fs from "fs-extra";
import * as os from "os";
import * as path from "path";

import { select } from "@clack/prompts";

import { runCommand } from "../utils/shell.js";
import { logWarning } from "../utils/log.js";
import { type SupportedModel } from "../types/models.js";
import { installCli, type InstallResult, CLI_META } from "./installer.js";

// ─── 检测 CLI 是否已安装 ──────────────────────────────────────────────

export async function isCliInstalled(
  cliName: SupportedModel,
): Promise<boolean> {
  const command = CLI_META[cliName].commandName ?? cliName;

  try {
    await runCommand(command, ["--version"]);
    return true;
  } catch {
    const absPath = await tryResolveCliPath(command);
    if (!absPath) return false;

    try {
      await runCommand(absPath, ["--version"]);
      process.env.PATH = `${path.dirname(absPath)}:${process.env.PATH}`;
      return true;
    } catch {
      return false;
    }
  }
}

// ─── 查找 CLI 的绝对路径 ──────────────────────────────────────────────

const COMMON_PATHS_UNIX = [
  // npm global
  "/usr/local/bin",
  "/usr/local/sbin",
  // Homebrew (Apple Silicon)
  "/opt/homebrew/bin",
  // Homebrew (Intel)
  "/usr/local/opt",
  // nvm
  path.join(os.homedir(), ".nvm", "current", "bin"),
  // pnpm global
  path.join(os.homedir(), ".local", "bin"),
  path.join(os.homedir(), ".pnpm", "global"),
];

const COMMON_PATHS_WIN = [
  // npm global
  path.join(process.env.APPDATA ?? "", "npm"),
  // nvm-windows
  path.join(process.env.LOCALAPPDATA ?? "", "nvm", "current"),
  // WinGet default
  path.join(process.env.LOCALAPPDATA ?? "", "Microsoft", "WinGet", "Packages"),
];

function getCommonPaths(): string[] {
  return os.platform() === "win32" ? COMMON_PATHS_WIN : COMMON_PATHS_UNIX;
}

async function tryResolveCliPath(cliName: string): Promise<string | null> {
  // 尝试常见 bin 路径
  for (const dir of getCommonPaths()) {
    // Windows 尝试带 .exe 和不带
    const exts =
      os.platform() === "win32" ? [cliName, `${cliName}.exe`] : [cliName];

    for (const ext of exts) {
      const fullPath = path.join(dir, ext);
      try {
        const stat = await fs.stat(fullPath);
        if (stat.isFile() || stat.isSymbolicLink()) {
          return fullPath;
        }
      } catch {
        // 不存在，继续
      }
    }
  }

  return null;
}

// ─── 交互式询问 ────────────────────────────────────────────────────────

async function askInstall(cliName: SupportedModel): Promise<symbol | string> {
  const cli = cliName.charAt(0).toUpperCase() + cliName.slice(1);

  return select({
    message: `${cli} CLI not found in PATH. Install ${cli} CLI now?`,
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
      { value: "skip", label: "Skip for now" },
    ],
  });
}

// ─── 环境准备：检测 → 询问 → 安装 ──────────────────────────────────────

export async function ensureEnvironment(
  cliName: SupportedModel,
): Promise<InstallResult> {
  const installed = await isCliInstalled(cliName);
  if (installed) return "success";

  const answer = await askInstall(cliName);

  if (answer === "yes") {
    const result = await installCli(cliName);
    if (result === "success") {
      // 安装完成后二次验证
      const verified = await isCliInstalled(cliName);
      if (verified) return "success";

      // PATH 未刷新，尝试通过绝对路径查找
      const command = CLI_META[cliName].commandName ?? cliName;
      const absPath = await tryResolveCliPath(command);
      if (absPath) {
        // 找到二进制，加入 PATH
        const binDir = path.dirname(absPath);
        process.env.PATH = `${binDir}:${process.env.PATH}`;
        const retryVerified = await isCliInstalled(cliName);
        if (retryVerified) return "success";
      }

      // 仍然不可用，提示用户
      const meta = CLI_META[cliName];
      logWarning(
        `${cliName} installed but not in PATH`,
        `Try: export PATH="<install-dir>:$PATH"\nor run: npm install -g ${meta.npmPackage}`,
      );
      return "failed";
    }
    return result;
  }

  logWarning("Installation skipped");
  return "failed";
}
