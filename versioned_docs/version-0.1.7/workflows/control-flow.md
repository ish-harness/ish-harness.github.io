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
cleanup after failure. Every SDK describes it the same way: a `WorkflowGraph`
request value that lists nodes and edges, plus a map from handler names to
`ToolHandler` functions. You pass both to `DurableWorkflow.run_graph`
(`runGraph` in TypeScript and Java, `RunGraph` in Go and C#), which also has an
async form (`run_graph_async`, `runGraphAsync`, `RunGraphAsync`).

Every SDK sends the same workflow description to the shared runtime. Routing,
combining results, scheduling, loop limits, cleanup order, and replay are
consistent across languages. Your handlers perform the named work for each
step.

Use this page when routes follow application rules or workflow state. If a step
needs model reasoning, run an agent (`agent_run`) inside that step's handler and
pass its structured result into the workflow condition. This keeps routing
reproducible and inspectable while allowing model reasoning where it is useful.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    CompareOperator,
    ConditionalBranch,
    ConditionalEdges,
    ConditionCompare,
    DurableWorkflow,
    DurableWorkflowOptions,
    GraphNode,
    NodeKind,
    PersistenceCreateRequest,
    StateReducer,
    ToolHandler,
    WorkflowGraph,
    WorkflowGraphRunRequest,
)


def step(fn):
    return ToolHandler.blocking(lambda name, state, cancellation: fn(state))


# Each handler receives the workflow state (a map step also receives item and index) and returns state to merge.
handlers = {
    "load": step(lambda state: {"items": [1, 2, 3], "score": 0.5}),
    "left": step(lambda state: {"left": True}),
    "right": step(lambda state: {"right": True}),
    "join": step(lambda state: {"joined": True}),
    "inspect": step(lambda state: state["item"] * 2),
    "draft": step(lambda state: {"score": state["score"] + 0.2}),
    "verify": step(lambda state: {"verified": True}),
}

graph = WorkflowGraph(
    entry="start",
    max_steps=20,
    nodes=[
        GraphNode(id="start", handler="load"),
        GraphNode(id="left", handler="left"),
        GraphNode(id="right", handler="right"),
        GraphNode(id="join", handler="join", join=True),
        GraphNode(
            id="items",
            kind=NodeKind(NodeKind.MAP_FAN_OUT),
            handler="inspect",
            items_path="items",
            output_key="reports",
            max_concurrency=4,
        ),
        GraphNode(id="draft", handler="draft", max_visits=5),
        GraphNode(id="verify", handler="verify"),
    ],
    parallel_edges={"start": ["left", "right"]},
    edges={"left": ["join"], "right": ["join"], "join": ["items"], "items": ["draft"], "draft": ["verify"]},
    conditional_edges={
        "verify": ConditionalEdges(
            branches=[ConditionalBranch(when=ConditionCompare(op=CompareOperator(CompareOperator.LT), path="score", value=0.8), to="draft")],
            default="END",
        )
    },
    reducers={"reports": StateReducer(StateReducer.APPEND), "score": StateReducer(StateReducer.MAX)},
)

workflow = DurableWorkflow.create(
    client,
    PersistenceCreateRequest(path="./data/review.db"),
    DurableWorkflowOptions(workflow_id="review-42"),
)
try:
    result = workflow.run_graph(WorkflowGraphRunRequest(graph=graph, initial_state={}), handlers)
    print(result.status, result.executed_steps, result.state)
finally:
    workflow.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, ToolHandler, type WorkflowGraph } from "ish-harness";

type State = { score: number };
const step = (fn: (state: any) => unknown) => ToolHandler.asynchronous(async (_name, state) => fn(state));

