import { execFile } from "child_process";

const DEFAULT_TIMEOUT_MS = 30_000; // 30 seconds

export interface RunCommandOptions {
  timeoutMs?: number;
}

export class CommandTimeoutError extends Error {
  constructor(command: string, timeoutMs: number) {
    super(`Command "${command}" timed out after ${timeoutMs}ms`);
    this.name = "CommandTimeoutError";
  }
}

export class CommandFailedError extends Error {
  constructor(
    command: string,
    exitCode: number | null,
    stderr: string,
  ) {
    super(
      `Command "${command}" failed with exit code ${exitCode ?? "unknown"}:\n${stderr}`,
    );
    this.name = "CommandFailedError";
  }
}

export async function runCommand(
  command: string,
  args: string[],
  options: RunCommandOptions = {},
): Promise<{ stdout: string; stderr: string }> {
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return new Promise((resolve, reject) => {
    const child = execFile(command, args, {
      windowsHide: true,
      timeout,
    }, (error, stdout, stderr) => {
      if (error) {
        if (error.code === "ETIMEDOUT" || error.killed) {
          child.kill();
          reject(new CommandTimeoutError(command, timeout));
        } else {
          reject(
            new CommandFailedError(
              command,
              error.code !== null && typeof error.code === "number"
                ? error.code
                : null,
              String(stderr ?? ""),
            ),
          );
        }
      } else {
        resolve({
          stdout: String(stdout ?? ""),
          stderr: String(stderr ?? ""),
        });
      }
    });
  });
}
