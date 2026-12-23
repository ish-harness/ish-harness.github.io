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

In `ask` mode, `bash`, `write` and `edit` show a preview and wait for your confirmation. `auto`, the default, runs every
tool without asking, and `readonly` mounts only `read`, `grep` and `glob`. Headless runs never ask; see
[headless runs](./headless-and-ci).

With `--db PATH`, the full outputs of the session's tools are kept in `<PATH>.tool-output`, readable by their owner only.
Without it they go to a temporary folder that is removed on exit. See
[the output cap](../context/tool-output-management).

Ctrl-C cancels the running turn and the session goes on. At the prompt it ends the session with exit status 130.

When a turn fails, the conversation goes back to what it was before the turn. Files the turn changed stay changed;
[`/undo`](./workflows-and-undo#undo) puts them back.

## Slash commands

| Command | Purpose |
| :--- | :--- |
| `/help` | Show the commands and shortcuts. |
| `/model` | Show the selected model. To change it, restart with `--model`. |
| `/plan` | Show the current structured plan. There is one only with `--planner`. |
| `/compact` | Drop the oldest turns from the conversation now. See below. |
| `/undo` | Put back the files and the conversation as they were before the latest agent turn (Git workspaces). See [undo](./workflows-and-undo#undo). |
| `/clear` | Clear the active conversation. |
| `/status` | Show the workspace and the number of messages. |
| `/history` | Show the conversation history. |
| `/context` | Show the workspace folder and the mode. |
| `/skills` | Show the loaded skills. There are some only with `--skills`. |
| `/exit` (`/quit`, `/q`) | Leave the session. |

## What the model is told

The interactive session uses the same [`coding` preset](../coding/preset) as a headless run: the same four tools and
the same short prompt. The workspace's `AGENTS.md`, `CLAUDE.md` and `.agents/AGENTS.md` are appended to the prompt,
verbatim and in that order, after any instructions you set.

`/compact` keeps the most recent whole turns, at most 12 messages, and drops the older ones. The latest turn is always
kept whole. It makes no model call and writes no summary. This is not the
[compaction](../context/conversation-compaction) the engine runs on its own when a request would stop fitting the window,
which does summarize.
