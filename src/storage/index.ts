import { promises as fs } from "node:fs";
import path from "node:path";
import { pathExists } from "../utils/json.js";
import { sessionDir, sessionsDir } from "./project.js";
import type { SessionMeta } from "./types.js";

export interface SessionListItem extends SessionMeta {
  path: string;
  chatPath: string;
}

export async function listSessions(projectRoot: string): Promise<SessionListItem[]> {
  const root = sessionsDir(projectRoot);
  if (!(await pathExists(root))) {
    return [];
  }

  const entries = await fs.readdir(root, { withFileTypes: true });
  const sessions: SessionListItem[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(root, entry.name);
    try {
      const meta = JSON.parse(await fs.readFile(path.join(dir, "meta.json"), "utf8")) as SessionMeta;
      sessions.push({ ...meta, path: dir, chatPath: path.join(dir, "chat.md") });
    } catch {
      continue;
    }
  }

  return sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function findSessionChat(projectRoot: string, sessionId: string): Promise<string | undefined> {
  const chatPath = path.join(sessionDir(projectRoot, sessionId), "chat.md");
  return (await pathExists(chatPath)) ? chatPath : undefined;
}

