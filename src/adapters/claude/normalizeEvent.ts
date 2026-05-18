export interface NormalizedClaudeEvent {
  eventName: string;
  cwd: string;
  sessionId: string;
  transcriptPath?: string;
  userText?: string;
  assistantText?: string;
  toolName?: string;
  toolInput?: unknown;
  toolOutput?: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstString(payload: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }

  return undefined;
}

export function normalizeClaudeEvent(payload: unknown): NormalizedClaudeEvent {
  const event = isObject(payload) ? payload : {};
  const eventName =
    firstString(event, ["hook_event_name", "event_name", "eventName", "event"]) ?? "Unknown";
  const cwd = firstString(event, ["cwd", "project_root", "projectRoot"]) ?? process.cwd();
  const fallbackSession = `session-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const sessionId =
    firstString(event, ["session_id", "sessionId", "conversation_id", "conversationId"]) ??
    fallbackSession;
  const normalized: NormalizedClaudeEvent = {
    eventName,
    cwd,
    sessionId,
  };

  const userText = firstString(event, ["prompt", "user_prompt", "userPrompt", "message", "text"]);
  const assistantText = firstString(event, [
    "assistant_text",
    "assistantText",
    "response",
    "final_response",
    "finalResponse",
    "completion",
    "output_text",
  ]);
  const toolName = firstString(event, ["tool_name", "toolName", "name", "tool"]);
  const transcriptPath = firstString(event, ["transcript_path", "transcriptPath"]);

  if (transcriptPath !== undefined) normalized.transcriptPath = transcriptPath;
  if (userText !== undefined) normalized.userText = userText;
  if (assistantText !== undefined) normalized.assistantText = assistantText;
  if (toolName !== undefined) normalized.toolName = toolName;
  if ("tool_input" in event || "input" in event || "parameters" in event) {
    normalized.toolInput = event.tool_input ?? event.input ?? event.parameters;
  }
  if ("tool_output" in event || "output" in event || "result" in event) {
    normalized.toolOutput = event.tool_output ?? event.output ?? event.result;
  }

  return normalized;
}
