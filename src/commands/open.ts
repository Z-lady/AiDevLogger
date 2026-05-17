import { findSessionChat } from "../storage/index.js";

export async function runOpen(sessionId: string | undefined, cwd: string): Promise<void> {
  if (!sessionId) {
    throw new Error("Usage: ai-dev-logger open <session-id>");
  }

  const chatPath = await findSessionChat(cwd, sessionId);
  if (!chatPath) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  console.log(chatPath);
}

