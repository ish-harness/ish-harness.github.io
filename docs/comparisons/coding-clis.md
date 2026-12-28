---
title: "ish code vs Claude Code, Codex CLI, OpenCode, and Aider"
description: "Compare ish code (ISH Code CLI) against Claude Code, Codex CLI, OpenCode, and Aider across runtime architecture, model provider support, workspace modes, and extensibility."
---

# `ish code` vs Other Coding Agent CLIs

**`ish code`** is the Rust coding-agent CLI (a subcommand of the single `ish` binary) built on the **`ish-harness`** (**Isolated State Harness**) runtime. Here is how `ish code` compares with **Claude Code**, **Codex CLI**, **OpenCode**, and **Aider**.

---

## At a Glance

| Dimension | `ish code` | Claude Code | Codex CLI | OpenCode | Aider |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Implementation** | Rust (`ish-harness` runtime) | TypeScript / Node.js | Rust / TypeScript | Go / TypeScript | Python |
| **Model Providers** | OpenAI-compatible, Anthropic, Gemini, local endpoints | Anthropic Claude | OpenAI | Multi-provider | Multi-provider |
| **Execution Modes** | `readonly`, `ask`, `plan` and `auto`, with an optional OS or container sandbox | Interactive / auto-accept | Sandbox / approval modes | Interactive / auto | Git-backed edit loop |
| **Shared SDK Runtime** | Built on `ish-harness` (same engine as 6 SDKs) | Standalone CLI | Standalone CLI | Standalone CLI | Standalone CLI |
| **Headless Automation** | `ish code run --task-file ...` | `claude -p` | `codex exec` | Non-interactive mode | `--message` |

---

## What Makes `ish code` Different

1. **Built on `ish-harness`:** `ish code` is not a one-off wrapper script—it runs on the exact same Rust execution loop, context compaction, tool backend, and SQLite WAL persistence layer available to applications using the [`ish-harness` SDKs](../getting-started/sdks).
2. **Provider-Agnostic by Default:** Configure `OPENAI_API_KEY` + `OPENAI_BASE_URL` for OpenAI or any OpenAI-compatible local/hosted endpoint, or target Anthropic and Gemini models without switching tools.
3. **Explicit Workspace Modes:**
   - `--mode readonly` mounts read-only workspace inspection tools for safe codebase Q&A and analysis.
   - `--mode auto` enables file modifications and shell commands for headless CI or scripted tasks. The workspace is the working directory; a headless run confines the shell to it only with `--sandbox`.

---

## When to Choose Which

- **Choose `ish code` when:**
  - You want a **Rust-native, model-agnostic coding-agent CLI** for headless tasks (`ish code run`) or local workflows, backed by the same `ish-harness` runtime you can embed in Rust, Python, TypeScript, Go, C#, or Java services.
- **Choose Claude Code / Codex CLI when:**
  - You specifically want vendor-first integrations and subscriptions tied to Anthropic or OpenAI.
- **Choose OpenCode / Aider when:**
  - You want a mature terminal TUI (OpenCode) or tight git-commit pair-programming workflow (Aider).

---

## Runtime Benchmark Context

[`ish-benchmarks`](https://github.com/ish-harness/ish-benchmarks) does not yet include a head-to-head CLI suite against Claude Code, Codex CLI, OpenCode, or Aider. However, `ish code` executes directly on the `ish-harness` runtime, which recorded **1,812.2 mean tokens / 107.5 ms residual** on the `coding_agent` suite and **9,235.0 mean tokens / 98.4 ms residual** on `large_codebase_agent` (see [Benchmark Methods](../ish-benchmarks)).

---

## Next Steps

- [Install and Run `ish code`](../ish-code)
- [`ish code` in the `ish-harness` repository](https://github.com/ish-harness/ish-harness/tree/main/crates/ish-code)
- [`ish-harness` Quickstart](../getting-started/quickstart)
