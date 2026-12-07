---
title: Cookbook
description: "A 10-step guide for building, hardening, scaling, and deploying AI agents with ish-harness across Python, TypeScript, Rust, Go, C#, and Java."
---

# Cookbook

Building an agent that works in a notebook takes five minutes. Shipping one to production means handling **provider outages**, **token budgets**, **unsafe tool calls**, **human approvals**, **crash recovery**, **multi-agent state**, and **authenticated HTTP serving**.

These 10 recipes walk through that exact progression in order—every example uses the same six-language SDKs (**Python, TypeScript, Rust, Go, C#, Java**) backed by `ish-core`.

```mermaid
flowchart TB
    P1["1–3: Foundation & Tools\n(Cascade + Traces, Sandbox, MCP)"] --> P2["4–5: Safety & Control\n(Guardrails, Human Approvals)"]
    P2 --> P3["6–8: Memory & Multi-Agent\n(Scoped Memory, Blackboard, EventBus)"]
    P3 --> P4["9–10: Durability & Serving\n(DurableWorkflow Replay, HTTP/SSE Service)"]
```

---

## The 10-Step Path

| Step | Recipe | Problem Solved |
| :---: | :--- | :--- |
| **1** | [Model Cascade & Cost Tracing](./model-cascade-tracing) | Survive provider rate limits/outages and record token + latency traces to SQLite WAL. |
| **2** | [Workspace Sandbox & File Tools](./mcp-sandbox) | Give agents file/search tools without allowing `..` path traversal outside the workspace. |
| **3** | [MCP Client & External Tools](./mcp-client-tools) | Connect external APIs and enterprise tools dynamically over MCP. |
| **4** | [Guardrails & Policy Hooks](./guardrails-and-policy) | Block dangerous commands and keywords in `before_tool` before a tool executes. |
| **5** | [Human-in-the-Loop Approvals](./human-in-the-loop) | Pause high-risk mutations with SQLite WAL snapshots, drift checks, and operator resume. |
| **6** | [Scoped Memory & Skills](./skills-and-memory) | Retain team policies and learned context across sessions with `MemoryStore`. |
| **7** | [Multi-Agent Blackboard](./multi-agent-blackboard) | Share large state between coordinator and specialist agents with optimistic concurrency. |
| **8** | [EventBus Pub/Sub Messaging](./event-bus-messaging) | Decouple background workers and agents using wildcard topic routing. |
| **9** | [Durable Workflow Replay](./durable-workflow) | Recover multi-step pipelines after crashes without duplicating external side effects. |
| **10** | [HTTP Agent Service](./streaming-http-server) | Expose the hardened agent behind bearer-token auth, bind validation, and HTTP/SSE. |
