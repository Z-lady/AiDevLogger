import fs from "fs-extra";
import * as path from "path";

import type {
  AssistantMessageEvent,
  NormalizedEvent,
  SessionMeta,
  SessionSummary,
  UserMessageEvent,
} from "../types/storage.js";
import type { SupportedModel } from "../types/models.js";
import { trace } from "../utils/trace.js";

const DATA_DIR_NAME = ".ai-dev-logger";
const SESSIONS_DIR_NAME = "sessions";

function dataDir(cwd: string): string {
  return path.join(cwd, DATA_DIR_NAME);
}

function sessionDir(
  cwd: string,
  provider: SupportedModel,
  sessionId: string,
): string {
  return path.join(dataDir(cwd), SESSIONS_DIR_NAME, provider, sessionId);
}

function metaPath(
  cwd: string,
  provider: SupportedModel,
  sessionId: string,
): string {
  return path.join(sessionDir(cwd, provider, sessionId), "meta.json");
}

function eventsPath(
  cwd: string,
  provider: SupportedModel,
  sessionId: string,
): string {
  return path.join(sessionDir(cwd, provider, sessionId), "events.jsonl");
}

export function chatPath(
  cwd: string,
  provider: SupportedModel,
  sessionId: string,
): string {
  return path.join(sessionDir(cwd, provider, sessionId), "chat.md");
}

function isMessageEvent(
  event: NormalizedEvent,
): event is UserMessageEvent | AssistantMessageEvent {
  return event.type === "user" || event.type === "assistant";
}

function firstTimestamp(events: NormalizedEvent[], fallback: string): string {
  return events[0]?.timestamp ?? fallback;
}

function latestTimestamp(events: NormalizedEvent[], fallback: string): string {
  return events.at(-1)?.timestamp ?? fallback;
}

function currentTranscriptPath(events: NormalizedEvent[]): string | undefined {
  for (let i = events.length - 1; i >= 0; i--) {
    const transcriptPath = events[i]?.transcriptPath;
    if (transcriptPath) return transcriptPath;
  }
  return undefined;
}

function buildMeta(
  event: NormalizedEvent,
  events: NormalizedEvent[],
): SessionMeta {
  const fallback = event.timestamp;
  const transcriptPath = currentTranscriptPath(events);
  const meta: SessionMeta = {
    id: event.sessionId,
    provider: event.provider,
    cwd: event.cwd,
    startedAt: firstTimestamp(events, fallback),
    updatedAt: latestTimestamp(events, fallback),
    messageCount: events.filter(isMessageEvent).length,
  };

  if (transcriptPath) {
    meta.transcriptPath = transcriptPath;
  }

  const ended = [...events]
    .reverse()
    .find((item) => item.type === "session_end");
  if (ended) {
    meta.endedAt = ended.timestamp;
  }

  return meta;
}

function formatHeader(meta: SessionMeta): string[] {
  const lines = [
    "# AI Development Conversation",
    "",
    `- Provider: ${meta.provider}`,
    `- Session: ${meta.id}`,
    `- Project: ${meta.cwd}`,
    `- Started: ${meta.startedAt}`,
    `- Updated: ${meta.updatedAt}`,
  ];

  if (meta.endedAt) {
    lines.push(`- Ended: ${meta.endedAt}`);
  }

  if (meta.transcriptPath) {
    lines.push(`- Transcript: ${meta.transcriptPath}`);
  }

  lines.push("", "---", "");
  return lines;
}

