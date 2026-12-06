---
title: ISH Benchmarks
description: "Read the ISH agent-runtime benchmark methods, suite definitions, comparison limits, and saved results without treating them as universal rankings."
---

# ISH Benchmarks and Saved Results

The [`ish-benchmarks` repository](https://github.com/ish-harness/ish-benchmarks)
contains benchmark code, protocols, and saved measurements for **ISH
(Isolated State Harness)** and selected agent frameworks. This work is separate
from the runtime implementation and its six SDKs.

## Read results in context

Each suite measures a defined workload. Results are not a single ranking across
all agent tasks: framework coverage, task shape, and measurement boundaries
vary by suite. The repository documents the models, prompts, tools, scoring,
saved result files, and metric definitions used for each comparison.

Wall time includes time spent waiting for the model and tools. Residual time is
wall time minus model time, so it includes tool and framework work; it is not
a direct measurement of framework CPU time. Check the suite's correctness
results alongside token and timing measurements.

The [LongBench results](https://github.com/ish-harness/ish-benchmarks/tree/main/longbench)
come from a single-agent long-context workload. It does not test Blackboard's
shared working data or collaboration among many subagents. Do not infer a
Blackboard advantage for that untested use case from those measurements.

## Browse the benchmark repository

Start with the [`ish-benchmarks` README](https://github.com/ish-harness/ish-benchmarks#readme)
for the suite index and saved result summaries. The repository includes local
runtime replay, coding tasks, large-codebase repair, tool selection, skills,
workflow engines, and other workloads.

Related projects: [ISH runtime and SDKs](https://github.com/ish-harness/ish-harness),
[six-language examples](https://github.com/ish-harness/ish-examples), and
[ISH Code CLI](https://github.com/ish-harness/ish-code).
