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
from ish import (
    DurableWorkflow,
    DurableWorkflowOptions,
    PersistenceCreateRequest,
    ToolHandler,
    WorkflowCallbackStepRunRequest,
)

calls = 0


def load_record(name, arguments, cancellation):
    global calls
    calls += 1
    # This read is safe to repeat if the workflow retries it.
    return {"id": arguments["record_id"], "status": "ready"}


workflow = DurableWorkflow.create(
    client,
    PersistenceCreateRequest(path="./data/workflow.db"),
    DurableWorkflowOptions(workflow_id="run-123"),
)
try:
    request = WorkflowCallbackStepRunRequest(
        step_name="load_record", step_key="load-rec-123", input={"record_id": "rec-123"}
    )
    handler = ToolHandler.blocking(load_record)
    first = workflow.run_host_step(request, handler)
    # Same workflow ID, step key, and input: the saved result is returned.
    replayed = workflow.run_host_step(request, handler)
    print(first.output, replayed.output, f"step ran {calls} time(s)")
finally:
    workflow.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, ToolHandler } from "ish-harness";

const workflow = DurableWorkflow.create(
  client,
  { path: "./data/workflow.db" },
  { workflowId: "run-123" },
);
try {
  const request = { step_name: "load_record", step_key: "load-rec-123", input: { record_id: "rec-123" } };
  const first = await workflow.runHostStepAsync(
    request,
    ToolHandler.asynchronous(async () => ({ id: "rec-123", status: "ready" })),
  );
  // Same workflow ID, step key, and input returns the stored output without re-running.
  const replayed = await workflow.runHostStepAsync(
    request,
    ToolHandler.asynchronous(async () => {
      throw new Error("Should not execute on replay");
    }),
  );
  console.log(first.output, replayed.output);
} finally {
  workflow.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{DurableWorkflow, DurableWorkflowOptions, Error, PersistenceCreateRequest, ToolHandler, WorkflowCallbackStepRunRequest};

let workflow = DurableWorkflow::create(
    &client,
    PersistenceCreateRequest {
        path: Some("./data/workflow.db".into()),
        ..Default::default()
    },
    DurableWorkflowOptions {
        workflow_id: Some("run-123".into()),
    },
)?;
let request = WorkflowCallbackStepRunRequest {
    step_name: Some("load_record".into()),
    step_key: Some("load-rec-123".into()),
    input: Some(serde_json::json!({ "record_id": "rec-123" })),
    ..Default::default()
};
let first = workflow.run_host_step(
    request.clone(),
    ToolHandler::blocking(|_name, _arguments, _cancel| {
        Ok(serde_json::json!({ "id": "rec-123", "status": "ready" }))
    }),
    None,
)?;
// Same workflow ID, step key, and input returns the stored output without re-running.
let replayed = workflow.run_host_step(
    request,
    ToolHandler::blocking(|_name, _arguments, _cancel| {
        Err(Error::new("Should not execute on replay", None, None, None))
    }),
    None,
)?;
println!("{:?} {:?}", first.output, replayed.output);
workflow.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
workflow, err := ish.CreateDurableWorkflow(client, ish.PersistenceCreateRequest{
	Path: new("./data/workflow.db"),
}, ish.DurableWorkflowOptions{WorkflowId: new("run-123")})
if err != nil {
	panic(err)
}
defer workflow.Close()

request := ish.WorkflowCallbackStepRunRequest{
	StepName: new("load_record"),
	StepKey:  new("load-rec-123"),
	Input:    map[string]any{"record_id": "rec-123"},
}
first, err := workflow.RunHostStep(context.Background(), request,
	ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
		return map[string]any{"id": "rec-123", "status": "ready"}, nil
	}))
