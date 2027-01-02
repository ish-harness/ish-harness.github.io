---
title: ISH Benchmarks
description: "Saved benchmark results, suite definitions, correctness, token usage and non-model residual overhead on two models for ISH (ish-harness) vs LangChain ReAct, LangGraph, Google ADK, and DeepAgents."
---

# ISH Benchmarks and Saved Results

The [`ish-benchmarks` repository](https://github.com/ish-harness/ish-benchmarks) contains reproducible benchmark suites, protocols, and saved measurements for **ISH (Isolated State Harness)** and selected agent frameworks (**LangChain ReAct**, **LangGraph**, **Google ADK**, and **DeepAgents**).

## How to Read These Results

- **Residual (ms):** Non-model time (`wall - model`). Subtracting model API wait time isolates **both** framework orchestration overhead and local tool execution/retrieval work—it is not a pure CPU-only profiler of the framework.
- **Scope & limits:** Each suite measures a defined workload; framework coverage varies by suite. Check the suite's correctness scorecards in `ish-benchmarks` alongside token and timing means—lower resource use alone does not imply higher task accuracy.

## Results by model

Each table shows two sets of runs of the same suites:

- **luna:** gpt-5.6-luna with ISh 0.2.1.
- **Haiku:** Claude Haiku 5.5 with ISh 0.2.3, run once on 2027-01-02.

The two differ in model and in ISh version, so compare frameworks within one model, not across models. Wall times and confidence intervals are in the [benchmark repository](https://github.com/ish-harness/ish-benchmarks/blob/main/RESULTS_BY_MODEL.md).

## LongBench, 100 tasks

[Suite source and results](https://github.com/ish-harness/ish-benchmarks/tree/main/longbench)

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| ISh | 60/100 | 59/100 | 51,113 | 41,706 | 36.5 | 21.1 |
| ISh Blackboard | 57/100 | 56/100 | 52,719 | 60,035 | 107.1 | 59.9 |
| Deep Agents | 52/100 | 58/100 | 68,488 | 70,760 | 145.6 | 93.9 |
| Google ADK | 56/100 | 56/100 | 49,807 | 48,258 | 35.7 | 28.6 |
| LangChain ReAct | 56/100 | 60/100 | 51,197 | 47,612 | 85.2 | 57.4 |

## Coding agent

[Suite source and results](https://github.com/ish-harness/ish-benchmarks/tree/main/coding_agent)

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| ISh | 4/4 | 4/4 | 1,958 | 3,725 | 47.6 | 26.1 |
| LangChain ReAct | 4/4 | 4/4 | 2,168 | 3,974 | 831.0 | 601.2 |
| Google ADK | 4/4 | 4/4 | 1,917 | 3,980 | 573.2 | 270.4 |
| ISh Blackboard | 4/4 | 4/4 | 4,136 | 7,152 | 42.3 | 19.9 |
| Deep Agents | 4/4 | 4/4 | 10,034 | 14,721 | 141.1 | 79.2 |

## Large codebase agent

[Suite source and results](https://github.com/ish-harness/ish-benchmarks/tree/main/large_codebase_agent)

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| ISh | 4/4 | 4/4 | 10,180 | 15,617 | 111.4 | 74.5 |
| ISh Blackboard | 4/4 | 4/4 | 14,568 | 18,760 | 111.6 | 54.7 |
| LangChain ReAct | 4/4 | 4/4 | 11,906 | 14,560 | 898.5 | 622.3 |
| Deep Agents | 4/4 | 4/4 | 26,185 | 38,727 | 220.6 | 163.4 |
| Google ADK | 4/4 | 4/4 | 10,971 | 14,630 | 593.0 | 335.4 |

## Independent tool fanout

[Suite source and results](https://github.com/ish-harness/ish-benchmarks/tree/main/independent_tool_fanout)

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| Deep Agents | 4/4 | 4/4 | 4,506 | 9,245 | 574.5 | 538.5 |
| Google ADK | 4/4 | 4/4 | 688 | 2,042 | 500.9 | 277.5 |
| ISh | 4/4 | 4/4 | 621 | 1,914 | 167.5 | 158.6 |
| ISh Blackboard | 4/4 | 4/4 | 1,554 | 4,072 | 173.7 | 165.2 |
| LangChain ReAct | 4/4 | 4/4 | 624 | 1,924 | 176.4 | 165.5 |

## Source grounded skills

[Suite source and results](https://github.com/ish-harness/ish-benchmarks/tree/main/source_grounded_skills)

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| Deep Agents | 4/4 | 0/4 | 11,008 | 20,578 | 164.7 | 93.9 |
| Google ADK | 4/4 | 0/4 | 7,362 | 12,398 | 531.2 | 242.4 |
| ISh | 4/4 | 0/4 | 4,129 | 18,290 | 23.2 | 35.2 |
| ISh Blackboard | 4/4 | 0/4 | 4,977 | 21,723 | 17.3 | 10.4 |
| LangChain ReAct | 4/4 | 0/4 | 5,763 | 11,066 | 333.9 | 358.1 |

## Tool selection: choosing tools

[Suite source and results](https://github.com/ish-harness/ish-benchmarks/tree/main/tool_selection)

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| Deep Agents | 4/4 | 4/4 | 4,704 | 9,812 | 423.0 | 268.9 |
| Google ADK | 4/4 | 4/4 | 918 | 2,776 | 789.0 | 595.6 |
| ISh | 4/4 | 4/4 | 821 | 2,488 | 8.6 | 14.0 |
| ISh Blackboard | 4/4 | 4/4 | 1,744 | 4,652 | 17.3 | 10.8 |
| LangChain ReAct | 4/4 | 4/4 | 824 | 2,483 | 19.1 | 15.4 |

## Tool selection: irrelevant tool typed argument

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| Deep Agents | 4/4 | 4/4 | 4,482 | 9,363 | 47.5 | 31.4 |
| Google ADK | 4/4 | 4/4 | 704 | 2,347 | 24.6 | 6.5 |
| ISh | 4/4 | 4/4 | 606 | 2,039 | 7.4 | 2.9 |
| ISh Blackboard | 4/4 | 4/4 | 1,518 | 4,197 | 8.9 | 7.8 |
| LangChain ReAct | 4/4 | 4/4 | 596 | 2,039 | 17.7 | 8.6 |

## Tool selection: multi turn inventory action

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| Deep Agents | 4/4 | 4/4 | 18,080 | 38,884 | 124.7 | 51.4 |
| Google ADK | 4/4 | 4/4 | 4,714 | 13,927 | 70.3 | 17.2 |
| ISh | 4/4 | 4/4 | 4,916 | 13,209 | 27.4 | 8.8 |
| ISh Blackboard | 4/4 | 4/4 | 8,110 | 20,386 | 31.6 | 12.7 |
| LangChain ReAct | 4/4 | 4/4 | 4,640 | 13,083 | 43.5 | 21.4 |

## Workflow engines

[Suite source and results](https://github.com/ish-harness/ish-benchmarks/tree/main/workflow_engines)

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| Google ADK | 4/4 | 4/4 | 1,145 | 3,852 | 83.0 | 23.8 |
| ISh | 4/4 | 4/4 | 1,129 | 3,783 | 25.6 | 31.2 |
| ISh Blackboard | 4/4 | 4/4 | 4,133 | 10,723 | 23.9 | 9.8 |
| LangGraph | 4/4 | 4/4 | 1,383 | 2,672 | 17.6 | 11.8 |

## τ² official sample, 1 task

[Suite source and results](https://github.com/ish-harness/ish-benchmarks/tree/main/tau2_official)

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| ISh | pass | pass | 51,377 | 106,225 | 215.6 | 56.4 |
| ISh Blackboard | pass | pass | 55,750 | 104,564 | 66.2 | 58.3 |
| LangChain | pass | pass | 58,187 | 97,933 | 1,285.5 | 2,026.2 |
| Deep Agents | pass | pass | 94,733 | 141,571 | 345.3 | 249.2 |
| Google ADK | pass | pass | 40,020 | 93,649 | 1,267.5 | 919.7 |

## Local runtime, no model (ISh 0.2.1 in the luna columns, 0.2.3 in the Haiku columns)

[Suite source and results](https://github.com/ish-harness/ish-benchmarks/tree/main/local_runtime)

| Framework | Correct (luna) | Correct (Haiku) | Tokens (luna) | Tokens (Haiku) | Residual (ms) (luna) | Residual (ms) (Haiku) |
|---|---:|---:|---:|---:|---:|---:|
| ISh | 200/200 | 200/200 | — | — | 2.5 | 1.9 |
| ISh Blackboard | 200/200 | 200/200 | — | — | 4.3 | 3.3 |

## Notes on the Claude Haiku 5.5 run

- One run on 2027-01-02. The small suites have four repetitions and τ² has one task, so none of them supports a winner. LongBench is a single pass.
- **Source grounded skills, 0/4 for every framework:** the suite requires raw JSON, and most Haiku answers came wrapped in a code fence. LangChain ReAct, Deep Agents and Google ADK answers were also cut off by the suite's 1,024-token output limit, which Haiku's thinking counts against. ISh made a further call after a cut-off reply. Removing the fences alone would not make ISh pass: its four answers would still miss some checks, mostly values with extra words such as `true (reject none)`. The scorer and limit were not changed.
- Token counts include thinking and cached input. ISh marks prompts for caching on Claude and the other adapters do not, so billed cost is not comparable across frameworks.
- ISh ran with provider `anthropic`; the others used their own Claude libraries (`langchain-anthropic` 1.9.3, Google ADK 2.17.1, `anthropic` 2.25.0). The τ² simulated user and judges used Anthropic's OpenAI-compatible endpoint.
