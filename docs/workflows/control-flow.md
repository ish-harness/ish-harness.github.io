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
cleanup after failure. Every SDK describes it the same way: a `Graph` value to
which you add nodes, each with the function that does its work, and the edges
between them. You pass the graph and the initial state to `Workflow.run_graph`
(`runGraph` in TypeScript and Java, `RunGraph` in Go and C#).

Every SDK sends the same workflow description to the shared runtime. Routing,
combining results, scheduling, loop limits, cleanup order, and replay are
consistent across languages. Your functions perform the work of each step.

Use this page when routes follow application rules or workflow state. If a step
needs model reasoning, run an agent (`agent.run`) inside that step's function
and pass its structured result into the workflow condition. This keeps routing
reproducible and inspectable while allowing model reasoning where it is useful.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Graph, Workflow


# Each function receives the workflow state (a map step also receives item and index) and returns state to merge.
def load(state, cancellation):
    return {"items": [1, 2, 3], "score": 0.5}


def left(state, cancellation):
    return {"left": True}


def right(state, cancellation):
    return {"right": True}


def join(state, cancellation):
    return {"joined": True}


def double_item(state, cancellation):
    return state["item"] * 2


def draft(state, cancellation):
    return {"score": state["score"] + 0.2}


def verify(state, cancellation):
    return {"verified": True}


graph = Graph(entry="start", max_steps=20)
graph.add_node("start", load)
graph.add_node("left", left)
graph.add_node("right", right)
graph.add_node("join", join, join=True)
graph.add_node("items", double_item, kind="map_fan_out", items_path="items", output_key="reports", max_concurrency=4)
graph.add_node("draft", draft, max_visits=5)
graph.add_node("verify", verify)
graph.add_parallel("start", ["left", "right"])
graph.add_edge("left", "join")
graph.add_edge("right", "join")
graph.add_edge("join", "items")
graph.add_edge("items", "draft")
graph.add_edge("draft", "verify")
graph.add_branch("verify", [{"when": {"op": "lt", "path": "score", "value": 0.8}, "to": "draft"}], "END")
graph.set_reducer("reports", "append")
graph.set_reducer("score", "max")

workflow = Workflow("review-42", path="./data/review.db")
result = workflow.run_graph(graph, {})
print(result.status, result.executed_steps, result.state)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Graph, Workflow } from "ish-harness";

type State = Record<string, unknown>;

// Each function receives the workflow state (a map step also receives item and index) and returns state to merge.
const load = () => ({ items: [1, 2, 3], score: 0.5 });
const left = () => ({ left: true });
const right = () => ({ right: true });
const join = () => ({ joined: true });
const doubleItem = (state: State) => Number(state.item) * 2;
const draft = (state: State) => ({ score: Number(state.score) + 0.2 });
const verify = () => ({ verified: true });

const graph = new Graph({ entry: "start", max_steps: 20 });
graph.addNode("start", load);
graph.addNode("left", left);
graph.addNode("right", right);
graph.addNode("join", join, { join: true });
graph.addNode("items", doubleItem, { kind: "map_fan_out", items_path: "items", output_key: "reports", max_concurrency: 4 });
graph.addNode("draft", draft, { max_visits: 5 });
graph.addNode("verify", verify);
graph.addParallel("start", ["left", "right"]);
graph.addEdge("left", "join");
graph.addEdge("right", "join");
graph.addEdge("join", "items");
graph.addEdge("items", "draft");
graph.addEdge("draft", "verify");
graph.addBranch("verify", [{ when: { op: "lt", path: "score", value: 0.8 }, to: "draft" }], "END");
graph.setReducer("reports", "append");
graph.setReducer("score", "max");

const workflow = new Workflow("review-42", { path: "./data/review.db" });
const result = workflow.runGraph(graph, {});
console.log(result.status, result.executed_steps, result.state);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{
    CompareOperator, Condition, ConditionCompare, ConditionalBranch, NodeKind, StateReducer, WorkflowGraphAddNodeRequest,
};
use ish_harness::{Cancellation, Graph, Workflow, GraphOptions, WorkflowOptions};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