// Each handler receives the workflow state (a map step also receives item and index) and returns state to merge.
const handlers = {
  load: step(() => ({ items: [1, 2, 3], score: 0.5 })),
  left: step(() => ({ left: true })),
  right: step(() => ({ right: true })),
  join: step(() => ({ joined: true })),
  inspect: step((state: { item: number }) => state.item * 2),
  draft: step((state: State) => ({ score: state.score + 0.2 })),
  verify: step(() => ({ verified: true })),
};

const graph: WorkflowGraph = {
  entry: "start",
  max_steps: 20,
  nodes: [
    { id: "start", handler: "load" },
    { id: "left", handler: "left" },
    { id: "right", handler: "right" },
    { id: "join", handler: "join", join: true },
    { id: "items", kind: "map_fan_out", handler: "inspect", items_path: "items", output_key: "reports", max_concurrency: 4 },
    { id: "draft", handler: "draft", max_visits: 5 },
    { id: "verify", handler: "verify" },
  ],
  parallel_edges: { start: ["left", "right"] },
  edges: { left: ["join"], right: ["join"], join: ["items"], items: ["draft"], draft: ["verify"] },
  conditional_edges: {
    verify: { branches: [{ when: { op: "lt", path: "score", value: 0.8 }, to: "draft" }], default: "END" },
  },
  reducers: { reports: "append", score: "max" },
};

