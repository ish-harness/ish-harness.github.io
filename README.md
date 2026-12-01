# ISH Documentation

This repository contains the documentation site for ISH, built with Docusaurus. The site is published at [ish-harness.github.io](https://ish-harness.github.io/). The site is built and deployed to GitHub Pages from this repository (`ish-harness/ish-harness.github.io`) by the `Deploy documentation` workflow.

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

- [ISH Harness](https://github.com/ish-harness/ish-harness) — Rust core and language SDKs.
- [ISH Examples](https://github.com/ish-harness/ish-examples) — runnable examples for the supported SDKs.
- [ISH Benchmarks](https://github.com/ish-harness/ish-benchmarks) — benchmark suites and comparison tooling.
