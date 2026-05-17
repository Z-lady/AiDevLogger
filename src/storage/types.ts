export interface SessionMeta {
  id: string;
  provider: "claude";
  projectRoot: string;
  startedAt: string;
  updatedAt: string;
  endedAt: string | null;
  turnCount: number;
}

export interface StoredTraceEvent {
  time: string;
  provider: "claude";
  event: string;
  payload: unknown;
}

export interface StoredToolEvent {
  time: string;
  tool: string;
  input?: unknown;
  output?: unknown;
}