if err != nil {
	panic(err)
}
// Same workflow ID, step key, and input returns the stored output without re-running.
replayed, err := workflow.RunHostStep(context.Background(), request,
	ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
		return nil, errors.New("should not execute on replay")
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

using var workflow = DurableWorkflow.Create(
    client,
    new PersistenceCreateRequest { Path = "./data/workflow.db" },
    new DurableWorkflowOptions { WorkflowId = "run-123" });
var request = new WorkflowCallbackStepRunRequest
{
    StepName = "load_record",
    StepKey = "load-rec-123",
    Input = JsonSerializer.SerializeToElement(new { record_id = "rec-123" }),
};
var first = workflow.RunHostStep(
    request,
    ToolHandler.Blocking((name, arguments, cancel) =>
        JsonSerializer.SerializeToElement(new { id = "rec-123", status = "ready" })));
// Same workflow ID, step key, and input returns the stored output without re-running.
var replayed = workflow.RunHostStep(
    request,
    ToolHandler.Blocking((name, arguments, cancel) =>
        throw new InvalidOperationException("Should not execute on replay")));
Console.WriteLine($"{first.Output} {replayed.Output}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.util.Map;

var mapper = new ObjectMapper();
try (var workflow = DurableWorkflow.create(
    client,
    new PersistenceCreateRequest().withPath("./data/workflow.db"),
    new DurableWorkflowOptions().withWorkflowId("run-123"))) {
  var request = new WorkflowCallbackStepRunRequest()
      .withStepName("load_record")
      .withStepKey("load-rec-123")
      .withInput(mapper.valueToTree(Map.of("record_id", "rec-123")));
  var first = workflow.runHostStep(
      request,
      ToolHandler.blocking((name, arguments, cancel) ->
          mapper.valueToTree(Map.of("id", "rec-123", "status", "ready"))),
      null);
  // Same workflow ID, step key, and input returns the stored output without re-running.
  var replayed = workflow.runHostStep(
      request,
      ToolHandler.blocking((name, arguments, cancel) -> {
        throw new IllegalStateException("Should not execute on replay");
      }),
      null);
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

The helper is the `TransactionalSideEffect` class in every SDK. You make it with
`TransactionalSideEffect.borrow(client, handle)` from the handle of an open
persistence store; `execute` blocks and its async form (`execute_async`,
`executeAsync`, `ExecuteAsync`) does not. The request names the intent, the step,
the idempotency key and the capability tier; the first handler performs the
action and the optional second handler looks up the status of an action whose
outcome is unknown.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    PersistenceCreateRequest,
    PersistenceStore,
    ToolHandler,
    TransactionalSideEffect,
    TransactionalSideEffectRunRequest,
    TransactionalSideEffectRunRequestCapabilityTier,
)


def charge_api(name, arguments, cancellation):
    # Send the idempotency key to the payment service so a repeat cannot charge twice.
    return {"charge_id": "ch_42", "amount_cents": arguments["amount_cents"]}


def lookup_charge_status(name, arguments, cancellation):
    # Ask the payment service whether the charge exists; None means it does not.
    return None


store = PersistenceStore.create(client, PersistenceCreateRequest(path="./ish_state.db"))
effect = TransactionalSideEffect.borrow(client, store.handle_id())
try:
    result = effect.execute(
        TransactionalSideEffectRunRequest(
            intent_id="intent-charge-1",
            step_id="charge_customer",
            idempotency_key="order-42-charge",
            tool_name="stripe_charge",
            arguments={"amount_cents": 2500},
            capability_tier=TransactionalSideEffectRunRequestCapabilityTier.STATUS_LOOKUP,
        ),
        ToolHandler.blocking(charge_api),
        ToolHandler.blocking(lookup_charge_status),
    )
    print(result)
finally:
    store.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { PersistenceStore, ToolHandler, TransactionalSideEffect } from "ish-harness";

const store = PersistenceStore.create(
  client,
  { path: "./ish_state.db" },
);
const effect = TransactionalSideEffect.borrow(
  client,
  store.handleId(),
);
try {
  const result = effect.execute(
    {
      intent_id: "intent-charge-1",
      step_id: "charge_customer",
      idempotency_key: "order-42-charge",
      tool_name: "stripe_charge",
      arguments: { amount_cents: 2500 },
      capability_tier: "StatusLookup",
    },
    // Send the idempotency key to the payment service so a repeat cannot charge twice.
    ToolHandler.blocking((_name, args) => ({
      charge_id: "ch_42",
      amount_cents: (args as { amount_cents: number }).amount_cents,
    })),
    // Ask the payment service whether the charge exists; null means it does not.
    ToolHandler.blocking(() => null),
  );
  console.log(result);
} finally {
  store.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{PersistenceCreateRequest, PersistenceStore, ToolHandler, TransactionalSideEffect, TransactionalSideEffectRunRequest, TransactionalSideEffectRunRequestCapabilityTier};

let store = PersistenceStore::create(
    &client,
    PersistenceCreateRequest {
        path: Some("./ish_state.db".into()),
        ..Default::default()
    },
)?;
let effect = TransactionalSideEffect::borrow(&client, store.handle_id()?);
let result = effect.execute(
    TransactionalSideEffectRunRequest {
        intent_id: Some("intent-charge-1".into()),
        step_id: Some("charge_customer".into()),
        idempotency_key: Some("order-42-charge".into()),
        tool_name: Some("stripe_charge".into()),
        arguments: Some(serde_json::json!({ "amount_cents": 2500 })),
        capability_tier: Some(TransactionalSideEffectRunRequestCapabilityTier::STATUS_LOOKUP),
        ..Default::default()
    },
    // Send the idempotency key to the payment service so a repeat cannot charge twice.
    ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(serde_json::json!({ "charge_id": "ch_42", "amount_cents": arguments["amount_cents"] }))
    }),
    // Ask the payment service whether the charge exists; null means it does not.
    Some(ToolHandler::blocking(|_name, _arguments, _cancel| Ok(serde_json::Value::Null))),
    None,
)?;
println!("{result}");
store.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.CreatePersistenceStore(client, ish.PersistenceCreateRequest{Path: new("./ish_state.db")})
if err != nil {
	panic(err)
}
defer store.Close()
handle, err := store.HandleID()
if err != nil {
	panic(err)
}
effect := ish.BorrowTransactionalSideEffect(client, handle)

statusLookup := ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
	// Ask the payment service whether the charge exists; nil means it does not.
	return nil, nil
})
result, err := effect.Execute(
	context.Background(),
	ish.TransactionalSideEffectRunRequest{
		IntentId:       new("intent-charge-1"),
		StepId:         new("charge_customer"),
		IdempotencyKey: new("order-42-charge"),
		ToolName:       new("stripe_charge"),
		Arguments:      map[string]any{"amount_cents": 2500},
		CapabilityTier: new(ish.TransactionalSideEffectRunRequestCapabilityTierStatusLookup),
	},
	// Send the idempotency key to the payment service so a repeat cannot charge twice.
	ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
		args := arguments.(map[string]any)
		return map[string]any{"charge_id": "ch_42", "amount_cents": args["amount_cents"]}, nil
	}),
	&statusLookup,
)
if err != nil {
	panic(err)
}
fmt.Println(result)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./ish_state.db" });
var effect = TransactionalSideEffect.Borrow(client, store.HandleId());
var result = effect.Execute(
    new TransactionalSideEffectRunRequest
    {
        IntentId = "intent-charge-1",
        StepId = "charge_customer",
        IdempotencyKey = "order-42-charge",
        ToolName = "stripe_charge",
        Arguments = JsonSerializer.SerializeToElement(new { amount_cents = 2500 }),
        CapabilityTier = TransactionalSideEffectRunRequestCapabilityTier.StatusLookup,
    },
    // Send the idempotency key to the payment service so a repeat cannot charge twice.
    ToolHandler.Blocking((name, arguments, cancel) =>
        JsonSerializer.SerializeToElement(new { charge_id = "ch_42", amount_cents = arguments.GetProperty("amount_cents").GetInt32() })),
    // Ask the payment service whether the charge exists; null means it does not.
    ToolHandler.Blocking((name, arguments, cancel) => JsonSerializer.SerializeToElement<object?>(null)));
Console.WriteLine(result);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.util.Map;

var mapper = new ObjectMapper();
try (var store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./ish_state.db"))) {
  var effect = TransactionalSideEffect.borrow(client, store.handleId());
  var result = effect.execute(
      new TransactionalSideEffectRunRequest()
          .withIntentId("intent-charge-1")
          .withStepId("charge_customer")
          .withIdempotencyKey("order-42-charge")
          .withToolName("stripe_charge")
          .withArguments(mapper.valueToTree(Map.of("amount_cents", 2500)))
          .withCapabilityTier(TransactionalSideEffectRunRequestCapabilityTier.STATUS_LOOKUP),
      // Send the idempotency key to the payment service so a repeat cannot charge twice.
      ToolHandler.blocking((name, arguments, cancel) ->
          mapper.valueToTree(Map.of("charge_id", "ch_42", "amount_cents", arguments.get("amount_cents").asInt()))),
      // Ask the payment service whether the charge exists; null means it does not.
      ToolHandler.blocking((name, arguments, cancel) -> mapper.nullNode()),
      null);
  System.out.println(result);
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
