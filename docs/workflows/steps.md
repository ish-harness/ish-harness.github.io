---
id: steps
title: Workflow Steps
description: "Define workflow steps, persist their results, and control retries, approval, and replay."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Workflow steps

A durable workflow step runs a named unit of work and saves its result. On a
later run with the same workflow ID, step name, stable step key, and input, ISH
reuses that result instead of running the step again. This helps long
pipelines continue after a restart.

If the process stops during an external request, check whether that request
succeeded before retrying. Keep step inputs and outputs JSON-serializable:
objects, lists, numbers, strings, booleans, and null.

The example below configures retries with exponential backoff.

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


def fetch_record(name, arguments, cancellation):
    # Make this safe to repeat if it changes an external system.
    return {"id": arguments["record_id"], "status": "ready"}


workflow = DurableWorkflow.create(
    client,
    PersistenceCreateRequest(path="./data/workflow.db"),
    DurableWorkflowOptions(workflow_id="record_pipeline"),
)
try:
    record = workflow.run_host_step(
        WorkflowCallbackStepRunRequest(
            step_name="fetch_record",
            step_key="fetch-rec-123",
            input={"record_id": "rec-123"},
            retries=2,
            backoff_seconds=0.5,
            backoff_factor=2.0,
        ),
        ToolHandler.blocking(fetch_record),
    )
    print(record.output)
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
  { workflow_id: "record_pipeline" },
);
try {
  const record = await workflow.runHostStepAsync(
    {
      step_name: "fetch_record",
      step_key: "fetch-rec-123",
      input: { record_id: "rec-123" },
      retries: 2,
      backoff_seconds: 0.5,
      backoff_factor: 2.0,
    },
    // Make this safe to repeat if it changes an external system.
    ToolHandler.asynchronous(async (_name, args) => ({
      id: (args as { record_id: string }).record_id,
      status: "ready",
    })),
  );
  console.log(record.output);
} finally {
  workflow.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{DurableWorkflow, DurableWorkflowOptions, PersistenceCreateRequest, ToolHandler, WorkflowCallbackStepRunRequest};

let workflow = DurableWorkflow::create(
    &client,
    PersistenceCreateRequest {
        path: Some("./data/workflow.db".into()),
        ..Default::default()
    },
    DurableWorkflowOptions {
        workflow_id: Some("record_pipeline".into()),
    },
)?;
let record = workflow.run_host_step(
    WorkflowCallbackStepRunRequest {
        step_name: Some("fetch_record".into()),
        step_key: Some("fetch-rec-123".into()),
        input: Some(serde_json::json!({ "record_id": "rec-123" })),
        retries: Some(2),
        backoff_seconds: Some(0.5),
        backoff_factor: Some(2.0),
        ..Default::default()
    },
    // Make this safe to repeat if it changes an external system.
    ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(serde_json::json!({ "id": arguments["record_id"], "status": "ready" }))
    }),
    None,
)?;
println!("{:?}", record.output);
workflow.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
workflow, err := ish.DurableWorkflow{}.Create(client, ish.PersistenceCreateRequest{
	Path: new("./data/workflow.db"),
}, ish.DurableWorkflowOptions{WorkflowId: new("record_pipeline")})
if err != nil {
	panic(err)
}
defer workflow.Close()

// Make this safe to repeat if it changes an external system.
fetchRecord := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
	args := arguments.(map[string]any)
	return map[string]any{"id": args["record_id"], "status": "ready"}, nil
})
record, err := workflow.RunHostStep(ish.WorkflowCallbackStepRunRequest{
	StepName:       new("fetch_record"),
	StepKey:        new("fetch-rec-123"),
	Input:          map[string]any{"record_id": "rec-123"},
	Retries:        new(int64(2)),
	BackoffSeconds: new(0.5),
	BackoffFactor:  new(2.0),
}, fetchRecord, nil)
if err != nil {
	panic(err)
}
fmt.Println(record.Output)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var workflow = DurableWorkflow.Create(
    client,
    new PersistenceCreateRequest { Path = "./data/workflow.db" },
    new DurableWorkflowOptions { WorkflowId = "record_pipeline" });
var record = workflow.RunHostStep(
    new WorkflowCallbackStepRunRequest
    {
        StepName = "fetch_record",
        StepKey = "fetch-rec-123",
        Input = JsonSerializer.SerializeToElement(new { record_id = "rec-123" }),
        Retries = 2,
        BackoffSeconds = 0.5,
        BackoffFactor = 2.0,
    },
    // Make this safe to repeat if it changes an external system.
    ToolHandler.Blocking((name, arguments, cancel) =>
        JsonSerializer.SerializeToElement(new { id = arguments.GetProperty("record_id").GetString(), status = "ready" })));