// Each function receives the workflow state (a map step also receives item and index) and returns state to merge.
fn load(_: Args, _: Cancellation) -> Result<Value, Error> { Ok(json!({"items": [1, 2, 3], "score": 0.5})) }
fn left(_: Args, _: Cancellation) -> Result<Value, Error> { Ok(json!({"left": true})) }
fn right(_: Args, _: Cancellation) -> Result<Value, Error> { Ok(json!({"right": true})) }
fn join(_: Args, _: Cancellation) -> Result<Value, Error> { Ok(json!({"joined": true})) }
fn double_item(state: Args, _: Cancellation) -> Result<Value, Error> {
    Ok(json!(state["item"].as_f64().unwrap_or(0.0) * 2.0))
}
fn draft(state: Args, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({"score": state["score"].as_f64().unwrap_or(0.0) + 0.2}))
}
fn verify(_: Args, _: Cancellation) -> Result<Value, Error> { Ok(json!({"verified": true})) }

fn main() -> Result<(), Error> {
    let graph = Graph::new(GraphOptions::new().entry("start").max_steps(20))?;
    graph.add_node("start", load)?;
    graph.add_node("left", left)?;
    graph.add_node("right", right)?;
    graph.add_node_with("join", join, WorkflowGraphAddNodeRequest::new().join(true))?;
    graph.add_node_with("items", double_item,
        WorkflowGraphAddNodeRequest::new().kind(NodeKind::MAP_FAN_OUT).items_path("items").output_key("reports").max_concurrency(4))?;
    graph.add_node_with("draft", draft, WorkflowGraphAddNodeRequest::new().max_visits(5))?;
    graph.add_node("verify", verify)?;
    graph.add_parallel("start", ["left", "right"])?;
    graph.add_edge("left", "join")?;
    graph.add_edge("right", "join")?;
    graph.add_edge("join", "items")?;
    graph.add_edge("items", "draft")?;
    graph.add_edge("draft", "verify")?;
    graph.add_branch("verify",
        [ConditionalBranch::new(
            Condition::ConditionCompare(ConditionCompare::new().op(CompareOperator::LT).path("score").value(0.8)),
            "draft",
        )],
        "END")?;
    graph.set_reducer("reports", StateReducer::APPEND)?;
    graph.set_reducer("score", StateReducer::MAX)?;

    let workflow = Workflow::new("review-42", WorkflowOptions::new().path("./data/review.db"))?;
    let result = workflow.run_graph(&graph, json!({}))?;
    println!("{:?} {:?} {:?}", result.status, result.executed_steps, result.state);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func check(err error) {
	if err != nil {
		panic(err)
	}
}

// A whole number may arrive as int64 and a number with a fraction as float64.
func number(value any) float64 {
	switch n := value.(type) {
	case int64:
		return float64(n)
	case float64:
		return n
	}
	return 0
}

// Each function receives the workflow state (a map step also receives item and index) and returns state to merge.
func load(map[string]any, *ish.Cancellation) (any, error) {
	return map[string]any{"items": []any{1, 2, 3}, "score": 0.5}, nil
}
func left(map[string]any, *ish.Cancellation) (any, error)  { return map[string]any{"left": true}, nil }
func right(map[string]any, *ish.Cancellation) (any, error) { return map[string]any{"right": true}, nil }
func join(map[string]any, *ish.Cancellation) (any, error)  { return map[string]any{"joined": true}, nil }
func doubleItem(state map[string]any, _ *ish.Cancellation) (any, error) {
	return number(state["item"]) * 2, nil
}
func draft(state map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"score": number(state["score"]) + 0.2}, nil
}
func verify(map[string]any, *ish.Cancellation) (any, error) { return map[string]any{"verified": true}, nil }

