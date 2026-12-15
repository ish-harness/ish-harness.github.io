---
title: Durable Workflow & Crash Replay
description: "End-to-end recipe: run idempotent workflow steps persisted to SQLite WAL and replay completed steps after a crash across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 9: Durable Workflow & Crash Replay

> **Step 9 of 10** — Wrap critical multi-step pipelines in `DurableWorkflow` so process crashes replay completed steps without duplicating side effects. Previous: [Step 8: EventBus Pub/Sub & Agent Messaging](./event-bus-messaging).

When a multi-step job calls external APIs or writes state, restarting from scratch can duplicate side effects. **`DurableWorkflow`** persists each completed step (`workflow_id` + `step_key` + input) to SQLite WAL so re-running after a crash replays saved outputs without re-executing completed steps.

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
from ish import SQLiteLogger, step, workflow

os.makedirs("./data", exist_ok=True)
logger = SQLiteLogger(db_path="./data/workflow.db")


@step
async def load_record(record_id: str) -> dict[str, str]:
    # Safe to persist; on replay with the same workflow_id and input,
    # this body is skipped and the saved output is returned.
    return {"id": record_id, "status": "ready"}


@workflow(name="record_pipeline", persistence=logger)
async def record_pipeline(record_id: str) -> dict[str, str]:
    return await load_record(record_id)


async def main() -> None:
    await logger.initialize()
    try:
        first = await record_pipeline.run("rec-123", workflow_id="run-123")
        replayed = await record_pipeline.run("rec-123", workflow_id="run-123")
        print("First run:", first)
        print("Replayed run:", replayed)
    finally:
        await logger.close()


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
  const wf = new DurableWorkflow(client, "run-123", "./data/workflow.db");

  const options = { stepKey: "load-rec-123" };
  const input = { record_id: "rec-123" };

  try {
    const first = await wf.runHostStep(
      "load_record",
      input,
      async () => ({ id: "rec-123", status: "ready" }),
      options,
    );

    // Same workflow ID, step key, and input returns the stored output without re-running.
    const replayed = await wf.runHostStep(
      "load_record",
      input,
      async () => {
        throw new Error("Should not execute on replay");
      },
      options,
    );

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
use ish_harness::persistence::SqliteWalLogger;
use ish_harness::workflows::{run_durable_step, DurableStepOptions};
use serde_json::json;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    let logger = SqliteWalLogger::new("./data/workflow.db")?;
    let opts = DurableStepOptions::default().with_step_key("load-rec-123");
    let input = json!({ "record_id": "rec-123" });

    let first = run_durable_step(
        &logger,
        "run-123",
        "load_record",
        &input,
        &opts,
        |_| async { Ok(json!({ "id": "rec-123", "status": "ready" })) },
    )
    .await?;

    let replayed = run_durable_step(
        &logger,
        "run-123",
        "load_record",
        &input,
        &opts,
        |_| async { Err("Should not execute on replay".into()) },
    )
    .await?;

    println!("First: {first}");
    println!("Replayed: {replayed}");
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

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	_ = os.MkdirAll("./data", 0o755)
	client, err := ish.NewClient()
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	wf, err := ish.NewDurableWorkflow(client, "run-123", "./data/workflow.db")
	if err != nil {
		log.Fatal(err)
	}
	defer wf.Close()

	ctx := context.Background()
	input := map[string]any{"record_id": "rec-123"}
	opts := ish.HostDurableStepOptions{StepKey: "load-rec-123"}

	first, err := wf.RunHostStep(ctx, "load_record", input, func(_ context.Context, _ any) (any, error) {
		return map[string]any{"id": "rec-123", "status": "ready"}, nil
	}, opts)
	if err != nil {
		log.Fatal(err)
	}

	replayed, err := wf.RunHostStep(ctx, "load_record", input, func(_ context.Context, _ any) (any, error) {
		return nil, fmt.Errorf("should not execute on replay")
	}, opts)
	if err != nil {
		log.Fatal(err)
	}

	fmt.Println("First:", first)
	fmt.Println("Replayed:", replayed)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using Ish.Harness;

Directory.CreateDirectory("./data");
using var client = new IshClient();
using var wf = new DurableWorkflow(client, "run-123", "./data/workflow.db");
using var inputDoc = JsonDocument.Parse("""{"record_id":"rec-123"}""");
var options = new HostDurableStepOptions(StepKey: "load-rec-123");

var first = await wf.RunHostStepAsync("load_record", inputDoc.RootElement, (_, _) =>
{
    using var outDoc = JsonDocument.Parse("""{"id":"rec-123","status":"ready"}""");
    return Task.FromResult(outDoc.RootElement.Clone());
}, options);

var replayed = await wf.RunHostStepAsync("load_record", inputDoc.RootElement, (_, _) =>
    throw new InvalidOperationException("Should not execute on replay"), options);

Console.WriteLine($"First={first.GetRawText()}, Replayed={replayed.GetRawText()}, Steps={wf.Steps().Count}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.DurableWorkflow;
import io.github.ishharness.IshClient;
import java.nio.file.Files;
import java.nio.file.Path;

public class DurableWorkflowRecipe {
  public static void main(String[] args) throws Exception {
    Files.createDirectories(Path.of("./data"));
    var mapper = new ObjectMapper();
    var input = mapper.createObjectNode().put("record_id", "rec-123");
    var options = new DurableWorkflow.HostStepOptions("load-rec-123", false, 0, 0.5, 2.0);

    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
         var wf = new DurableWorkflow(client, "run-123", "./data/workflow.db")) {
      var first = wf.runHostStepSync("load_record", input, value ->
          mapper.createObjectNode().put("id", "rec-123").put("status", "ready"), options);

      var replayed = wf.runHostStepSync("load_record", input, value -> {
        throw new IllegalStateException("Should not execute on replay");
      }, options);

      System.out.println("First: " + first);
      System.out.println("Replayed: " + replayed + ", recorded steps: " + wf.steps().size());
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
