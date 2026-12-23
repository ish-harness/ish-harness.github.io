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
from ish import DurableWorkflow

calls = 0


def load_record(input: dict) -> dict:
    global calls
    calls += 1
    # This read is safe to repeat if the workflow retries it.
    return {"id": input["record_id"], "status": "ready"}


workflow = DurableWorkflow("run-123", path="./data/workflow.db")
try:
    args = ("load_record", "load-rec-123", load_record)
    first = workflow.run_host_step(*args, input={"record_id": "rec-123"})
    # Same workflow ID, step key, and input: the saved result is returned.
    replayed = workflow.run_host_step(*args, input={"record_id": "rec-123"})
    print(first["output"], replayed["output"], f"step ran {calls} time(s)")
finally:
    workflow.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, IshClient } from "ish-harness";

const client = new IshClient();
const wf = new DurableWorkflow(client, "run-123", { path: "./data/workflow.db" });

const step = { stepName: "load_record", stepKey: "load-rec-123", input: { record_id: "rec-123" } };
const first = await wf.runHostStepAsync(step, async () => ({ id: "rec-123", status: "ready" }));
// Same workflow ID, step key, and input returns the stored output without re-running.
const replayed = await wf.runHostStepAsync(step, async () => {
  throw new Error("Should not execute on replay");
});
console.log(first.output, replayed.output, wf.steps().length);

wf.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

The Rust API reference documents the lower-level replay helpers and their exact signatures.

  </TabItem>
  <TabItem value="go" label="Go">

```go
workflow, err := ish.NewDurableWorkflow(client, "run-123", ish.PersistenceCreateRequest{
	Path: new("./data/workflow.db"),
	Mode: new(ish.PersistenceCreateRequestModeDiskSync),
}, nil)
if err != nil {
	panic(err)
}
defer workflow.Close()
step := ish.WorkflowCallbackStepRunRequest{
	StepName: "load_record",
	StepKey:  "load-rec-123",
	Input:    map[string]any{"record_id": "rec-123"},
}
first, err := workflow.RunHostStep(ctx, step, ish.ExecutorFunc(func(_ context.Context, _ any) (any, error) {
	return map[string]any{"id": "rec-123", "status": "ready"}, nil
}))
if err != nil {
	panic(err)
}
// Same workflow ID, step key, and input returns the stored output without re-running.
replayed, err := workflow.RunHostStep(ctx, step, ish.ExecutorFunc(func(_ context.Context, _ any) (any, error) {
	return nil, fmt.Errorf("should not execute on replay")
}))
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
using var workflow = new DurableWorkflow(ish, "run-123", new PersistenceCreateRequest
{
    Path = "./data/workflow.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
});
var step = new WorkflowCallbackStepRunRequest
{
    StepName = "load_record",
    StepKey = "load-rec-123",
    Input = new { record_id = "rec-123" },
};
var first = workflow.RunHostStep(step, _ => new { id = "rec-123", status = "ready" });
// Same workflow ID, step key, and input returns the stored output without re-running.
var replayed = workflow.RunHostStep(step,
    (Func<JsonElement, object?>)(_ => throw new InvalidOperationException("Should not execute on replay")));
Console.WriteLine($"First={JsonSerializer.Serialize(first.Output)}, Replayed={JsonSerializer.Serialize(replayed.Output)}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.DurableWorkflow;
import io.github.ishharness.IshClient;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.WorkflowCallbackStepRunRequest;
import java.util.Map;

try (var ish = new IshClient();
     var workflow = new DurableWorkflow(ish, "run-123", PersistenceCreateRequest.builder()
         .path("./data/workflow.db")
         .mode(PersistenceCreateRequestMode.DISKSYNC)
         .build())) {
  var step = WorkflowCallbackStepRunRequest.builder()
      .stepName("load_record")
      .stepKey("load-rec-123")
      .input(Map.of("record_id", "rec-123"))
      .build();
  var first = workflow.runHostStep(step, input -> Map.of("id", "rec-123", "status", "ready"));
  // Same workflow ID, step key, and input returns the stored output without re-running.
  var replayed = workflow.runHostStep(step, input -> {
    throw new IllegalStateException("Should not execute on replay");
  });
  System.out.println(first.output() + " " + replayed.output());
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

The helper is the `TransactionalSideEffect` facade in every SDK. It borrows the
handle of an open persistence store; `execute` blocks and `executeAsync` (Python
`execute_async`, Go `ExecuteAsync`) does not.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import PersistenceStore, TransactionalSideEffect

store = PersistenceStore(path="./ish_state.db")
effect = TransactionalSideEffect(store)
# charge_api and lookup_charge_status are your own functions.
result = effect.execute(
    "intent-charge-1",      # intent_id
    "charge_customer",      # step_id
    "order-42-charge",      # idempotency_key
    "stripe_charge",        # tool_name
    "StatusLookup",         # capability_tier
    lambda args: charge_api(args, idempotency_key="order-42-charge"),
    arguments={"amount_cents": 2500},
    status_lookup=lambda args: lookup_charge_status("order-42-charge"),
)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, PersistenceStore, TransactionalSideEffect } from "ish-harness";

const client = new IshClient();
const store = new PersistenceStore(client, { path: "./ish_state.db", mode: "DiskSync" });
const effect = new TransactionalSideEffect(store);
// chargeApi and lookupChargeStatus are your own functions.
const result = await effect.executeAsync(
  {
    intentId: "intent-charge-1",
    stepId: "charge_customer",
    idempotencyKey: "order-42-charge",
    toolName: "stripe_charge",
    arguments: { amount_cents: 2500 },
    capabilityTier: "StatusLookup",
  },
  async (args) => chargeApi(args, "order-42-charge"),
  { statusLookup: async () => lookupChargeStatus("order-42-charge") },
);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

The Rust API reference documents the lower-level replay helpers and their exact signatures.

  </TabItem>
  <TabItem value="go" label="Go">

```go
// store is an *ish.PersistenceStore opened on ./ish_state.db.
effect, err := ish.NewTransactionalSideEffect(store)
if err != nil {
	panic(err)
}
defer effect.Close()
// chargeAPI and lookupChargeStatus are your own functions.
result, err := effect.Execute(
	ctx,
	ish.TransactionalSideEffectRunRequest{
		IntentId:       "intent-charge-1",
		StepId:         "charge_customer",
		IdempotencyKey: "order-42-charge",
		ToolName:       "stripe_charge",
		Arguments:      map[string]any{"amount_cents": 2500},
		CapabilityTier: ish.TransactionalSideEffectRunRequestCapabilityTierStatusLookup,
	},
	ish.ExecutorFunc(func(ctx context.Context, args any) (any, error) {
		return chargeAPI(ctx, args, "order-42-charge")
	}),
	ish.ExecutorFunc(func(ctx context.Context, _ any) (any, error) {
		return lookupChargeStatus(ctx, "order-42-charge") // returns nil, nil if not found
	}),
)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

