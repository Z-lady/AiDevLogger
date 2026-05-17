import { scanClaude } from "../adapters/claude/scan.js";

export async function runStatus(provider: string | undefined, cwd: string): Promise<void> {
  if (provider !== "claude") {
    throw new Error("Only `status claude` is supported in the MVP.");
  }

  const scan = await scanClaude(cwd);
  console.log(
    JSON.stringify(
      {
        provider: "claude",
        scopes: scan.settings.map((setting) => ({
          scope: setting.scope,
          path: setting.path,
          exists: setting.exists,
          parseable: setting.parseable,
          enabled: setting.hasLoggerHook,
        })),
        enabled: scan.settings.some((setting) => setting.hasLoggerHook),
      },
      null,
      2,
    ),
  );
}

