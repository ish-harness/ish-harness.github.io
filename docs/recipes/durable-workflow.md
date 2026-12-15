---
title: Durable Workflow & Crash Replay
description: "End-to-end recipe: run idempotent workflow steps persisted to SQLite WAL and replay completed steps after a crash across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 9: Durable Workflow & Crash Replay

> **Step 9 of 10** — Wrap critical multi-step pipelines in a durable workflow so process crashes replay completed steps without duplicating side effects. Previous: [Step 8: EventBus Pub/Sub & Agent Messaging](./event-bus-messaging).

When a multi-step job calls external APIs or writes state, restarting from scratch can duplicate side effects. A durable workflow persists each completed step (`workflow_id` + step identity + input) to SQLite WAL. Re-running after a crash replays the saved outputs without re-executing completed steps.

Every SDK describes the pipeline as a `WorkflowGraph` and runs it with `DurableWorkflow.run_graph` (`runGraph`, `RunGraph`) on a persistence store. Running the same graph again with the same `workflow_id` on the same store replays every completed step, so its handler does not run a second time. For a single saved step, use `run_host_step` as shown in [Durable Replay](../workflows/durable-replay).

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
import asyncio
import os

from ish import (
    ClientOptions,
    DurableWorkflow,
    DurableWorkflowOptions,
    GraphNode,
    IshClient,
    PersistenceCreateRequest,
    PersistenceStore,
    ToolHandler,
    WorkflowGraph,
    WorkflowGraphRunRequest,
)

calls = 0


async def load_record(name, state, cancellation):
    # Runs once per workflow_id; on replay the saved output is returned instead.
    global calls
    calls += 1
    return {"record": {"id": state["record_id"], "status": "ready"}}


async def main() -> None:
    os.makedirs("./data", exist_ok=True)
    client = IshClient.open(ClientOptions())
    store = await PersistenceStore.create_async(client, PersistenceCreateRequest(path="./data/workflow.db"))
    graph = WorkflowGraph(
        entry="load_record",
        nodes=[GraphNode(id="load_record", handler="load_record")],
        edges={"load_record": ["END"]},
    )
    request = WorkflowGraphRunRequest(graph=graph, initial_state={"record_id": "rec-123"})
    handlers = {"load_record": ToolHandler.asynchronous(load_record)}
    try:
        results = []
        for _ in range(2):
            # A restarted process reopens the same store and workflow_id and replays saved steps.
            workflow = DurableWorkflow.borrow(client, store.handle_id(), DurableWorkflowOptions(workflow_id="run-123"))
            results.append(await workflow.run_graph_async(request, handlers))
        print("First run:", results[0].state)
        print("Replayed run:", results[1].state)
        print("load_record executed", calls, "time(s)")
    finally:
        await store.close_async()
        client.close()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import { DurableWorkflow, IshClient, PersistenceStore, ToolHandler, type WorkflowGraph } from "ish-harness";

let calls = 0;

