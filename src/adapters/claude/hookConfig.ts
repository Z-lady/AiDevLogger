export const LOGGER_HOOK_COMMAND = "ai-dev-logger hook claude";
export const LOGGER_HOOK_MARKER = "hook claude";
export const CLAUDE_HOOK_EVENTS = [
  "SessionStart",
  "UserPromptSubmit",
  "PostToolUse",
  "Stop",
  "SessionEnd",
] as const;

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function containsLoggerHook(value: unknown): boolean {
  if (typeof value === "string") {
    return value.includes(LOGGER_HOOK_COMMAND) || value.includes(LOGGER_HOOK_MARKER);
  }

  if (Array.isArray(value)) {
    return value.some((item) => containsLoggerHook(item));
  }

  if (isObject(value)) {
    return Object.values(value).some((item) => containsLoggerHook(item));
  }

  return false;
}

function loggerHookGroup(command: string): JsonObject {
  return {
    hooks: [
      {
        type: "command",
        command,
      },
    ],
  };
}

function normalizeLoggerHookCommand(value: unknown, command: string): void {
  if (Array.isArray(value)) {
    for (const item of value) {
      normalizeLoggerHookCommand(item, command);
    }
    return;
  }

  if (!isObject(value)) {
    return;
  }

  if (typeof value.command === "string" && containsLoggerHook(value.command)) {
    value.command = command;
  }

  for (const item of Object.values(value)) {
    normalizeLoggerHookCommand(item, command);
  }
}

export function addLoggerHooks(
  settings: JsonObject,
  command = LOGGER_HOOK_COMMAND,
): { settings: JsonObject; enabledEvents: string[] } {
  const hooks = isObject(settings.hooks) ? settings.hooks : {};
  settings.hooks = hooks;

  const enabledEvents: string[] = [];

  for (const event of CLAUDE_HOOK_EVENTS) {
    const existing = Array.isArray(hooks[event]) ? hooks[event] : [];
    if (!existing.some((entry) => containsLoggerHook(entry))) {
      existing.push(loggerHookGroup(command));
    } else {
      normalizeLoggerHookCommand(existing, command);
    }
    hooks[event] = existing;
    enabledEvents.push(event);
  }

  return { settings, enabledEvents };
}

function removeLoggerHooksFromGroup(group: unknown): unknown | undefined {
  if (!isObject(group)) {
    return containsLoggerHook(group) ? undefined : group;
  }

  if (!Array.isArray(group.hooks)) {
    return containsLoggerHook(group) ? undefined : group;
  }

  const remainingHooks = group.hooks.filter((hook) => !containsLoggerHook(hook));
  if (remainingHooks.length === 0) {
    return undefined;
  }

  return { ...group, hooks: remainingHooks };
}

export function removeLoggerHooks(settings: JsonObject): {
  settings: JsonObject;
  disabledEvents: string[];
} {
  const hooks = isObject(settings.hooks) ? settings.hooks : undefined;
  const disabledEvents: string[] = [];

  if (!hooks) {
    return { settings, disabledEvents };
  }

  for (const [event, value] of Object.entries(hooks)) {
    if (!Array.isArray(value)) {
      if (containsLoggerHook(value)) {
        delete hooks[event];
        disabledEvents.push(event);
      }
      continue;
    }

    const before = value.length;
    const filtered = value
      .map((group) => removeLoggerHooksFromGroup(group))
      .filter((group): group is unknown => group !== undefined);

    if (filtered.length !== before || value.some((group) => containsLoggerHook(group))) {
      disabledEvents.push(event);
    }

    if (filtered.length === 0) {
      delete hooks[event];
    } else {
      hooks[event] = filtered;
    }
  }

  return { settings, disabledEvents };
}
