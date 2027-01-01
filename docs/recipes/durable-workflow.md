---
title: Durable Workflow & Crash Replay
description: "End-to-end recipe: run idempotent workflow steps persisted to SQLite WAL and replay completed steps after a crash across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 9: Durable Workflow & Crash Replay

> **Step 9 of 10** — Wrap critical multi-step pipelines in a durable workflow so process crashes replay completed steps without duplicating side effects. Previous: [Step 8: EventBus Pub/Sub & Agent Messaging](./event-bus-messaging).

When a multi-step job calls external APIs or writes state, restarting from scratch can duplicate side effects. A durable workflow persists each completed step (`workflow_id` + step identity + input) to SQLite WAL. Re-running after a crash replays the saved outputs without re-executing completed steps.

Every SDK describes the pipeline as a `Graph` whose nodes are plain functions and runs it with `Workflow.run_graph` (`runGraph`, `RunGraph`). A `Workflow` is built from its `workflow_id` and the database `path`. Running the same graph again with the same `workflow_id` on the same database replays every completed step, so its function does not run a second time. For a single saved step, use `Workflow.run_step` as shown in [Durable Replay](../workflows/durable-replay).

```mermaid
flowchart LR
    Start["Start / Resume (workflow_id)"] --> Step1["Step 1: load_record (step_key)"]
    Step1 -->|"First run"| Exec["Execute & Save to SQLite WAL"]
    Step1 -->|"Crash & Replay"| Cached["Return Saved Output (Skip Execution)"]
    Exec --> Next["Proceed to Step 2"]
    Cached --> Next
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Graph, Workflow

calls = 0


def load_record(state, cancellation):
    # Runs once per workflow_id; on replay the saved output is returned instead.
    global calls
    calls += 1
    return {"record": {"id": state["record_id"], "status": "ready"}}


def publish_record(state, cancellation):
    return {"published": True}


graph = Graph(entry="load_record")
graph.add_node("load_record", load_record)
graph.add_node("publish_record", publish_record)
graph.add_edge("load_record", "publish_record")
graph.add_edge("publish_record", "END")

states = []
for _ in range(2):
    # A restarted process opens the same database and workflow_id and replays saved steps.
    workflow = Workflow("run-123", path="workflow.db")
    states.append(workflow.run_graph(graph, {"record_id": "rec-123"}).state)
    workflow.close()

print("First run:", states[0])
print("Replayed run:", states[1])
print("load_record executed", calls, "time(s)")
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Graph, Workflow } from "ish-harness";

let calls = 0;

const loadRecord = (state: Record<string, unknown>) => {
  // Runs once per workflow_id; on replay the saved output is returned instead.
  calls += 1;
  return { record: { id: state.record_id, status: "ready" } };
};
const publishRecord = () => ({ published: true });

const graph = new Graph({ entry: "load_record" });
graph.addNode("load_record", loadRecord);
graph.addNode("publish_record", publishRecord);
graph.addEdge("load_record", "publish_record");
graph.addEdge("publish_record", "END");

const states: unknown[] = [];
for (let run = 0; run < 2; run++) {
  // A restarted process opens the same database and workflow_id and replays saved steps.
  const workflow = new Workflow("run-123", { path: "workflow.db" });
  states.push(workflow.runGraph(graph, { record_id: "rec-123" }).state);
  workflow.close();
}

console.log("First run:", states[0]);
console.log("Replayed run:", states[1]);
console.log("load_record executed", calls, "time(s)");
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::sync::atomic::{AtomicUsize, Ordering};

use ish_harness::errors::Error;
use ish_harness::{Cancellation, Graph, GraphOptions, Workflow, WorkflowOptions};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

static CALLS: AtomicUsize = AtomicUsize::new(0);

fn load_record(state: Args, _: Cancellation) -> Result<Value, Error> {
    // Runs once per workflow_id; on replay the saved output is returned instead.
    CALLS.fetch_add(1, Ordering::SeqCst);
    Ok(json!({"record": {"id": state["record_id"], "status": "ready"}}))
}

fn publish_record(_: Args, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({"published": true}))
}

fn main() -> Result<(), Error> {
    let graph = Graph::new(GraphOptions::new().entry("load_record"))?;
    graph.add_node("load_record", load_record)?;
    graph.add_node("publish_record", publish_record)?;
    graph.add_edge("load_record", "publish_record")?;
    graph.add_edge("publish_record", "END")?;

    let mut states = Vec::new();
    for _ in 0..2 {
        // A restarted process opens the same database and workflow_id and replays saved steps.
        let workflow = Workflow::new("run-123", WorkflowOptions::new().path("workflow.db"))?;
        states.push(workflow.run_graph(&graph, json!({"record_id": "rec-123"}))?.state);
        workflow.close()?;
    }

    println!("First run: {:?}", states[0]);
    println!("Replayed run: {:?}", states[1]);
    println!("load_record executed {} time(s)", CALLS.load(Ordering::SeqCst));
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"
	"sync/atomic"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

var calls atomic.Int64

func loadRecord(state map[string]any, _ *ish.Cancellation) (any, error) {
	// Runs once per workflow_id; on replay the saved output is returned instead.
	calls.Add(1)
	return map[string]any{"record": map[string]any{"id": state["record_id"], "status": "ready"}}, nil
}

func publishRecord(map[string]any, *ish.Cancellation) (any, error) {
	return map[string]any{"published": true}, nil
}

func main() {
	graph := must(ish.NewGraph(ish.GraphOptions{Entry: new("load_record")}))
	must(graph.AddNode("load_record", loadRecord))
	must(graph.AddNode("publish_record", publishRecord))
	must(graph.AddEdge("load_record", "publish_record"))
	must(graph.AddEdge("publish_record", "END"))

	var states []any
	for range 2 {
		// A restarted process opens the same database and workflow_id and replays saved steps.
		workflow := must(ish.NewWorkflow("run-123", ish.WorkflowOptions{Path: "workflow.db"}))
		states = append(states, must(workflow.RunGraph(graph, map[string]any{"record_id": "rec-123"})).State)
		workflow.Close()
	}

	fmt.Println("First run:", states[0])
	fmt.Println("Replayed run:", states[1])
	fmt.Println("load_record executed", calls.Load(), "time(s)")
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

var calls = 0;

var graph = new Graph(entry: "load_record");
graph.AddNode("load_record", (JsonObject state, Cancellation c) =>
{
    // Runs once per workflow_id; on replay the saved output is returned instead.
    calls++;
    return new { record = new { id = (string?)state["record_id"], status = "ready" } };
});
graph.AddNode("publish_record", (JsonObject state, Cancellation c) => new { published = true });
graph.AddEdge("load_record", "publish_record");
graph.AddEdge("publish_record", "END");

var states = new List<object?>();
for (var run = 0; run < 2; run++)
{
    // A restarted process opens the same database and workflow_id and replays saved steps.
    var workflow = new Workflow("run-123", path: "workflow.db");
    states.Add(workflow.RunGraph(graph, new { record_id = "rec-123" }).State);
    workflow.Close();
}

Console.WriteLine($"First run: {states[0]}");
Console.WriteLine($"Replayed run: {states[1]}");
Console.WriteLine($"load_record executed {calls} time(s)");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.ArrayList;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

var calls = new AtomicInteger();
var graph = new Graph(new GraphOptions().withEntry("load_record"));
graph.addNode("load_record", (state, c) -> {
  // Runs once per workflow_id; on replay the saved output is returned instead.
  calls.incrementAndGet();
  return Map.of("record", Map.of("id", state.get("record_id").asText(), "status", "ready"));
});
graph.addNode("publish_record", (state, c) -> Map.of("published", true));
graph.addEdge("load_record", "publish_record");
graph.addEdge("publish_record", "END");

var states = new ArrayList<Object>();
for (int run = 0; run < 2; run++) {
  // A restarted process opens the same database and workflow_id and replays saved steps.
  var workflow = new Workflow("run-123", new WorkflowOptions().withPath("workflow.db"));
  states.add(workflow.runGraph(graph, Map.of("record_id", "rec-123")).getState());
  workflow.close();
}

System.out.println("First run: " + states.get(0));
System.out.println("Replayed run: " + states.get(1));
System.out.println("load_record executed " + calls.get() + " time(s)");
```

</TabItem>
</Tabs>

---

## Related Docs

- [Workflows Overview](../workflows)
- [Durable Replay & Side-Effect Intents](../workflows/durable-replay)
- [Workflow Control Flow](../workflows/control-flow)
- **Next step:** [Step 10: HTTP Agent Service & Streaming →](./streaming-http-server)
