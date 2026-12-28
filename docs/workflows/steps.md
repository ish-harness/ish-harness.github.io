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

A step's function receives a JSON object in every SDK: the `input` you give, or `{}` when you give none. Any other
input, such as a list, a text or a number, fails the call with `tool arguments must be a JSON object`, and the function is
not called.

The example below configures retries with exponential backoff.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Workflow


def fetch_record(arguments, cancellation):
    # Make this safe to repeat if it changes an external system.
    return {"id": arguments["record_id"], "status": "ready"}


workflow = Workflow("record_pipeline", path="./data/workflow.db")
record = workflow.run_step("fetch_record", "fetch-rec-123", fetch_record, input={"record_id": "rec-123"},
                           retries=2, backoff_seconds=0.5, backoff_factor=2.0)
print(record.output)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Workflow } from "ish-harness";

// Make this safe to repeat if it changes an external system.
const fetchRecord = (args: Record<string, unknown>) => ({ id: args.record_id, status: "ready" });

const workflow = new Workflow("record_pipeline", { path: "./data/workflow.db" });
const record = workflow.runStep("fetch_record", "fetch-rec-123", fetchRecord, {
  input: { record_id: "rec-123" },
  retries: 2,
  backoff_seconds: 0.5,
  backoff_factor: 2.0,
});
console.log(record.output);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::WorkflowCallbackStepRunRequest;
use ish_harness::{Cancellation, Workflow, WorkflowOptions};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

// Make this safe to repeat if it changes an external system.
fn fetch_record(args: Args, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({"id": args["record_id"], "status": "ready"}))
}

fn main() -> Result<(), Error> {
    let workflow = Workflow::new("record_pipeline", WorkflowOptions::new().path("./data/workflow.db"))?;
    let record = workflow.run_step_with("fetch_record", "fetch-rec-123", fetch_record,
        WorkflowCallbackStepRunRequest::new()
            .input(json!({"record_id": "rec-123"}))
            .retries(2)
            .backoff_seconds(0.5)
            .backoff_factor(2.0))?;
    println!("{:?}", record.output);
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

// Make this safe to repeat if it changes an external system.
func fetchRecord(args map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"id": args["record_id"], "status": "ready"}, nil
}

