import { promises as fs } from "node:fs";
import path from "node:path";
import type { SessionMeta } from "./types.js";

async function readMeta(sessionPath: string): Promise<SessionMeta | undefined> {
  try {
    return JSON.parse(await fs.readFile(path.join(sessionPath, "meta.json"), "utf8")) as SessionMeta;
  } catch {
    return undefined;
  }
}

function turnHeading(kind: string, number: string): string {
  const label = kind === "user" ? "Question" : "Answer";
  return `## ${label} ${Number(number)}`;
}

export async function rebuildChat(sessionPath: string): Promise<void> {
  const meta = await readMeta(sessionPath);
  const turnsPath = path.join(sessionPath, "turns");
  const files = await fs
    .readdir(turnsPath)
    .catch((): string[] => []);

  const orderedTurns = files
    .map((file) => {
      const match = file.match(/^(\d{3})-(user|assistant)\.md$/);
      return match ? { file, number: match[1] ?? "000", kind: match[2] ?? "user" } : undefined;
    })
    .filter((turn): turn is { file: string; number: string; kind: string } => turn !== undefined)
    .sort((a, b) => {
      const numberDiff = Number(a.number) - Number(b.number);
      if (numberDiff !== 0) return numberDiff;
      return a.kind === "user" ? -1 : 1;
    });

  const lines = [
    "# AI Dev Logger Conversation",
    "",
    "Provider: Claude Code",
    `Session: ${meta?.id ?? path.basename(sessionPath)}`,
    `Project: ${meta?.projectRoot ?? "unknown"}`,
    "",
  ];

  for (const turn of orderedTurns) {
    const content = await fs.readFile(path.join(turnsPath, turn.file), "utf8");
    lines.push(turnHeading(turn.kind, turn.number), "", content.trim(), "");
  }

  await fs.writeFile(path.join(sessionPath, "chat.md"), `${lines.join("\n").trimEnd()}\n`, "utf8");
}