func main() {
	graph := must(ish.NewGraph(ish.GraphOptions{Entry: new("start"), MaxSteps: new(20)}))
	must(graph.AddNode("start", load))
	must(graph.AddNode("left", left))
	must(graph.AddNode("right", right))
	must(graph.AddNodeWith("join", join, types.WorkflowGraphAddNodeRequest{Join: true}))
	must(graph.AddNodeWith("items", doubleItem, types.WorkflowGraphAddNodeRequest{Kind: new(types.NodeKindMapFanOut), ItemsPath: "items",
		OutputKey: new("reports"), MaxConcurrency: new(4)}))
	must(graph.AddNodeWith("draft", draft, types.WorkflowGraphAddNodeRequest{MaxVisits: new(5)}))
	must(graph.AddNode("verify", verify))
	check(graph.AddParallel("start", []string{"left", "right"}))
	must(graph.AddEdge("left", "join"))
	must(graph.AddEdge("right", "join"))
	must(graph.AddEdge("join", "items"))
	must(graph.AddEdge("items", "draft"))
	must(graph.AddEdge("draft", "verify"))
	must(graph.AddBranch("verify", []types.ConditionalBranch{{
		When: types.ConditionCompare{Op: "lt", Path: "score", Value: new(any(0.8))},
		To:   "draft",
	}}, "END"))
	check(graph.SetReducer("reports", "append"))
	check(graph.SetReducer("score", "max"))

	workflow := must(ish.NewWorkflow("review-42", ish.WorkflowOptions{Path: "./data/review.db"}))
	result := must(workflow.RunGraph(graph, map[string]any{}))
	fmt.Println(result.Status, result.ExecutedSteps, result.State)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;
using Ish.Harness.Types;

// Each function receives the workflow state (a map step also receives item and index) and returns state to merge.
static object Load(JsonObject state, Cancellation c) => new { items = new[] { 1, 2, 3 }, score = 0.5 };
static object Left(JsonObject state, Cancellation c) => new { left = true };
static object Right(JsonObject state, Cancellation c) => new { right = true };
static object Join(JsonObject state, Cancellation c) => new { joined = true };
static object DoubleItem(JsonObject state, Cancellation c) => (double)state["item"]! * 2;
static object Draft(JsonObject state, Cancellation c) => new { score = (double)state["score"]! + 0.2 };
static object Verify(JsonObject state, Cancellation c) => new { verified = true };

var graph = new Graph(entry: "start", maxSteps: 20);
graph.AddNode("start", Load);
graph.AddNode("left", Left);
graph.AddNode("right", Right);
graph.AddNode("join", Join, join: true);
graph.AddNode("items", DoubleItem, kind: "map_fan_out", itemsPath: "items", outputKey: "reports", maxConcurrency: 4);
graph.AddNode("draft", Draft, maxVisits: 5);
graph.AddNode("verify", Verify);
graph.AddParallel("start", ["left", "right"]);
graph.AddEdge("left", "join");
graph.AddEdge("right", "join");
graph.AddEdge("join", "items");
graph.AddEdge("items", "draft");
graph.AddEdge("draft", "verify");
graph.AddBranch("verify", [new() { When = new ConditionCompare { Op = "lt", Path = "score", Value = 0.8 }, To = "draft" }], "END");
graph.SetReducer("reports", "append");
graph.SetReducer("score", "max");

var workflow = new Workflow("review-42", path: "./data/review.db");
var result = workflow.RunGraph(graph, new { });
Console.WriteLine($"{result.Status} {result.ExecutedSteps} {result.State}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;
import java.util.Map;

public final class Main {
    // Each function receives the workflow state (a map step also receives item and index) and returns state to merge.
    static Object load(ObjectNode state, Cancellation c) { return Map.of("items", List.of(1, 2, 3), "score", 0.5); }
    static Object left(ObjectNode state, Cancellation c) { return Map.of("left", true); }
    static Object right(ObjectNode state, Cancellation c) { return Map.of("right", true); }
    static Object join(ObjectNode state, Cancellation c) { return Map.of("joined", true); }
    static Object doubleItem(ObjectNode state, Cancellation c) { return state.get("item").asDouble() * 2; }
    static Object draft(ObjectNode state, Cancellation c) { return Map.of("score", state.get("score").asDouble() + 0.2); }
    static Object verify(ObjectNode state, Cancellation c) { return Map.of("verified", true); }

    public static void main(String[] argv) throws Exception {
        var graph = new Graph(new GraphOptions().withEntry("start").withMaxSteps(20));
        graph.addNode("start", (state, c) -> load(state, c));
        graph.addNode("left", (state, c) -> left(state, c));
        graph.addNode("right", (state, c) -> right(state, c));
        graph.addNode("join", (state, c) -> join(state, c), new WorkflowGraphAddNodeRequest().withJoin(true));
        graph.addNode("items", (state, c) -> doubleItem(state, c), new WorkflowGraphAddNodeRequest().withKind(NodeKind.MAP_FAN_OUT).withItemsPath("items")
            .withOutputKey("reports").withMaxConcurrency(4));
        graph.addNode("draft", (state, c) -> draft(state, c), new WorkflowGraphAddNodeRequest().withMaxVisits(5));
        graph.addNode("verify", (state, c) -> verify(state, c));
        graph.addParallel("start", List.of("left", "right"));
        graph.addEdge("left", "join");
        graph.addEdge("right", "join");
        graph.addEdge("join", "items");
        graph.addEdge("items", "draft");
        graph.addEdge("draft", "verify");
        graph.addBranch("verify", List.of(new ConditionalBranch()
            .withWhen(new ConditionCompare().withOp(CompareOperator.LT).withPath("score").withValue(0.8))
            .withTo("draft")), "END");
        graph.setReducer("reports", StateReducer.APPEND);
        graph.setReducer("score", StateReducer.MAX);

        var workflow = new Workflow("review-42", new WorkflowOptions().withPath("./data/review.db"));
        var result = workflow.runGraph(graph, Map.of());
        System.out.println(result.getStatus() + " " + result.getExecutedSteps() + " " + result.getState());
    }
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

A node function receives the workflow state and returns a JSON value that Rust
merges into the state (through the reducer you set for a key with
`set_reducer`). A map step runs its function once per item, with the state plus
the `item` and its `index`. Pass a `fallback` function to `run_graph` to serve
nodes that have no function of their own. A node function always receives a JSON object; a state that is not one fails
the run with `tool arguments must be a JSON object`.

When several parallel branches or `map_fan_out` items wait for approval at once, the result lists every request in
`approvals` (also in the details of the `ApprovalRequired` error), and the paused state keeps the outputs of the items
that completed.

The `Graph` methods are `add_node`, `add_edge`, `add_parallel`, `add_branch`,
`set_reducer`, and `configure` (which changes `entry`, `max_steps`, or
`compensate_on_failure` after construction). Check a graph before running it
with `validate()`; `run_graph` builds and checks it itself.

## Conditions, joins, bounded execution

Conditions are JSON predicates, not host functions. Supported operators are `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `contains`, `starts_with`, `exists`, `is_empty`, `all`, `any`, and `not`. A conditional's branches are checked in order, then its default edge is followed. State reducers are `append`, `sum`, `max`, `min`, `replace`, and `merge_object`; Rust merges parallel results in declared edge order. Map steps read an array at `items_path`, limit active function calls to `max_concurrency`, and store results at `output_key` in input order.

Use `max_steps` and per-step `max_visits` to stop loops that run too long. A node can require approval (`requires_approval`) or name a cleanup node (`compensate`). If the workflow fails, `compensate_on_failure` (a `Graph` member) runs the configured cleanup in reverse completion order, including successful sibling branches. If cleanup also fails, the error reports both the original failure and cleanup failures. Cleanup is best effort; use request IDs or status checks to make retries of external actions safe.

## Persistence, connectors, replay

A workflow runs against the persistence store its own members describe: a SQLite
`path`, or an in-memory store (`mode` `Memory`, or no path). Reusing the same
workflow ID and store reuses completed step results without calling their
functions again. `steps()` lists the steps a workflow has saved, and
`Persistence.workflows()` lists the workflows stored in a database file.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Persistence, Workflow

workflow = Workflow("review-42", path="./data/review.db")
print(workflow.steps())
print(Persistence(path="./data/review.db").workflows())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Persistence, Workflow } from "ish-harness";

const workflow = new Workflow("review-42", { path: "./data/review.db" });
console.log(workflow.steps());
console.log(new Persistence({ path: "./data/review.db" }).workflows());
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Persistence, Workflow, PersistenceOptions, WorkflowOptions};

fn main() -> Result<(), Error> {
    let workflow = Workflow::new("review-42", WorkflowOptions::new().path("./data/review.db"))?;
    println!("{:?}", workflow.steps()?);
    println!("{:?}", Persistence::new(PersistenceOptions::new().path("./data/review.db"))?.workflows()?);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	workflow := must(ish.NewWorkflow("review-42", ish.WorkflowOptions{Path: "./data/review.db"}))
	fmt.Println(must(workflow.Steps()))
	fmt.Println(must(must(ish.NewPersistence(ish.PersistenceOptions{Path: "./data/review.db"})).Workflows()))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var workflow = new Workflow("review-42", path: "./data/review.db");
Console.WriteLine(workflow.Steps());
Console.WriteLine(new Persistence(path: "./data/review.db").Workflows());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

public final class Main {
    public static void main(String[] argv) throws Exception {
        var workflow = new Workflow("review-42", new WorkflowOptions().withPath("./data/review.db"));
        System.out.println(workflow.steps());
        System.out.println(new Persistence(new PersistenceOptions().withPath("./data/review.db")).workflows());
    }
}
```

  </TabItem>
</Tabs>

A custom storage connector lets an application keep those records in PostgreSQL, SQL
Server, Redis, or another database it operates. Its conditional update must be
one atomic database operation so two workers cannot claim the same work. See
[Custom Storage Connectors](../persistence/enterprise-sql).

Keep node functions limited to a step's work. They do not choose branches, evaluate predicates, reduce state, or decide whether a completed step should replay.
