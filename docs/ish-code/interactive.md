---
id: interactive
title: Interactive sessions
description: "Start an interactive ish code session: slash commands, permission modes and approval prompts."
---

# Interactive sessions

`ish code` with no subcommand starts an interactive session in a terminal. The agent reads files, proposes edits,
runs commands and tracks a plan, and the session applies your permission mode before anything changes.

```sh
export OPENAI_API_KEY="your-api-key"
ish code --workspace . --model my-model --mode ask
```

In `ask` mode, `bash`, `write`, `edit` and `delete` show a preview and wait for your confirmation. `auto` runs every
tool without asking, and `readonly` mounts only `read`, `grep` and `glob`. Headless runs never ask; see
[headless runs](./headless-and-ci).

With `--db PATH`, the full outputs of the session's tools are kept in `<PATH>.tool-output`, readable by their owner only.
Without it they go to a temporary folder that is removed on exit. See
[the output cap](../context/tool-output-management).

## Slash commands

| Command | Purpose |
| :--- | :--- |
| `/help` | Show the commands and shortcuts. |
| `/model` | Show the selected model. To change it, restart with `--model`. |
| `/plan` | Show the current structured plan. |
| `/compact` | Compact the conversation now. See [compaction](../context/conversation-compaction). |
| `/undo` | Restore the workspace to its state before the latest agent turn (Git workspaces). |
| `/clear` | Clear the active conversation. |
| `/status` | Show the workspace and the number of messages. |
| `/history` | Show the conversation history. |
| `/context`, `/skills` | Show the loaded workspace context and skills. |
| `/exit` (`/quit`, `/q`) | Leave the session. |

## What the model is told

The interactive session uses the same [`coding` preset](../coding/preset) as a headless run: the same four tools and
the same short prompt. The workspace's `AGENTS.md`, `CLAUDE.md` and `.agents/AGENTS.md` are appended to the prompt,
verbatim and in that order, after any instructions you set.

`/compact` runs the same compaction the engine runs on its own when a request would stop fitting the window. It is a
manual trigger, not a different algorithm.
