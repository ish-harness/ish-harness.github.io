---
id: index
title: Durable Workflows
description: "Use durable workflows for known sequences of work that must survive interruption and resume safely."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Durable workflows

Use a durable workflow when your application knows the steps that should run
and needs to recover their progress after interruption. One workflow can hold a
single step, a sequence, parallel branches, joins, bounded `map` work,
conditional routes, loops, approval gates, and compensation.

Every SDK uses the same class, `DurableWorkflow`. You create it from an open
`IshClient` and a `PersistenceCreateRequest` that says where progress is saved.
The workflow ID is a `DurableWorkflowOptions` value (or a `workflow_id` member
on each request).

The example below runs one durable host step and saves its result in SQLite.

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
    return {"id": arguments["id"], "status": "ready"}


# Reuse this workflow ID when resuming this same business job.
workflow = DurableWorkflow.create(
    client,
    PersistenceCreateRequest(path="./data/workflow.db"),
    DurableWorkflowOptions(workflow_id="run-123"),
)
try:
    result = workflow.run_host_step(
        WorkflowCallbackStepRunRequest(step_name="fetch_record", step_key="fetch-rec-123", input={"id": "rec-123"}),
        ToolHandler.blocking(fetch_record),
    )
    print(result.output)
finally:
    workflow.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, ToolHandler } from "ish-harness";

// Reuse this workflow ID when resuming this same business job.
const workflow = DurableWorkflow.create(
  client,
  { path: "./data/workflow.db" },
  { workflow_id: "run-123" },
);
try {
  const result = await workflow.runHostStepAsync(
    { step_name: "fetch_record", step_key: "fetch-rec-123", input: { id: "rec-123" } },
    ToolHandler.asynchronous(async (_name, args) => ({ id: (args as { id: string }).id, status: "ready" })),
  );
  console.log(result.output);
} finally {
  workflow.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{DurableWorkflow, DurableWorkflowOptions, PersistenceCreateRequest, ToolHandler, WorkflowCallbackStepRunRequest};

// Reuse this workflow ID when resuming this same business job.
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
let result = workflow.run_host_step(
    WorkflowCallbackStepRunRequest {
        step_name: Some("fetch_record".into()),
        step_key: Some("fetch-rec-123".into()),
        input: Some(serde_json::json!({ "id": "rec-123" })),
        ..Default::default()
    },
    ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(serde_json::json!({ "id": arguments["id"], "status": "ready" }))
    }),
    None,
)?;
println!("{:?}", result.output);
workflow.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
// Reuse this workflow ID when resuming this same business job.
workflow, err := ish.DurableWorkflow{}.Create(client, ish.PersistenceCreateRequest{
	Path: new("./data/workflow.db"),
}, ish.DurableWorkflowOptions{WorkflowId: new("run-123")})
if err != nil {
	panic(err)
}
defer workflow.Close()

fetchRecord := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
	args := arguments.(map[string]any)
	return map[string]any{"id": args["id"], "status": "ready"}, nil
})
result, err := workflow.RunHostStep(ish.WorkflowCallbackStepRunRequest{
	StepName: new("fetch_record"),
	StepKey:  new("fetch-rec-123"),
	Input:    map[string]any{"id": "rec-123"},
}, fetchRecord, nil)
if err != nil {
	panic(err)
}
fmt.Println(result.Output)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

// Reuse this workflow ID when resuming this same business job.
using var workflow = DurableWorkflow.Create(
    client,
    new PersistenceCreateRequest { Path = "./data/workflow.db" },
    new DurableWorkflowOptions { WorkflowId = "run-123" });
var result = workflow.RunHostStep(
    new WorkflowCallbackStepRunRequest
    {
        StepName = "fetch_record",
        StepKey = "fetch-rec-123",
        Input = JsonSerializer.SerializeToElement(new { id = "rec-123" }),
    },
    ToolHandler.Blocking((name, arguments, cancel) =>
        JsonSerializer.SerializeToElement(new { id = arguments.GetProperty("id").GetString(), status = "ready" })));
