---
id: durable-replay
title: Durable Replay
description: "Resume a durable workflow from saved step results without repeating completed work."
sidebar_position: 3
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Durable replay

A durable workflow saves completed step results. When it runs again with the same workflow ID, step name, stable step key, and input, it returns the saved result without calling the completed step again. This avoids repeating completed work after a restart. It cannot tell whether an external request succeeded just before the process stopped. Use a request ID that the external service recognizes on retries, or check the request status before trying again.

Keep these identities stable across process restarts:

| Value | Identifies | Operational guidance |
| --- | --- | --- |
| `workflow_id` | One business job | Reuse it for retries or resume; use a new value for a new job. |
| `step_key` | One named step within that job | Derive it from the step and business record, not a random value. |
| Step input | The values given to a step | Keep them in JSON format; changing them under an existing key is rejected. |

Replay only applies when the same durable store is available. If an external
request may have succeeded before the process stopped, first look up its status
or send the same request ID again if the service supports that. A retry setting
does not guarantee that an external action happens only once.

## Reuse a completed step across runs

In each example below, the first invocation runs the step and saves its result
to SQLite. The second invocation with the same workflow ID, step key, and input
receives that result without running the step again.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio

from ish import DurableWorkflow, SQLiteLogger, step

calls = 0


@step
async def load_record(state: dict) -> dict[str, str]:
    global calls
    calls += 1
    # This read is safe to repeat if the workflow retries it.
    return {"id": state["record_id"], "status": "ready"}


async def main() -> None:
    logger = SQLiteLogger(db_path="./data/workflow.db")
    await logger.initialize()
    try:
        workflow = DurableWorkflow([load_record], persistence=logger, workflow_id="run-123")
        first = await workflow.run({"record_id": "rec-123"})
        # Same workflow ID, step, and input: the saved result is returned.
        replayed = await workflow.run({"record_id": "rec-123"})
        print(first, replayed, f"step ran {calls} time(s)")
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

The Rust API reference documents the lower-level replay helpers and their exact signatures.

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.NewPersistenceStore(client, ish.PersistenceCreateRequest{
	Path: new("./data/workflow.db"),
	Mode: new(ish.PersistenceCreateRequestModeDiskSync),
})
if err != nil {
	panic(err)
}
defer store.Close()

step := ish.WorkflowCallbackStepRunRequest{
	Handle:     store.Handle,
	WorkflowId: "run-123",
	StepName:   "load_record",
	StepKey:    "load-rec-123",
	Input:      map[string]any{"record_id": "rec-123"},
}

first, err := client.WorkflowCallbackStepRunHandler(ctx, step, func(_ context.Context, _ any) (any, error) {
	return map[string]any{"id": "rec-123", "status": "ready"}, nil
})
if err != nil {
	panic(err)
}

// Same workflow ID, step key, and input returns the stored output without re-running.
replayed, err := client.WorkflowCallbackStepRunHandler(ctx, step, func(_ context.Context, _ any) (any, error) {
	return nil, fmt.Errorf("should not execute on replay")
})
if err != nil {
	panic(err)
}
fmt.Println(first.Output, replayed.Output)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var ish = new IshClient();
using var store = new PersistenceStore(ish, new PersistenceCreateRequest
{
    Path = "./data/workflow.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
});

var step = new WorkflowCallbackStepRunRequest
{
    Handle = store.Handle,
    WorkflowId = "run-123",
    StepName = "load_record",
    StepKey = "load-rec-123",
    Input = new { record_id = "rec-123" },
};

var first = ish.WorkflowCallbackStepRunHandler(step, _ => new { id = "rec-123", status = "ready" });

// Same workflow ID, step key, and input returns the stored output without re-running.
var replayed = ish.WorkflowCallbackStepRunHandler(step,
    _ => throw new InvalidOperationException("Should not execute on replay"));

