---
title: ISH Examples for Six SDKs
description: "Browse runnable ISH agent and durable workflow examples for Rust, Python, TypeScript, Go, C#, and Java."
---

# ISH Examples for Rust, Python, TypeScript, Go, C#, and Java

The [`ish-examples` repository](https://github.com/ish-harness/ish-examples)
contains standalone examples for the **ISH (Isolated State Harness)** runtime.
The same patterns are shown across all six SDKs so you can compare how each
language calls the shared runtime.

## Example topics

The repository includes examples for:

- Creating an agent and registering tools
- Durable workflows, replay, parallel branches, and conditional routing
- Skills, MCP tools, and subagents
- Context, scoped memory, and repository instructions
- Sandboxed workspace files and approval gates
- Streaming, server policy, guardrails, and metrics

The workflow example is deterministic and runs without an LLM API key. Examples
that call a hosted model require the corresponding provider credentials.

## Run the examples

Start at the [`ish-examples` README](https://github.com/ish-harness/ish-examples#readme)
for prerequisites and language-specific commands. Use the
[SDK installation guide](./getting-started/sdks) when you need the published
packages or a source checkout.

Related projects: [ISH runtime and SDKs](https://github.com/ish-harness/ish-harness),
[`ish code`](./ish-code) (the coding CLI in `ish-harness`), and
[benchmark suites](https://github.com/ish-harness/ish-benchmarks).
