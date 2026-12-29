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

When a turn fails, the session goes on. The conversation keeps what the turn did and the files it changed stay changed;
[`/undo`](./workflows-and-undo#undo) takes the turn back.

## Slash commands

| Command | Purpose |
| :--- | :--- |
| `/help` | Show the commands and shortcuts. |
| `/model [name]` | Show the selected model, or use another one from the next turn on: one given with `--models`, `ISH_MODELS` or a settings file. |
| `/plan [task]` | Enter plan mode and show the current plan; with a task, start planning it. |
| `/compact [instructions]` | Replace the older conversation with a summary. |
| `/undo` | Restore the latest turn’s checkpoint. See [undo](./workflows-and-undo#undo). |
| `/clear` | Start a new conversation; the one before stays stored. |
| `/status` | Show the workspace, mode, model, sandbox, trust, message count, background jobs, waiting messages and cost. |
| `/history` | Show the conversation history. |
| `/context` | Show the loaded workspace context. |
| `/skills` | Show the loaded skills. There are some only with `--skills`. |
| `/exit` (`/quit`, `/q`) | Leave the session. |

A model is a name: `ish code` sends it to the configured provider as written, a colon included.

## What the model is told

The interactive session uses the same [`coding` preset](../coding/preset) as a headless run: the same four tools and
the same short prompt. The workspace's `AGENTS.md`, `CLAUDE.md` and `.agents/AGENTS.md` are appended to the prompt,
verbatim and in that order, after any instructions you set.

`/compact` invokes the session’s compaction operation. It uses the same engine as automatic
[conversation compaction](../context/conversation-compaction). A session can cancel the operation.
With commands enabled, slash commands run as their own turns and are not sent to the model.