Console.WriteLine($"First={JsonSerializer.Serialize(first.Output)}, Replayed={JsonSerializer.Serialize(replayed.Output)}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.PersistenceStore;
import io.github.ishharness.WorkflowCallbackStepRunRequest;
import java.util.Map;

try (var ish = IshClient.load();
     var store = new PersistenceStore(ish.ops(), PersistenceCreateRequest.builder()
         .path("./data/workflow.db")
         .mode(PersistenceCreateRequestMode.DISKSYNC)
         .build())) {
  var step = WorkflowCallbackStepRunRequest.builder()
      .handle(store.handle())
      .workflowId("run-123")
      .stepName("load_record")
      .stepKey("load-rec-123")
      .input(Map.of("record_id", "rec-123"))
      .build();

  var first = ish.ops().workflowCallbackStepRunHandler(step, input ->
      Map.of("id", "rec-123", "status", "ready"));

  // Same workflow ID, step key, and input returns the stored output without re-running.
  var replayed = ish.ops().workflowCallbackStepRunHandler(step, input -> {
    throw new IllegalStateException("Should not execute on replay");
  });

  System.out.println("First: " + first.output() + ", replayed: " + replayed.output());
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

## Record external actions before sending them

The helper shown below saves a record of an intended external action before it
sends the request. It can help your application check or retry the action after
a restart, but the external service must still support a stable request ID or a
status lookup to prevent duplicate work.

The helper is `execute_transactional_side_effect` on Python's `SQLiteLogger`,
`TransactionalSideEffectSupport` in TypeScript, `PersistenceStore.RunSideEffect`
in Go, and `TransactionalSideEffect` in C# and Java.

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
import { IshClient, PersistenceStore, TransactionalSideEffectSupport } from "ish-harness";

const client = new IshClient();
const store = new PersistenceStore(client, { path: "./ish_state.db", mode: "DiskSync" });
const tx = new TransactionalSideEffectSupport(client, store.handle);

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

The Rust API reference documents the lower-level replay helpers and their exact signatures.

  </TabItem>
  <TabItem value="go" label="Go">

```go
// store is an *ish.PersistenceStore opened on ./ish_state.db.
result, err := store.RunSideEffect(
	ctx,
	ish.SideEffectRequest{
		IntentID:       "intent-charge-1",
		StepID:         "charge_customer",
		IdempotencyKey: "order-42-charge",
		ToolName:       "stripe_charge",
		Arguments:      map[string]any{"amount_cents": 2500},
		CapabilityTier: ish.SideEffectStatusLookup,
	},
	func(ctx context.Context, _ string, args map[string]any, key string) (any, error) {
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
using Ish.Harness;

// store is a PersistenceStore opened on ./ish_state.db.
var tx = new TransactionalSideEffect(ish, store);

var result = await tx.ExecuteAsync(
    new SideEffectRequest(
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
import io.github.ishharness.TransactionalSideEffect;

// store is a PersistenceStore opened on ./ish_state.db.
var tx = new TransactionalSideEffect(ish, store.handle());
var args = mapper.createObjectNode().put("amount_cents", 2500);

var result = tx.execute(
    new TransactionalSideEffect.Request(
        "intent-charge-1",
        "charge_customer",
        "order-42-charge",
        "stripe_charge",
        args,
        TransactionalSideEffect.CapabilityTier.StatusLookup),
    (tool, payload, key) -> chargeApiAsync(payload, key),
    key -> lookupChargeStatusAsync(key)
).toCompletableFuture().join();
```

  </TabItem>
</Tabs>

## What replay does and does not guarantee

Give a new workflow ID to start a different job. Reuse the same workflow ID,
step name, step key, and input when continuing the same job. ISH reuses saved
results for completed steps. If a step was interrupted while an external
request was in progress, check the service before marking the step complete or
trying it again. The service may have accepted the request even though ISH did
not save the result. A retry policy controls how often a step function runs; it
does not guarantee that an external action happens only once.

See [Workflow steps](./steps) for retry and approval options.
