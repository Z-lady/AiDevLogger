import path from "node:path";

export function aiDevDir(projectRoot: string): string {
  return path.join(projectRoot, ".ai-dev");
}

export function sessionsDir(projectRoot: string): string {
  return path.join(aiDevDir(projectRoot), "sessions");
}

export function sanitizeSessionId(sessionId: string): string {
  const sanitized = sessionId.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-");
  return sanitized || "unknown-session";
}

export function sessionDir(projectRoot: string, sessionId: string): string {
  return path.join(sessionsDir(projectRoot), sanitizeSessionId(sessionId));
}

