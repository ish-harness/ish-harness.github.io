---
title: "ISH Harness vs LangGraph, Google ADK, CrewAI, AutoGen, and OpenAI Agents SDK"
description: "Architectural comparison of ish-harness (Isolated State Harness) against LangGraph, Google ADK (google-adk), CrewAI, AutoGen, and OpenAI Agents SDK across runtime ownership, polyglot SDKs, persistence, and protocols."
---

# ISH Harness vs Other Agent Frameworks

Choosing an **AI agent harness** or orchestration framework comes down to where execution state lives, which languages your team ships in, and how much external infrastructure you want to operate. This page compares **`ish-harness`** (**ISH: Isolated State Harness**) with **LangGraph**, **Google ADK**, **CrewAI**, **AutoGen**, and **OpenAI Agents SDK**.

---

## At a Glance

| Dimension | `ish-harness` (ISH) | LangGraph | Google ADK | CrewAI | AutoGen | OpenAI Agents SDK |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Core Runtime** | Rust (`ish-core`) + C ABI | Python / TypeScript | Python / Go / Java / TS | Python | Python / .NET | Python / TypeScript |
| **Language Parity** | Rust, Python, TS, Go, C#, Java (shared Rust core) | Python, TypeScript | Separate language implementations | Python | Python, .NET | Python, TypeScript |
| **Execution Model** | Free-form agent loop (`Agent.run`) + separate `Workflow` | Graph / state-machine nodes | Agent hierarchy + workflow agents | Role-based crew / flows | Multi-agent conversation | Lightweight agent loop + handoffs |
| **Subagent Context** | Isolated by default; explicit `Context` sharing | Shared graph state | Shared session / invocation state | Shared crew context | Shared group chat | Handoff / tool-based |
| **Persistence & Traces** | Embedded SQLite WAL (traces, spans, snapshots) | Checkpointers + LangSmith | Session services (in-memory / DB / Vertex) | Memory / external DB | Custom / runtime-dependent | Tracing hooks / external |
| **Protocols** | MCP, A2A, ACP built in | Via integrations / LangServe | MCP, A2A | Via tools / MCP | Extensions | MCP |
| **Sandboxing** | Built-in workspace, WASI/Wasm, & OS sandbox helpers | Bring your own | Code executors / Vertex | Bring your own | Docker / code executors | Bring your own |

---

## Architectural Differences

### 1. One Rust Core Across Six Languages
Many multi-language frameworks (including **Google ADK**) maintain separate runtime implementations per language, which can lead to subtle differences in tool dispatch, retries, or telemetry. `ish-harness` keeps the model loop, tool dispatch, provider cascades (`ModelConfig.providers`), policy/guardrail interceptors, and persistence in a single **Rust** core (`ish-core`), linked directly by the Rust SDK and exposed over a versioned C ABI to **Python, TypeScript, Go, C#, and Java**. All six SDKs are generated from the core's own description, so they share one public API.

### 2. Agents Are Not Forced Into Workflow Graphs
- **LangGraph** models agent execution as explicit state graphs. That is great for rigid pipelines, but adds graph boilerplate when an agent just needs to reason, call tools, and delegate.
- **Google ADK** mixes LLM agents with sequential/parallel/loop workflow agents tied to its session/event runner.
- **`ish-harness`** cleanly separates the two concerns:
  - [An agent run](../api-reference/agent) (`agent.run(prompt)`) is an unconstrained model/tool loop with isolated subagent contexts.
  - [`Workflow`](../workflows) (a durable workflow that runs a `Graph`) provides deterministic, replayable control flow when you actually want explicit steps and routing.

### 3. Embedded Persistence Instead of Required Cloud or SaaS
Instead of requiring an external observability SaaS, cloud session service, or separate database cluster just to inspect runs and pause for human approval, `ish-harness` ships an embedded **SQLite WAL** store for traces, spans, scoped memory, and resumable state snapshots (`requires_approval`), with optional SQL connectors for larger deployments. See [Persistence](../persistence).

---

## When to Choose Which

- **Choose `ish-harness` when:**
  - You want one consistent Rust-backed runtime across **Rust, Python, TypeScript, Go, C#, and Java**.
  - You want **embedded SQLite WAL** tracing, approval snapshots, and WASI/OS sandboxing without cloud lock-in or external SaaS dependencies.
  - You need **MCP, A2A, and ACP** protocol support out of the box.
- **Choose Google ADK when:**
  - You are building primarily for **Gemini / Vertex AI** and want Google Cloud's native deployment and session ecosystem.
- **Choose LangGraph / CrewAI / AutoGen when:**
  - Your stack is purely Python (or Python + TypeScript) and you are already invested in LangChain/LangSmith or role-playing multi-agent patterns.
- **Choose OpenAI Agents SDK when:**
  - You want a minimal, OpenAI-first Python/TS wrapper with very few runtime opinions.

---

## Measured Benchmark Highlights (`ish-benchmarks`)

Saved measurements from [`ish-benchmarks`](https://github.com/ish-harness/ish-benchmarks) compare **ISh**, **LangChain ReAct**, **LangGraph**, **Google ADK**, and **DeepAgents**. Two timing metrics are reported:

- **Wall time:** Total end-to-end duration from request start to final answer, including model API wait time, tool execution, and framework orchestration.
- **Residual (`wall - model`):** Non-model time remaining after subtracting model API wait time. It captures **both** framework orchestration overhead and local tool execution/retrieval work—it is not a pure CPU-only profiler of the framework.

See the full tables and suite caveats in [ISH Benchmarks](../ish-benchmarks):

LongBench, 100 tasks, one pass per model (correct answers / mean tokens):

| Framework | gpt-5.6-luna, ISh 0.2.1 | Claude Haiku 5.5, ISh 0.2.3 |
| :--- | ---: | ---: |
| **ISh** | 60 / 51,113 | 59 / 41,706 |
| **LangChain ReAct** | 56 / 51,197 | 60 / 47,612 |
| **Google ADK** | 56 / 49,807 | 56 / 48,258 |
| **DeepAgents** | 52 / 68,488 | 58 / 70,760 |

Key takeaways from the saved runs:
- **LongBench accuracy is close.** ISh answered the most on gpt-5.6-luna; LangChain ReAct answered one more than ISh on Claude Haiku 5.5. One pass does not support a winner.
- **Tokens:** ISh used the fewest on LongBench with Claude Haiku 5.5. On gpt-5.6-luna, Google ADK used slightly fewer than ISh.
- **Where others led:** on the Workflow Engines suite, LangGraph recorded lower residual time than ISh on both models.

---

## Next Steps

- [Quickstart in 6 Languages](../getting-started/quickstart)
- [Benchmark Methods (`ish-benchmarks`)](../ish-benchmarks)
- [Adopter Guide](../adopter-guide)
