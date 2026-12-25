---
title: Sessions and checkpoints
description: Stored sessions, replay, permissions, MCP and restoring a turn.
---

# Sessions and checkpoints

Start a session with `agent.start_session`, or load one with `agent.load_session`. A session
stores events, conversation, settings and checkpoints. Prompt it with `prompt` or `prompt_parts`
and consume the returned stream. `events` replays the log after a sequence number and then follows
live events. A cancelled turn leaves the session usable. Closing a session ends its unfinished calls
and, unless isolated, its background jobs. Deleting the stored session removes its log and files.

Use `sessions` and `search_sessions` on the agent to find stored sessions. A session has a title
that can be changed with `set_title`. `history` reads a page backwards; `fork` opens a new session
from the conversation or a selected checkpoint. `enqueue` can queue a message for the next turn
or steer the running one at its next step. The queue can be inspected, edited, removed or resumed.
A cancelled, failed or reloaded turn holds the queue until it is resumed.

## Checkpoints and undo

Each prompt records a checkpoint when available, including in folders without Git. List checkpoints
and inspect their file changes before restoring files, conversation or both. Restore reports conflicts
with edits made by the user or another session. Check the result for unavailable or unattributed
changes. The CLI's `/undo` uses the same session checkpoint mechanism, including after a restart.
Old Git references under `refs/ish/undo/` are not used or removed by 0.2.1.

## MCP servers

Pass session-scoped MCP server specifications at start or load. They start with the session and stop
when it closes. Loading without a list uses the saved definitions; an empty list starts none; a new
list replaces the saved definitions. Server environment and header values are not stored. Supply
the server definitions again when loading a session that used them. Put credentials in `env` or
`headers`, never in command arguments or URL paths. MCP read-only hints from HTTP clients are
not trusted by ish-server; the host must configure trusted servers.

See [permissions and settings](./permissions-and-settings), [MCP](./integrations/protocols/mcp)
and the [UI contract overview](./ui/events-and-sessions) for controls and transport details.