function renderMarkdown(meta: SessionMeta, events: NormalizedEvent[]): string {
  const lines = formatHeader(meta);
  let turn = 0;
  let awaitingAssistant = false;

  for (const event of events) {
    if (event.type === "user") {
      if (awaitingAssistant) {
        lines.push("_No assistant response was captured for this turn._", "");
      }

      turn += 1;
      awaitingAssistant = true;
      lines.push(`## Turn ${turn} - User`, "");
      lines.push(event.content, "");
      continue;
    }

    if (event.type === "assistant") {
      if (!awaitingAssistant) {
        turn += 1;
        lines.push(`## Turn ${turn} - Assistant`, "");
      } else {
        lines.push(`## Turn ${turn} - Assistant`, "");
      }

      lines.push(event.content || "_Empty assistant response._", "");
      awaitingAssistant = false;
      continue;
    }
  }

  if (awaitingAssistant) {
    lines.push("_No assistant response was captured for this turn._", "");
  }

  if (turn === 0) {
    lines.push("_No conversation turns have been captured yet._", "");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

async function readEventsFromPath(
  filePath: string,
): Promise<NormalizedEvent[]> {
  try {
    const content = await fs.readFile(filePath, "utf8");
    return content
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as NormalizedEvent);
  } catch {
    return [];
  }
}

export async function loadEvents(
  cwd: string,
  provider: SupportedModel,
  sessionId: string,
): Promise<NormalizedEvent[]> {
  return readEventsFromPath(eventsPath(cwd, provider, sessionId));
}

export async function appendEvent(
  event: NormalizedEvent,
): Promise<SessionMeta> {
  const dir = sessionDir(event.cwd, event.provider, event.sessionId);
  await trace(event.cwd, "storage", "appendEvent started", {
    provider: event.provider,
    sessionId: event.sessionId,
    type: event.type,
    rawEventName: event.rawEventName,
    dir,
  });

  await fs.ensureDir(dir);

  const eventFile = eventsPath(event.cwd, event.provider, event.sessionId);
  await fs.appendFile(eventFile, `${JSON.stringify(event)}\n`, "utf8");
  await trace(event.cwd, "storage", "event jsonl appended", {
    eventFile,
  });

  const events = await loadEvents(event.cwd, event.provider, event.sessionId);
  const meta = buildMeta(event, events);
  await trace(event.cwd, "storage", "events loaded and meta built", {
    eventCount: events.length,
    messageCount: meta.messageCount,
    startedAt: meta.startedAt,
    updatedAt: meta.updatedAt,
  });

  const metaFile = metaPath(event.cwd, event.provider, event.sessionId);
  await fs.writeJson(metaFile, meta, {
    spaces: 2,
  });
  await trace(event.cwd, "storage", "meta written", { metaFile });

  const markdown = renderMarkdown(meta, events);
  const markdownFile = chatPath(event.cwd, event.provider, event.sessionId);
  await fs.writeFile(markdownFile, markdown, "utf8");
  await trace(event.cwd, "storage", "chat markdown written", {
    markdownFile,
    bytes: Buffer.byteLength(markdown),
  });

  return meta;
}

export async function listSessions(cwd: string): Promise<SessionSummary[]> {
  const root = path.join(dataDir(cwd), SESSIONS_DIR_NAME);
  const summaries: SessionSummary[] = [];

  let providers: string[] = [];
  try {
    providers = await fs.readdir(root);
  } catch {
    return summaries;
  }

  for (const providerName of providers) {
    const provider = providerName as SupportedModel;
    const providerDir = path.join(root, provider);
    let sessionIds: string[] = [];
    try {
      sessionIds = await fs.readdir(providerDir);
    } catch {
      continue;
    }

    for (const sessionId of sessionIds) {
      const filePath = metaPath(cwd, provider, sessionId);
      try {
        const meta = (await fs.readJson(filePath)) as SessionMeta;
        summaries.push({
          ...meta,
          chatPath: chatPath(cwd, provider, sessionId),
          eventPath: eventsPath(cwd, provider, sessionId),
        });
      } catch {
        continue;
      }
    }
  }

  return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function findSession(
  cwd: string,
  sessionId: string,
): Promise<SessionSummary | null> {
  const sessions = await listSessions(cwd);
  return (
    sessions.find(
      (session) => session.id === sessionId || session.id.startsWith(sessionId),
    ) ?? null
  );
}

export async function writeErrorLog(
  cwd: string,
  message: string,
): Promise<void> {
  const filePath = path.join(dataDir(cwd), "error.log");
  await fs.ensureDir(path.dirname(filePath));
  await fs.appendFile(
    filePath,
    `${new Date().toISOString()} ${message}\n`,
    "utf8",
  );
}
