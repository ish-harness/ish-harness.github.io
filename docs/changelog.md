---
title: Changelog
description: "Release history for ish-harness (Rust, Python, TypeScript, Go, C#, Java) and ish-code."
---

# Release Changelog

Release notes for **`ish-harness`** (core Rust crates and six-language SDKs) and **`ish-code`**.

---

## `0.1.2` (Current)

- **Complete 6-SDK Rust ABI parity & wrapper-only enforcement:**
  - Restored idiomatic `Agent` facades and `ApprovalRequiredException` across C# (`Ish.Harness`) and Java (`io.github.ish-harness:ish-harness`).
  - Expanded wrapper-only conformance gates across Python, TypeScript, Go, C#, and Java so orchestration, validation, and policy behavior remain owned by `ish-core`.
- **Coordinated 6-ecosystem publishing:**
  - Published `0.1.2` across PyPI (`ish-harness`), npm (`ish-harness`), crates.io (`ish-core`, `ish-harness`), Maven Central (`io.github.ish-harness:ish-harness`), NuGet (`Ish.Harness`, `Ish.Harness.AspNetCore`), and Go (`sdks/go/v0.1.2`).
- **`ish-code` `0.1.2`:**
  - Aligned `ish-code` crate version to `0.1.2` matching `ish-harness` `0.1.2`, with complete headless `ish-code run` documentation.

---

## `0.1.1`

- **Wrapper-only SDK enforcement & CI hardening:**
  - Added `check_wrapper_only.py` and source-ownership checks across all six SDKs.
  - Fixed npm OIDC trusted publishing and consolidated multi-platform artifact preparation behind a single coordinated release workflow (`release-all.yml`).
  - Updated SDK API references across all six languages.

---

## `0.1.0`

- **Initial public release:**
  - Core Rust agent runtime (`ish-core`, `ish-harness`), embedded SQLite WAL persistence, `DurableWorkflow`, `ContextStore` (Blackboard), `SkillCatalog`, `MemoryStore`, and protocol support (MCP, A2A, ACP, AG-UI).
  - Initial native SDK packages for Rust, Python, TypeScript, Go, C#, and Java.
