---
title: ISH Code CLI
description: "Install and run ISH Code, the standalone Rust coding-agent CLI built on the Isolated State Harness runtime."
---

# ISH Code: Rust Coding-Agent CLI

[`ish-code`](https://github.com/ish-harness/ish-code) is a separate Rust
application built on the `ish-harness` runtime. It adds coding-oriented
workspace tools and command-line workflows; it is not required to use the
language SDKs and is not the `ish-server` Control Plane service.

The current `ish-code` crate version is 0.1.3, matching `ish-harness` 0.1.3.
The installer builds both public source repositories locally rather than
downloading a prebuilt binary. It supports macOS and Linux and requires Git and
Rust 1.97 or newer.

## Install

```sh
curl -fsSL https://raw.githubusercontent.com/ish-harness/ish-code/main/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
ish-code --help
```

The installer places the binary in `~/.local/bin` by default and does not edit
shell startup files. Set `ISH_CODE_INSTALL_DIR` to choose another location.
For reproducible builds, set `ISH_CODE_REF` and `ISH_HARNESS_REF` to the source
branch or tag you want the installer to build.

## Run a task

Set the credentials for your configured model provider before running a task.
For OpenAI-compatible providers, set `OPENAI_API_KEY`; `OPENAI_BASE_URL` can
select a compatible endpoint.

```sh
export OPENAI_API_KEY="your-api-key"
ish-code run \
  --task-file ./task.md \
  --workspace ./workspace \
  --model gpt-4o-mini \
  --mode auto \
  --output-format json \
  --subagents \
  --planner \
  --max-turns 25 \
  --db ./ish-run.sqlite
```

### `run` Options

- **Task input:** Pass an inline task (`ish-code run "..."`), `--task-file PATH`, or `--task-file -` (standard input), using one form at a time.
- **Model & credentials:** Defaults to `ISH_MODEL`, `OPENAI_MODEL`, `AZURE_AI_MODEL`, or `gpt-4o-mini`, using `OPENAI_API_KEY` or `AZURE_AI_API_KEY` (plus `OPENAI_BASE_URL` for compatible endpoints).
- **Execution defaults:** Runs in the current directory with `--mode auto`, subagents and planner enabled, and `--max-turns 25` (override with `--no-subagents`, `--no-planner`, `--output-format json`, or `--db PATH` for SQLite persistence).

### Modes (`code` vs `run`)

| Mode | Behavior |
| :--- | :--- |
| `readonly` | Omits file-write and shell-execution tools. |
| `ask` | Interactive `code` prompts for confirmation before writes/commands; headless `run` declines gated mutations. |
| `auto` | Enables file edits and host-shell execution without prompting (use a disposable workspace for untrusted tasks). |

The `code` subcommand starts the interactive coding workflow; `eval`, `serve-acp`, and `serve-mcp` are also included. See the [ish-code README](https://github.com/ish-harness/ish-code#readme) for full command details.
