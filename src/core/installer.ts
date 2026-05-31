import * as os from "os";
import https from "https";
import fs from "fs-extra";
import path from "path";

import { runCommand } from "../utils/shell.js";
import { logError, logInfo, logSuccess } from "../utils/log.js";
import { type SupportedModel } from "../types/models.js";

// ─── CLI 安装元数据 ────────────────────────────────────────────────────
interface CliMeta {
  commandName?: string;
  npmPackage: string;
  githubRepo: string;
  brewFormula?: string;
  wingetId?: string;
}

export const CLI_META: Record<SupportedModel, CliMeta> = {
  claude: {
    npmPackage: "@anthropic-ai/claude-code",
    githubRepo: "anthropics/claude-code",
    brewFormula: "anthropic/claude-code/claude-code",
    wingetId: "Anthropic.ClaudeCode",
  },
  codex: {
    npmPackage: "@openai/codex",
    githubRepo: "openai/codex",
    brewFormula: "openai/codex",
    wingetId: "OpenAI.Codex",
  },
  qoder: {
    commandName: "qodercli",
    npmPackage: "@qoder-ai/qodercli",
    githubRepo: "qoder-ai/qodercli",
    brewFormula: "qoderai/qoder/qodercli --cask",
  },
};

// ─── JS 包管理器 ───────────────────────────────────────────────────────
type JSPackageManager = "npm" | "pnpm" | "yarn";
async function detectJSPackageManager(): Promise<JSPackageManager | null> {
  const managers: JSPackageManager[] = ["pnpm", "npm", "yarn"];
  const cmd = os.platform() === "win32" ? "where" : "which";

  for (const pm of managers) {
    try {
      await runCommand(cmd, [pm]);
      return pm;
    } catch {
      // continue
    }
  }
  return null;
}

async function installViaJS(pm: JSPackageManager, pkg: string): Promise<void> {
  const args =
    pm === "npm"
      ? ["install", "-g", pkg]
      : pm === "pnpm"
        ? ["add", "-g", pkg]
        : ["global", "add", pkg];

  logInfo(`Installing via ${pm}...`, `${pm} ${args.join(" ")}`);
  await runCommand(pm, args);
}

// ─── 系统包管理器 ──────────────────────────────────────────────────────
type SysPackageManager = "brew" | "winget";
async function detectSysPackageManager(): Promise<SysPackageManager | null> {
  const cmd = os.platform() === "win32" ? "where" : "which";

  if (os.platform() === "darwin") {
    try {
      await runCommand(cmd, ["brew"]);
      return "brew";
    } catch {
      // brew not available
    }
  }

  if (os.platform() === "win32") {
    try {
      await runCommand(cmd, ["winget"]);
      return "winget";
    } catch {
      // winget not available
    }
  }

  return null;
}

async function installViaSysPackageManager(
  pm: SysPackageManager,
  pkg: string,
): Promise<void> {
  if (pm === "brew") {
    logInfo("Installing via Homebrew...", `brew install ${pkg}`);
    await runCommand("brew", ["install", pkg]);
  } else if (pm === "winget") {
    logInfo("Installing via WinGet...", `winget install ${pkg}`);
    await runCommand("winget", ["install", "--exact", "--id", pkg]);
  }
}

// ─── 二进制下载 ────────────────────────────────────────────────────────
function getBinaryName(): string {
  const plat = os.platform();
  const arch = os.arch();
  const ext = plat === "win32" ? ".exe" : "";

  const archMap: Record<string, string> = { x64: "x64", arm64: "arm64" };
  const platformMap: Record<string, string> = {
    darwin: "macos",
    linux: "linux",
    win32: "windows",
  };

  const p = platformMap[plat] ?? "linux";
  const a = archMap[arch] ?? "x64";
  return `${p}-${a}${ext}`;
}

async function fetchLatestTag(repo: string): Promise<string> {
  return new Promise((resolve, reject) => {
    https
      .get(
        `https://api.github.com/repos/${repo}/releases/latest`,
        { headers: { "User-Agent": "ai-dev-logger" } },
        (res) => {
          let data = "";
          res.on("data", (c) => (data += c));
          res.on("end", () => {
            try {
              resolve(JSON.parse(data).tag_name);
            } catch {
              reject(new Error("Failed to parse latest release"));
            }
          });
        },
      )
      .on("error", reject);
  });
}

async function downloadFile(url: string, destPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    https
      .get(url, { headers: { "User-Agent": "ai-dev-logger" } }, (res) => {
        if (res.statusCode === 302 || res.statusCode === 301) {
          https.get(res.headers.location!, res, (r2) => {
            r2.pipe(file);
            file.on("finish", () => {
              file.close();
              resolve();
            });
          });
          return;
        }
        res.pipe(file);
        file.on("finish", () => {
          file.close();
          resolve();
        });
      })
      .on("error", (err) => {
        fs.unlink(destPath, () => {});
        reject(err);
      });
  });
}

async function installViaBinary(
  repo: string,
  binaryName: string,
): Promise<void> {
  const tag = await fetchLatestTag(repo);
  const installDir =
    os.platform() === "win32"
      ? path.join(process.env.LOCALAPPDATA ?? "", "ai-dev-logger", "bin")
      : path.join(os.homedir(), ".local", "bin");

  const fileName = `${repo.split("/")[1]}-${tag.replace(/^v/, "")}-${binaryName}`;
  const destPath = path.join(installDir, binaryName);
  const url = `https://github.com/${repo}/releases/download/${tag}/${fileName}`;

  await fs.ensureDir(installDir);
  logInfo("Downloading binary...", url);
  await downloadFile(url, destPath);
  fs.chmodSync(destPath, 0o755);

  logSuccess(
    "Binary installed",
    `Downloaded to ${installDir}. Make sure it's in your PATH.`,
  );
}

// ─── 主安装入口 ────────────────────────────────────────────────────────
export type InstallResult = "success" | "failed";

export async function installCli(
  cliName: SupportedModel,
): Promise<InstallResult> {
  const meta = CLI_META[cliName];

  // 1. JS 包管理器 (pnpm / npm / yarn)
  const jsPM = await detectJSPackageManager();
  if (jsPM) {
    try {
      await installViaJS(jsPM, meta.npmPackage);
      logSuccess(`${cliName} CLI installed successfully via ${jsPM}`);
      return "success";
    } catch (err: unknown) {
      logError(
        `Failed to install via ${jsPM}`,
        err instanceof Error ? err.message : String(err),
      );
      logInfo("Trying system package manager...");
    }
  }

  // 2. 系统包管理器 (brew / winget)
  const sysPM = await detectSysPackageManager();
  if (sysPM) {
    const pkg = sysPM === "brew" ? meta.brewFormula : meta.wingetId;
    if (pkg) {
      try {
        await installViaSysPackageManager(sysPM, pkg);
        logSuccess(`${cliName} CLI installed successfully via ${sysPM}`);
        return "success";
      } catch (err: unknown) {
        logError(
          `Failed to install via ${sysPM}`,
          err instanceof Error ? err.message : String(err),
        );
        logInfo("Falling back to binary download...");
      }
    }
  }

  // 3. GitHub 二进制下载（兜底）
  try {
    await installViaBinary(meta.githubRepo, getBinaryName());
    return "success";
  } catch (err: unknown) {
    logError(
      "Binary download also failed",
      err instanceof Error ? err.message : String(err),
    );
    logError(
      "Manual installation required",
      `Please install Node from https://nodejs.org, then run: npm install -g ${meta.npmPackage}`,
    );
    return "failed";
  }
}
