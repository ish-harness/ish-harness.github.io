---
id: durable-replay
title: Durable Replay
sidebar_position: 3
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Durable replay

A durable workflow saves completed step results. When it runs again with the same workflow ID, step name, step key, and canonical JSON input, it returns the saved result without calling the completed step again. This avoids repeating completed work after a restart. It does not make an external API call idempotent; use an idempotency key or status check for side effects.

Keep these identities stable across process restarts:

| Value | Identifies | Operational guidance |
| --- | --- | --- |
| `workflow_id` | One business job | Reuse it for retries or resume; use a new value for a new job. |
| `step_key` | One operation within that job | Derive it from the operation and business record, not a random value. |
| Step input | The exact input for a saved result | Keep it JSON-compatible; changing it under an existing key is rejected. |

Replay only applies when the same durable store is available. If an external
request may have succeeded before the process stopped, first look up its status
or reuse its idempotency key. Do not interpret a retry policy as an exactly-once
guarantee for external effects.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio

from ish import SQLiteLogger, step, workflow

logger = SQLiteLogger(db_path="./data/workflow.db")


@step
async def load_record(record_id: str) -> dict[str, str]:
    # Replace with an idempotent read from your application.
    return {"id": record_id, "status": "ready"}


@workflow(name="record_pipeline", persistence=logger)
async def record_pipeline(record_id: str) -> dict[str, str]:
    return await load_record(record_id)


async def main() -> None:
    await logger.initialize()
    try:
        first = await record_pipeline.run("rec-123", workflow_id="run-123")
        replayed = await record_pipeline.run("rec-123", workflow_id="run-123")
        print(first, replayed)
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
const options = { stepKey: "load-rec-123" };
const input = { record_id: "rec-123" };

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
console.log(first, replayed, wf.steps().length);

wf.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::persistence::SqliteWalLogger;
use ish_harness::workflows::{
    finish_durable_step, prepare_durable_step, DurableStepPreparation,
};
use serde_json::json;

let logger = SqliteWalLogger::new("./data/workflow.db")?;
let input = json!({ "record_id": "rec-123" });

if let DurableStepPreparation::Execute { .. } =
    prepare_durable_step(&logger, "run-123", "load_record", "load-rec-123", input.clone(), false)?
{
    finish_durable_step(
        &logger,
        "run-123",
        "load_record",
        "load-rec-123",
        &input,
        Ok(json!({ "id": "rec-123", "status": "ready" })),
        1.0,
    )?;
}

// Re-preparing with matching workflow_id, step_key, and input yields Replay.
let replay = prepare_durable_step(&logger, "run-123", "load_record", "load-rec-123", input, false)?;
println!("{replay:?}");
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
wf, err := ish.NewDurableWorkflow(client, "run-123", "./data/workflow.db")
if err != nil {
	panic(err)
}
defer wf.Close()

input := map[string]any{"record_id": "rec-123"}
opts := ish.HostDurableStepOptions{StepKey: "load-rec-123"}

first, err := wf.RunHostStep(ctx, "load_record", input, func(_ context.Context, _ any) (any, error) {
	return map[string]any{"id": "rec-123", "status": "ready"}, nil
}, opts)
if err != nil {
	panic(err)
}

replayed, err := wf.RunHostStep(ctx, "load_record", input, func(_ context.Context, _ any) (any, error) {
	return nil, fmt.Errorf("should not execute on replay")
}, opts)
if err != nil {
	panic(err)
}
fmt.Println(first, replayed)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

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
import java.nio.file.Path;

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

  System.out.println("Replayed: " + replayed + ", recorded steps: " + wf.steps().size());
}
```

  </TabItem>
</Tabs>

A process can stop after an external service performs an action but before the workflow records the result. Durable workflows make this uncertainty explicit: completed steps replay from saved results, while an uncertain external action must be checked before it is retried.

## Reconcile an interrupted step

After a crash, inspect the external system using the same idempotency key or a status lookup. If the action completed, record the result; if it did not, authorize a retry. If neither can be established safely, leave the step for manual reconciliation rather than risking a duplicate action.

```mermaid
flowchart LR
    Start[Record intent] --> Action[Call external service]
    Action -->|Known success| Save[Save result]
    Action -->|Unknown outcome| Check[Check external status]
    Check -->|Completed| Save
    Check -->|Safe to retry| Retry[Authorize retry]
    Check -->|Still unclear| Review[Manual review]
