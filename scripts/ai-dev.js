#!/usr/bin/env node

const { spawn } = require("child_process");

// Forward all CLI arguments after the executable name so this wrapper can
// launch different AI CLIs with their original parameters.
const args = process.argv.slice(2);
if (args.length === 0) {
  console.log(`
Usage:
  ai-dev <cli> [...args]

Examples:
  ai-dev claude
  ai-dev codex
  ai-dev qodercli
  ai-dev claude "Help me inspect this project"
`);

  process.exit(1);
}

const cliCommand = args[0];
const cliArgs = args.slice(1);

console.log("[ai-dev] starting:", cliCommand, cliArgs.join(" "));

const child = spawn(cliCommand, cliArgs, {
  stdio: "inherit",
  // Windows often needs a shell to resolve locally installed CLI commands.
  shell: process.platform === "win32",
});

child.on("exit", (code) => {
  console.log("[ai-dev] exited with code:", code);
  process.exit(code ?? 0);
});

child.on("error", (err) => {
  console.error("Failed to start AI CLI:");
  console.error(err.message);
  process.exit(1);
});
