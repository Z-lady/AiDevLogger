# AI Dev Logger MVP Execution Specification

Version: 0.2 full-MVP
Language: TypeScript
Runtime: Node.js
Target integration: Claude Code hooks
Primary OS targets: macOS and Windows

## 1. Problem

Developers use AI CLIs such as Claude Code, Codex, and QoderCLI in terminal sessions. When a terminal is closed or the computer restarts, prior terminal-visible AI conversations are difficult to recover. The goal is to persist AI development sessions into project-local files.

## 2. Product definition

AI Dev Logger is a local npm-distributed CLI tool that registers Claude Code hooks and records AI development conversations into `.ai-dev/sessions`.

Users should continue to run Claude Code normally:

```bash
claude
```

They should not need to use a wrapper command.

## 3. Why hook-first

Wrapper/terminal-capture was rejected as the main path because TUI output, ANSI control sequences, spinners, redraws, and stderr traces make clean chat reconstruction unreliable.

Hook-first is preferred because Claude Code can call user-defined commands at lifecycle events and pass JSON context to hook handlers via stdin.

## 4. MVP scope

Implement the full MVP:

1. `scan claude`
2. `enable claude --scope local|project|user`
3. `disable claude --scope local|project|user`
4. `status claude`
5. `hook claude`
6. `list`
7. `open <session-id>`
8. Storage generation under `.ai-dev/sessions`

## 5. Out of scope for MVP

Do not implement:

- Web UI
- Vector search
- Cloud sync
- Multi-provider adapters beyond Claude
- Codex hooks
- Qoder hooks
- Terminal recording wrapper as primary mode
- AI-generated summaries
- Security policy enforcement/blocking

## 6. Hook events to support

Minimum:

- `SessionStart`
- `UserPromptSubmit`
- `PostToolUse`
- `Stop`
- `SessionEnd`

Optional if payloads are available:

- `StopFailure`
- `PreToolUse`

If event payload fields differ from expectations, store raw event in `trace.jsonl` and degrade gracefully.

## 7. Safety principle

The hook handler must never break Claude Code usage. On unexpected errors, it should write an internal error log if possible and exit `0`, unless implementing a future explicit blocking/security feature. MVP logger is passive.

## 8. Storage principle

Use append-only files where possible:

- `trace.jsonl` for raw events
- `tools.jsonl` for tool events
- `turns/*.md` for user/assistant turn content

Rebuild `chat.md` from turn files after user/assistant turn changes.

## 9. Code quality

- Strict TypeScript.
- No broad `any` unless payload is intentionally unknown.
- Separate adapters, storage, command utilities, JSON file utilities.
- Idempotent enable/disable.
- Preserve existing user settings.
- Backup files before modifying settings.
- Avoid heavy dependencies.
