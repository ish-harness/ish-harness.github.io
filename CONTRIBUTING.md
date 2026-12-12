# Contributing to ISH Documentation (`ish-docs`)

Thank you for contributing to the documentation for **ISH (Isolated State Harness)**!

The documentation site is built using [Docusaurus](https://docusaurus.io/) with custom TypeScript components, KaTeX mathematical notation, and interactive Mermaid vector diagrams.

---

## 1. Local Development Setup

1. Install dependencies:
   ```bash
   cd ish-docs
   npm install
   ```
2. Start the local development server:
   ```bash
   npm run start
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser to preview changes in real time.

---

## 2. Verification Checks

Before submitting any documentation pull request, verify that there are no broken links, Markdown errors, or type regressions:

1. **Typecheck**:
   ```bash
   npm run typecheck
   ```
2. **Production Build**:
   ```bash
   npm run build
   ```
   The build must exit with code `0`. Docusaurus throws errors on broken internal links (`onBrokenLinks: 'throw'`).
3. **Local Serve**:
   ```bash
   npm run serve
   ```

---

## 3. Style, Content Guidelines

1. **Architectural Accuracy**:
   - Always differentiate between the **In-Band Prompt Window** (`Vec<ChatMessage>`), the **Out-of-Band Virtual Data Plane** (`ish-context`, `ish-data-plane`), and the **Control Plane** (`ish-server`, also started in-process as `ControlPlaneServer` in every SDK).
   - Remember: the `ish-server` Control Plane is **100% optional**. Context management and the virtual data plane run embedded in-process across all SDKs.
2. **Polyglot Code Tabs**:
   - When introducing code examples, provide 6-language synchronized `<Tabs groupId="language">` blocks (`Python`, `TypeScript`, `Rust`, `Go`, `C#`, and `Java`).
   - Use `ContextStore` across all SDK examples (Python has no `Context` alias).
3. **Mermaid Diagrams**:
   - Keep diagrams focused, readable, and clean.
   - Use standard flowchart syntax (`flowchart TB` or `flowchart LR`) or sequence diagrams (`sequenceDiagram`).
4. **Admonitions**:
   - In Docusaurus v3+, use bracketed syntax for custom titles:
     ```markdown
     :::note[Title]
     Note content...
     :::
     ```
5. **No Model Inflation Claims**:
   - `ish` optimizes data-plane token transport, execution scheduling, and state isolation; do not claim it makes foundation models intrinsically smarter.

---

## 4. Licensing

All documentation contributions are licensed under the **Apache License 2.0**.