```

## Replay a completed step across runs

In each example below, the first invocation executes the callback and commits a
completed snapshot to SQLite WAL. The second invocation with the same workflow
ID, step key, and input receives the memoized result without executing the
callback again.



## Transactional side-effect execution across SDKs

Wrap external side effects with `TransactionalSideEffectSupport` (or `execute_transactional_side_effect` directly in Python/Rust) so `side_effect_intents` persists intent state before the external request leaves the process:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish.integrations.persistence import SQLiteLogger

logger = SQLiteLogger("./ish_state.db")

result = await logger.execute_transactional_side_effect(
    intent_id="intent-charge-1",
    step_id="charge_customer",
    idempotency_key="order-42-charge",
    tool_name="stripe_charge",
    arguments={"amount_cents": 2500},
    capability_tier="StatusLookup",
    execute_fn=lambda args: charge_api(args, idempotency_key="order-42-charge"),
    status_fn=lambda key: lookup_charge_status(key),
)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, TransactionalSideEffectSupport } from "ish-harness";

const client = new IshClient();
const persistence = await client.persistence.create({ dbPath: "./ish_state.db" });
const tx = new TransactionalSideEffectSupport(client, persistence.persistenceHandle);

const result = await tx.execute(
  {
    intent_id: "intent-charge-1",
    step_id: "charge_customer",
    idempotency_key: "order-42-charge",
    tool_name: "stripe_charge",
    arguments: { amount_cents: 2500 },
    capability_tier: "StatusLookup",
  },
  async (_tool, args, key) => chargeApi(args, key),
  async (key) => lookupChargeStatus(key),
);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_storage::{CapabilityTier, SideEffectIntent, SqliteWalLogger};

let logger = SqliteWalLogger::new("./ish_state.db")?;
let idempotency_key = "order-42-charge".to_string();
let mut intent = SideEffectIntent {
    intent_id: "intent-charge-1".into(),
    step_id: "charge_customer".into(),
    idempotency_key: idempotency_key.clone(),
    tool_name: "stripe_charge".into(),
    arguments_json: serde_json::json!({ "amount_cents": 2500 }).to_string(),
    status: ish_storage::SideEffectStatus::PendingIntent,
    capability_tier: CapabilityTier::StatusLookup,
    result_json: None,
    error_message: None,
    created_at: 0.0,
    updated_at: 0.0,
};

let output = logger.execute_transactional_side_effect(
    &mut intent,
    |args_json| charge_api(args_json, &idempotency_key),
    Some(|key: &str| lookup_charge_status(key)),
)?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
tx, err := ish.NewTransactionalSideEffectSupport(client, persistence.PersistenceHandle)
if err != nil {
    panic(err)
}

result, err := tx.Execute(
    ctx,
    ish.TransactionalSideEffectRequest{
        IntentID:       "intent-charge-1",
        StepID:         "charge_customer",
        IdempotencyKey: "order-42-charge",
        ToolName:       "stripe_charge",
        Arguments:      map[string]any{"amount_cents": 2500},
        CapabilityTier: ish.SideEffectCapabilityTierStatusLookup,
    },
    func(ctx context.Context, _ string, args any, key string) (any, error) {
        return chargeAPI(ctx, args, key)
    },
    func(ctx context.Context, key string) (any, error) {
        return lookupChargeStatus(ctx, key) // returns nil, nil if not found
    },
)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;

var tx = new TransactionalSideEffectSupport(client, persistence.PersistenceHandle);

var result = await tx.ExecuteAsync(
    new TransactionalSideEffectRequest(
        IntentId: "intent-charge-1",
        StepId: "charge_customer",
        IdempotencyKey: "order-42-charge",
        ToolName: "stripe_charge",
        Arguments: new JsonObject { ["amount_cents"] = 2500 },
        CapabilityTier: SideEffectCapabilityTier.StatusLookup),
    async (tool, args, key, ct) => await ChargeApiAsync(args, key, ct),
    async (key, ct) => await LookupChargeStatusAsync(key, ct));
```

</TabItem>
<TabItem value="java" label="Java">

```java
var tx = new TransactionalSideEffectSupport(client, persistence.persistenceHandle());
var args = mapper.createObjectNode().put("amount_cents", 2500);

var result = tx.execute(
    new TransactionalSideEffectSupport.Request(
        "intent-charge-1",
        "charge_customer",
        "order-42-charge",
        "stripe_charge",
        args,
        TransactionalSideEffectSupport.CapabilityTier.StatusLookup),
    (tool, payload, key) -> chargeApiAsync(payload, key),
    key -> lookupChargeStatusAsync(key)
).toCompletableFuture().join();
```

</TabItem>
</Tabs>

## Replay guarantees

- Supply a new `workflow_id` to start an isolated execution, or supply the same `workflow_id`, `step_name`, `step_key`, and canonically equal JSON inputs to replay stored `completed` results.
- If a callback fails after exhausting `RetryPolicy` attempts or crashes mid-step, `workflow_step_claims` retains `uncertain` or `running` so subsequent runs fail closed rather than re-running potentially applied mutations.
- Only after confirming `process_stopped = true` and inspecting external state should recovery call `reconcileClaim` / `ReconcileClaim` / `reconcile_workflow_step_claim` with `"completed"` (supplying verified JSON output) or `"retry"` (`safe_to_retry = true`).
- Reusing a `side_effect_intents` `idempotency_key` with a different `CapabilityTier` immediately trips `ManualReconciliationRequired`; reusing it with different `tool_name` or canonical arguments raises `WorkflowClaimResolution`.

See [Workflow steps](./steps) for `step_replay_key`, `decide_step` precedence, and `RetryPolicy` normalization.
