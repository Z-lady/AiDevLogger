# Codex Task Prompt

You are implementing the MVP for **AI Dev Logger**.

Read and follow:

- `AI_EXECUTION_SPEC.md`
- `docs/mvp-acceptance.md`
- `docs/phases-full.md`
- `docs/architecture.md`
- `docs/storage-format.md`

## Core requirement

Implement the full MVP, not only Phase 1.

However, implement it in clean, reviewable phases. Each phase must be small enough to review, but you should continue to the next phase after the previous one passes unless a hard blocker appears.

## Product goal

After implementation, a user should be able to run:

```bash
npm install
npm run build
node dist/cli.js scan claude
node dist/cli.js enable claude --scope local
claude
node dist/cli.js list
node dist/cli.js open <session-id>
```

When Claude Code hooks fire, AI Dev Logger should write session records under:

```text
.ai-dev/sessions/<session-id>/
  meta.json
  chat.md
  trace.jsonl
  tools.jsonl
  turns/
```

## Very important

Do not implement a wrapper around `claude`.
Do not require users to run `ai-dev-logger claude`.
The primary integration path is Claude Code hooks.

The CLI may provide management commands such as `scan`, `enable`, `disable`, `status`, `list`, `open`, and `hook`.
