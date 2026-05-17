import { promises as fs } from "node:fs";
import path from "node:path";

export type JsonObject = Record<string, unknown>;

export async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function readJsonObject(filePath: string): Promise<JsonObject> {
  if (!(await pathExists(filePath))) {
    return {};
  }

  const raw = await fs.readFile(filePath, "utf8");
  if (!raw.trim()) {
    return {};
  }

  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`Expected JSON object in ${filePath}`);
  }

  return parsed as JsonObject;
}

export async function writeJsonWithBackup(filePath: string, value: unknown): Promise<void> {
  await ensureDir(path.dirname(filePath));

  if (await pathExists(filePath)) {
    const backupPath = `${filePath}.bak-${new Date().toISOString().replace(/[:.]/g, "-")}`;
    await fs.copyFile(filePath, backupPath);
  }

  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function appendJsonLine(filePath: string, value: unknown): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await fs.appendFile(filePath, `${JSON.stringify(value)}\n`, "utf8");
}

export async function readJsonIfExists<T>(filePath: string): Promise<T | undefined> {
  if (!(await pathExists(filePath))) {
    return undefined;
  }

  return JSON.parse(await fs.readFile(filePath, "utf8")) as T;
}

