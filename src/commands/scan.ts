import { scanClaude } from "../adapters/claude/scan.js";

export async function runScan(
  provider: string | undefined,
  cwd: string,
): Promise<void> {
  if (provider !== "claude") {
    throw new Error("Only `scan claude` is supported in the MVP.");
  }

  console.log(JSON.stringify(await scanClaude(cwd), null, 2));
}
