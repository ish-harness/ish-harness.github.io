---
title: Durable Workflow & Crash Replay
description: "End-to-end recipe: run idempotent workflow steps persisted to SQLite WAL and replay completed steps after a crash across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 9: Durable Workflow & Crash Replay

> **Step 9 of 10** — Wrap critical multi-step pipelines in a durable workflow so process crashes replay completed steps without duplicating side effects. Previous: [Step 8: EventBus Pub/Sub & Agent Messaging](./event-bus-messaging).

When a multi-step job calls external APIs or writes state, restarting from scratch can duplicate side effects. A durable workflow persists each completed step (`workflow_id` + `step_key` + input) to SQLite WAL. Re-running after a crash replays the saved outputs without re-executing completed steps.

Python builds a workflow graph on `DurableWorkflow`, so one run replays every completed step. TypeScript, Go, C#, and Java run each host step with `DurableWorkflow.runHostStep` (blocking) or `runHostStepAsync` (`RunHostStep` and `RunHostStepAsync` in Go and C#) against a persistence store. Rust builds a declarative `Workflow` and runs it with `run_declarative`.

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
from ish import DurableWorkflow, PersistenceStore

calls = 0


async def load_record(state: dict) -> dict:
    # Runs once per workflow_id; on replay the saved output is returned instead.
    global calls
    calls += 1
    return {**state, "record": {"id": state["record_id"], "status": "ready"}}


def build_pipeline(store: PersistenceStore) -> DurableWorkflow:
    return (
        DurableWorkflow("run-123", persistence=store)
        .entry("load_record")
        .add_step("load_record", load_record)
        .add_edge("load_record", "END")
    )


async def main() -> None:
    os.makedirs("./data", exist_ok=True)
    store = PersistenceStore(path="./data/workflow.db")
    try:
        first = await build_pipeline(store).run_async({"record_id": "rec-123"})
        # A restarted process rebuilds the same workflow_id and replays saved steps.
        replayed = await build_pipeline(store).run_async({"record_id": "rec-123"})
        print("First run:", first)
        print("Replayed run:", replayed)
        print("load_record executed", calls, "time(s)")
    finally:
        store.close()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import { DurableWorkflow, IshClient } from "ish-harness";

