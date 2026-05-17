# Architecture

## High-level flow

```text
User runs claude normally
        |
        v
Claude Code lifecycle event fires
        |
        v
Claude Code runs configured command hook
        |
        v
ai-dev-logger hook claude receives JSON on stdin
        |
        v
Event is normalized and written to project-local storage
        |
        v
.ai-dev/sessions/<session-id>/chat.md etc.
```

## Modules

```text
src/
  cli.ts
  commands/
    scan.ts
    enable.ts
    disable.ts
    status.ts
    list.ts
    open.ts
    hook.ts
  adapters/
    claude/
      paths.ts
      scan.ts
      settings.ts
      hookConfig.ts
      normalizeEvent.ts
      types.ts
  hooks/
    claudeHook.ts
  storage/
    types.ts
    project.ts
    session.ts
    chat.ts
    trace.ts
    tools.ts
    index.ts
  utils/
    command.ts
    fs.ts
    json.ts
    path.ts
    platform.ts
    logger.ts
```

## Command responsibilities

- `scan claude`: read-only environment discovery.
- `enable claude`: safely inject hook config.
- `disable claude`: remove only AI Dev Logger hook entries.
- `status claude`: show whether logger is enabled.
- `hook claude`: internal hook command called by Claude Code.
- `list`: list local sessions.
- `open`: print or open a session chat file.

## Adapter responsibilities

The Claude adapter knows where Claude settings files live and how Claude hook config should be represented.

## Storage responsibilities

Storage is provider-neutral. It receives normalized events and writes the project-local `.ai-dev` structure.
