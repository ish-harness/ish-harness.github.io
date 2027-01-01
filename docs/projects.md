---
title: ISH Projects
description: "Find the ISH (Isolated State Harness) runtime, ISH Code CLI, official documentation, six-language examples, and benchmark repositories."
---

# ISH Projects and Repositories

**ISH (Isolated State Harness)** is a Rust-powered runtime for tool-using AI
agents and durable workflows. These public repositories cover the runtime,
command-line application, documentation, examples, and saved benchmark work.

## Runtime and SDKs

[`ish-harness`](https://github.com/ish-harness/ish-harness) contains the shared
Rust runtime, its stable C ABI, and SDKs for Rust, Python, TypeScript, Go, C#,
and Java. Use it to build agents and durable workflows in your application.

## Coding-agent command line

[`ish code`](./ish-code) is the coding agent of the single `ish` binary in
`ish-harness` (`cargo install ish-cli`). It runs a task against a selected
workspace and model, and serves editors over ACP. See the
[`ish code` installation and usage guide](./ish-code). The separate
[`ish-code`](https://github.com/ish-harness/ish-code) repository is kept for a
future terminal UI that is a client of ish.

## Documentation

[`ish-harness.github.io`](https://github.com/ish-harness/ish-harness.github.io)
contains this site, the official documentation for the runtime, SDKs, and CLI.

## Examples

[`ish-examples`](https://github.com/ish-harness/ish-examples) contains runnable
projects across all six languages. Browse the [ISH examples guide](./ish-examples).

## Benchmarks

[`ish-benchmarks`](https://github.com/ish-harness/ish-benchmarks) contains
benchmark implementations, measurement notes, and saved results. Read the
[ISH benchmarks overview](./ish-benchmarks) before interpreting comparisons.

## Getting started

- [Install an SDK](./getting-started/sdks)
- [Build your first agent](./getting-started/quickstart)
- [Choose an agent or durable workflow](./workflows)
- [Explore the repositories on GitHub](https://github.com/orgs/ish-harness/repositories)
