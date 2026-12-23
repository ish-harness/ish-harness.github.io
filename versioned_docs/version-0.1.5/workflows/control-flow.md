---
id: control-flow
title: Workflow Control Flow
description: "Build durable workflows with parallel branches, joins, conditional routing, map steps, bounded loops, and compensation."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Workflow Control Flow

A durable workflow can be one saved step or a pipeline with parallel branches,
joins, bounded `map` work, JSON-based conditions, loops, approval gates, and
cleanup after failure. Every SDK builds it with `DurableWorkflow`: you add steps
and edges, then call `run` (`run_async` in Python, `runAsync` in TypeScript, and
`RunAsync` in Go and C#; `runAsync` in Java).

Every SDK sends the same workflow description to the shared runtime. Routing,
combining results, scheduling, loop limits, cleanup order, and replay are
consistent across languages. Your callbacks perform the named work for each
step.

Use this page when routes follow application rules or workflow state. If a step
needs model reasoning, run an `Agent` inside that step and pass its structured
result into the workflow condition. This keeps routing reproducible and
inspectable while allowing model reasoning where it is useful.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Condition, DurableWorkflow

# load, left, right, join, inspect_item, draft and verify are your step handlers.
wf = (
    DurableWorkflow("review-42", path="./data/review.db")
    .entry("start")
    .add_step("start", load)
    .add_step("left", left)
    .add_step("right", right)
    .add_join_step("join", join)
    .add_map_step("items", inspect_item, "items", "reports", max_concurrency=4)
    .add_step("draft", draft)
    .add_step("verify", verify)
    .add_parallel("start", "left", "right")
    .add_edge("left", "join").add_edge("right", "join")
    .add_edge("join", "items").add_edge("items", "draft")
    .add_edge("draft", "verify")
    .add_conditional("verify", [{"when": Condition.lt("score", 0.8), "to": "draft"}], "END")
    .set_reducer("reports", "append").set_reducer("score", "max")
    .max_steps(20)
)
result = await wf.run_async({})
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Condition, DurableWorkflow, IshClient } from "ish-harness";

const client = new IshClient();
// load, left, right, join, inspect, draft and verify are your step handlers: (input) => output.
const wf = new DurableWorkflow(client, "review-42", { path: "./data/review.db" })
  .entry("start")
  .addStep("start", load).addStep("left", left).addStep("right", right)
  .addJoinStep("join", join).addMapStep("items", inspect, "items", "reports", 4)
  .addStep("draft", draft).addStep("verify", verify)
  .addParallel("start", "left", "right")
  .addEdge("left", "join").addEdge("right", "join")
  .addEdge("join", "items").addEdge("items", "draft").addEdge("draft", "verify")
  .addConditional("verify", [{ when: Condition.lt("score", 0.8).value, to: "draft" }], "END")
  .setReducer("reports", "append").setReducer("score", "max").maxSteps(20);
const result = await wf.runAsync({});
```

  </TabItem>
  <TabItem value="rust" label="Rust">

The Rust API uses typed workflow methods. See the [workflow API reference](../api-reference/primitives) for its names and signatures.

  </TabItem>
  <TabItem value="go" label="Go">

```go
// store is a persistence store (ish.NewPersistenceStore).
// load, left, right, join, inspectItem, draft and verify are your step handlers (ish.ExecutorHandler).
wf, err := ish.NewDurableWorkflow(client, "review-42", ish.PersistenceCreateRequest{}, store)
if err != nil {
	panic(err)
}
defer wf.Close()
wf.Entry("start").
	AddStep("start", load, nil).AddStep("left", left, nil).AddStep("right", right, nil).
	AddJoinStep("join", join, nil).
	AddMapStep("items", inspectItem, "items", "reports", 4, nil).
	AddStep("draft", draft, nil).AddStep("verify", verify, nil).
	AddParallel("start", "left", "right").AddEdge("left", "join").AddEdge("right", "join").
	AddEdge("join", "items").AddEdge("items", "draft").AddEdge("draft", "verify").
	AddConditional("verify", []ish.ConditionalBranch{{When: ish.ConditionLt("score", 0.8), To: "draft"}}, "END").
	SetReducer("reports", ish.StateReducerAppend).SetReducer("score", ish.StateReducerMax).
	MaxSteps(20)
result, err := wf.Run(ctx, map[string]any{})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