Console.WriteLine(record.Output);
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
    new DurableWorkflowOptions().withWorkflowId("record_pipeline"))) {
  var record = workflow.runHostStep(
      new WorkflowCallbackStepRunRequest()
          .withStepName("fetch_record")
          .withStepKey("fetch-rec-123")
          .withInput(mapper.valueToTree(Map.of("record_id", "rec-123")))
          .withRetries(2L)
          .withBackoffSeconds(0.5)
          .withBackoffFactor(2.0),
      // Make this safe to repeat if it changes an external system.
      ToolHandler.blocking((name, arguments, cancel) ->
          mapper.valueToTree(Map.of("id", arguments.get("record_id").asText(), "status", "ready"))),
      null);
  System.out.println(record.getOutput());
}
```

  </TabItem>
</Tabs>

## Pause a step for approval

Set `requires_approval` on a step to stop before its function runs. The call
returns the status `pending_approval` and a snapshot ID. After a person approves
that snapshot with `approve` (or declines it with `reject`), run the same step
again: the function runs once and its result is saved. The pause is stored with
the workflow, so it survives a restart.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    DurableWorkflow,
    DurableWorkflowOptions,
    PersistenceCreateRequest,
    ToolHandler,
    WorkflowApproveRequest,
    WorkflowCallbackStepRunRequest,
)


def issue_refund(name, arguments, cancellation):
    return {"order": arguments["order"], "refunded": True}


workflow = DurableWorkflow.create(
    client,
    PersistenceCreateRequest(path="./data/refunds.db"),
    DurableWorkflowOptions(workflow_id="refund-42"),
)
try:
    request = WorkflowCallbackStepRunRequest(
        step_name="issue_refund",
        step_key="refund-order-42",
        input={"order": 42},
        requires_approval=True,
    )
    handler = ToolHandler.blocking(issue_refund)

    pending = workflow.run_host_step(request, handler)
    print(pending.status)  # pending_approval

    # A person reviews the snapshot, then approves it.
    workflow.approve(WorkflowApproveRequest(snapshot_id=pending.snapshot_id))
    done = workflow.run_host_step(request, handler)
    print(done.status, done.output)
finally:
    workflow.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, ToolHandler } from "ish-harness";

const workflow = DurableWorkflow.create(
  client,
  { path: "./data/refunds.db" },
  { workflow_id: "refund-42" },
);
try {
  const request = {
    step_name: "issue_refund",
    step_key: "refund-order-42",
    input: { order: 42 },
    requires_approval: true,
  };
  const handler = ToolHandler.asynchronous(async (_name, args) => ({
    order: (args as { order: number }).order,
    refunded: true,
  }));

  const pending = await workflow.runHostStepAsync(request, handler);
  console.log(pending.status); // pending_approval

  // A person reviews the snapshot, then approves it.
  workflow.approve({ snapshot_id: pending.snapshot_id ?? undefined });
  const done = await workflow.runHostStepAsync(request, handler);
  console.log(done.status, done.output);
} finally {
  workflow.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{DurableWorkflow, DurableWorkflowOptions, PersistenceCreateRequest, ToolHandler, WorkflowApproveRequest, WorkflowCallbackStepRunRequest};

let workflow = DurableWorkflow::create(
    &client,
    PersistenceCreateRequest {
        path: Some("./data/refunds.db".into()),
        ..Default::default()
    },
    DurableWorkflowOptions {
        workflow_id: Some("refund-42".into()),
    },
)?;
let request = WorkflowCallbackStepRunRequest {
    step_name: Some("issue_refund".into()),
    step_key: Some("refund-order-42".into()),
    input: Some(serde_json::json!({ "order": 42 })),
    requires_approval: Some(true),
    ..Default::default()
};
let handler = ToolHandler::blocking(|_name, arguments, _cancel| {
    Ok(serde_json::json!({ "order": arguments["order"], "refunded": true }))
});

let pending = workflow.run_host_step(request.clone(), handler.clone(), None)?;
println!("{}", pending.status.as_deref().unwrap_or("")); // pending_approval

// A person reviews the snapshot, then approves it.
workflow.approve(WorkflowApproveRequest {
    snapshot_id: pending.snapshot_id,
    ..Default::default()
})?;
let done = workflow.run_host_step(request, handler, None)?;
println!("{} {:?}", done.status.as_deref().unwrap_or(""), done.output);
workflow.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
workflow, err := ish.DurableWorkflow{}.Create(client, ish.PersistenceCreateRequest{
	Path: new("./data/refunds.db"),
}, ish.DurableWorkflowOptions{WorkflowId: new("refund-42")})
if err != nil {
	panic(err)
}
defer workflow.Close()

request := ish.WorkflowCallbackStepRunRequest{
	StepName:         new("issue_refund"),
	StepKey:          new("refund-order-42"),
	Input:            map[string]any{"order": 42},
	RequiresApproval: new(true),
}
handler := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
	args := arguments.(map[string]any)
	return map[string]any{"order": args["order"], "refunded": true}, nil
})

pending, err := workflow.RunHostStep(request, handler, nil)
if err != nil {
	panic(err)
}
fmt.Println(*pending.Status) // pending_approval

// A person reviews the snapshot, then approves it.
if err := workflow.Approve(ish.WorkflowApproveRequest{SnapshotId: pending.SnapshotId}); err != nil {
	panic(err)
}
done, err := workflow.RunHostStep(request, handler, nil)
if err != nil {
	panic(err)
}
fmt.Println(*done.Status, done.Output)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var workflow = DurableWorkflow.Create(
    client,
    new PersistenceCreateRequest { Path = "./data/refunds.db" },
    new DurableWorkflowOptions { WorkflowId = "refund-42" });
var request = new WorkflowCallbackStepRunRequest
{
    StepName = "issue_refund",
    StepKey = "refund-order-42",
    Input = JsonSerializer.SerializeToElement(new { order = 42 }),
    RequiresApproval = true,
};
var handler = ToolHandler.Blocking((name, arguments, cancel) =>
    JsonSerializer.SerializeToElement(new { order = arguments.GetProperty("order").GetInt32(), refunded = true }));

var pending = workflow.RunHostStep(request, handler);
Console.WriteLine(pending.Status); // pending_approval

// A person reviews the snapshot, then approves it.
workflow.Approve(new WorkflowApproveRequest { SnapshotId = pending.SnapshotId });
var done = workflow.RunHostStep(request, handler);
Console.WriteLine($"{done.Status} {done.Output}");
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
    new PersistenceCreateRequest().withPath("./data/refunds.db"),
    new DurableWorkflowOptions().withWorkflowId("refund-42"))) {
  var request = new WorkflowCallbackStepRunRequest()
      .withStepName("issue_refund")
      .withStepKey("refund-order-42")
      .withInput(mapper.valueToTree(Map.of("order", 42)))
      .withRequiresApproval(true);
  var handler = ToolHandler.blocking((name, arguments, cancel) ->
      mapper.valueToTree(Map.of("order", arguments.get("order").asInt(), "refunded", true)));

  var pending = workflow.runHostStep(request, handler, null);
  System.out.println(pending.getStatus()); // pending_approval

  // A person reviews the snapshot, then approves it.
  workflow.approve(new WorkflowApproveRequest().withSnapshotId(pending.getSnapshotId()));
  var done = workflow.runHostStep(request, handler, null);
  System.out.println(done.getStatus() + " " + done.getOutput());
}
```

  </TabItem>
