# MVP Acceptance Criteria

## CLI acceptance

The following commands must exist:

```bash
ai-dev-logger scan claude
ai-dev-logger enable claude --scope local
ai-dev-logger disable claude --scope local
ai-dev-logger status claude
ai-dev-logger hook claude
ai-dev-logger list
ai-dev-logger open <session-id>
```

## Discovery acceptance

`scan claude` must output valid JSON and must not modify files.

## Enable acceptance

`enable claude --scope local` must write or update:

```text
.claude/settings.local.json
```

It must preserve unrelated settings and hooks.

## Disable acceptance

`disable claude --scope local` must remove only AI Dev Logger hook commands.

## Hook acceptance

Given simulated hook JSON via stdin:

```bash
echo '{"hook_event_name":"UserPromptSubmit","session_id":"test-session","cwd":"/tmp/project","prompt":"Hello"}' | ai-dev-logger hook claude
```

The logger must create project-local `.ai-dev/sessions/test-session/trace.jsonl` and write a user turn if enough fields are present.

## Storage acceptance

`chat.md` should be human-readable and should not contain raw terminal TUI output.

## Reliability acceptance

The hook handler must exit 0 even on unrecognized event payloads, after appending raw trace if possible.
