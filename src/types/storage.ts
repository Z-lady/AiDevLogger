import type { SupportedModel } from "./models.js";

export interface SessionMeta {
  id: string;
  provider: SupportedModel;
  cwd: string;
  startedAt: string;
  updatedAt: string;
  endedAt?: string;
  transcriptPath?: string;
  messageCount: number;
}

export interface BaseNormalizedEvent {
  provider: SupportedModel;
  sessionId: string;
  cwd: string;
  timestamp: string;
  rawEventName?: string;
  transcriptPath?: string;
}

export interface SessionStartEvent extends BaseNormalizedEvent {
  type: "session_start";
}

export interface SessionEndEvent extends BaseNormalizedEvent {
  type: "session_end";
}

export interface UserMessageEvent extends BaseNormalizedEvent {
  type: "user";
  content: string;
}

export interface AssistantMessageEvent extends BaseNormalizedEvent {
  type: "assistant";
  content: string;
}

export interface ToolEvent extends BaseNormalizedEvent {
  type: "tool";
  toolName: string;
  input?: unknown;
  output?: unknown;
  error?: unknown;
}

export type NormalizedEvent =
  | SessionStartEvent
  | SessionEndEvent
  | UserMessageEvent
  | AssistantMessageEvent
  | ToolEvent;

export interface SessionSummary extends SessionMeta {
  chatPath: string;
  eventPath: string;
}
