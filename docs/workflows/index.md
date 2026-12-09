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

The entry point differs by language:

| Language | Entry point |
| --- | --- |
| Python, TypeScript | `DurableWorkflow` |
| Rust | `Workflow` |
| Go, C#, Java | `WorkflowGraphBuilder` with the workflow graph-run operation, and the workflow step operation for single host steps |

The example below runs one durable host step and saves its result in SQLite.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio

from ish import DurableWorkflow, SQLiteLogger, step


@step
async def fetch_record(state: dict) -> dict[str, str]:
    return {"id": state["record_id"], "status": "ready"}


async def main() -> None:
    logger = SQLiteLogger(db_path="./data/workflow.db")
    await logger.initialize()
    try:
        # Reuse this ID when resuming this same business job.
        workflow = DurableWorkflow([fetch_record], persistence=logger, workflow_id="run-123")
        result = await workflow.run({"record_id": "rec-123"})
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
// Reuse this workflow ID when resuming this same business job.
const wf = new DurableWorkflow(client, "run-123", "./data/workflow.db");

const result = await wf.runHostStep(
  "fetch_record",
  { id: "rec-123" },
  async (input) => {
    const data = input as { id: string };
    return { id: data.id, status: "ready" };
  },
  { stepKey: "fetch-rec-123" },
);
console.log(result.output);

wf.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

The Rust API uses typed workflow methods. See the [workflow API reference](../api-reference/primitives) for its names and signatures.

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	store, err := ish.NewPersistenceStore(client, ish.PersistenceCreateRequest{
		Path: new("./data/workflow.db"),
		Mode: new(ish.PersistenceCreateRequestModeDiskSync),
	})
	if err != nil {
		panic(err)
	}
	defer store.Close()

	// Reuse this workflow ID when resuming this same business job.
	out, err := client.WorkflowCallbackStepRunHandler(context.Background(), ish.WorkflowCallbackStepRunRequest{
		Handle:     store.Handle,
		WorkflowId: "run-123",
		StepName:   "fetch_record",
		StepKey:    "fetch-rec-123",
		Input:      map[string]any{"id": "rec-123"},
	}, func(_ context.Context, input any) (any, error) {
		m := input.(map[string]any)
		return map[string]any{"id": m["id"], "status": "ready"}, nil
	})
	if err != nil {
		panic(err)
	}
	fmt.Println(out.Output)
}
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

// Reuse this workflow ID when resuming this same business job.
var result = ish.WorkflowCallbackStepRunHandler(
    new WorkflowCallbackStepRunRequest
    {
        Handle = store.Handle,
        WorkflowId = "run-123",
        StepName = "fetch_record",
        StepKey = "fetch-rec-123",
        Input = new { id = "rec-123" },
    },
    input => new { id = input.GetProperty("id").GetString(), status = "ready" });
Console.WriteLine(JsonSerializer.Serialize(result.Output));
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
  // Reuse this workflow ID when resuming this same business job.
  var request = WorkflowCallbackStepRunRequest.builder()
      .handle(store.handle())
      .workflowId("run-123")
      .stepName("fetch_record")
      .stepKey("fetch-rec-123")
      .input(Map.of("id", "rec-123"))
      .build();
  var result = ish.ops().workflowCallbackStepRunHandler(request, input ->
      Map.of("id", input.path("id").asText(), "status", "ready"));
  System.out.println(result.output());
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

Python passes a list of `@step` functions to `DurableWorkflow`, or builds a
graph with `add_step` and `add_edge`. TypeScript's `DurableWorkflow` adds
`runHostStep` and `runStep` for single steps. Go, C#, and Java call
`WorkflowCallbackStepRunHandler` (Java: `workflowCallbackStepRunHandler`) for a
host step and run graphs from `WorkflowGraphBuilder`. All use the same Rust
workflow and persistence engine.

Python's `@workflow` decorator and `Workflow` class are different: they wrap a
function as a tool-like primitive that an agent can call. They do not create a
durable workflow.

## Guides

- [Define steps](./steps) — choose step names, configure retries, and request approval before a step runs.
- [Durable replay](./durable-replay) — how completed work is reused after restart and how to handle an uncertain external action.
