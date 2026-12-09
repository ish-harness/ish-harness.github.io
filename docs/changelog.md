---
title: Changelog
description: "Release history for ish-harness (Rust, Python, TypeScript, Go, C#, Java) and ish-code."
---

# Release Changelog

Release notes for **`ish-harness`** (core Rust crates and six-language SDKs) and **`ish-code`**.

---

## `0.1.3` (Current)

### Generated SDKs over one C ABI

- All five non-Rust SDKs (Python, TypeScript, Go, C#, Java) now have fully generated public APIs. They are generated from the Rust core's published specs: the operation manifest, operation and host-callback JSON Schemas, `ish.h`, and the facade spec.
- Every SDK calls the same stable C ABI (`sdks/c/include/ish.h`, ABI 1.113, 431 operations). Python moved off PyO3 to `ctypes`, and TypeScript moved off napi to a Node.js FFI. Each SDK keeps only a small hand-written kernel that loads the library and carries bytes.
- Validation, planning, defaults, and state machines that lived in host wrappers now run in the Rust core, so every language behaves the same.
- Python wheels are pure Python with a bundled `libish_core` per platform, so one wheel works on every supported Python version.

### Breaking changes for Go, C#, and Java

- **Go:** the import path is now `github.com/ish-harness/ish-harness/sdks/go/ish`, `ish.Open("")` replaces `ish.NewClient()`, pointer helpers are replaced by Go 1.26 `new(expr)`, results are typed structs, and errors are `*ish.Error`. See the [Go migration guide](https://github.com/ish-harness/ish-harness/blob/main/sdks/go/MIGRATION.md).
- **C#:** every operation takes a typed request object, and facades are built from request objects. Several helper classes were replaced by `IshClient` calls. See the [C# migration guide](https://github.com/ish-harness/ish-harness/blob/main/sdks/csharp/MIGRATION.md).
- **Java:** requests are built with `XxxRequest.builder()...build()`, responses are typed records, and facades take `client.ops()`. See the [Java migration guide](https://github.com/ish-harness/ish-harness/blob/main/sdks/java/MIGRATION.md).
- **Python and TypeScript:** the public API is unchanged.

### Tools and control plane

- Plain-function tool schema inference is restored. Python plain functions get their name, description, and JSON Schema from the Rust `tool.schema_from_signature` operation, and TypeScript exports `toolSchemaFromSignature`.
- In-process control plane: `ControlPlaneServer` is available in the Python, TypeScript, Go, C#, and Java SDKs, backed by the new `control_plane.start`, `control_plane.status`, and `control_plane.stop` operations.
- `ish-core` gains a default-on `server` feature for the control plane. It serves plain HTTP and adds no TLS stack. Without the feature, the operations fail with `feature_disabled`. The standalone `ish-server` binary remains optional.

### Documentation

- The package READMEs (root, crates, C ABI, and all SDKs) were restructured for their registries, with a format check in CI.
- **`ish-code` `0.1.3`:** version aligned with `ish-harness` `0.1.3`.

---

## `0.1.2`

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
