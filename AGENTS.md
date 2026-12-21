# Agent Guidelines (`AGENTS.md`)

This document is the operational manual and specification for AI coding agents operating within the `ish-docs` repository.

---

## 1. Repository Scope

`ish-docs` contains the official documentation site for the **ISH (Isolated State Harness)** runtime. It is powered by Docusaurus 3, React 19, TypeScript, and `@docusaurus/theme-mermaid`.

---

## 2. Agent Rules

1. **Build & Typecheck Gate**:
   - Any modification to docs must pass:
     ```bash
     npm run typecheck && npm run build
     ```
   - Never commit broken internal markdown links or unclosed tags.
2. **Terminology & Architectural Boundaries**:
   - **Control Plane**: Refers exclusively to `ish-server` (also started in-process as `ControlPlaneServer` in every SDK) and the Control Plane web dashboard (`docs/integrations/control-plane.md`). It is completely optional.
   - **In-Band Prompt Window**: Refers to the serialized LLM transcript (`Vec<ChatMessage>`) and handle envelopes.
   - **Virtual Data Plane**: Refers to out-of-band Rust-managed memory and storage (`BlobTable`, `Context`, `$SOURCE_DATA` registers, `LwwScratchpad`). It runs embedded in-process.
3. **Mermaid Rendering Rules**:
   - Ensure diagrams are clean and avoid overlapping or excessive node crisscrossing.
   - Flowchart edge labels must use concise text to avoid SVG foreignObject viewport clipping.
   - Sequence diagrams must not wrap participant identifiers in literal quotes.
4. **Synchronized 6-Language Tabs**:
   - Code examples across the core primitives must maintain synchronized `<Tabs groupId="language">` blocks for Python, TypeScript, Rust, Go, C#, and Java.
   - Use `Context` for the context storage primitive across all languages.
5. **Docusaurus Admonition Syntax**:
   - Use bracketed titles: `:::note[Title]`, `:::tip[Title]`, `:::warning[Title]`. Unbracketed directives will not parse as custom-titled admonition boxes in Docusaurus v3.
6. **Versioned Docs**:
   - `docs/` is the current release (labelled in `docusaurus.config.ts`; 0.2.1 now, with 0.1.8 archived in `versioned_docs/version-0.1.8/`). Older releases are archives in `versioned_docs/version-<X>/` and `versioned_sidebars/`, listed newest first in `versions.json`. Never edit an archive except to keep the versioned build passing.
   - To cut a release, run `npx docusaurus docs:version <X>` before updating `docs/`, then add the version to the `versions` map in `docusaurus.config.ts`.
7. **Snippets**:
   - Every Python, TypeScript, Rust, Go, C#, and Java block must compile against the released SDK. A block is a whole program or imports plus statements that declare everything they use: there is no client to open, so no snippet assumes a `client` variable or a value from an earlier block. A block that cannot run in a scripted environment is preceded by `{/* ish:no-run: reason */}`.
