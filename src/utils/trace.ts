import fs from "fs-extra";
import * as path from "path";

const DATA_DIR_NAME = ".ai-dev-logger";
const DEBUG_LOG_FILE_NAME = "debug.log";
const DEFAULT_TAIL_LINES = 120;

type TraceFields = Record<string, unknown>;

export function isTraceEnabled(): boolean {
  const value = process.env.AI_DEV_LOGGER_DEBUG?.toLowerCase();
  return value === "1" || value === "true" || value === "yes";
}

export function debugLogPath(cwd: string = process.cwd()): string {
  return path.join(cwd, DATA_DIR_NAME, DEBUG_LOG_FILE_NAME);
}

function formatFields(fields: TraceFields | undefined): string {
  if (!fields || Object.keys(fields).length === 0) return "";

  try {
    return ` ${JSON.stringify(fields)}`;
  } catch {
    return " [unserializable fields]";
  }
}

export async function trace(
  cwd: string,
  scope: string,
  message: string,
  fields?: TraceFields,
): Promise<void> {
  if (!isTraceEnabled()) return;

  const filePath = debugLogPath(cwd);
  const line = [
    `[${new Date().toISOString()}]`,
    `[pid:${process.pid}]`,
    `[${scope}]`,
    message,
    formatFields(fields),
  ].join(" ");

  await fs.ensureDir(path.dirname(filePath));
  await fs.appendFile(filePath, `${line.trimEnd()}\n`, "utf8");
}

function tailLines(content: string, count: number): string {
  const lines = content.split("\n");
  return lines.slice(Math.max(lines.length - count, 0)).join("\n");
}

export async function followDebugLog(
  cwd: string = process.cwd(),
): Promise<void> {
  const filePath = debugLogPath(cwd);

  await fs.ensureDir(path.dirname(filePath));
  await fs.ensureFile(filePath);

  const currentContent = await fs.readFile(filePath, "utf8");
  let offset = Buffer.byteLength(currentContent);

  process.stdout.write(`[ai-dev-logger] watching ${filePath}\n`);
  if (currentContent.trim()) {
    process.stdout.write(tailLines(currentContent, DEFAULT_TAIL_LINES));
    if (!currentContent.endsWith("\n")) process.stdout.write("\n");
  }

  await new Promise<void>((resolve, reject) => {
    const onSigint = (): void => {
      fs.unwatchFile(filePath, onChange);
      process.off("SIGINT", onSigint);
      process.stdout.write("\n[ai-dev-logger] stopped watching debug log\n");
      resolve();
    };

    const onChange = async (curr: fs.Stats): Promise<void> => {
      try {
        if (curr.size < offset) {
          offset = 0;
        }

        if (curr.size === offset) return;

        const stream = fs.createReadStream(filePath, {
          start: offset,
          end: curr.size - 1,
          encoding: "utf8",
        });
        offset = curr.size;

        await new Promise<void>((streamResolve, streamReject) => {
          stream.on("data", (chunk) => process.stdout.write(chunk));
          stream.on("error", streamReject);
          stream.on("end", streamResolve);
        });
      } catch (error) {
        reject(error);
      }
    };

    process.on("SIGINT", onSigint);
    fs.watchFile(filePath, { interval: 250 }, onChange);
  });
}
