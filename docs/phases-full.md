# Full MVP Phases

Codex must implement all phases in order.

## Phase 1: Discovery / Scan

Implement:

```bash
ai-dev-logger scan claude
```

Requirements:

- Detect `claude` in PATH.
- Get command path.
- Try `claude --version`.
- Detect settings paths:
  - `~/.claude/settings.json`
  - `<cwd>/.claude/settings.json`
  - `<cwd>/.claude/settings.local.json`
- Read and parse settings if present.
- Detect existing `ai-dev-logger hook claude` marker.
- Output stable JSON.

## Phase 2: Enable Claude Hook

Implement:

```bash
ai-dev-logger enable claude --scope local
ai-dev-logger enable claude --scope project
ai-dev-logger enable claude --scope user
```

Requirements:

- Default scope: `local`.
- Create missing `.claude` directory if needed.
- Create settings file if needed.
- Preserve existing settings.
- Preserve existing hooks.
- Add AI Dev Logger hooks idempotently.
- Backup existing settings before write.
- Add hooks for:
  - `SessionStart`
  - `UserPromptSubmit`
  - `PostToolUse`
  - `Stop`
  - `SessionEnd`
- Hook command should be:
  - global install assumption: `ai-dev-logger hook claude`
- Output changed file path and enabled events.

## Phase 3: Disable and Status

Implement:

```bash
ai-dev-logger disable claude --scope local
ai-dev-logger status claude
```

Requirements:

- Disable removes only hook entries whose command contains marker `ai-dev-logger hook claude`.
- Do not remove unrelated user hooks.
- If event arrays become empty after removal, remove or leave empty consistently, but document behavior.
- Status should show per-scope enabled state.

## Phase 4: Hook Handler

Implement:

```bash
ai-dev-logger hook claude
```

Requirements:

- Read stdin as JSON.
- Determine event name.
- Determine cwd/project root.
- Determine session id.
- Append raw event to `trace.jsonl`.
- Never throw uncaught exceptions.
- Exit 0 on logger failures after writing diagnostics where possible.

## Phase 5: Storage

Implement storage files:

```text
.ai-dev/sessions/<session-id>/
  meta.json
  chat.md
  trace.jsonl
  tools.jsonl
  turns/
    001-user.md
    001-assistant.md
```

Minimum behavior:

- `SessionStart`: initialize `meta.json`.
- `UserPromptSubmit`: create next user turn file.
- `PostToolUse`: append to `tools.jsonl`.
- `Stop`: create assistant turn file if assistant text is available, then rebuild `chat.md`.
- `SessionEnd`: update `meta.json.endedAt`.

If assistant final text is not directly in Stop payload, store the raw Stop event and leave a clear placeholder in `chat.md`.

## Phase 6: List / Open

Implement:

```bash
ai-dev-logger list
ai-dev-logger open <session-id>
```

Requirements:

- `list` reads `.ai-dev/sessions` in current project.
- Show session id, provider, startedAt, updatedAt, turnCount.
- `open` should locate session and print path to `chat.md` at minimum.
- Cross-platform behavior: do not require macOS-only `open` command.

## Phase 7: Verification

Codex must run:

```bash
npm run typecheck
npm run build
```

Then manually test at least:

```bash
node dist/cli.js scan claude
node dist/cli.js status claude
```

Do not claim runtime hook integration is fully verified unless actually tested with Claude Code firing hooks.
