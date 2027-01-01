---
title: ish code
description: "Install and run ish code, the coding agent in the single ish binary: interactive sessions, headless runs, ACP and MCP servers, built on the ish-harness runtime."
---

# `ish code`: the coding agent CLI

`ish code` is the coding agent of the single `ish` binary. It is part of the
[`ish-harness`](https://github.com/ish-harness/ish-harness) workspace (the
`crates/ish-code` library crate; the `ish-cli` crate builds the binary), so it runs on the same Rust loop, tools,
compaction and session store that the six SDKs use. It is not required to use the SDKs and is not the `ish-server`
Control Plane.

Before 0.2.1 it was a separate application called `ish-code`. That binary and its `install.sh` are gone: every
`ish-code ...` command is now `ish code ...` with the same arguments.

## Install

Install the `ish` binary with Cargo, or download the release tarball.

```sh
cargo install ish-cli
ish --version
ish code --help
```

`cargo install ish-cli` builds without OpenSSL (it uses `rustls`) and needs Rust 1.97 or newer.

Release archives contain one `ish` binary and a separate SHA-256 checksum. The workflow
packages Linux musl and macOS archives as `.tar.gz`, and Windows archives as `.zip`.
Check the release notes for the signing and notarization status of the archive you download.

For example, after downloading a Linux or macOS archive and its checksum, substitute the
version and target in these commands.

```sh
sha256sum -c ish-<version>-<target>.tar.gz.sha256
tar -xzf ish-<version>-<target>.tar.gz
./ish-<version>-<target>/ish --version
```

On macOS, use `shasum -a 256 -c` if `sha256sum` is unavailable. On Windows, verify the
archive against its published SHA-256 checksum, then extract the ZIP and run `ish.exe`.

The repository's `scripts/install_ish.sh` does the same steps and installs the binary to `~/.local/bin`
(or `ISH_INSTALL_DIR`): `ISH_VERSION=<version> sh install_ish.sh`.

`ish --version` and `ish code --version` print the version last.

## Sign in

Run `ish code login` to select a provider and store its key. Use `ish code status` to
inspect the key source and `ish code logout` to remove the stored key. Explicit flags
and environment variables take precedence over the stored key.

`login` stores the key in the macOS Keychain or the Windows Credential Manager. On Linux and other systems it
goes into `credentials.json` in ish code's folder, which only its owner can read; the key is not encrypted there.
`ISH_CREDENTIAL_STORE=file` uses that file on every system. A stored key is used only for the provider address
it was stored for.

Signing in is done with the CLI, or by an ACP client through the terminal sign-in method. The SDKs and the HTTP
server have no sign-in operation. See [session controls](./ui/session-recipes) for the ACP sign-in methods.

## Run a task

Set the credentials for your model provider (the *name* of the variable can be changed with `--api-key-env`), then
give `ish code run` a task. A run needs no terminal: it never prompts, every tool runs by itself, and the only network
call `ish` itself makes is to the model.

```sh
export OPENAI_API_KEY="your-api-key"

# One inline task, read-only: the agent can look but not change anything.
ish code run "Summarize the repository structure" --workspace . --mode readonly

# A task from a file, with the JSON result on standard output.
ish code run --task-file ./task.md --workspace ./workspace --model my-model --output-format json

# A task from standard input.
cat ./task.md | ish code run --task-file - --workspace ./workspace
```

The default request carries exactly four tools: `bash`, `read`, `edit` and `write`. See the
[`coding` preset](./coding/preset) for what that means and why.

## Commands

| Command | Use |
| :--- | :--- |
| `ish code` | Interactive workspace session with streaming and slash commands ([guide](./ish-code/interactive)). |
| `ish code run "<prompt>"` | One headless task for shells, CI and benchmark runners ([guide](./ish-code/headless-and-ci)). |
| `ish code settings --format json` | Print what a `run` with the same flags and variables would do. |
| `ish code eval <jsonl>` | Run a JSONL task set. |
| `ish code serve-acp` | The Agent Client Protocol server over stdio, for editors ([guide](./ish-code/ide-integration)). |
| `ish code serve-mcp` | An MCP stdio server that exposes a `run` tool. |
| `ish code login`, `logout`, `status` | Store, remove or show the key of a provider ([sign in](#sign-in)). |
| `ish code trust [path]` | Show what a folder's `.ish/settings.json` asks for and accept or decline it; `--remove` takes the answers back. See [permissions and settings](./permissions-and-settings). |

The generic `ish run` command (a headless runner without the coding preset) stays beside `ish code`; in read-only
mode it mounts `read`, `grep` and `glob`.

## Permission modes

| Mode | Behavior |
| :--- | :--- |
| `readonly` | Mounts only `read`, `grep` and `glob`. No shell, no `edit`, `write` or `delete`. |
| `ask` | Interactive sessions ask before `bash`, `write`, `edit` and `delete`. Headless runs have no terminal and refuse `ask`. |
| `plan` | Interactive and ACP sessions: read-only tools, and the agent presents a plan for approval. |
| `auto` | Every tool runs without asking. Use a disposable workspace for untrusted tasks. |

`readonly` is the only mode that keeps the agent from changing files. The workspace boundary covers ish's own file
tools, not the shell; see [shell, jobs and isolation](./coding/shell-and-jobs).

## Where to go next

- [Headless runs and CI](./ish-code/headless-and-ci): every flag and `ISH_*` variable, exit statuses, the JSON result.
- [Interactive sessions](./ish-code/interactive): slash commands and approvals.
- [Editors: ACP and MCP](./ish-code/ide-integration): `ish code serve-acp` and `serve-mcp`.
- [Sandboxing and safety](./ish-code/sandboxing-and-safety), [subagents and planning](./ish-code/subagents-and-planning),
  [undo and recovery](./ish-code/workflows-and-undo).
- [Submitting `ish code` to a leaderboard](./ish-code/leaderboard-submission).
- [Compared with other coding CLIs](./comparisons/coding-clis).

The old `ish-code` repository is kept for a future terminal UI that is a client of ish through ACP and the
[session events](./ui/events-and-sessions); it holds no CLI.
