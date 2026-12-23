---
slug: why-ish-uses-30-percent-fewer-tokens
title: "Why ish-harness Uses ~30% Fewer Tokens in Multi-Step Agent Benchmarks (Without Lossy Compression)"
authors:
  - name: ISH Maintainers
    url: https://github.com/ish-harness
tags: [architecture, benchmarks, tokens, rust, ai-agents]
description: "How ish-harness cuts token usage by 21-43% against LangChain ReAct, Google ADK, and DeepAgents through lean runtime defaults, Rust JSON Schema minification, and fewer round-trips."
keywords: [ish-harness, ai agent token optimization, json schema minification, agent benchmark, rust agent runtime]
---

Across multi-step retrieval and workflow benchmarks in [`ish-benchmarks`](https://github.com/ish-harness/ish-benchmarks), [`ish-harness`](https://ish-harness.github.io/) consistently uses roughly **20–43% fewer tokens** than LangChain `create_agent` (ReAct), Google ADK, and DeepAgents—without turning on aggressive history truncation or lossy summarization.

In fact, the benchmark agents run with [`RunnerConfig::default()`](https://github.com/ish-harness/ish-harness), where context compaction, observation tombstoning, and data-plane virtualization are all **off** (`false`).

So where do the token savings actually come from?

{/* truncate */}

## The numbers (and the tradeoffs)

In [`ish-benchmarks`](https://ish-harness.github.io/docs/ish-benchmarks), every framework runs the same prompts, model settings, and tool definitions:

| Suite | `ish` mean tokens | Comparison frameworks | Difference |
|---|---:|---|---:|
| **LongBench** (300 pooled observations) | **38,343.2** | Google ADK (`48,716.6`), LangChain ReAct (`54,163.1`) | **21–29% fewer** |
| **Source Grounded Skills** (4 runs) | **4,171.5** | LangChain ReAct (`5,812.2`), Google ADK (`7,334.8`), DeepAgents (`11,052.2`) | **28–62% fewer** |
| **Workflow Engines** | — | LangGraph | **18.9% fewer** |

Two important caveats from the scorecards:
- Lower token usage is **not** universal: on the smaller `coding_agent` task, Google ADK used fewer tokens (`1,530.8` vs `1,812.2`).
- Lower token usage does **not** automatically mean higher accuracy: on the traced 100-task LongBench run (`parity_rerun_20261113_traced_100`), baseline `ish` scored `52.0%` accuracy vs `60.0%` for LangChain ReAct and `57.0%` for `ish_blackboard`.

With those boundaries clear, looking at the traced runs and the Rust runtime explains why `ish` spends noticeably fewer tokens per task.

---

## 1. Zero framework prompt or middleware bloat

Every token in your system prompt and tool definitions is re-billed on **every turn** of an agent loop.

In `ish`, `Agent(instructions=..., tools=...)` sends only your instructions and your registered tools. It does not inject hidden planning, todo-list, or filesystem middleware prompts or extra framework-managed tool schemas into every request.

That difference is sharpest against middleware-heavy harnesses: on `Source Grounded Skills`, DeepAgents (with its built-in skills/filesystem middleware) averaged **11,052.2 tokens** compared to **4,171.5** for `ish`. On the traced 100-task LongBench run, DeepAgents averaged **71,449.5 tokens** (`7.72` model calls) vs **33,031.8 tokens** (`4.96` model calls) for `ish`.

---

## 2. Fewer round-trips compound across the trajectory

In multi-step tool-use loops, token cost grows roughly quadratically with the number of turns because each model call re-sends the accumulated conversation history and prior tool outputs.

In the traced 100-task LongBench run (`parity_rerun_20261113_traced_100`):

- **`ish`:** `4.96` mean model calls, `11.20` mean tool calls → **`33,031.8` mean tokens**
- **Google ADK:** `5.47` mean model calls, `13.56` mean tool calls → **`42,305.7` mean tokens**
- **LangChain ReAct:** `6.06` mean model calls, `13.39` mean tool calls → **`54,846.0` mean tokens**

Saving ~0.5 to 1.1 model round-trips and ~2.2 tool calls per task eliminates entire re-transmissions of long retrieved passages.

---

## 3. Rust JSON Schema minification on tool definitions

Unlike Pydantic/LangChain setups that forward full JSON Schema boilerplate on every request, `ish` runs [`minify_json_schema`](https://github.com/ish-harness/ish-harness/blob/main/crates/ish-data-plane/src/schema.rs) in Rust (enabled by default in Python via `BasePrimitive.to_openai_tool(minify=True)`).

Before tool schemas reach the model provider, `minify_json_schema` recursively strips non-essential metadata:

- `"title"` keys (which Pydantic emits on the root schema and every parameter)
- `"$schema"` keys
- `"additionalProperties": false`
- Empty `"description"` fields (`""`, `null`, `false`, `0`, `[]`, `{}`)

At the provider request boundary, `strip_provider_annotations` in `ish-models` also strips ISH-private control keys (`"x-ish-unfoldable"`, `"x-ish-unfold-strategy"`) so runtime hints never leak into prompt tokens.

All semantic fields—tool names, non-empty descriptions, parameter types, enums, and `required` arrays—stay completely intact.

---

## 4. Opt-in Rust controls for long-horizon workloads

The ~21–43% benchmark savings happen **before** enabling any of `ish-engine`'s runtime memory controls. For long-running production agents where tool outputs and history grow much larger, `RunnerConfig` exposes four opt-in mechanisms:

1. **Data-plane virtualization (`auto_virtualize`, `virtualize_threshold`):** Replaces large tool outputs with compact `$SOURCE_DATA` handle references instead of keeping raw payloads in prompt history.
2. **Observation tombstoning (`tombstone_observations`, `tombstone_threshold`):** Compresses older `"tool"` messages while preserving the latest tool output and skipping already-virtualized handles.
3. **Recoverable context compaction (`context_compaction`, `compaction_turn_threshold`, `context_window_tokens`):** Archives older turns under `$SOURCE_DATA:context_archive_<id>` so the agent can page them back on demand via `ish_read_context_archive` instead of re-sending them on every turn.
4. **Context offloading & hard budgets (`context_offload`, `max_total_tokens`, `max_cost_usd`):** Offloads oversized tool outputs to local artifacts with previews and enforces hard token or dollar ceilings.

---

## Try it yourself

- Read the full methodology and suite tables in [Benchmark Methods](/docs/ish-benchmarks)
- Compare frameworks in [Agent Frameworks Comparison](/docs/comparisons/agent-frameworks)
- Get started in 5 minutes with the [Quickstart](/docs/getting-started/quickstart)
