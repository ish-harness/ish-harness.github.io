# ISH Documentation — Isolated State Harness

This is the official documentation site for **ISH (Isolated State Harness)**, a Rust-powered agent runtime and durable workflow engine with SDKs for six languages. It covers installation, agents, tools, memory, context, persistence, workflows, protocols, and the separate ISH Code CLI. The site is published at [ish-harness.github.io](https://ish-harness.github.io/) and deployed from the [`ish-harness.github.io` repository](https://github.com/ish-harness/ish-harness.github.io).

## Develop locally

Requirements: Node.js 22 or newer and npm. From this directory, install the locked dependencies and start the development server:

```bash
npm ci
npm run start
```

## Build

```bash
npm run build
```

Docusaurus writes the static site to `build/`.

## Related repositories

- [ISH Harness](https://github.com/ish-harness/ish-harness) — Rust runtime and language SDKs.
- [ISH Code](https://ish-harness.github.io/docs/ish-code) — the `ish code` coding-agent CLI in the `ish-harness` repository.
- [ISH Examples](https://github.com/ish-harness/ish-examples) — runnable examples for the supported SDKs.
- [ISH Benchmarks](https://github.com/ish-harness/ish-benchmarks) — benchmark suites and comparison tooling.
