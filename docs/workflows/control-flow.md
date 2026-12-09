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
cleanup after failure. Python and TypeScript build it with `DurableWorkflow`;
Go, C#, and Java build a graph with `WorkflowGraphBuilder` and run it with the
workflow graph-run operation.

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
from ish import Condition, DurableWorkflow, SQLiteLogger

wf = (DurableWorkflow(workflow_id="review-42", persistence=SQLiteLogger(db_path="./data/review.db"), entry="start")
      .add_step("start", "load")
      .add_step("left", "left")
      .add_step("right", "right")
      .add_join_step("join", "join")
      .add_map_step("items", "inspect", "items", "reports", max_concurrency=4)
      .add_step("draft", "draft")
      .add_step("verify", "verify")
      .add_parallel("start", "left", "right")
      .add_edge("left", "join").add_edge("right", "join")
      .add_edge("join", "items").add_edge("items", "draft")
      .add_edge("draft", "verify")
      .add_conditional("verify", [{"when": Condition.lt("score", 0.8), "to": "draft"}], "END")
      .set_reducer("reports", "append").set_reducer("score", "max")
      .max_steps(20))
result = await wf.run(initial_state, handler=run_named_step)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
const wf = new DurableWorkflow(client, "review-42", persistence).entry("start")
  .addStep("start", "load").addStep("left", "left").addStep("right", "right")
  .addJoinStep("join", "join").addMapStep("items", "inspect", "items", "reports", 4)
  .addStep("draft", "draft").addStep("verify", "verify")
  .addParallel("start", "left", "right")
  .addEdge("left", "join").addEdge("right", "join")
  .addEdge("join", "items").addEdge("items", "draft").addEdge("draft", "verify")
  .addConditional("verify", [{ when: workflowCondition.lt("score", 0.8), to: "draft" }], "END")
  .setReducer("reports", "append").setReducer("score", "max").maxSteps(20);
const result = await wf.run(initialState, runNamedStep);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

The Rust API uses typed workflow methods. See the [workflow API reference](../api-reference/primitives) for its names and signatures.

  </TabItem>
  <TabItem value="go" label="Go">

```go
graph := ish.NewWorkflowGraphBuilder().Entry("start").
	AddStep("start", "load").AddStep("left", "left").AddStep("right", "right").
	AddStep("join", "join", ish.NodeWithJoin(true)).
	AddMapFanOut("items", "inspect", ish.NodeWithItemsPath("items"), ish.NodeWithOutputKey("reports"), ish.NodeWithMaxConcurrency(4)).
	AddStep("draft", "draft").AddStep("verify", "verify").
	AddParallelEdge("start", "left", "right").AddEdge("left", "join").AddEdge("right", "join").
	AddEdge("join", "items").AddEdge("items", "draft").AddEdge("draft", "verify").
	SetConditionalEdge("verify", ish.ConditionalEdges{
		Branches: []ish.ConditionalBranch{{When: ish.ConditionLt("score", 0.8), To: "draft"}},
		Default:  "END",
	}).
	SetReducer("reports", ish.StateReducerAppend).SetReducer("score", ish.StateReducerMax).
	MaxSteps(20).Build()
result, err := client.WorkflowGraphRunHandlers(ctx, ish.WorkflowGraphRunRequest{
	Graph: graph, Handle: store.Handle, WorkflowId: "review-42", InitialState: initialState,
}, nil, runNamedStep) // runNamedStep is an ish.StepHandler
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
var graph = new WorkflowGraphBuilder().Entry("start")
    .AddStep("start", "load").AddStep("left", "left").AddStep("right", "right")
    .AddStep("join", "join", node => node with { Join = true })
    .AddMapFanOut("items", "inspect", node => node with { ItemsPath = "items", OutputKey = "reports", MaxConcurrency = 4 })
    .AddStep("draft", "draft").AddStep("verify", "verify")
    .AddParallelEdge("start", "left", "right").AddEdge("left", "join").AddEdge("right", "join")
    .AddEdge("join", "items").AddEdge("items", "draft").AddEdge("draft", "verify")
    .SetConditionalEdge("verify", new ConditionalEdges
    {
        Branches = [new ConditionalBranch { When = Condition.Lt("score", 0.8), To = "draft" }],
        Default = "END",
    })
    .SetReducer("reports", StateReducer.Append).SetReducer("score", StateReducer.Max)
    .MaxSteps(20).Build();
var result = ish.WorkflowGraphRunHandlers(
    new WorkflowGraphRunRequest
    {
        Graph = graph, Handle = store.Handle, WorkflowId = "review-42", InitialState = initialState,
    },
    null, runNamedStep); // runNamedStep is a StepHandler
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
var graph = new WorkflowGraphBuilder().entry("start")
    .addStep("start", "load").addStep("left", "left").addStep("right", "right")
    .addStep("join", "join", node -> node.toBuilder().join(true).build())
    .addMapFanOut("items", "inspect", node -> node.toBuilder()
        .itemsPath("items").outputKey("reports").maxConcurrency(4L).build())
    .addStep("draft", "draft").addStep("verify", "verify")
    .addParallelEdge("start", "left", "right").addEdge("left", "join").addEdge("right", "join")
    .addEdge("join", "items").addEdge("items", "draft").addEdge("draft", "verify")
    .setConditionalEdge("verify", ConditionalEdges.builder()
        .branches(List.of(ConditionalBranch.builder().when(Condition.lt("score", 0.8)).to("draft").build()))
        .default_("END")
        .build())
    .setReducer("reports", StateReducer.APPEND).setReducer("score", StateReducer.MAX)
    .maxSteps(20L)
    .build();
var result = ish.ops().workflowGraphRunHandlers(
    WorkflowGraphRunRequest.builder()
        .graph(graph).handle(store.handle()).workflowId("review-42").initialState(initialState)
        .build(),
    Map.of(), runNamedStep); // runNamedStep is a StepHandler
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
store, or an existing `PersistenceStore` / `ConnectorPersistence`. In Go, C#,
and Java, pass the store's handle in the graph-run request. When a caller
passes a store, closing the workflow does not close that caller-owned store.
Reusing the same workflow ID and store reuses completed step results without
calling their handlers again.

A `StorageConnector` lets an application keep those records in PostgreSQL, SQL
Server, Redis, or another database it operates. Its conditional update must be
one atomic database operation so two workers cannot claim the same work. See
[Custom Storage Connectors](../persistence/enterprise-sql). In Python:

```python
from ish import ConnectorPersistence, DurableWorkflow

store = ConnectorPersistence(my_connector)
workflow = DurableWorkflow(workflow_id="review-42", persistence=store, entry="load")
```

Keep callbacks limited to a step's work. They do not choose branches, evaluate predicates, reduce state, or decide whether a completed step should replay.
