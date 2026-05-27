import fs from "fs-extra";
import * as path from "path";
import { randomUUID } from "crypto";

import type { Session, TranscriptMessage, ProjectInfo } from "../types/storage";

const DATA_DIR = path.join(process.cwd(), ".ai-dev-logger");
const SESSIONS_DIR = path.join(DATA_DIR, "sessions");
const PROJECTS_DIR = path.join(DATA_DIR, "projects");

// ─── 初始化 ──────────────────────────────────────────────────────────────

async function ensureDirs(): Promise<void> {
  await fs.ensureDir(SESSIONS_DIR);
  await fs.ensureDir(PROJECTS_DIR);
}

// ─── Session ────────────────────────────────────────────────────────────

export async function createSession(model: string): Promise<Session> {
  await ensureDirs();

  const session: Session = {
    id: randomUUID(),
    model,
    cwd: process.cwd(),
    startTime: new Date().toISOString(),
    messageCount: 0,
  };

  const filePath = path.join(SESSIONS_DIR, `${session.id}.json`);
  await fs.writeJson(filePath, session, { spaces: 2 });
  return session;
}

export async function closeSession(sessionId: string): Promise<void> {
  const session = await loadSession(sessionId);
  if (!session) return;

  // 如果已经有关闭时间，说明已经处理过，跳过
  if (session.endTime) return;

  session.endTime = new Date().toISOString();
  await saveSession(session);

  // 生成 Markdown 格式的可读记录
  try {
    const messages = await loadTranscript(sessionId);
    const md = generateMarkdown(session, messages);
    const mdPath = path.join(SESSIONS_DIR, `${sessionId}.md`);
    await fs.writeFile(mdPath, md, "utf8");
  } catch (error) {
    // Markdown 生成失败不影响 session 关闭
    const errorLog = `[closeSession] Failed to generate markdown for ${sessionId}: ${error}\n`;
    await fs.appendFile(path.join(DATA_DIR, "error.log"), errorLog, "utf8");
  }
}

// ─── Markdown 生成 ──────────────────────────────────────────────────────

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("zh-CN", { hour12: false });
}

interface Exchange {
  input: TranscriptMessage;
  output: TranscriptMessage | null;
}

function pairExchanges(messages: TranscriptMessage[]): Exchange[] {
  const exchanges: Exchange[] = [];
  let current: Exchange | null = null;

  for (const msg of messages) {
    if (msg.direction === "input") {
      // 如果之前有一个未完成的 exchange（有 input 无 output），先保存
      if (current) exchanges.push(current);
      current = { input: msg, output: null };
    } else if (msg.direction === "output" && current) {
      // 将 AI 输出附加到当前 exchange
      if (current.output) {
        // 多段输出时合并
        current.output.content += "\n\n" + msg.content;
        current.output.id = msg.id; // 用最新的时间戳
      } else {
        current.output = msg;
      }
    } else if (msg.direction === "output" && !current) {
      // 没有对应 input 的 output（如欢迎消息），跳过
      continue;
    }
  }

  if (current) exchanges.push(current);
  return exchanges;
}

function generateMarkdown(
  session: Session,
  messages: TranscriptMessage[],
): string {
  const start = new Date(session.startTime);
  const date = start.toLocaleDateString("zh-CN");
  const time = formatTime(session.startTime);
  const duration = session.endTime
    ? (() => {
        const ms = new Date(session.endTime).getTime() - start.getTime();
        const mins = Math.floor(ms / 60000);
        const secs = Math.floor((ms % 60000) / 1000);
        return `${mins}分${secs}秒`;
      })()
    : "进行中";

  const exchanges = pairExchanges(messages);

  const lines = [
    `# ${session.model} 对话记录`,
    "",
    `**日期**: ${date} ${time}`,
    `**时长**: ${duration}`,
    `**对话轮数**: ${exchanges.length} 轮`,
    `**目录**: ${session.cwd}`,
    "",
    "---",
    "",
  ];

  for (let i = 0; i < exchanges.length; i++) {
    const ex = exchanges[i]!;
    const inputTime = formatTime(ex.input.timestamp);

    // 问答对标题：简要概括（取用户输入的前 60 字符）
    const summary = ex.input.content.length > 60
      ? ex.input.content.slice(0, 60) + "…"
      : ex.input.content;
    lines.push(`## 第 ${i + 1} 轮（${inputTime}）`, "");
    lines.push(`**问**: ${summary}`, "");

    if (ex.output) {
      lines.push(`**答**:`, "");
      lines.push(ex.output.content, "");
    } else {
      lines.push("*（AI 未回复）*", "");
    }

    lines.push("---", "");
  }

  return lines.join("\n");
}

export async function loadSession(sessionId: string): Promise<Session | null> {
  const filePath = path.join(SESSIONS_DIR, `${sessionId}.json`);
  try {
    return await fs.readJson(filePath);
  } catch {
    return null;
  }
}

export async function saveSession(session: Session): Promise<void> {
  const filePath = path.join(SESSIONS_DIR, `${session.id}.json`);
  await fs.writeJson(filePath, session, { spaces: 2 });
}

// ─── Transcript ─────────────────────────────────────────────────────────

export async function appendMessage(msg: TranscriptMessage): Promise<void> {
  const filePath = path.join(SESSIONS_DIR, `${msg.sessionId}.transcript.jsonl`);
  const line = JSON.stringify(msg) + "\n";
  await fs.appendFile(filePath, line, "utf8");

  // 更新 session 计数
  const session = await loadSession(msg.sessionId);
  if (session) {
    session.messageCount++;
    await saveSession(session);
  }
}

export async function loadTranscript(
  sessionId: string,
): Promise<TranscriptMessage[]> {
  const filePath = path.join(SESSIONS_DIR, `${sessionId}.transcript.jsonl`);
  try {
    const content = await fs.readFile(filePath, "utf8");
    return content
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as TranscriptMessage);
  } catch {
    return [];
  }
}

// ─── Project ────────────────────────────────────────────────────────────

export async function saveProject(info: ProjectInfo): Promise<void> {
  const filePath = path.join(PROJECTS_DIR, `${info.hash}.json`);
  await fs.writeJson(filePath, info, { spaces: 2 });
}

export async function loadProject(hash: string): Promise<ProjectInfo | null> {
  const filePath = path.join(PROJECTS_DIR, `${hash}.json`);
  try {
    return await fs.readJson(filePath);
  } catch {
    return null;
  }
}
