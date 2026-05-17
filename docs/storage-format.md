# Storage Format

## Directory

```text
.ai-dev/
  sessions/
    <session-id>/
      meta.json
      chat.md
      trace.jsonl
      tools.jsonl
      turns/
        001-user.md
        001-assistant.md
  index.json
```

## meta.json

```json
{
  "id": "session-id",
  "provider": "claude",
  "projectRoot": "/path/to/project",
  "startedAt": "2026-05-17T00:00:00.000Z",
  "updatedAt": "2026-05-17T00:00:00.000Z",
  "endedAt": null,
  "turnCount": 1
}
```

## trace.jsonl

Append one raw event per line:

```jsonl
{"time":"...","provider":"claude","event":"UserPromptSubmit","payload":{}}
```

## tools.jsonl

Append normalized tool activity:

```jsonl
{"time":"...","tool":"Bash","input":{"command":"npm test"},"output":{}}
```

## chat.md

```md
# AI Dev Chat

Provider: Claude Code
Session: session-id
Project: /path/to/project

## Turn 1 - User

...

## Turn 1 - Assistant

...
```