async function main(): Promise<void> {
  fs.mkdirSync("./data", { recursive: true });
  const client = IshClient.open({});
  const store = await PersistenceStore.createAsync(client, { path: "./data/workflow.db" });
  const graph: WorkflowGraph = {
    entry: "load_record",
    nodes: [{ id: "load_record", handler: "load_record" }],
    edges: { load_record: ["END"] },
  };
  const request = { graph, initial_state: { record_id: "rec-123" } };
  const handlers = {
    load_record: ToolHandler.asynchronous(async (_name, state) => {
      // Runs once per workflow_id; on replay the saved output is returned instead.
      calls += 1;
      return { record: { id: (state as { record_id: string }).record_id, status: "ready" } };
    }),
  };

  try {
    const results = [];
    for (let run = 0; run < 2; run++) {
      // A restarted process reopens the same store and workflow_id and replays saved steps.
      const workflow = DurableWorkflow.borrow(client, store.handleId(), { workflowId: "run-123" });
      results.push(await workflow.runGraphAsync(request, handlers));
    }
    console.log("First run:", results[0].state);
    console.log("Replayed run:", results[1].state);
    console.log("load_record executed", calls, "time(s)");
  } finally {
    await store.closeAsync();
    client.close();
  }
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;
use std::fs;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

use ish_harness::{
    ClientOptions, DurableWorkflow, DurableWorkflowOptions, GraphNode, IshClient,
    PersistenceCreateRequest, PersistenceStore, ToolHandler, WorkflowGraph, WorkflowGraphRunRequest,
};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    let client = IshClient::open(ClientOptions::default())?;
    let store = PersistenceStore::create(
        &client,
        PersistenceCreateRequest {
            path: Some("./data/workflow.db".into()),
            ..Default::default()
        },
    )?;
    let graph = WorkflowGraph {
        entry: Some("load_record".into()),
        nodes: Some(vec![GraphNode {
            id: Some("load_record".into()),
            handler: Some("load_record".into()),
            ..Default::default()
        }]),
        edges: Some(BTreeMap::from([("load_record".to_string(), vec!["END".to_string()])])),
        ..Default::default()
    };
    let request = WorkflowGraphRunRequest {
        graph: Some(graph),
        initial_state: Some(serde_json::json!({ "record_id": "rec-123" })),
        ..Default::default()
    };

    let calls = Arc::new(AtomicUsize::new(0));
    let mut results = Vec::new();
    for _ in 0..2 {
        let counter = Arc::clone(&calls);
        // Runs once per workflow_id; on replay the saved output is returned instead.
        let handlers = BTreeMap::from([(
            "load_record".to_string(),
            ToolHandler::blocking(move |_name, state, _cancel| {
                counter.fetch_add(1, Ordering::SeqCst);
                Ok(serde_json::json!({ "record": { "id": state["record_id"], "status": "ready" } }))
            }),
        )]);
        // A restarted process reopens the same store and workflow_id and replays saved steps.
        let workflow = DurableWorkflow::borrow(
            &client,
            store.handle_id()?,
            DurableWorkflowOptions {
                workflow_id: Some("run-123".into()),
            },
        );
        results.push(workflow.run_graph(request.clone(), handlers, None, None)?);
    }
    println!("First run: {}", results[0].state);
    println!("Replayed run: {}", results[1].state);
    println!("load_record executed {} time(s)", calls.load(Ordering::SeqCst));

    store.close()?;
    client.close()?;
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"sync/atomic"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	if err := os.MkdirAll("./data", 0o755); err != nil {
		log.Fatal(err)
	}
	client, err := ish.OpenIshClient(ish.ClientOptions{})
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()
	store, err := ish.CreatePersistenceStore(client, ish.PersistenceCreateRequest{Path: new("./data/workflow.db")})
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()
	handle, err := store.HandleID()
	if err != nil {
		log.Fatal(err)
	}

	graph := ish.WorkflowGraph{
		Entry: new("load_record"),
		Nodes: []ish.GraphNode{{Id: new("load_record"), Handler: new("load_record")}},
		Edges: map[string][]string{"load_record": {"END"}},
	}
	request := ish.WorkflowGraphRunRequest{Graph: &graph, InitialState: map[string]any{"record_id": "rec-123"}}

	var calls atomic.Int64
	handlers := map[string]ish.ToolHandler{
		"load_record": ish.BlockingToolHandler(func(ctx context.Context, name string, state any) (any, error) {
			// Runs once per workflow_id; on replay the saved output is returned instead.
			calls.Add(1)
			record := state.(map[string]any)["record_id"]
			return map[string]any{"record": map[string]any{"id": record, "status": "ready"}}, nil
		}),
	}

	var results []ish.WorkflowGraphRunResponse
	for range 2 {
		// A restarted process reopens the same store and workflow_id and replays saved steps.
		workflow := ish.BorrowDurableWorkflow(client, handle, ish.DurableWorkflowOptions{WorkflowId: new("run-123")})
		result, err := workflow.RunGraph(context.Background(), request, handlers, nil)
		if err != nil {
			log.Fatal(err)
		}
		results = append(results, result)
	}
	fmt.Println("First run:", results[0].State)
	fmt.Println("Replayed run:", results[1].State)
	fmt.Println("load_record executed", calls.Load(), "time(s)")
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

Directory.CreateDirectory("./data");
using var client = IshClient.Open(new ClientOptions());
using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./data/workflow.db" });

var graph = new WorkflowGraph
{
    Entry = "load_record",
    Nodes = [new GraphNode { Id = "load_record", Handler = "load_record" }],
    Edges = new Dictionary<string, IReadOnlyList<string>> { ["load_record"] = ["END"] },
};
var request = new WorkflowGraphRunRequest
{
    Graph = graph,
    InitialState = JsonSerializer.SerializeToElement(new { record_id = "rec-123" }),
};

var calls = 0;
var handlers = new Dictionary<string, ToolHandler>
{
    ["load_record"] = ToolHandler.Blocking((name, state, cancel) =>
    {
        // Runs once per workflow_id; on replay the saved output is returned instead.
        Interlocked.Increment(ref calls);
        var record = new { id = state.GetProperty("record_id").GetString(), status = "ready" };
        return JsonSerializer.SerializeToElement(new { record });
    }),
};

var results = new List<WorkflowGraphRunResponse>();
for (var run = 0; run < 2; run++)
{
    // A restarted process reopens the same store and workflow_id and replays saved steps.
    using var workflow = DurableWorkflow.Borrow(client, store.HandleId(), new DurableWorkflowOptions { WorkflowId = "run-123" });
    results.Add(workflow.RunGraph(request, handlers));
}
Console.WriteLine($"First run: {results[0].State}");
Console.WriteLine($"Replayed run: {results[1].State}");
Console.WriteLine($"load_record executed {calls} time(s)");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

Files.createDirectories(Path.of("./data"));
var mapper = new ObjectMapper();
var calls = new AtomicInteger();
try (var client = IshClient.open(new ClientOptions());
     var store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./data/workflow.db"))) {
  var graph = new WorkflowGraph()
      .withEntry("load_record")
      .withNodes(List.of(new GraphNode().withId("load_record").withHandler("load_record")))
      .withEdges(Map.of("load_record", List.of("END")));
  var request = new WorkflowGraphRunRequest()
      .withGraph(graph)
      .withInitialState(mapper.valueToTree(Map.of("record_id", "rec-123")));
  var handlers = Map.of("load_record", ToolHandler.blocking((name, state, cancel) -> {
    // Runs once per workflow_id; on replay the saved output is returned instead.
    calls.incrementAndGet();
    return mapper.valueToTree(Map.of("record", Map.of("id", state.get("record_id").asText(), "status", "ready")));
  }));

  var results = new ArrayList<WorkflowGraphRunResponse>();
  for (int run = 0; run < 2; run++) {
    // A restarted process reopens the same store and workflow_id and replays saved steps.
    try (var workflow = DurableWorkflow.borrow(client, store.handleId(), new DurableWorkflowOptions().withWorkflowId("run-123"))) {
      results.add(workflow.runGraph(request, handlers, null));
    }
  }
  System.out.println("First run: " + results.get(0).state());
  System.out.println("Replayed run: " + results.get(1).state());
  System.out.println("load_record executed " + calls.get() + " time(s)");
}
```

</TabItem>
</Tabs>

---

## Related Docs

- [Workflows Overview](../workflows)
- [Durable Replay & Side-Effect Intents](../workflows/durable-replay)
- [Workflow Control Flow](../workflows/control-flow)
- **Next step:** [Step 10: HTTP Agent Service & Streaming →](./streaming-http-server)
