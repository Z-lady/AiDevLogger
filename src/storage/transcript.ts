import { promises as fs } from "node:fs";
import path from "node:path";
import { ensureDir, pathExists } from "../utils/json.js";

export interface TranscriptTurn {
  kind: "user" | "assistant";
  text: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textFromContent(content: unknown): string | undefined {
  if (typeof content === "string") {
    return content.trim() || undefined;
  }

  if (!Array.isArray(content)) {
    return undefined;
  }

  const parts = content
    .map((part) => {
      if (typeof part === "string") return part;
      if (isObject(part) && typeof part.text === "string") return part.text;
      return undefined;
    })
    .filter((part): part is string => part !== undefined)
    .map((part) => part.trim())
    .filter(Boolean);

  return parts.length > 0 ? parts.join("\n\n") : undefined;
}

function turnFromLine(value: unknown): TranscriptTurn | undefined {
  if (!isObject(value)) {
    return undefined;
  }

  const message = isObject(value.message) ? value.message : value;
  const role = typeof message.role === "string" ? message.role : value.type;

  if (role !== "user" && role !== "assistant") {
    return undefined;
  }

  const text = textFromContent(message.content);
  if (!text) {
    return undefined;
  }

  return { kind: role, text };
}

export async function readTranscriptTurns(transcriptPath: string): Promise<TranscriptTurn[]> {
  if (!(await pathExists(transcriptPath))) {
    return [];
  }

  const raw = await fs.readFile(transcriptPath, "utf8");
  const turns: TranscriptTurn[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const cleanLine = line.replace(/^\uFEFF/, "").trim();
    if (!cleanLine) continue;
    try {
      const turn = turnFromLine(JSON.parse(cleanLine));
      if (turn) turns.push(turn);
    } catch {
      continue;
    }
  }

  return turns;
}

export async function replaceTurnsFromTranscript(
  sessionPath: string,
  turns: TranscriptTurn[],
): Promise<boolean> {
  if (turns.length === 0) {
    return false;
  }

  const turnsPath = path.join(sessionPath, "turns");
  await ensureDir(turnsPath);

  const existing = await fs.readdir(turnsPath).catch((): string[] => []);
  await Promise.all(
    existing
      .filter((file) => /^\d{3}-(user|assistant)\.md$/.test(file))
      .map((file) => fs.unlink(path.join(turnsPath, file))),
  );

  let userCount = 0;
  let assistantCount = 0;

  for (const turn of turns) {
    const count = turn.kind === "user" ? ++userCount : ++assistantCount;
    const fileName = `${String(count).padStart(3, "0")}-${turn.kind}.md`;
    await fs.writeFile(path.join(turnsPath, fileName), `${turn.text.trim()}\n`, "utf8");
  }

  return true;
}