func main() {
	workflow := must(ish.NewWorkflow("record_pipeline", ish.WorkflowOptions{Path: "./data/workflow.db"}))
	record := must(workflow.RunStepWith("fetch_record", "fetch-rec-123", fetchRecord, types.WorkflowCallbackStepRunRequest{
		Input:          map[string]any{"record_id": "rec-123"},
		Retries:        2,
		BackoffSeconds: new(0.5),
		BackoffFactor:  new(2.0),
	}))
	fmt.Println(record.Output)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

// Make this safe to repeat if it changes an external system.
static object FetchRecord(JsonObject args, Cancellation c) => new { id = (string?)args["record_id"], status = "ready" };

var workflow = new Workflow("record_pipeline", path: "./data/workflow.db");
var record = workflow.RunStep("fetch_record", "fetch-rec-123", FetchRecord, input: new { record_id = "rec-123" },
    retries: 2, backoffSeconds: 0.5, backoffFactor: 2.0);
Console.WriteLine(record.Output);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

public final class Main {
    // Make this safe to repeat if it changes an external system.
    static Object fetchRecord(ObjectNode args, Cancellation c) {
        return Map.of("id", args.get("record_id").asText(), "status", "ready");
    }

    public static void main(String[] argv) throws Exception {
        var workflow = new Workflow("record_pipeline", new WorkflowOptions().withPath("./data/workflow.db"));
        var record = workflow.runStep("fetch_record", "fetch-rec-123", (args, c) -> fetchRecord(args, c),
            new WorkflowCallbackStepRunRequest()
                .withInput(Map.of("record_id", "rec-123"))
                .withRetries(2)
                .withBackoffSeconds(0.5)
                .withBackoffFactor(2.0));
        System.out.println(record.getOutput());
    }
}
```

  </TabItem>
</Tabs>

## Pause a step for approval

Set the `requires_approval` option on a step to stop before its function runs.
The call returns the status `pending_approval` and a snapshot ID. After a person
approves that snapshot with `approve(snapshot_id)` (or declines it with
`reject(snapshot_id)`, optionally with `feedback`), run the same step again: the function runs once and its result is saved. The pause is stored with
the workflow, so it survives a restart.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Workflow


def issue_refund(arguments, cancellation):
    return {"order": arguments["order"], "refunded": True}


workflow = Workflow("refund-42", path="./data/refunds.db")
options = {"input": {"order": 42}, "requires_approval": True}

pending = workflow.run_step("issue_refund", "refund-order-42", issue_refund, **options)
print(pending.status)  # pending_approval
assert pending.snapshot_id is not None

# A person reviews the snapshot, then approves it.
workflow.approve(pending.snapshot_id)
done = workflow.run_step("issue_refund", "refund-order-42", issue_refund, **options)
print(done.status, done.output)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Workflow } from "ish-harness";

const issueRefund = (args: Record<string, unknown>) => ({ order: args.order, refunded: true });

const workflow = new Workflow("refund-42", { path: "./data/refunds.db" });
const options = { input: { order: 42 }, requires_approval: true };

const pending = workflow.runStep("issue_refund", "refund-order-42", issueRefund, options);
console.log(pending.status); // pending_approval

// A person reviews the snapshot, then approves it.
workflow.approve(pending.snapshot_id!);
const done = workflow.runStep("issue_refund", "refund-order-42", issueRefund, options);
console.log(done.status, done.output);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::WorkflowCallbackStepRunRequest;
use ish_harness::{Cancellation, Workflow, WorkflowOptions};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

fn issue_refund(args: Args, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({"order": args["order"], "refunded": true}))
}

fn main() -> Result<(), Error> {
    let workflow = Workflow::new("refund-42", WorkflowOptions::new().path("./data/refunds.db"))?;
    let options = || WorkflowCallbackStepRunRequest::new().input(json!({"order": 42})).requires_approval(true);

    let pending = workflow.run_step_with("issue_refund", "refund-order-42", issue_refund, options())?;
    println!("{:?}", pending.status); // pending_approval

    // A person reviews the snapshot, then approves it.
    workflow.approve(pending.snapshot_id.unwrap_or_default())?;
    let done = workflow.run_step_with("issue_refund", "refund-order-42", issue_refund, options())?;
    println!("{:?} {:?}", done.status, done.output);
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

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func issueRefund(args map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"order": args["order"], "refunded": true}, nil
}

func main() {
	workflow := must(ish.NewWorkflow("refund-42", ish.WorkflowOptions{Path: "./data/refunds.db"}))
	options := types.WorkflowCallbackStepRunRequest{Input: map[string]any{"order": 42}, RequiresApproval: true}

	pending := must(workflow.RunStepWith("issue_refund", "refund-order-42", issueRefund, options))
	fmt.Println(pending.Status) // pending_approval

	// A person reviews the snapshot, then approves it.
	check(workflow.Approve(*pending.SnapshotID))
	done := must(workflow.RunStepWith("issue_refund", "refund-order-42", issueRefund, options))
	fmt.Println(done.Status, done.Output)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object IssueRefund(JsonObject args, Cancellation c) => new { order = (int)args["order"]!, refunded = true };

var workflow = new Workflow("refund-42", path: "./data/refunds.db");

var pending = workflow.RunStep("issue_refund", "refund-order-42", IssueRefund, input: new { order = 42 }, requiresApproval: true);
Console.WriteLine(pending.Status); // pending_approval

// A person reviews the snapshot, then approves it.
workflow.Approve(pending.SnapshotId!);
var done = workflow.RunStep("issue_refund", "refund-order-42", IssueRefund, input: new { order = 42 }, requiresApproval: true);
Console.WriteLine($"{done.Status} {done.Output}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

public final class Main {
    static Object issueRefund(ObjectNode args, Cancellation c) {
        return Map.of("order", args.get("order").asInt(), "refunded", true);
    }

    public static void main(String[] argv) throws Exception {
        var workflow = new Workflow("refund-42", new WorkflowOptions().withPath("./data/refunds.db"));
        var options = new WorkflowCallbackStepRunRequest().withInput(Map.of("order", 42)).withRequiresApproval(true);

        var pending = workflow.runStep("issue_refund", "refund-order-42", (args, c) -> issueRefund(args, c), options);
        System.out.println(pending.getStatus()); // pending_approval

        // A person reviews the snapshot, then approves it.
        workflow.approve(pending.getSnapshotId());
        var done = workflow.runStep("issue_refund", "refund-order-42", (args, c) -> issueRefund(args, c), options);
        System.out.println(done.getStatus() + " " + done.getOutput());
    }
}
```

  </TabItem>
</Tabs>

## Choose a stable replay key

A step run with `run_step` is identified by an explicit step key, so its identity stays stable
as you reorder code. Reusing a key with changed input is rejected rather than
returning an old result.

Every SDK takes the key as the second positional argument of `run_step`, after
the step name, so a step cannot run without one. `step_key(step_name)` derives
a key from the step name and its optional `position` and `input`. A step in a
graph run is identified by its name, position, and input.

## Use an existing step store

If your application already stores step records, supply a workflow persistence
adapter that answers three requests: read a step result, reserve a new step so only
one worker runs it, and save its result. Open the adapter with
`Persistence.connect`, passing your storage function and the `workflow_adapter`
option. Rust sends the function a request whose `method` is `get_step_result`,
`claim_workflow_step`, or `save_step_result`. The shared runtime decides whether
to reuse, start, pause, or finish a step. Your storage function accesses your
storage and must reserve each step without allowing two workers to start it at
once.

This three-request adapter supports durable steps. To persist traces, session
messages, agent checkpoints, and declarative workflow control flow, use the full
[storage connector](../persistence/enterprise-sql) contract or SQLite WAL.

## Handle retries

Retries are useful for temporary failures, but a function that changes an external system must be safe to repeat. Use a request ID supported by that service or check its status before retrying payments, deployments, and similar actions.

| Situation | Recommended approach |
| --- | --- |
| Temporary network or service failure | Configure bounded retries and backoff |
| Repeatable external request | Reuse a provider-supported idempotency key |
| External result is unknown after a crash | Check provider status before retrying |
| Step needs a person to decide | Pause for approval and resume later |

See [Durable Replay](./durable-replay) for recovery behavior and the [API reference](../api-reference/primitives) for step options.
