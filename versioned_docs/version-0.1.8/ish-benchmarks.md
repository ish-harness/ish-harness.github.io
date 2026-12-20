---
title: ISH Benchmarks
description: "Saved benchmark results, suite definitions, token usage, wall time, and non-model residual overhead for ISH (ish-harness) vs LangChain ReAct, LangGraph, Google ADK, and DeepAgents."
---

import BenchmarkCharts from '@site/src/components/BenchmarkCharts';

# ISH Benchmarks and Saved Results

The [`ish-benchmarks` repository](https://github.com/ish-harness/ish-benchmarks) contains reproducible benchmark suites, protocols, and saved measurements for **ISH (Isolated State Harness)** and selected agent frameworks (**LangChain ReAct**, **LangGraph**, **Google ADK**, and **DeepAgents**).

## How to Read These Results

- **Wall time (ms):** Total end-to-end duration from request start to final answer, including model API wait time, tool execution, and framework orchestration.
- **Residual (ms):** Non-model time (`wall - model`). Subtracting model API wait time isolates **both** framework orchestration overhead and local tool execution/retrieval work—it is not a pure CPU-only profiler of the framework.
- **Scope & limits:** Each suite measures a defined workload; framework coverage varies by suite. Check the suite's correctness scorecards in `ish-benchmarks` alongside token and timing means—lower resource use alone does not imply higher task accuracy.

<BenchmarkCharts />

---

## Local Runtime (Offline Replay)

[Suite source & results on GitHub](https://github.com/ish-harness/ish-benchmarks/tree/main/local_runtime) — Deterministic offline tool-call replay for native **ISh** and **ISh Blackboard**, isolating local orchestration with no model or network calls. Wall time equals measured replay time.

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | — | 0.3185 | **0.3185** |
| **ISh Blackboard** | — | 0.4214 | 0.4214 |

---

## Tool Selection & Stateful Confirmation

[Suite source & scorecards on GitHub](https://github.com/ish-harness/ish-benchmarks/tree/main/tool_selection) — Four repetitions are averaged per framework and workload.

### Tool Selection (with Distractor Tools)

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | **813.5** | 3,867.7 | **5.2** |
| **ISh Blackboard** | 1,667.5 | 3,131.5 | 82.7 |
| **LangChain ReAct** | 820.5 | 2,955.8 | 19.8 |
| **DeepAgents** | 4,705.5 | 3,649.4 | 151.0 |
| **Google ADK** | 916.5 | 3,025.5 | 313.4 |

### Irrelevant Typed Argument

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | **597.5** | 2,491.2 | **5.3** |
| **ISh Blackboard** | 1,451.8 | 2,249.7 | 5.8 |
| **LangChain ReAct** | 603.5 | 2,059.8 | 20.3 |
| **DeepAgents** | 4,480.5 | 2,622.5 | 42.1 |
| **Google ADK** | 705.5 | 3,028.3 | 15.1 |

### Multi-turn Inventory Action (Confirmation Flow)

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | **4,605.2** | 11,365.5 | **12.4** |
| **ISh Blackboard** | 7,650.0 | 9,148.1 | 13.2 |
| **LangChain ReAct** | 4,614.5 | 11,294.6 | 51.1 |
| **DeepAgents** | 18,061.5 | 9,651.3 | 95.5 |
| **Google ADK** | 4,678.5 | 10,314.5 | 46.0 |

---

## Coding & Large Codebase Suites

Four repetitions are averaged per framework.

### Coding Agent (Focused Python Edit + Tests)

[Suite source & scorecards on GitHub](https://github.com/ish-harness/ish-benchmarks/tree/main/coding_agent)

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | 1,812.2 | 6,901.4 | 107.5 |
| **ISh Blackboard** | 4,284.0 | 8,913.0 | **35.7** |
| **LangChain ReAct** | 2,134.0 | 8,447.4 | 343.0 |
| **DeepAgents** | 9,292.0 | 6,247.2 | 106.4 |
| **Google ADK** | **1,530.8** | 7,903.4 | 139.7 |

### Large Codebase Agent (Multi-File Defect Fix + Test Suite)

[Suite source & scorecards on GitHub](https://github.com/ish-harness/ish-benchmarks/tree/main/large_codebase_agent)

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | **9,235.0** | 8,034.6 | 98.4 |
| **ISh Blackboard** | 13,085.8 | 7,991.1 | 108.1 |
| **LangChain ReAct** | 10,338.2 | 8,151.9 | 261.2 |
| **DeepAgents** | 25,466.2 | 9,943.2 | 181.3 |
| **Google ADK** | 10,107.2 | 8,028.6 | **95.7** |

---

## Skills, Fanout & Workflows

Four repetitions are averaged per framework.

### Source Grounded Skills

[Suite source & scorecards on GitHub](https://github.com/ish-harness/ish-benchmarks/tree/main/source_grounded_skills)

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | **4,171.5** | 5,715.3 | 79.5 |
| **ISh Blackboard** | 4,984.5 | 5,733.8 | **17.8** |
| **LangChain ReAct** | 5,812.2 | 8,376.2 | 156.8 |
| **DeepAgents** | 11,052.2 | 7,236.7 | 133.4 |
| **Google ADK** | 7,334.8 | 7,839.2 | 148.0 |

### Independent Tool Fanout

[Suite source & scorecards on GitHub](https://github.com/ish-harness/ish-benchmarks/tree/main/independent_tool_fanout)

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | 628.0 | 3,265.3 | 163.2 |
| **ISh Blackboard** | 1,480.0 | 3,243.3 | 540.0 |
| **LangChain ReAct** | **623.2** | 2,874.1 | 178.8 |
| **DeepAgents** | 4,510.2 | 2,945.5 | 329.7 |
| **Google ADK** | 692.5 | 3,039.3 | **140.9** |

### Workflow Engines

[Suite source & scorecards on GitHub](https://github.com/ish-harness/ish-benchmarks/tree/main/workflow_engines)

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | **1,109.5** | 7,443.7 | **8.0** |
| **ISh Blackboard** | 3,899.0 | 8,083.2 | 9.0 |
| **Google ADK** | 1,144.0 | 6,357.9 | 26.4 |
| **LangGraph** | 1,367.5 | 7,268.5 | 18.4 |

---

## LongBench (300 Pooled Tasks)

[Suite source & scorecards on GitHub](https://github.com/ish-harness/ish-benchmarks/tree/main/longbench) — Arithmetic mean across three saved 100-task runs on the selected LongBench single-agent long-context workload (does not test Blackboard's multi-subagent shared state).

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | **38,343.20** | 12,168.47 | 68.16 |
| **ISh Blackboard** | 39,760.22 | 12,363.62 | 606.16 |
| **LangChain ReAct** | 54,163.08 | 13,732.80 | 113.11 |
| **DeepAgents** | 72,329.23 | 16,400.59 | 172.36 |
| **Google ADK** | 48,716.60 | 13,706.75 | **37.93** |

---

## τ² Official Sample (Single-Task Observation)

[Suite source & scorecards on GitHub](https://github.com/ish-harness/ish-benchmarks/tree/main/tau2_official) — One frozen English retail task using the official τ² simulator and evaluator. This is a single-task observation, not a full-suite average.

| Framework | Mean token usage | Mean wall time (ms) | Mean residual (ms) |
| :--- | ---: | ---: | ---: |
| **ISh** | 50,285 | 16,123.0 | 73.7 |
| **ISh Blackboard** | 53,669 | 19,812.4 | **26.4** |
| **LangChain** | 69,678 | 16,831.7 | 622.3 |
| **DeepAgents** | 88,180 | 15,388.0 | 167.1 |
| **Google ADK** | **40,164** | 15,505.2 | 540.3 |

---

## Explore the Suite Sources

- [`ish-benchmarks` Repository](https://github.com/ish-harness/ish-benchmarks)
- [ISH Runtime & Six SDKs (`ish-harness`)](https://github.com/ish-harness/ish-harness)
- [ISH Code CLI (`ish-code`)](https://github.com/ish-harness/ish-code)
- [Six-Language Examples (`ish-examples`)](https://github.com/ish-harness/ish-examples)