// store is a PersistenceStore opened on ./ish_state.db.
using var effect = new TransactionalSideEffect(store);
// ChargeApi and LookupChargeStatus are your own functions.
var result = effect.Execute(
    new TransactionalSideEffectRunRequest
    {
        IntentId = "intent-charge-1",
        StepId = "charge_customer",
        IdempotencyKey = "order-42-charge",
        ToolName = "stripe_charge",
        Arguments = new { amount_cents = 2500 },
        CapabilityTier = TransactionalSideEffectRunRequestCapabilityTier.StatusLookup,
    },
    args => ChargeApi(args, "order-42-charge"),
    args => LookupChargeStatus("order-42-charge"));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.TransactionalSideEffect;
import io.github.ishharness.TransactionalSideEffectRunRequest;
import io.github.ishharness.TransactionalSideEffectRunRequestCapabilityTier;
import java.util.Map;

// store is a PersistenceStore opened on ./ish_state.db.
try (var effect = new TransactionalSideEffect(store)) {
  // chargeApi and lookupChargeStatus are your own functions.
  var result = effect.execute(
      TransactionalSideEffectRunRequest.builder()
          .intentId("intent-charge-1")
          .stepId("charge_customer")
          .idempotencyKey("order-42-charge")
          .toolName("stripe_charge")
          .arguments(Map.of("amount_cents", 2500))
          .capabilityTier(TransactionalSideEffectRunRequestCapabilityTier.STATUSLOOKUP)
          .build(),
      args -> chargeApi(args, "order-42-charge"),
      args -> lookupChargeStatus("order-42-charge"));
}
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