// store is a PersistenceStore; initialState and runNamedStep (a StepHandler) are yours.
using var wf = new DurableWorkflow(ish, "review-42", store)
    .Entry("start")
    .AddStep("start", s => runNamedStep("load", s))
    .AddStep("left", s => runNamedStep("left", s)).AddStep("right", s => runNamedStep("right", s))
    .AddJoinStep("join", s => runNamedStep("join", s))
    .AddMapStep("items", s => runNamedStep("inspect", s), "items", "reports", 4)
    .AddStep("draft", s => runNamedStep("draft", s)).AddStep("verify", s => runNamedStep("verify", s))
    .AddParallel("start", "left", "right").AddEdge("left", "join").AddEdge("right", "join")
    .AddEdge("join", "items").AddEdge("items", "draft").AddEdge("draft", "verify")
    .AddConditional("verify", [new ConditionalBranch { When = Condition.Lt("score", 0.8), To = "draft" }], "END")
    .SetReducer("reports", StateReducer.Append).SetReducer("score", StateReducer.Max)
    .MaxSteps(20);
var result = wf.Run(initialState);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;
import java.util.Map;

// ish is an IshClient and store a PersistenceStore. load, left, right, join, inspect,
// draft and verify are your step handlers (Callbacks.JsonHandler: input -> output).
try (var wf = new DurableWorkflow(ish, "review-42", store)) {
  wf.entry("start")
      .addStep("start", load, null).addStep("left", left, null).addStep("right", right, null)
      .addJoinStep("join", join, null)
      .addMapStep("items", inspect, "items", "reports", 4L, null)
      .addStep("draft", draft, null).addStep("verify", verify, null)
      .addParallel("start", "left", "right").addEdge("left", "join").addEdge("right", "join")
      .addEdge("join", "items").addEdge("items", "draft").addEdge("draft", "verify")
      .addConditional("verify",
          List.of(ConditionalBranch.builder().when(Condition.lt("score", 0.8)).to("draft").build()), "END")
      .setReducer("reports", StateReducer.APPEND).setReducer("score", StateReducer.MAX)
      .maxSteps(20);
  var result = wf.run(Map.of());
}
```

  </TabItem>
</Tabs>

An `Agent` is a separate primitive for autonomous model/tool loops. It does not
force agent behavior into a fixed graph. Choose a workflow when application
code must define the control flow.

## One workflow shape in every SDK

The builders above create the same workflow. The parallel branch outputs are
merged in declaration order, map output preserves item order, and the condition
loops through `draft` until the score reaches the threshold or `max_steps` stops
execution. Every step needs an outgoing edge; route the last step to `END`.

The snippets show the builder shape. `initial_state` / `initialState` and
`run_named_step` / `runNamedStep` are application values: the initial JSON
state and a handler that receives the step's handler name and input. In Go, C#,
and Java, `store` is a persistence store and `ish` / `client` is the SDK client.
You can also register a callback per handler name instead of one shared
handler.

## Conditions, joins, bounded execution

Conditions are JSON predicates, not host callbacks. Supported operators are `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `contains`, `starts_with`, `exists`, `is_empty`, `all`, `any`, and `not`. A conditional's branches are checked in order, then its default edge is followed. State reducers are `append`, `sum`, `max`, `min`, `replace`, and `merge_object`; Rust merges parallel results in declared edge order. Map steps read an array at `items_path`, limit active callbacks to `max_concurrency`, and store results at `output_key` in input order.

Use `max_steps` and per-step `max_visits` to stop loops that run too long. A step can require approval or name a cleanup handler. If the workflow fails, `compensate_on_failure` runs configured cleanup handlers in reverse completion order, including successful sibling branches. If cleanup also fails, the error reports both the original failure and cleanup failures. Cleanup is best effort; use request IDs or status checks to make retries of external actions safe.

## Persistence, connectors, replay

A workflow runs against a persistence store: a SQLite path, an in-memory
store, or an existing `PersistenceStore` (for example from `open_storage_connector`). Every SDK
builds the workflow with `DurableWorkflow` over a path, or borrows a store
(`persistence=` in Python, the `persistence` option in TypeScript, the
`persistence` argument of `ish.NewDurableWorkflow` in Go, and a `PersistenceStore`
in place of the request in the C# and Java constructors). When a caller
passes a store, closing the workflow does not close that caller-owned store.
Reusing the same workflow ID and store reuses completed step results without
calling their handlers again.

A `StorageConnector` lets an application keep those records in PostgreSQL, SQL
Server, Redis, or another database it operates. Its conditional update must be
one atomic database operation so two workers cannot claim the same work. See
[Custom Storage Connectors](../persistence/enterprise-sql). In Python:

```python
from ish import DurableWorkflow, IshClient

store = IshClient().open_storage_connector(my_connector)
workflow = DurableWorkflow("review-42", persistence=store).entry("load")
```

Keep callbacks limited to a step's work. They do not choose branches, evaluate predicates, reduce state, or decide whether a completed step should replay.
