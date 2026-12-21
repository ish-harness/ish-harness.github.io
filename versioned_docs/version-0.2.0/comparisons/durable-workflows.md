---
title: "ISH Durable Workflows vs Temporal, Inngest, and LangGraph Checkpointers"
description: "Compare ish-harness durable workflows (Workflow), SQLite WAL state snapshots, and side-effect intent logging against Temporal, Inngest, and LangGraph checkpointers."
---

# ISH Durable Workflows vs Temporal, Inngest, and LangGraph

AI applications often need **human-in-the-loop approval gates**, **crash recovery**, and **idempotent tool execution** without deploying a distributed workflow cluster. Here is how **`ish-harness`** (`Workflow` + SQLite WAL) compares to **Temporal**, **Inngest**, and **LangGraph checkpointers**.

---

## At a Glance

| Dimension | `ish-harness` (`Workflow`) | Temporal | Inngest | LangGraph Checkpointers |
| :--- | :--- | :--- | :--- | :--- |
| **Deployment Model** | Embedded in-process (Rust + SQLite WAL) or enterprise SQL | Dedicated Temporal Server + workers | Cloud service or self-hosted server | Embedded or Postgres/Redis checkpointer |
| **Primary Focus** | AI agents, tool side-effects, & durable workflows | General-purpose distributed microservices | Event-driven serverless & background jobs | Stateful Python/TS agent graphs |
| **Approval Gates** | Built-in `requires_approval` state snapshots | Signals / Updates | `step.waitForEvent` | `interrupt` + `Command(resume=...)` |
| **Side-Effect Safety** | Rust `SideEffectIntent` log & idempotency keys | Deterministic replay + Activities | Memoized `step.run` | Node-level checkpointing |
| **Languages** | Rust, Python, TypeScript, Go, C#, Java | Go, Java, TypeScript, Python, .NET, PHP, Ruby | TypeScript, Python, Go | Python, TypeScript |

---

## How `ish-harness` Handles Durability

1. **Zero-Broker Local Durability:** With [SQLite WAL persistence](../persistence/sqlite-wal), an application gets durable step execution, run claims, traces, and [state snapshots](../persistence/state-snapshots) in a single local file—ideal for CLIs, desktop apps, edge services, and single-binary backends.
2. **Side-Effect Intent Logging:** Tool calls and external mutations can be recorded as `SideEffectIntent` entries with idempotency keys so resumed runs do not re-execute completed side effects. See [Durable Replay](../workflows/durable-replay).
3. **Human-in-the-Loop Approvals:** Any tool or step can pause execution with `requires_approval`, persist the full runtime snapshot, and resume cleanly after an operator approves or rejects the action.

---

## Measured Benchmark Highlights (`ish-benchmarks`)

In the [`workflow_engines` suite](https://github.com/ish-harness/ish-benchmarks/tree/main/workflow_engines) (4-run mean over the same staged workflow fixtures; residual = wall time minus model time):

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | **1,109.5** | 7,443.7 | **8.0** |
| **ISh Blackboard** | 3,899.0 | 8,083.2 | 9.0 |
| **LangGraph** | 1,367.5 | 7,268.5 | 18.4 |
| **Google ADK** | 1,144.0 | 6,357.9 | 26.4 |

On this workload, ISh recorded **2.3× lower residual** than LangGraph (**8.0 ms** vs **18.4 ms**) and **3.3× lower residual** than Google ADK (**26.4 ms**), with **18.9% fewer tokens** than LangGraph. Temporal and Inngest are not included in this suite; see [Benchmark Methods](../ish-benchmarks) for suite limits.

---

## When to Choose Which

- **Choose `ish-harness` when:**
  - You want durable agent runs, tool approval gates, and replayable workflows **without running a separate Temporal/Inngest cluster**.
  - You want the same workflow semantics across Rust, Python, TypeScript, Go, C#, and Java.
- **Choose Temporal when:**
  - You need multi-datacenter, months-long distributed saga orchestration across large microservice fleets.
- **Choose Inngest when:**
  - You are building serverless TypeScript/Python apps and want managed event queues, cron, and fan-out.
- **Choose LangGraph Checkpointers when:**
  - Your workflow is already modeled as a Python/TS LangGraph state graph.

---

## Next Steps

- [Workflows Overview](../workflows)
- [Durable Replay](../workflows/durable-replay)
- [State Snapshots & Approvals](../persistence/state-snapshots)
