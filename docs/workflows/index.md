---
id: index
title: Durable Workflows
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Durable workflows

Use `DurableWorkflow` when your application knows the steps that should run and
needs to recover their progress after interruption. Python and Rust also expose
the name `Workflow`. The same workflow supports a single step, a sequence,
parallel branches, joins, bounded `map` work, conditional routes, loops,
approval gates, and compensation.


<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio

from ish import SQLiteLogger, step, workflow

logger = SQLiteLogger(db_path="./data/workflow.db")


@step
async def fetch_record(record_id: str) -> dict[str, str]:
    return {"id": record_id, "status": "ready"}


@workflow(name="record_pipeline", persistence=logger)
async def record_pipeline(record_id: str) -> dict[str, str]:
    return await fetch_record(record_id)


async def main() -> None:
    await logger.initialize()
    try:
        # Reuse this ID when resuming this same business job.
        result = await record_pipeline.run("rec-123", workflow_id="run-123")
        print(result)
    finally:
        await logger.close()


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, IshClient } from "ish-harness";

const client = new IshClient();
const wf = new DurableWorkflow(client, "run-123", "./data/workflow.db");

const result = await wf.runHostStep(
  "fetch_record",
  { id: "rec-123" },
  async (input) => {
    const data = input as { id: string };
    return { id: data.id, status: "ready" };
  },
);
console.log(result);

wf.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use async_trait::async_trait;
use ish_harness::persistence::SqliteWalLogger;
use ish_harness::workflows::run_durable_step;
use serde_json::{json, Value};

struct FetchRecord;

#[async_trait]
impl ish_harness::workflows::StepFn for FetchRecord {
    async fn execute(&self, input: Value) -> Result<Value, String> {
        let id = input["id"].as_str().unwrap_or_default();
        Ok(json!({ "id": id, "status": "ready" }))
    }
}

let logger = SqliteWalLogger::new("./data/workflow.db")?;
let outcome = run_durable_step(
    &logger,
    "run-123",
    "fetch_record",
    "fetch-rec-123",
    json!({ "id": "rec-123" }),
    false,
    0,
    0.5,
    2.0,
    &FetchRecord,
)
.await?;
println!("{:?}", outcome.output);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		panic(err)
	}
	defer client.Close()

	wf, err := ish.NewDurableWorkflow(client, "run-123", "./data/workflow.db")
	if err != nil {
		panic(err)
	}
	defer wf.Close()

	out, err := wf.RunHostStep(
		context.Background(),
		"fetch_record",
		map[string]any{"id": "rec-123"},
		func(_ context.Context, input any) (any, error) {
			m := input.(map[string]any)
			return map[string]any{"id": m["id"], "status": "ready"}, nil
		},
		ish.HostDurableStepOptions{},
	)
	if err != nil {
		panic(err)
	}
	fmt.Println(out)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
using var wf = new DurableWorkflow(client, "run-123", "./data/workflow.db");
using var inputDoc = JsonDocument.Parse("""{"id":"rec-123"}""");

var result = await wf.RunHostStepAsync(
    "fetch_record",
    inputDoc.RootElement,
    (input, _) =>
    {
        var id = input.GetProperty("id").GetString();
        using var outDoc = JsonDocument.Parse(JsonSerializer.Serialize(new { id, status = "ready" }));
        return Task.FromResult(outDoc.RootElement.Clone());
    });
Console.WriteLine(result.GetRawText());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.DurableWorkflow;
import io.github.ishharness.IshClient;
import java.nio.file.Path;

var mapper = new ObjectMapper();
var input = mapper.createObjectNode().put("id", "rec-123");

try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
     var wf = new DurableWorkflow(client, "run-123", "./data/workflow.db")) {
  var result = wf.runHostStepSync(
      "fetch_record",
      input,
      value -> mapper.createObjectNode()
          .put("id", value.path("id").asText())
          .put("status", "ready"),
      new DurableWorkflow.HostStepOptions());
  System.out.println(result);
}
```

  </TabItem>
</Tabs>

Use an [`Agent`](../primitives/agents) when a model should choose the next tool
from the conversation and results. Use a workflow when your code should choose
the next step. A workflow step may call an agent when a stage needs model
reasoning.

## What happens when a workflow runs

```mermaid
flowchart TB
    Define["Declare steps and routes"] --> Check{"Is the step already complete?"}
    Check -->|"Yes"| Replay["Reuse its saved result"]
    Check -->|"No"| Execute["Run the step callback"]
    Execute --> Save["Save the result"]
    Replay --> Next["Continue to the next step"]
    Save --> Next
    Next --> Check
```

The workflow definition owns routing; callbacks do the work for one step. Rust
evaluates the declarative routes and reducers, limits parallel work, and records
step state. A completed step can be replayed from the same persistence store
without invoking its callback again. An interrupted step with an uncertain
external effect requires explicit reconciliation.

## Choose workflow identity

Treat `workflow_id` as the durable identity of one business job. Supply the same
ID when retrying or resuming that job after a process restart; generate a new ID
for a genuinely new job. Give side-effecting steps stable keys tied to the
business operation, such as `charge-order-1842`, and pass an idempotency key to
the external service when it supports one. A random workflow ID on each retry
creates a new run and cannot reuse the prior run's completed steps.

The persistence store must survive the process restart for replay to work. A
completed step is reused when its workflow identity, step key, and input match.
If the process stops after an external service accepts a request but before the
step result is saved, the outcome is uncertain: query the service or reconcile
the idempotency key before retrying. A durable workflow records and exposes
this state; it cannot make an external database or API part of its WAL
transaction.

## Choose a workflow shape

| If your process is… | Use… | Guide |
| --- | --- | --- |
| A completed operation whose saved result should be reused after restart | A durable step | [Workflow steps](./steps) |
| A sequence with cached results and retries | Multiple durable steps | [Workflow steps](./steps) and [replay](./durable-replay) |
| A set of known branches that can run concurrently | Fan-out and a join | [Fan-out, conditionals, and loops](./control-flow) |
| A process that must pause for review | An approval gate | [Approval snapshots](../persistence/state-snapshots) |
| A sequence of external changes that needs cleanup on failure | Compensation handlers | [Fan-out, conditionals, and loops](./control-flow) |

Retries may invoke a callback more than once. Persistence does not make an
external side effect exactly-once. Use idempotent operations or an idempotency
key for side-effecting work.

Python exposes `@workflow` and `@step` as conveniences over the durable runtime.
The other SDKs expose `DurableWorkflow` methods such as `runHostStep` and
`runStep`. All use the same Rust workflow and persistence engine.

## Guides

- [Define steps](./steps) — canonical `step_key` digesting, `decide_step` state transitions, approval gating, and `RetryPolicy` clamping.
- [Durable replay](./durable-replay) — SQLite WAL lease claims, crash recovery invariants, and `TransactionalSideEffectSupport` reconciliation.
