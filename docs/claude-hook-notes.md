# Claude Code Hook Notes

Claude Code hooks are user-defined commands, HTTP endpoints, or prompts that execute at lifecycle points.

Relevant events for this MVP:

- `SessionStart`
- `UserPromptSubmit`
- `PostToolUse`
- `Stop`
- `SessionEnd`

Command hooks receive JSON context on stdin.

Settings files of interest:

- User: `~/.claude/settings.json`
- Project: `<project>/.claude/settings.json`
- Local: `<project>/.claude/settings.local.json`

A hook config conceptually looks like:

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "matcher": "",
        "hooks": [
          {
            "type": "command",
            "command": "ai-dev-logger hook claude"
          }
        ]
      }
    ]
  }
}
```

The implementation must preserve unrelated hook entries.
