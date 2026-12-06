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
ish-code run "Summarize this workspace" --workspace . --model gpt-4o-mini --mode readonly
```

`run` is the headless task command. It accepts a task as an argument or through
`--task-file`; use `--task-file -` to read the task from standard input. Use
`--output-format json` to write the serialized agent result to standard output.

The `code` command provides the interactive coding workflow. In `ask` mode,
interactive runs show proposed changes and commands for confirmation. A
headless `ask` run declines mutations because no person is available to review
them. `readonly` does not mount write or process tools. `auto` enables file
changes and host-shell execution without a confirmation prompt; use it only
when that behavior is intended.

The CLI also includes `eval`, `serve-acp`, and `serve-mcp` commands. See the
[ish-code README](https://github.com/ish-harness/ish-code#readme) for their
current options and details.
