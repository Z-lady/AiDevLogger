#!/usr/bin/env node

import { findSession, listSessions } from "./storage/index.js";
import { SUPPORTED_MODELS, type SupportedModel } from "./types/models.js";
import { logError, logInfo, logWarning } from "./utils/log.js";
import { followDebugLog } from "./utils/trace.js";

const providerList = SUPPORTED_MODELS.join(", ");

function isProvider(value: string | undefined): value is SupportedModel {
  return SUPPORTED_MODELS.includes(value as SupportedModel);
}

function printHelp(): void {
  console.log(`Usage:
  pin <provider> [...args]        Run an agent CLI through ai-dev-logger
  pin hook <provider>             Internal hook entrypoint
  pin debug-hook <provider> <json> Run a hook payload directly for debugging
  pin status                      Show local logger status
  pin list                        List captured sessions in this project
  pin open <session-id>           Print a captured chat.md path
  pin debug                       Follow the project debug log

Providers: ${providerList}

Examples:
  pin --debug claude
  pin --hook-inspect claude
  pin claude
  pin claude --model sonnet
  pin hook claude
  pin debug-hook claude '{"hook_event_name":"UserPromptSubmit","session_id":"debug-1","prompt":"hello"}'
  pin debug`);
}

async function printStatus(): Promise<void> {
  const { providerAdapters } = await import("./providers/index.js");
  const sessions = await listSessions(process.cwd());
  logInfo(
    "AI Dev Logger",
    [
      `Project: ${process.cwd()}`,
      `Sessions: ${sessions.length}`,
      "",
      ...SUPPORTED_MODELS.map((provider) => {
        const adapter = providerAdapters[provider];
        return `${provider}: ${adapter.launchMode} - ${adapter.description}`;
      }),
    ].join("\n"),
  );
}

async function printSessions(): Promise<void> {
  const sessions = await listSessions(process.cwd());
  if (sessions.length === 0) {
    logWarning("No captured sessions found");
    return;
  }

  for (const session of sessions) {
    console.log(
      [
        session.id,
        session.provider,
        session.messageCount.toString(),
        session.updatedAt,
        session.chatPath,
      ].join("\t"),
    );
  }
}

async function printSessionPath(sessionId: string | undefined): Promise<void> {
  if (!sessionId) {
    logError("Missing session id");
    process.exitCode = 1;
    return;
  }

  const session = await findSession(process.cwd(), sessionId);
  if (!session) {
    logError("Session not found", sessionId);
    process.exitCode = 1;
    return;
  }

  console.log(session.chatPath);
}

async function runProvider(
  provider: SupportedModel,
  args: string[],
): Promise<void> {
  const { getProviderAdapter } = await import("./providers/index.js");
  const adapter = getProviderAdapter(provider);
  if (!adapter) {
    logError(`Unsupported provider: ${provider}`);
    process.exitCode = 1;
    return;
  }

  await adapter.run(args);
}

function normalizeCliArgs(rawArgs: string[]): {
  args: string[];
  debugEnabled: boolean;
  hookInspectPort: string | undefined;
} {
  const withoutBinAlias = rawArgs[0] === "pin" ? rawArgs.slice(1) : rawArgs;
  const args = [...withoutBinAlias];
  let debugEnabled = false;
  let hookInspectPort: string | undefined;

  while (args.length > 0) {
    const option = args[0];
    if (option === "--debug" || option === "--trace") {
      debugEnabled = true;
      args.shift();
      continue;
    }

    if (option === "--hook-inspect" || option === "--inspect-hook") {
      hookInspectPort = "9229";
      args.shift();
      continue;
    }

    if (
      option?.startsWith("--hook-inspect=") ||
      option?.startsWith("--inspect-hook=")
    ) {
      hookInspectPort = option.split("=", 2)[1] || "9229";
      args.shift();
      continue;
    }

    break;
  }

  const pinDebugIndex = args.indexOf("--pin-debug");
  if (pinDebugIndex >= 0) {
    debugEnabled = true;
    args.splice(pinDebugIndex, 1);
  }

  return { args, debugEnabled, hookInspectPort };
}

async function readDebugHookPayload(input: string): Promise<string> {
  if (!input.startsWith("@")) return input;

  const fs = await import("fs-extra");
  return fs.readFile(input.slice(1), "utf8");
}

async function waitForHookDebugger(): Promise<void> {
  const enabled = process.env.AI_DEV_LOGGER_HOOK_INSPECT;
  if (!enabled || enabled === "0" || enabled.toLowerCase() === "false") {
    return;
  }

  const rawPort =
    process.env.AI_DEV_LOGGER_HOOK_INSPECT_PORT ??
    (/^\d+$/.test(enabled) ? enabled : "9229");
  const port = Number.parseInt(rawPort, 10);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid hook inspector port: ${rawPort}`);
  }

  const inspector = await import("node:inspector");
  if (inspector.url()) return;

  process.stderr.write(
    `[ai-dev-logger] hook waiting for debugger on 127.0.0.1:${port}\n`,
  );
  inspector.open(port, "127.0.0.1", true);
}

async function main(): Promise<void> {
  const rawArgs = process.argv.slice(2);
  const {
    args: normalizedArgs,
    debugEnabled,
    hookInspectPort,
  } = normalizeCliArgs(rawArgs);
  if (debugEnabled) {
    process.env.AI_DEV_LOGGER_DEBUG = "1";
  }
  if (hookInspectPort) {
    process.env.AI_DEV_LOGGER_DEBUG = "1";
    process.env.AI_DEV_LOGGER_HOOK_INSPECT = "1";
    process.env.AI_DEV_LOGGER_HOOK_INSPECT_PORT = hookInspectPort;
  }

  const [command, ...args] = normalizedArgs;

  if (!command || command === "--help" || command === "-h") {
    printHelp();
    return;
  }

  if (command === "hook") {
    const [provider] = args;
    if (!isProvider(provider)) {
      process.stderr.write(
        `[ai-dev-logger] invalid hook provider. Supported: ${providerList}\n`,
      );
      return;
    }

    await waitForHookDebugger();
    const { runHookCollector } = await import("./hooks/collector.js");
    await runHookCollector(provider);
    return;
  }

  if (command === "debug-hook") {
    const [provider, payloadInput] = args;
    if (!isProvider(provider)) {
      logError(`Invalid debug-hook provider. Supported: ${providerList}`);
      process.exitCode = 1;
      return;
    }

    if (!payloadInput) {
      logError(
        "Missing debug hook payload",
        "Use inline JSON or @path/to/payload.json",
      );
      process.exitCode = 1;
      return;
    }

    process.env.AI_DEV_LOGGER_DEBUG = "1";
    const { runHookCollector } = await import("./hooks/collector.js");
    await runHookCollector(provider, await readDebugHookPayload(payloadInput));
    return;
  }

  if (command === "status") {
    await printStatus();
    return;
  }

  if (command === "list") {
    await printSessions();
    return;
  }

  if (command === "open") {
    await printSessionPath(args[0]);
    return;
  }

  if (command === "debug") {
    await followDebugLog(process.cwd());
    return;
  }

  if (isProvider(command)) {
    await runProvider(command, args);
    return;
  }

  logError(
    `Unknown command: ${command}`,
    `Supported providers: ${providerList}`,
  );
  process.exitCode = 1;
}

main().catch((error: unknown) => {
  logError(
    "An error occurred",
    error instanceof Error ? error.message : String(error),
  );
  process.exitCode = 1;
});