</Tabs>

## Choose a stable replay key

A host step is identified by an explicit step key, so its identity stays stable
as you reorder code. Reusing a key with changed input is rejected rather than
returning an old result.

Every SDK takes the key as a member of the host step request (`step_key` in
Python, Rust and TypeScript, `StepKey` in Go and C#, `withStepKey` in Java) and
requires it: a request without one fails with `step_key is required`. A step in
a graph run is identified by its name, position, and input.

## Use an existing step store

If your application already stores step records, supply a workflow persistence
adapter with three functions: read a step result, reserve a new step so only
one worker runs it, and save its result. Open the adapter as a persistence
store with `open_persistence_connector`, passing a `PersistenceOpenConnectorRequest`
with `workflow_adapter` set and a `StorageHandler`. Rust sends the handler a
`StorageWorkflowAdapter` request whose `method` is `get_step_result`,
`claim_workflow_step`, or `save_step_result`.

| SDK | Adapter entry point |
| --- | --- |
| Python | `client.open_persistence_connector(request, StorageHandler.blocking(fn))` |
| TypeScript | `client.openPersistenceConnector(request, StorageHandler.blocking(fn))` |
| Rust | `client.open_persistence_connector(request, StorageHandler::blocking(f), None)` |
| Go | `client.OpenPersistenceConnector(request, ish.StorageHandler{}.Blocking(f), nil)` |
| C# | `client.OpenPersistenceConnector(request, StorageHandler.Blocking(f))` |
| Java | `client.openPersistenceConnector(request, StorageHandler.blocking(f))` |

The call returns a `PersistenceStore`. Run a workflow on it with
`DurableWorkflow.borrow(client, handle, options)`, passing the store's handle
ID (closing the workflow then leaves the store open). The shared runtime
decides whether to reuse, start, pause, or finish a step. The supplied functions access your storage and must reserve each step without
allowing two workers to start it at once.

This three-callback adapter supports durable host steps. To persist traces,
session messages, agent checkpoints, and declarative workflow control flow, use the
full [StorageConnector](../persistence/enterprise-sql) contract or SQLite WAL.

## Handle retries

Retries are useful for temporary failures, but a function that changes an external system must be safe to repeat. Use a request ID supported by that service or check its status before retrying payments, deployments, and similar actions.

| Situation | Recommended approach |
| --- | --- |
| Temporary network or service failure | Configure bounded retries and backoff |
| Repeatable external request | Reuse a provider-supported idempotency key |
| External result is unknown after a crash | Check provider status before retrying |
| Step needs a person to decide | Pause for approval and resume later |

See [Durable Replay](./durable-replay) for recovery behavior and the [API reference](../api-reference/primitives) for step options.
