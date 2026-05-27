export interface Session {
  id: string;
  model: string;
  cwd: string;
  startTime: string; // ISO 8601
  endTime?: string;
  messageCount: number;
}

export interface TranscriptMessage {
  id: string;
  sessionId: string;
  timestamp: string; // ISO 8601
  direction: "input" | "output";
  content: string;
}

export interface ProjectInfo {
  hash: string;
  cwd: string;
  name: string;
  gitRemote?: string;
  gitBranch?: string;
}