Console.WriteLine(result.Output);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.util.Map;

var mapper = new ObjectMapper();
// Reuse this workflow ID when resuming this same business job.
try (var workflow = DurableWorkflow.create(
    client,
    new PersistenceCreateRequest().withPath("./data/workflow.db"),
    new DurableWorkflowOptions().withWorkflowId("run-123"))) {
  var result = workflow.runHostStep(
      new WorkflowCallbackStepRunRequest()
          .withStepName("fetch_record")
          .withStepKey("fetch-rec-123")
          .withInput(mapper.valueToTree(Map.of("id", "rec-123"))),
      ToolHandler.blocking((name, arguments, cancel) ->
          mapper.valueToTree(Map.of("id", arguments.get("id").asText(), "status", "ready"))),
      null);
  System.out.println(result.getOutput());
}
```

  </TabItem>
</Tabs>

Use an [agent run](../primitives/agents) (`agent_run`) when a model should choose the next tool
from the conversation and results. Use a workflow when your code should choose
the next step. A workflow step may run an agent when a stage needs model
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

The workflow definition owns routing; step functions do the work. ISH evaluates
the declared routes, limits parallel work, and records each step result. A
completed step can be replayed from the same persistence store
without running its function again. If a process stops during an external
request, check whether the request succeeded before retrying it.

## Choose workflow identity

Treat `workflow_id` as the saved identity of one business job. Supply the same
ID when retrying or resuming that job after a process restart; generate a new ID
for a genuinely new job. Give steps that change an external system a stable
request ID tied to the business operation, such as `charge-order-1842`. If the
external service supports idempotency keys (request IDs that make repeated
submissions safe), pass the same key on every retry. A random workflow ID on
each retry creates a new run and cannot reuse the prior run's completed steps.

The persistence store must survive the process restart for replay to work. A
completed step is reused when its workflow identity, step key, and input match.
If the process stops after an external service accepts a request but before the
step result is saved, it may not be clear whether the request succeeded. Check
the service's status or retry using the same request ID if that service
supports one. ISH records workflow progress in its database, but cannot include
an unrelated service's work in that database update.

## Choose a workflow shape

| If your process is… | Use… | Guide |
| --- | --- | --- |
| A completed operation whose saved result should be reused after restart | A durable step | [Workflow steps](./steps) |
| A sequence with cached results and retries | Multiple durable steps | [Workflow steps](./steps) and [replay](./durable-replay) |
| A set of known branches that can run concurrently | Fan-out and a join | [Fan-out, conditionals, and loops](./control-flow) |
| A process that must pause for review | An approval gate | [Approval snapshots](../persistence/state-snapshots) |
| A sequence of external changes that needs cleanup on failure | Compensation handlers | [Fan-out, conditionals, and loops](./control-flow) |

Retries may run a step function more than once. Saving workflow progress cannot
make a separate service's action happen only once. Use an operation that safely
accepts repeated requests, or send the same idempotency key on every retry.

In every SDK, `DurableWorkflow` owns the workflow ID and its persistence store.
Run one saved host step with `run_host_step` (`runHostStep` in TypeScript and
Java, `RunHostStep` in Go and C#), or describe a whole graph as a
`WorkflowGraph` and run it with `run_graph`. Each has an async form
(`run_host_step_async`, `runHostStepAsync`, `RunHostStepAsync`, and so on). All use the same Rust
workflow and persistence engine, with one typed request and one typed response
per call.

A `HostWorkflow` that you register in `AgentHandlers` is different: it wraps a
function as a tool-like primitive that an agent can call. It does not create a
durable workflow.

## Guides

- [Define steps](./steps) — choose step names, configure retries, and request approval before a step runs.
- [Durable replay](./durable-replay) — how completed work is reused after restart and how to handle an uncertain external action.
