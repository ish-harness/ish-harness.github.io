---
title: ISH Code CLI
description: "Install and run ISH Code, the standalone Rust coding-agent CLI built on the Isolated State Harness runtime."
---

# ISH Code: Rust Coding-Agent CLI

[`ish-code`](https://github.com/ish-harness/ish-code) is a separate Rust
application built on the `ish-harness` runtime. It adds coding-oriented
workspace tools and command-line workflows; it is not required to use the
language SDKs and is not the `ish-server` Control Plane service.

The current `ish-code` crate version is 0.1.1, matching `ish-harness` 0.1.1.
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

`run` accepts either an inline task (`ish-code run "..."`) or `--task-file`;
use `--task-file -` to read from standard input. Do not pass both forms at once.
The workspace defaults to the current directory. The model defaults to
`ISH_MODEL`, `OPENAI_MODEL`, `AZURE_AI_MODEL`, then `gpt-4o-mini`; credentials
come from `OPENAI_API_KEY` or `AZURE_AI_API_KEY`. Set `OPENAI_BASE_URL` for an
OpenAI-compatible endpoint. Mode defaults to `auto`; subagents and planning are
enabled by default; the turn limit defaults to 25. `--no-subagents` and
`--no-planner` disable those features. Output defaults to text; `json` emits the
serialized agent result. `--db` is optional and selects the SQLite persistence
file.

`auto` permits writes and host-shell execution without a prompt, so use a
disposable workspace for untrusted tasks. Headless `ask` mode has no reviewer
and declines gated mutations. `readonly` omits mutation and process tools.

The `code` command provides the interactive coding workflow. In `ask` mode,
interactive runs show proposed changes and commands for confirmation. A
headless `ask` run declines mutations because no person is available to review
them. `readonly` does not mount write or process tools. `auto` enables file
changes and host-shell execution without a confirmation prompt; use it only
when that behavior is intended.

The CLI also includes `eval`, `serve-acp`, and `serve-mcp` commands. See the
[ish-code README](https://github.com/ish-harness/ish-code#readme) for their
current options and details.
