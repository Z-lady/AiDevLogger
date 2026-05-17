#!/usr/bin/env node
import { runDisable } from "./commands/disable.js";
import { runEnable } from "./commands/enable.js";
import { runHook } from "./commands/hook.js";
import { runList } from "./commands/list.js";
import { runOpen } from "./commands/open.js";
import { runScan } from "./commands/scan.js";
import { runStatus } from "./commands/status.js";

function printHelp(): void {
  console.log(`
AI Dev Logger MVP

Usage:
  ai-dev-logger scan claude
  ai-dev-logger enable claude --scope local
  ai-dev-logger disable claude --scope local
  ai-dev-logger status claude
  ai-dev-logger hook claude
  ai-dev-logger list
  ai-dev-logger open <session-id>
`);
}

async function main(): Promise<void> {
  const [command, providerOrId, ...rest] = process.argv.slice(2);
  const cwd = process.cwd();

  switch (command) {
    case "scan":
      await runScan(providerOrId, cwd);
      return;
    case "enable":
      await runEnable(providerOrId, rest, cwd);
      return;
    case "disable":
      await runDisable(providerOrId, rest, cwd);
      return;
    case "status":
      await runStatus(providerOrId, cwd);
      return;
    case "hook":
      await runHook(providerOrId);
      return;
    case "list":
      await runList(cwd);
      return;
    case "open":
      await runOpen(providerOrId, cwd);
      return;
    default:
      printHelp();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});

