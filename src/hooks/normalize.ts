import type { SupportedModel } from "../types/models.js";
import type { NormalizedEvent } from "../types/storage.js";

type RawHookInput = Record<string, unknown>;

function asRecord(value: unknown): RawHookInput {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RawHookInput)
    : {};
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function contentFromMessage(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value;

  const record = asRecord(value);
  const content = record.content;
  if (typeof content === "string" && content.trim()) return content;

  if (Array.isArray(content)) {
    const chunks = content
      .map((item) => {
        if (typeof item === "string") return item;
        const chunk = asRecord(item);
        return asString(chunk.text) ?? asString(chunk.content);
      })
      .filter((item): item is string => Boolean(item));

    if (chunks.length > 0) return chunks.join("\n");
  }

  return undefined;
}

function eventName(raw: RawHookInput): string {
  return (
    asString(raw.hook_event_name) ??
    asString(raw.event_name) ??
    asString(raw.event) ??
    asString(raw.type) ??
    "Unknown"
  );
}

function sessionId(raw: RawHookInput): string {
  return (
    asString(raw.session_id) ??
    asString(raw.sessionId) ??
    asString(raw.conversation_id) ??
    "unknown-session"
  );
}

function cwd(raw: RawHookInput): string {
  return asString(raw.cwd) ?? asString(raw.project_root) ?? process.cwd();
}

function timestamp(raw: RawHookInput): string {
  return (
    asString(raw.timestamp) ?? asString(raw.time) ?? new Date().toISOString()
  );
}

function transcriptPath(raw: RawHookInput): string | undefined {
  return (
    asString(raw.transcript_path) ??
    asString(raw.transcriptPath) ??
    asString(process.env.QODER_TRANSCRIPT_PATH)
  );
}

function base(
  provider: SupportedModel,
  raw: RawHookInput,
): Omit<NormalizedEvent, "type"> {
  const baseEvent = {
    provider,
    sessionId: sessionId(raw),
    cwd: cwd(raw),
    timestamp: timestamp(raw),
    rawEventName: eventName(raw),
  };

  const path = transcriptPath(raw);
  return path ? { ...baseEvent, transcriptPath: path } : baseEvent;
}

function userContent(raw: RawHookInput): string | undefined {
  return (
    asString(raw.prompt) ??
    asString(raw.user_prompt) ??
    contentFromMessage(raw.message) ??
    contentFromMessage(raw.input)
  );
}

function assistantContent(raw: RawHookInput): string | undefined {
  return (
    asString(raw.last_assistant_message) ??
    asString(raw.assistant_message) ??
    asString(raw.response) ??
    contentFromMessage(raw.message) ??
    contentFromMessage(raw.output)
  );
}

export function normalizeHookEvent(
  provider: SupportedModel,
  input: unknown,
): NormalizedEvent | null {
  const raw = asRecord(input);
  const name = eventName(raw);
  const common = base(provider, raw);

  switch (name) {
    case "SessionStart":
    case "session_start":
      return { ...common, type: "session_start" };

    case "SessionEnd":
    case "session_end":
      return { ...common, type: "session_end" };

    case "UserPromptSubmit": {
      const content = userContent(raw);
      return content ? { ...common, type: "user", content } : null;
    }

    case "Stop": {
      const content = assistantContent(raw);
      if (content) return { ...common, type: "assistant", content };
      return { ...common, type: "session_end" };
    }

    case "PreToolUse":
    case "PostToolUse":
    case "PostToolUseFailure": {
      const toolName =
        asString(raw.tool_name) ??
        asString(raw.toolName) ??
        asString(process.env.QODER_TOOL_NAME) ??
        "unknown-tool";

      return {
        ...common,
        type: "tool",
        toolName,
        input: raw.tool_input ?? raw.input,
        output: raw.tool_output ?? raw.output,
        error: raw.error,
      };
    }

    default:
      return null;
  }
}
