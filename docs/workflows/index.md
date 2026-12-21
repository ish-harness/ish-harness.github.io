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

Every SDK uses the same class, `Workflow`. Build it from the workflow ID and
the persistence settings that say where progress is saved (`path`, `mode`, and
the other `Persistence` members); the workflow opens that store on its first
call.

The example below runs one durable step and saves its result in SQLite. A step
function is a plain function, like a tool: it receives the step input and a
cancellation token and returns a JSON value.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Workflow


def fetch_record(arguments, cancellation):
    return {"id": arguments["id"], "status": "ready"}


# Reuse this workflow ID when resuming this same business job.
workflow = Workflow("run-123", path="./data/workflow.db")
result = workflow.run_step("fetch_record", "fetch-rec-123", fetch_record, input={"id": "rec-123"})
print(result.output)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Workflow } from "ish-harness";

const fetchRecord = (args: Record<string, unknown>) => ({ id: args.id, status: "ready" });

// Reuse this workflow ID when resuming this same business job.
const workflow = new Workflow("run-123", { path: "./data/workflow.db" });
const result = workflow.runStep("fetch_record", "fetch-rec-123", fetchRecord, { input: { id: "rec-123" } });
console.log(result.output);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::WorkflowCallbackStepRunRequest;
use ish_harness::{Cancellation, Workflow, WorkflowOptions};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

fn fetch_record(args: Args, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({"id": args["id"], "status": "ready"}))
}

fn main() -> Result<(), Error> {
    // Reuse this workflow ID when resuming this same business job.
    let workflow = Workflow::new("run-123", WorkflowOptions::new().path("./data/workflow.db"))?;
    let result = workflow.run_step_with("fetch_record", "fetch-rec-123", fetch_record,
        WorkflowCallbackStepRunRequest::new().input(json!({"id": "rec-123"})))?;
    println!("{:?}", result.output);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func fetchRecord(args map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"id": args["id"], "status": "ready"}, nil
}

func main() {
	// Reuse this workflow ID when resuming this same business job.
	workflow := must(ish.NewWorkflow("run-123", ish.WorkflowOptions{Path: "./data/workflow.db"}))
	result := must(workflow.RunStepWith("fetch_record", "fetch-rec-123", fetchRecord,
		types.WorkflowCallbackStepRunRequest{Input: map[string]any{"id": "rec-123"}}))
	fmt.Println(result.Output)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object FetchRecord(JsonObject args, Cancellation c) => new { id = (string?)args["id"], status = "ready" };

// Reuse this workflow ID when resuming this same business job.
var workflow = new Workflow("run-123", path: "./data/workflow.db");
var result = workflow.RunStep("fetch_record", "fetch-rec-123", FetchRecord, input: new { id = "rec-123" });
Console.WriteLine(result.Output);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

public final class Main {
    static Object fetchRecord(ObjectNode args, Cancellation c) {
        return Map.of("id", args.get("id").asText(), "status", "ready");
    }

    public static void main(String[] argv) throws Exception {
        // Reuse this workflow ID when resuming this same business job.
        var workflow = new Workflow("run-123", new WorkflowOptions().withPath("./data/workflow.db"));
        var result = workflow.runStep("fetch_record", "fetch-rec-123", (args, c) -> fetchRecord(args, c),
            new WorkflowCallbackStepRunRequest().withInput(Map.of("id", "rec-123")));
        System.out.println(result.getOutput());
    }
}
```

  </TabItem>
</Tabs>

Use an [agent run](../primitives/agents) (`agent.run`) when a model should choose the next tool
from the conversation and results. Use a workflow when your code should choose
the next step. A workflow step may run an agent when a stage needs model
reasoning.

## What happens when a workflow runs

```mermaid
flowchart TB
    Define["Declare steps and routes"] --> Check{"Is the step already complete?"}
    Check -->|"Yes"| Replay["Reuse its saved result"]
    Check -->|"No"| Execute["Run the step function"]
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
| A sequence of external changes that needs cleanup on failure | Compensation steps | [Fan-out, conditionals, and loops](./control-flow) |

Retries may run a step function more than once. Saving workflow progress cannot
make a separate service's action happen only once. Use an operation that safely
accepts repeated requests, or send the same idempotency key on every retry.

In every SDK, `Workflow` owns the workflow ID and its persistence store. Run one
saved step with `run_step` (`runStep` in TypeScript and Java, `RunStep` in Go and
C#), passing the step name, a stable step key and the function; or describe a
whole graph with `Graph` and run it with `run_graph`. Both use the same Rust
workflow and persistence engine. Required values are positional, optional ones
(`input`, `retries`, `requires_approval`, a `cancellation`, and so on) are named
options, and each call returns its result directly.

A function in the `workflows` member of an `Agent` is different: it is a `Tool`
that the agent can call. It does not create a durable workflow.

## Guides

- [Define steps](./steps) — choose step names, configure retries, and request approval before a step runs.
- [Durable replay](./durable-replay) — how completed work is reused after restart and how to handle an uncertain external action.
