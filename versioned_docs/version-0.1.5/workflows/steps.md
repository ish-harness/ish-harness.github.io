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
from ish import DurableWorkflow


def fetch_record(input: dict) -> dict:
    # Make this safe to repeat if it changes an external system.
    return {"id": input["record_id"], "status": "ready"}


workflow = DurableWorkflow("record_pipeline", path="./data/workflow.db")
try:
    record = workflow.run_host_step(
        "fetch_record",
        "fetch-rec-123",
        fetch_record,
        input={"record_id": "rec-123"},
        retries=2,
        backoff_seconds=0.5,
        backoff_factor=2.0,
    )
    print(record["output"])
finally:
    workflow.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, IshClient } from "ish-harness";

const client = new IshClient();
const wf = new DurableWorkflow(client, "record_pipeline", { path: "./data/workflow.db" });
const record = await wf.runHostStepAsync(
  {
    stepName: "fetch_record",
    stepKey: "fetch-rec-123",
    input: { record_id: "rec-123" },
    retries: 2,
    backoffSeconds: 0.5,
    backoffFactor: 2.0,
  },
  async (input) => {
    const data = input as { record_id: string };
    // Make this safe to repeat if it changes an external system.
    return { id: data.record_id, status: "ready" };
  },
);
console.log(record.output);
wf.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

The Rust API uses typed workflow methods. See the [workflow API reference](../api-reference/primitives) for its names and signatures.

  </TabItem>
  <TabItem value="go" label="Go">

```go
workflow, err := ish.NewDurableWorkflow(client, "record_pipeline", ish.PersistenceCreateRequest{
	Path: new("./data/workflow.db"),
	Mode: new(ish.PersistenceCreateRequestModeDiskSync),
}, nil)
if err != nil {
	panic(err)
}
defer workflow.Close()

record, err := workflow.RunHostStep(ctx, ish.WorkflowCallbackStepRunRequest{
	StepName:       "fetch_record",
	StepKey:        "fetch-rec-123",
	Input:          map[string]any{"record_id": "rec-123"},
	Retries:        new(int64(2)),
	BackoffSeconds: new(0.5),
	BackoffFactor:  new(2.0),
}, ish.ExecutorFunc(func(_ context.Context, input any) (any, error) {
	m := input.(map[string]any)
	// Make this safe to repeat if it changes an external system.
	return map[string]any{"id": m["record_id"], "status": "ready"}, nil
}))
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var workflow = new DurableWorkflow(ish, "record_pipeline", new PersistenceCreateRequest
{
    Path = "./data/workflow.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
});
var record = workflow.RunHostStep(
    new WorkflowCallbackStepRunRequest
    {
        StepName = "fetch_record",
        StepKey = "fetch-rec-123",
        Input = new { record_id = "rec-123" },
        Retries = 2,
        BackoffSeconds = 0.5,
        BackoffFactor = 2.0,
    },
    // Make this safe to repeat if it changes an external system.
    input => new { id = input.GetProperty("record_id").GetString(), status = "ready" });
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
     var workflow = new DurableWorkflow(ish, "record_pipeline", PersistenceCreateRequest.builder()
         .path("./data/workflow.db")
         .mode(PersistenceCreateRequestMode.DISKSYNC)
         .build())) {
  var request = WorkflowCallbackStepRunRequest.builder()
      .stepName("fetch_record")
      .stepKey("fetch-rec-123")
      .input(Map.of("record_id", "rec-123"))
      .retries(2L)
      .backoffSeconds(0.5)
      .backoffFactor(2.0)
      .build();
  // Make this safe to repeat if it changes an external system.
  var record = workflow.runHostStep(request, input ->
      Map.of("id", input.path("record_id").asText(), "status", "ready"));
  System.out.println(record.output());
}
```

  </TabItem>
</Tabs>

## Choose a stable replay key

By default, a step is identified by its name, position, and input. Supply an
explicit step key when identity should remain stable as you reorder code.
Reusing a key with changed input is rejected rather than returning an old
result.

Every SDK takes the key on each host step (`step_key` in Python, `stepKey` in
TypeScript and Java, `StepKey` in Go and C#), and requires it. A step in a graph
run is identified by its name, position, and input.

## Use an existing step store

If your application already stores step records, supply a workflow persistence
adapter with three functions: read a step result, reserve a new step so only
one worker runs it, and save its result. Each SDK turns the adapter into a
persistence store:

| SDK | Adapter entry point |
| --- | --- |
| Python | `client.open_workflow_step_store(steps)` with a `WorkflowStepStore` (or `AsyncWorkflowStepStore`) |
| TypeScript | `client.openWorkflowStepStore(steps)` with a `WorkflowStepStore` (or `AsyncWorkflowStepStore`) |
| Rust | `CallbackStepStore` |
| Go | `client.OpenWorkflowStepStore(ctx, steps)` with an `ish.WorkflowStepStore` |
| C# | `ish.OpenWorkflowStepStore(steps)` with an `IWorkflowStepStore` |
| Java | `ish.openWorkflowStepStore(steps)` with an `IWorkflowStepStore` |

Use the returned store wherever you would use a regular persistence store. The
shared runtime decides whether to reuse, start, pause, or finish a step. The
supplied functions access your storage and must reserve each step without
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
