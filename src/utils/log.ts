import chalk from "chalk";
import boxen from "boxen";
import figures from "figures";

// ─── Error ──────────────────────────────────────────────────────────────
export function logError(title: string, detail?: string): void {
  const icon = chalk.redBright(figures.cross);
  const message = detail ? `\n${chalk.gray(detail)}` : "";
  console.error(
    boxen(`${chalk.redBright.bold(`${icon} ${title}`)}${message}`, {
      padding: { top: 0, bottom: 0, left: 1, right: 1 },
      margin: { top: 1, bottom: 1 },
      borderColor: "red",
      borderStyle: "round",
    }),
  );
}

// ─── Info ───────────────────────────────────────────────────────────────
export function logInfo(title: string, detail?: string): void {
  const icon = chalk.cyanBright(figures.info);
  const message = detail ? `\n${chalk.gray(detail)}` : "";
  console.log(
    boxen(`${chalk.cyanBright.bold(`${icon} ${title}`)}${message}`, {
      padding: { top: 0, bottom: 0, left: 1, right: 1 },
      margin: { top: 1, bottom: 1 },
      borderColor: "cyan",
      borderStyle: "round",
    }),
  );
}

// ─── Success ────────────────────────────────────────────────────────────
export function logSuccess(title: string, detail?: string): void {
  const icon = chalk.greenBright(figures.tick);
  const message = detail ? `\n${chalk.gray(detail)}` : "";
  console.log(
    boxen(`${chalk.greenBright.bold(`${icon} ${title}`)}${message}`, {
      padding: { top: 0, bottom: 0, left: 1, right: 1 },
      margin: { top: 1, bottom: 1 },
      borderColor: "green",
      borderStyle: "round",
    }),
  );
}

// ─── Warning ────────────────────────────────────────────────────────────
export function logWarning(title: string, detail?: string): void {
  const icon = chalk.yellowBright(figures.warning);
  const message = detail ? `\n${chalk.gray(detail)}` : "";
  console.warn(
    boxen(`${chalk.yellowBright.bold(`${icon} ${title}`)}${message}`, {
      padding: { top: 0, bottom: 0, left: 1, right: 1 },
      margin: { top: 1, bottom: 1 },
      borderColor: "yellow",
      borderStyle: "round",
    }),
  );
}

// ─── Plain line helpers ─────────────────────────────────────────────────
export function logLine(text: string): void {
  console.log(text);
}

export function logDivider(): void {
  console.log(chalk.gray(figures.line.repeat(40)));
}
