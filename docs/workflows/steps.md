---
id: steps
title: Workflow Steps
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Workflow steps

A durable workflow step runs a named unit of work and saves its result. On a later run with the same workflow ID, step name, step key, and input, the saved result is reused instead of repeating a completed callback. This is useful for long pipelines where completed work should be reused after a restart. If a process stops while a step is in flight, its external outcome may be uncertain and needs reconciliation before retry. Keep step inputs and outputs JSON-compatible.


<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import SQLiteLogger, step, workflow

logger = SQLiteLogger(db_path="./data/workflow.db")


@step(retries=2, backoff_seconds=0.5, backoff_factor=2.0)
async def fetch_record(record_id: str) -> dict[str, str]:
    # Make this operation idempotent if it has external side effects.
    return {"id": record_id, "status": "ready"}


@workflow(name="record_pipeline", persistence=logger)
async def record_pipeline(record_id: str) -> dict[str, str]:
    return await fetch_record(record_id, step_key=f"fetch-{record_id}")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, IshClient } from "ish-harness";

const client = new IshClient();
const wf = new DurableWorkflow(client, "record_pipeline", "./data/workflow.db");

const record = await wf.runHostStep(
  "fetch_record",
  { record_id: "rec-123" },
  async (input) => {
    const data = input as { record_id: string };
    // Make this operation idempotent if it has external side effects.
    return { id: data.record_id, status: "ready" };
  },
  {
    stepKey: "fetch-rec-123",
    retries: 2,
    backoffSeconds: 0.5,
    backoffFactor: 2.0,
  },
);

wf.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use async_trait::async_trait;
use ish_harness::persistence::SqliteWalLogger;
use ish_harness::workflows::{run_durable_step, StepFn};
use serde_json::{json, Value};

struct FetchRecord;

#[async_trait]
impl StepFn for FetchRecord {
    async fn execute(&self, input: Value) -> Result<Value, String> {
        let id = input["record_id"].as_str().unwrap_or_default();
        Ok(json!({ "id": id, "status": "ready" }))
    }
}

let logger = SqliteWalLogger::new("./data/workflow.db")?;
let outcome = run_durable_step(
    &logger,
    "record_pipeline",
    "fetch_record",
    "fetch-rec-123",
    json!({ "record_id": "rec-123" }),
    false, // requires_approval
    2,     // retries
    0.5,   // backoff_seconds
    2.0,   // backoff_factor
    &FetchRecord,
)
.await?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
wf, err := ish.NewDurableWorkflow(client, "record_pipeline", "./data/workflow.db")
if err != nil {
	panic(err)
}
defer wf.Close()

record, err := wf.RunHostStep(
	ctx,
	"fetch_record",
	map[string]any{"record_id": "rec-123"},
	func(_ context.Context, input any) (any, error) {
		m := input.(map[string]any)
		return map[string]any{"id": m["record_id"], "status": "ready"}, nil
	},
	ish.HostDurableStepOptions{
		StepKey:        "fetch-rec-123",
		Retries:        2,
		BackoffSeconds: 0.5,
		BackoffFactor:  2.0,
	},
)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
using var wf = new DurableWorkflow(client, "record_pipeline", "./data/workflow.db");
using var inputDoc = JsonDocument.Parse("""{"record_id":"rec-123"}""");

var options = new HostDurableStepOptions(
    StepKey: "fetch-rec-123",
    Retries: 2,
    BackoffSeconds: 0.5,
    BackoffFactor: 2.0);

var record = await wf.RunHostStepAsync(
    "fetch_record",
    inputDoc.RootElement,
    (input, _) =>
    {
        var id = input.GetProperty("record_id").GetString();
        using var outDoc = JsonDocument.Parse(JsonSerializer.Serialize(new { id, status = "ready" }));
        return Task.FromResult(outDoc.RootElement.Clone());
    },
    options);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.DurableWorkflow;
import io.github.ishharness.IshClient;
import java.nio.file.Path;

var mapper = new ObjectMapper();
var input = mapper.createObjectNode().put("record_id", "rec-123");
var options = new DurableWorkflow.HostStepOptions("fetch-rec-123", false, 2, 0.5, 2.0);

try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
     var wf = new DurableWorkflow(client, "record_pipeline", "./data/workflow.db")) {
  var record = wf.runHostStepSync(
      "fetch_record",
      input,
      value -> mapper.createObjectNode()
          .put("id", value.path("record_id").asText())
          .put("status", "ready"),
      options);
  System.out.println(record);
}
```

  </TabItem>
</Tabs>

## Choose a stable replay key

By default, a step is identified by its name, position, and input. Supply an explicit `step_key` when identity should remain stable as you reorder code. Reusing a key with changed input is rejected rather than returning an old result.

## Use an existing step store

If your application already stores step records, supply a workflow persistence
adapter with three host callbacks: read a step result, atomically claim a new
step, and save its result. Python exposes `WorkflowAdapterPersistence`; the
Rust API accepts a `DurableStepStore` (including `CallbackStepStore`); the
TypeScript, Go, C#, and Java `PersistenceStore` wrappers expose
`fromWorkflowAdapter`, `NewWorkflowAdapterPersistenceStore`,
`FromWorkflowAdapter`, and `fromWorkflowAdapter`, respectively. Pass the store
to `DurableWorkflow` as you would a regular persistence store. Rust owns the
replay, approval, conflict, and completion decisions in every language. The
host callbacks only perform storage I/O and must make the claim atomic.

This three-callback adapter supports durable host steps. To persist traces,
session messages, agent checkpoints, and declarative workflow control flow, use the
full [StorageConnector](../persistence/enterprise-sql) contract or SQLite WAL.

## Handle retries

Retries are useful for transient failures, but a callback that changes an external system must be safe to repeat. Use an idempotency key or a status lookup for payments, deployments, and other side effects. If the outcome is uncertain after a crash, reconcile it before retrying.

| Situation | Recommended approach |
| --- | --- |
| Temporary network or service failure | Configure bounded retries and backoff |
| Repeatable external request | Reuse a provider-supported idempotency key |
| External result is unknown after a crash | Check provider status before retrying |
| Step needs a person to decide | Pause for approval and resume later |

See [Durable Replay](./durable-replay) for recovery behavior and the [API reference](../api-reference/primitives) for step options.
