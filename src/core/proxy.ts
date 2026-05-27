import * as pty from "node-pty";
import { randomUUID } from "crypto";
import * as fs from "fs-extra";
import * as path from "path";

import { appendMessage, createSession, closeSession } from "../storage";
import type { TranscriptMessage } from "../types/storage";

// ─── ANSI 转义码清理 ────────────────────────────────────────────────────
// 覆盖：CSI 序列 (ESC[...)、OSC 序列 (ESC]...BEL)、APC/PM (ESC^/ESC_)、
// 简单 ESC + 字符、以及 DEC 私有模式 (ESC[?...h/l)
const ANSI_ESCAPE_PATTERN = /\x1b\[[?0-9;]*[a-zA-Z]|\x1b\][^\x07]*\x07|\x1b[\^_][^\x1b]*\x1b\\|\x1b.[^\x1b]*/g;

// TUI 装饰字符：框线、块元素、制表符等
const TUI_PATTERN = /[\u2500-\u257F\u2580-\u259F\u2593\u2591\u2592]+/g;

// 不可见控制字符（保留换行和制表符）
const CONTROL_PATTERN = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

function cleanContent(text: string): string {
  return text
    .replace(ANSI_ESCAPE_PATTERN, "")   // ANSI 转义序列
    .replace(TUI_PATTERN, "")           // TUI 框线/块元素
    .replace(CONTROL_PATTERN, "")       // 控制字符
    .replace(/\r/g, "")                 // CR
    .trim();
}

// ─── 调试日志写入文件，不干扰终端 ──────────────────────────────────────

const DEBUG_LOG = path.join(process.cwd(), ".ai-dev-logger", "debug.log");
fs.ensureDirSync(path.dirname(DEBUG_LOG));

// ─── PTY 代理：启动 AI CLI 并记录对话 ─────────────────────────────────

export async function spawnClaude(): Promise<void> {
  const session = await createSession("claude");

  const shell = pty.spawn("claude", [], {
    name: "xterm-256color",
    cols: process.stdout.columns || 80,
    rows: process.stdout.rows || 24,
    cwd: process.cwd(),
    env: process.env as Record<string, string>,
  });

  // 两个缓冲区：AI 输出和用户输入
  let aiBuffer = "";
  let userInputBuffer = "";
  let pendingUserInput: string | null = null; // 等待记录的上一轮用户输入

  // 记录一轮 AI 回复（合并多行输出为单条消息）
  async function flushAIResponse(): Promise<void> {
    const content = cleanContent(aiBuffer);
    aiBuffer = "";
    if (!content) return;
    // 首轮 AI 输出（没有用户输入时）不记录为问答对，跳过
    if (!pendingUserInput) return;

    const msg: TranscriptMessage = {
      id: randomUUID(),
      sessionId: session.id,
      timestamp: new Date().toISOString(),
      direction: "output",
      content,
    };
    await appendMessage(msg);
  }

  // 记录用户输入
  function recordUserInput(input: string): void {
    const cleaned = cleanContent(input);
    if (!cleaned) return;
    pendingUserInput = cleaned;
    const msg: TranscriptMessage = {
      id: randomUUID(),
      sessionId: session.id,
      timestamp: new Date().toISOString(),
      direction: "input",
      content: cleaned,
    };
    appendMessage(msg).catch(() => {});
  }

  // Claude 输出 → 打印到终端 + 累积缓冲
  shell.onData((data: string) => {
    process.stdout.write(data);
    aiBuffer += data;
  });

  // 用户输入 → 转发 + 缓冲 + 记录
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on("data", (data: Buffer) => {
    const input = data.toString();
    shell.write(input);

    // 收集用户击键（可打印字符）
    if (input.length === 1 && input >= " " && input <= "~") {
      userInputBuffer += input;
    } else if (input === "\x7f" || input === "\x08") {
      // 退格键
      userInputBuffer = userInputBuffer.slice(0, -1);
    }

    // 回车表示用户完成一行输入
    if (input === "\r" || input === "\n") {
      // 先刷新上一轮 AI 回复
      flushAIResponse().catch(() => {});

      // 记录用户输入
      recordUserInput(userInputBuffer);

      // 清空缓冲，开始新一轮
      userInputBuffer = "";
      aiBuffer = "";
    }
  });

  // 窗口大小同步
  process.stdout.on("resize", () => {
    shell.resize(process.stdout.columns, process.stdout.rows);
  });

  // 退出时刷新最后一轮 AI 回复
  async function cleanupAndExit(exitCode: number): Promise<void> {
    await flushAIResponse();
    await closeSession(session.id);
    process.exit(exitCode);
  }

  // 信号处理
  process.on("SIGINT", () => {
    cleanupAndExit(130).catch(() => process.exit(130));
  });

  process.on("SIGTERM", () => {
    cleanupAndExit(143).catch(() => process.exit(143));
  });

  let cleaned = false;
  shell.onExit(async ({ exitCode }) => {
    if (!cleaned) {
      cleaned = true;
      await cleanupAndExit(exitCode ?? 0);
    }
  });
}
