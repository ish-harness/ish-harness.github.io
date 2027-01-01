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
| **Protocols** | MCP, A2A, ACP, AG-UI built in | Via integrations / LangServe | MCP, A2A | Via tools / MCP | Extensions | MCP |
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
  - You need **MCP, A2A, ACP, and AG-UI** protocol support out of the box.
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

| Workload | ISh (Tokens / Residual) | LangChain / LangGraph | Google ADK | DeepAgents |
| :--- | :--- | :--- | :--- | :--- |
| **Tool Selection** (4 runs) | **813.5** / **5.2 ms** | 820.5 / 19.8 ms | 916.5 / 313.4 ms | 4,705.5 / 151.0 ms |
| **Multi-turn Inventory** (4 runs) | **4,605.2** / **12.4 ms** | 4,614.5 / 51.1 ms | 4,678.5 / 46.0 ms | 18,061.5 / 95.5 ms |
| **Workflow Engines** (4 runs) | **1,109.5** / **8.0 ms** | 1,367.5 / 18.4 ms *(LangGraph)* | 1,144.0 / 26.4 ms | — |
| **Source Grounded Skills** (4 runs) | **4,171.5** / 79.5 ms *(Blackboard: 17.8 ms)* | 5,812.2 / 156.8 ms | 7,334.8 / 148.0 ms | 11,052.2 / 133.4 ms |
| **Large Codebase Agent** (4 runs) | **9,235.0** / 98.4 ms | 10,338.2 / 261.2 ms | 10,107.2 / **95.7 ms** | 25,466.2 / 181.3 ms |
| **Coding Agent** (4 runs) | 1,812.2 / 107.5 ms *(Blackboard: **35.7 ms**)* | 2,134.0 / 343.0 ms | **1,530.8** / 139.7 ms | 9,292.0 / 106.4 ms |
| **LongBench** (300 pooled tasks) | **38,343.2** / 68.16 ms | 54,163.1 / 113.11 ms | 48,716.6 / **37.93 ms** | 72,329.2 / 172.36 ms |

Key takeaways from the saved runs:
- **3–4× lower non-model harness overhead** on Tool Selection (**5.2 ms** vs **19.8 ms** LangChain ReAct and **313.4 ms** Google ADK), Multi-turn Inventory (**12.4 ms** vs **46.0 ms** Google ADK and **51.1 ms** LangChain ReAct), and Workflow Engines (**8.0 ms** vs **18.4 ms** LangGraph and **26.4 ms** Google ADK).
- **21–43% fewer tokens** on LongBench (**38,343.2** vs **48,716.6** Google ADK and **54,163.1** LangChain ReAct) and Source Grounded Skills (**4,171.5** vs **5,812.2** LangChain ReAct and **7,334.8** Google ADK).
- **Where others led:** Google ADK used fewer tokens on the smaller Coding Agent task (**1,530.8** vs **1,812.2**) and recorded lower residual on LongBench (**37.93 ms** vs **68.16 ms**, though ISh finished LongBench with lower total wall time at **12,168.5 ms** vs **13,706.8 ms**) and Large Codebase Agent (**95.7 ms** vs **98.4 ms**).

---

## Next Steps

- [Quickstart in 6 Languages](../getting-started/quickstart)
- [Benchmark Methods (`ish-benchmarks`)](../ish-benchmarks)
- [Adopter Guide](../adopter-guide)