async function main(): Promise<void> {
  fs.mkdirSync("./data", { recursive: true });
  const client = new IshClient();
  const wf = new DurableWorkflow(client, "run-123", { path: "./data/workflow.db" });

  const step = { stepName: "load_record", stepKey: "load-rec-123", input: { record_id: "rec-123" } };

  try {
    const first = await wf.runHostStepAsync(step, async () => ({ id: "rec-123", status: "ready" }));

    // Same workflow ID, step key, and input returns the stored output without re-running.
    const replayed = await wf.runHostStepAsync(step, async () => {
      throw new Error("Should not execute on replay");
    });

    console.log("First:", first);
    console.log("Replayed:", replayed);
    console.log("Recorded steps:", wf.steps().length);
  } finally {
    wf.close();
    client.close();
  }
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;
use std::sync::atomic::{AtomicUsize, Ordering};
use async_trait::async_trait;
use ish_harness::persistence::SqliteWalLogger;
use ish_harness::{StepHandler, Workflow};
use serde_json::{json, Value};

struct RecordSteps {
    calls: AtomicUsize,
}

#[async_trait]
impl StepHandler for RecordSteps {
    async fn execute(&self, handler: &str, input: Value) -> Result<Value, String> {
        match handler {
            "load_record" => {
                self.calls.fetch_add(1, Ordering::SeqCst);
                Ok(json!({ "record": { "id": input["record_id"], "status": "ready" } }))
            }
            other => Err(format!("unknown step handler: {other}")),
        }
    }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    let logger = SqliteWalLogger::new("./data/workflow.db")?;

    let mut workflow = Workflow::declarative("load_record");
    workflow
        .add_step("load_record", "load_record")
        .add_edge("load_record", "END");

    let steps = RecordSteps { calls: AtomicUsize::new(0) };
    let input = json!({ "record_id": "rec-123" });

    let first = workflow
        .run_declarative(&logger, "run-123", input.clone(), &steps)
        .await?;
    // Same workflow_id: Rust replays the saved step output instead of calling the handler.
    let replayed = workflow
        .run_declarative(&logger, "run-123", input, &steps)
        .await?;

    println!("First: {first:?}");
    println!("Replayed: {replayed:?}");
    println!("load_record executed {} time(s)", steps.calls.load(Ordering::SeqCst));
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

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	_ = os.MkdirAll("./data", 0o755)
	client, err := ish.NewClient("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	store, err := ish.NewPersistenceStore(client, ish.PersistenceCreateRequest{
		Path: new("./data/workflow.db"),
		Mode: new(ish.PersistenceCreateRequestModeDiskSync),
	})
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	wf, err := ish.NewDurableWorkflow(client, "run-123", ish.PersistenceCreateRequest{}, store)
	if err != nil {
		log.Fatal(err)
	}
	defer wf.Close()

	ctx := context.Background()
	step := ish.WorkflowCallbackStepRunRequest{
		StepName: "load_record",
		StepKey:  "load-rec-123",
		Input:    map[string]any{"record_id": "rec-123"},
	}

	first, err := wf.RunHostStep(ctx, step, ish.ExecutorFunc(func(_ context.Context, _ any) (any, error) {
		return map[string]any{"id": "rec-123", "status": "ready"}, nil
	}))
	if err != nil {
		log.Fatal(err)
	}

	// Same workflow ID, step key and input: Rust returns the stored output without re-running.
	replayed, err := wf.RunHostStep(ctx, step, ish.ExecutorFunc(func(_ context.Context, _ any) (any, error) {
		return nil, fmt.Errorf("should not execute on replay")
	}))
	if err != nil {
		log.Fatal(err)
	}

	fmt.Println("First:", first.Output)
	fmt.Println("Replayed:", replayed.Output)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.IO;
using Ish.Harness;

Directory.CreateDirectory("./data");
using var client = new IshClient();
using var store = new PersistenceStore(client, new PersistenceCreateRequest
{
    Path = "./data/workflow.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
});

using var wf = new DurableWorkflow(client, "run-123", store);

var step = new WorkflowCallbackStepRunRequest
{
    StepName = "load_record",
    StepKey = "load-rec-123",
    Input = new { record_id = "rec-123" },
};

var first = wf.RunHostStep(step, _ => new { id = "rec-123", status = "ready" });

// Same workflow ID, step key and input: Rust returns the stored output without re-running.
var replayed = wf.RunHostStep(step, _ =>
    throw new InvalidOperationException("Should not execute on replay"));

Console.WriteLine($"First: {first.Output}");
Console.WriteLine($"Replayed: {replayed.Output}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.DurableWorkflow;
import io.github.ishharness.IshClient;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.PersistenceStore;
import io.github.ishharness.WorkflowCallbackStepRunRequest;
import java.nio.file.Files;
import java.nio.file.Path;

public class DurableWorkflowRecipe {
  public static void main(String[] args) throws Exception {
    Files.createDirectories(Path.of("./data"));
    var mapper = new ObjectMapper();
    try (var client = new IshClient();
         var store = new PersistenceStore(client, PersistenceCreateRequest.builder()
             .path("./data/workflow.db")
             .mode(PersistenceCreateRequestMode.DISKSYNC)
             .build());
         var wf = new DurableWorkflow(store, "run-123")) {
      var step = WorkflowCallbackStepRunRequest.builder()
          .stepName("load_record")
          .stepKey("load-rec-123")
          .input(mapper.createObjectNode().put("record_id", "rec-123"))
          .build();

      var first = wf.runHostStep(step, input ->
          mapper.createObjectNode().put("id", "rec-123").put("status", "ready"));

      // Same workflow ID, step key and input: Rust returns the stored output without re-running.
      var replayed = wf.runHostStep(step, input -> {
        throw new IllegalStateException("Should not execute on replay");
      });

      System.out.println("First: " + first.output());
      System.out.println("Replayed: " + replayed.output());
    }
  }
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