const workflow = DurableWorkflow.create(
  client,
  { path: "./data/review.db" },
  { workflow_id: "review-42" },
);
try {
  const result = await workflow.runGraphAsync({ graph, initial_state: {} }, handlers);
  console.log(result.status, result.executed_steps, result.state);
} finally {
  workflow.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;
use ish_harness::{CompareOperator, ConditionCompare, Condition, ConditionalBranch, ConditionalEdges, DurableWorkflow, DurableWorkflowOptions, GraphNode, NodeKind, PersistenceCreateRequest, StateReducer, ToolHandler, WorkflowGraph, WorkflowGraphRunRequest};
use serde_json::{json, Value};

fn step(f: fn(Value) -> Value) -> ToolHandler {
    ToolHandler::blocking(move |_name, state, _cancel| Ok(f(state)))
}

fn node(id: &str, handler: &str) -> GraphNode {
    GraphNode {
        id: Some(id.into()),
        handler: Some(handler.into()),
        ..Default::default()
    }
}

// Each handler receives the workflow state (a map step also receives item and index) and returns state to merge.
let handlers = BTreeMap::from([
    ("load".to_string(), step(|_| json!({ "items": [1, 2, 3], "score": 0.5 }))),
    ("left".to_string(), step(|_| json!({ "left": true }))),
    ("right".to_string(), step(|_| json!({ "right": true }))),
    ("join".to_string(), step(|_| json!({ "joined": true }))),
    ("inspect".to_string(), step(|state| json!(state["item"].as_i64().unwrap() * 2))),
    ("draft".to_string(), step(|state| json!({ "score": state["score"].as_f64().unwrap() + 0.2 }))),
    ("verify".to_string(), step(|_| json!({ "verified": true }))),
]);

let strings = |items: &[&str]| items.iter().map(|s| s.to_string()).collect::<Vec<_>>();
let graph = WorkflowGraph {
    entry: Some("start".into()),
    max_steps: Some(20),
    nodes: Some(vec![
        node("start", "load"),
        node("left", "left"),
        node("right", "right"),
        GraphNode { join: Some(true), ..node("join", "join") },
        GraphNode {
            kind: Some(NodeKind::MAP_FAN_OUT),
            items_path: Some("items".into()),
            output_key: Some("reports".into()),
            max_concurrency: Some(4),
            ..node("items", "inspect")
        },
        GraphNode { max_visits: Some(5), ..node("draft", "draft") },
        node("verify", "verify"),
    ]),
    parallel_edges: Some(BTreeMap::from([("start".to_string(), strings(&["left", "right"]))])),
    edges: Some(BTreeMap::from([
        ("left".to_string(), strings(&["join"])),
        ("right".to_string(), strings(&["join"])),
        ("join".to_string(), strings(&["items"])),
        ("items".to_string(), strings(&["draft"])),
        ("draft".to_string(), strings(&["verify"])),
    ])),
    conditional_edges: Some(BTreeMap::from([(
        "verify".to_string(),
        ConditionalEdges {
            branches: Some(vec![ConditionalBranch {
                when: Some(Condition::ConditionCompare(ConditionCompare {
                    op: Some(CompareOperator::LT),
                    path: Some("score".into()),
                    value: Some(json!(0.8)),
                })),
                to: Some("draft".into()),
            }]),
            default: Some("END".into()),
        },
    )])),
    reducers: Some(BTreeMap::from([
        ("reports".to_string(), StateReducer::APPEND),
        ("score".to_string(), StateReducer::MAX),
    ])),
    ..Default::default()
};

let workflow = DurableWorkflow::create(
    &client,
    PersistenceCreateRequest {
        path: Some("./data/review.db".into()),
        ..Default::default()
    },
    DurableWorkflowOptions {
        workflow_id: Some("review-42".into()),
    },
)?;
let result = workflow.run_graph(
    WorkflowGraphRunRequest {
        graph: Some(graph),
        initial_state: Some(json!({})),
        ..Default::default()
    },
    handlers,
    None,
    None,
)?;
println!("{:?} {:?} {:?}", result.status, result.executed_steps, result.state);
workflow.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
// A whole number arrives as int64 and a number with a fraction as float64.
number := func(value any) float64 {
	switch n := value.(type) {
	case int64:
		return float64(n)
	case float64:
		return n
	}
	return 0
}
step := func(fn func(state any) any) ish.ToolHandler {
	return ish.ToolHandler{}.Blocking(func(name string, state any, cancellation *ish.Cancellation) (any, error) {
		return fn(state), nil
	})
}

// Each handler receives the workflow state (a map step also receives item and index) and returns state to merge.
handlers := map[string]ish.ToolHandler{
	"load":  step(func(any) any { return map[string]any{"items": []any{1, 2, 3}, "score": 0.5} }),
	"left":  step(func(any) any { return map[string]any{"left": true} }),
	"right": step(func(any) any { return map[string]any{"right": true} }),
	"join":  step(func(any) any { return map[string]any{"joined": true} }),
	"inspect": step(func(state any) any { return number(state.(map[string]any)["item"]) * 2 }),
	"draft": step(func(state any) any {
		return map[string]any{"score": number(state.(map[string]any)["score"]) + 0.2}
	}),
	"verify": step(func(any) any { return map[string]any{"verified": true} }),
}

graph := ish.WorkflowGraph{
	Entry:    new("start"),
	MaxSteps: new(int64(20)),
	Nodes: []ish.GraphNode{
		{Id: new("start"), Handler: new("load")},
		{Id: new("left"), Handler: new("left")},
		{Id: new("right"), Handler: new("right")},
		{Id: new("join"), Handler: new("join"), Join: new(true)},
		{
			Id:             new("items"),
			Kind:           new(ish.NodeKindMapFanOut),
			Handler:        new("inspect"),
			ItemsPath:      new("items"),
			OutputKey:      new("reports"),
			MaxConcurrency: new(int64(4)),
		},
		{Id: new("draft"), Handler: new("draft"), MaxVisits: new(int64(5))},
		{Id: new("verify"), Handler: new("verify")},
	},
	ParallelEdges: map[string][]string{"start": {"left", "right"}},
	Edges: map[string][]string{
		"left": {"join"}, "right": {"join"}, "join": {"items"}, "items": {"draft"}, "draft": {"verify"},
	},
	ConditionalEdges: map[string]ish.ConditionalEdges{
		"verify": {
			Branches: []ish.ConditionalBranch{{
				When: ish.ConditionCompare{Op: new(ish.CompareOperatorLt), Path: new("score"), Value: 0.8},
				To:   new("draft"),
			}},
			Default: new("END"),
		},
	},
	Reducers: map[string]ish.StateReducer{"reports": ish.StateReducerAppend, "score": ish.StateReducerMax},
}

workflow, err := ish.DurableWorkflow{}.Create(client, ish.PersistenceCreateRequest{
	Path: new("./data/review.db"),
}, ish.DurableWorkflowOptions{WorkflowId: new("review-42")})
if err != nil {
	panic(err)
}
defer workflow.Close()

result, err := workflow.RunGraph(ish.WorkflowGraphRunRequest{
	Graph:        &graph,
	InitialState: map[string]any{},
}, handlers, nil, nil)
if err != nil {
	panic(err)
}
fmt.Println(*result.Status, *result.ExecutedSteps, result.State)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

ToolHandler Step(Func<JsonElement, object> fn) =>
    ToolHandler.Blocking((name, state, cancel) => JsonSerializer.SerializeToElement(fn(state)));

// Each handler receives the workflow state (a map step also receives item and index) and returns state to merge.
var handlers = new Dictionary<string, ToolHandler>
{
    ["load"] = Step(_ => new { items = new[] { 1, 2, 3 }, score = 0.5 }),
    ["left"] = Step(_ => new { left = true }),
    ["right"] = Step(_ => new { right = true }),
    ["join"] = Step(_ => new { joined = true }),
    ["inspect"] = Step(state => state.GetProperty("item").GetDouble() * 2),
    ["draft"] = Step(state => new { score = state.GetProperty("score").GetDouble() + 0.2 }),
    ["verify"] = Step(_ => new { verified = true }),
};

var graph = new WorkflowGraph
{
    Entry = "start",
    MaxSteps = 20,
    Nodes =
    [
        new GraphNode { Id = "start", Handler = "load" },
        new GraphNode { Id = "left", Handler = "left" },
        new GraphNode { Id = "right", Handler = "right" },
        new GraphNode { Id = "join", Handler = "join", Join = true },
        new GraphNode
        {
            Id = "items",
            Kind = NodeKind.MapFanOut,
            Handler = "inspect",
            ItemsPath = "items",
            OutputKey = "reports",
            MaxConcurrency = 4,
        },
        new GraphNode { Id = "draft", Handler = "draft", MaxVisits = 5 },
        new GraphNode { Id = "verify", Handler = "verify" },
    ],
    ParallelEdges = new Dictionary<string, IReadOnlyList<string>> { ["start"] = ["left", "right"] },
    Edges = new Dictionary<string, IReadOnlyList<string>>
    {
        ["left"] = ["join"], ["right"] = ["join"], ["join"] = ["items"], ["items"] = ["draft"], ["draft"] = ["verify"],
    },
    ConditionalEdges = new Dictionary<string, ConditionalEdges>
    {
        ["verify"] = new ConditionalEdges
        {
            Branches =
            [
                new ConditionalBranch
                {
                    When = new ConditionCompare
                    {
                        Op = CompareOperator.Lt,
                        Path = "score",
                        Value = JsonSerializer.SerializeToElement(0.8),
                    },
                    To = "draft",
                },
            ],
            Default = "END",
        },
    },
    Reducers = new Dictionary<string, StateReducer>
    {
        ["reports"] = StateReducer.Append,
        ["score"] = StateReducer.Max,
    },
};

using var workflow = DurableWorkflow.Create(
    client,
    new PersistenceCreateRequest { Path = "./data/review.db" },
    new DurableWorkflowOptions { WorkflowId = "review-42" });
var result = workflow.RunGraph(
    new WorkflowGraphRunRequest { Graph = graph, InitialState = JsonSerializer.SerializeToElement(new { }) },
    handlers);
Console.WriteLine($"{result.Status} {result.ExecutedSteps} {result.State}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

var mapper = new ObjectMapper();
Function<Function<JsonNode, Object>, ToolHandler> step = fn ->
    ToolHandler.blocking((name, state, cancel) -> mapper.valueToTree(fn.apply(state)));

// Each handler receives the workflow state (a map step also receives item and index) and returns state to merge.
var handlers = Map.of(
    "load", step.apply(state -> Map.of("items", List.of(1, 2, 3), "score", 0.5)),
    "left", step.apply(state -> Map.of("left", true)),
    "right", step.apply(state -> Map.of("right", true)),
    "join", step.apply(state -> Map.of("joined", true)),
    "inspect", step.apply(state -> state.get("item").asInt() * 2),
    "draft", step.apply(state -> Map.of("score", state.get("score").asDouble() + 0.2)),
    "verify", step.apply(state -> Map.of("verified", true)));

var graph = new WorkflowGraph()
    .withEntry("start")
    .withMaxSteps(20L)
    .withNodes(List.of(
        new GraphNode().withId("start").withHandler("load"),
        new GraphNode().withId("left").withHandler("left"),
        new GraphNode().withId("right").withHandler("right"),
        new GraphNode().withId("join").withHandler("join").withJoin(true),
        new GraphNode().withId("items").withHandler("inspect")
            .withKind(NodeKind.MAP_FAN_OUT)
            .withItemsPath("items")
            .withOutputKey("reports")
            .withMaxConcurrency(4L),
        new GraphNode().withId("draft").withHandler("draft").withMaxVisits(5L),
        new GraphNode().withId("verify").withHandler("verify")))
    .withParallelEdges(Map.of("start", List.of("left", "right")))
    .withEdges(Map.of(
        "left", List.of("join"),
        "right", List.of("join"),
        "join", List.of("items"),
        "items", List.of("draft"),
        "draft", List.of("verify")))
    .withConditionalEdges(Map.of("verify", new ConditionalEdges()
        .withBranches(List.of(new ConditionalBranch()
            .withWhen(new ConditionCompare()
                .withOp(CompareOperator.LT)
                .withPath("score")
                .withValue(mapper.valueToTree(0.8)))
            .withTo("draft")))
        .withDefault_("END")))
    .withReducers(Map.of("reports", StateReducer.APPEND, "score", StateReducer.MAX));

try (var workflow = DurableWorkflow.create(
    client,
    new PersistenceCreateRequest().withPath("./data/review.db"),
    new DurableWorkflowOptions().withWorkflowId("review-42"))) {
  var result = workflow.runGraph(
      new WorkflowGraphRunRequest().withGraph(graph).withInitialState(mapper.createObjectNode()),
      handlers);
  System.out.println(result.getStatus() + " " + result.getExecutedSteps() + " " + result.getState());
}
```

  </TabItem>
</Tabs>

An agent run is a separate primitive for autonomous model/tool loops. It does not
force agent behavior into a fixed graph. Choose a workflow when application
code must define the control flow.

## One workflow shape in every SDK

The graph above is the same value in every SDK. The parallel branch outputs are
merged in declaration order, map output preserves item order, and the condition
loops through `draft` until the score reaches the threshold or `max_steps` stops
execution. Every step needs an outgoing edge; route the last step to `END`.

A handler receives the workflow state and returns a JSON value that Rust merges
into the state (through the reducer you named for a key). A map step runs its
handler once per item, with the state plus the `item` and its `index`. Each
`ToolHandler` receives the handler name as its first argument, so one function
can serve several names. Pass a `fallback` handler to `run_graph` to serve names
that are not in the map.

You can also build the same graph one operation at a time with the
`WorkflowGraphBuilder` class (`create`, `add_node`, `add_edge`, `add_parallel`,
`add_conditional`, `set_reducer`, `configure`, `build`), and check a graph before
running it with `validate_graph`.

## Conditions, joins, bounded execution

Conditions are JSON predicates, not host callbacks. Supported operators are `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `contains`, `starts_with`, `exists`, `is_empty`, `all`, `any`, and `not`. A conditional's branches are checked in order, then its default edge is followed. State reducers are `append`, `sum`, `max`, `min`, `replace`, and `merge_object`; Rust merges parallel results in declared edge order. Map steps read an array at `items_path`, limit active callbacks to `max_concurrency`, and store results at `output_key` in input order.

Use `max_steps` and per-step `max_visits` to stop loops that run too long. A step can require approval (`requires_approval`) or name a cleanup handler (`compensate`). If the workflow fails, `compensate_on_failure` runs configured cleanup handlers in reverse completion order, including successful sibling branches. If cleanup also fails, the error reports both the original failure and cleanup failures. Cleanup is best effort; use request IDs or status checks to make retries of external actions safe.

## Persistence, connectors, replay

A workflow runs against a persistence store: a SQLite path, an in-memory
store (`PersistenceCreateRequest` mode `Memory`), or an existing
`PersistenceStore` (for example one from `open_persistence_connector`).
`DurableWorkflow.create` makes the store from a `PersistenceCreateRequest`;
`DurableWorkflow.borrow` runs a workflow on a store you already hold, given its
handle ID. Closing a borrowed workflow does not close that caller-owned store.
Reusing the same workflow ID and store reuses completed step results without
calling their handlers again.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import DurableWorkflow, DurableWorkflowOptions, PersistenceCreateRequest, PersistenceStore

store = PersistenceStore.create(client, PersistenceCreateRequest(path="./data/review.db"))
workflow = DurableWorkflow.borrow(client, store.handle_id(), DurableWorkflowOptions(workflow_id="review-42"))
# Closing the workflow leaves the store open for other workflows.
workflow.close()
store.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, PersistenceStore } from "ish-harness";

const store = PersistenceStore.create(
  client,
  { path: "./data/review.db" },
);
const workflow = DurableWorkflow.borrow(
  client,
  store.handleId(),
  { workflow_id: "review-42" },
);
// Closing the workflow leaves the store open for other workflows.
workflow.close();
store.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{DurableWorkflow, DurableWorkflowOptions, PersistenceCreateRequest, PersistenceStore};

let store = PersistenceStore::create(
    &client,
    PersistenceCreateRequest {
        path: Some("./data/review.db".into()),
        ..Default::default()
    },
)?;
let workflow = DurableWorkflow::borrow(
    &client,
    store.handle_id()?,
    DurableWorkflowOptions {
        workflow_id: Some("review-42".into()),
    },
);
// Closing the workflow leaves the store open for other workflows.
workflow.close()?;
store.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{Path: new("./data/review.db")})
if err != nil {
	panic(err)
}
defer store.Close()
handle, err := store.HandleID()
if err != nil {
	panic(err)
}
workflow := ish.DurableWorkflow{}.Borrow(client, handle, ish.DurableWorkflowOptions{WorkflowId: new("review-42")})
// Closing the workflow leaves the store open for other workflows.
defer workflow.Close()
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./data/review.db" });
using var workflow = DurableWorkflow.Borrow(client, store.HandleId(), new DurableWorkflowOptions { WorkflowId = "review-42" });
// Disposing the workflow leaves the store open for other workflows.
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./data/review.db"))) {
  var workflow = DurableWorkflow.borrow(client, store.handleId(), new DurableWorkflowOptions().withWorkflowId("review-42"));
  // Closing the workflow leaves the store open for other workflows.
  workflow.close();
}
```

  </TabItem>
</Tabs>

A `StorageConnector` lets an application keep those records in PostgreSQL, SQL
Server, Redis, or another database it operates. Its conditional update must be
one atomic database operation so two workers cannot claim the same work. See
[Custom Storage Connectors](../persistence/enterprise-sql).

Keep callbacks limited to a step's work. They do not choose branches, evaluate predicates, reduce state, or decide whether a completed step should replay.
