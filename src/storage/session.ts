import { promises as fs } from "node:fs";
import path from "node:path";
import type { NormalizedClaudeEvent } from "../adapters/claude/normalizeEvent.js";
import { appendJsonLine, ensureDir, pathExists, readJsonIfExists } from "../utils/json.js";
import { rebuildChat } from "./chat.js";
import { sessionDir } from "./project.js";
import { readTranscriptTurns, replaceTurnsFromTranscript } from "./transcript.js";
import type { SessionMeta, StoredToolEvent, StoredTraceEvent } from "./types.js";

function nowIso(): string {
  return new Date().toISOString();
}

function metaPath(dir: string): string {
  return path.join(dir, "meta.json");
}

function turnsDir(dir: string): string {
  return path.join(dir, "turns");
}

async function readMeta(dir: string): Promise<SessionMeta | undefined> {
  return readJsonIfExists<SessionMeta>(metaPath(dir));
}

async function writeMeta(dir: string, meta: SessionMeta): Promise<void> {
  await fs.writeFile(metaPath(dir), `${JSON.stringify(meta, null, 2)}\n`, "utf8");
}

async function countUserTurns(dir: string): Promise<number> {
  const dirPath = turnsDir(dir);
  if (!(await pathExists(dirPath))) {
    return 0;
  }

  const files = await fs.readdir(dirPath);
  return files.filter((file) => /^\d{3}-user\.md$/.test(file)).length;
}

async function nextTurnNumber(dir: string, kind: "user" | "assistant"): Promise<number> {
  const dirPath = turnsDir(dir);
  if (!(await pathExists(dirPath))) {
    return 1;
  }

  const files = await fs.readdir(dirPath);
  const matching = files
    .map((file) => file.match(new RegExp(`^(\\d{3})-${kind}\\.md$`))?.[1])
    .filter((value): value is string => value !== undefined)
    .map((value) => Number(value));

  return matching.length === 0 ? 1 : Math.max(...matching) + 1;
}

async function writeTurn(dir: string, kind: "user" | "assistant", text: string): Promise<void> {
  const number = await nextTurnNumber(dir, kind);
  const fileName = `${String(number).padStart(3, "0")}-${kind}.md`;
  await ensureDir(turnsDir(dir));
  await fs.writeFile(path.join(turnsDir(dir), fileName), `${text.trim()}\n`, "utf8");
}

async function upsertMeta(
  dir: string,
  event: NormalizedClaudeEvent,
  endedAt?: string,
): Promise<SessionMeta> {
  const existing = await readMeta(dir);
  const time = nowIso();
  const meta: SessionMeta = existing ?? {
    id: event.sessionId,
    provider: "claude",
    projectRoot: event.cwd,
    startedAt: time,
    updatedAt: time,
    endedAt: null,
    turnCount: 0,
  };

  meta.updatedAt = time;
  meta.turnCount = await countUserTurns(dir);
  if (endedAt !== undefined) {
    meta.endedAt = endedAt;
  }

  await writeMeta(dir, meta);
  return meta;
}

export async function appendTrace(projectRoot: string, event: NormalizedClaudeEvent, raw: unknown): Promise<void> {
  const dir = sessionDir(projectRoot, event.sessionId);
  const trace: StoredTraceEvent = {
    time: nowIso(),
    provider: "claude",
    event: event.eventName,
    payload: raw,
  };

  await appendJsonLine(path.join(dir, "trace.jsonl"), trace);
}

export async function recordClaudeEvent(event: NormalizedClaudeEvent, raw: unknown): Promise<void> {
  const dir = sessionDir(event.cwd, event.sessionId);
  await ensureDir(dir);
  await ensureDir(turnsDir(dir));
  await appendTrace(event.cwd, event, raw);

  if (event.eventName === "UserPromptSubmit" && event.userText) {
    await writeTurn(dir, "user", event.userText);
    await rebuildChat(dir);
  }

  if (event.eventName === "PostToolUse") {
    const tool: StoredToolEvent = {
      time: nowIso(),
      tool: event.toolName ?? "unknown",
      input: event.toolInput,
      output: event.toolOutput,
    };
    await appendJsonLine(path.join(dir, "tools.jsonl"), tool);
  }

  if (event.eventName === "Stop" || event.eventName === "SessionEnd") {
    const importedFromTranscript = event.transcriptPath
      ? await replaceTurnsFromTranscript(dir, await readTranscriptTurns(event.transcriptPath))
      : false;

    if (event.eventName === "Stop" && !importedFromTranscript) {
      await writeTurn(
        dir,
        "assistant",
        event.assistantText ??
          "_Assistant response was not included in the Claude Code hook payload._",
      );
    }

    await rebuildChat(dir);
  }

  await upsertMeta(dir, event, event.eventName === "SessionEnd" ? nowIso() : undefined);

  if (event.eventName === "SessionStart") {
    await rebuildChat(dir);
  }
}

export async function logInternalError(projectRoot: string, error: unknown): Promise<void> {
  const message = error instanceof Error ? `${error.stack ?? error.message}` : String(error);
  await appendJsonLine(path.join(projectRoot, ".ai-dev", "logger-errors.jsonl"), {
    time: nowIso(),
    message,
  });
}
