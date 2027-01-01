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
| Step input | The values given to a step | Keep them in JSON format; changing them under an existing key is rejected. Inputs are compared as JSON values, so the order of keys does not matter. |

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
from ish import Workflow


def load_record(arguments, cancellation):
    # This read is safe to repeat if the workflow retries it.
    return {"id": arguments["record_id"], "status": "ready"}


def must_not_run(arguments, cancellation):
    raise RuntimeError("Should not execute on replay")


workflow = Workflow("run-123", path="./data/workflow.db")
first = workflow.run_step("load_record", "load-rec-123", load_record, input={"record_id": "rec-123"})
# Same workflow ID, step key, and input: the saved result is returned.
replayed = workflow.run_step("load_record", "load-rec-123", must_not_run, input={"record_id": "rec-123"})
print(first.output, replayed.output)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Workflow } from "ish-harness";

// This read is safe to repeat if the workflow retries it.
const loadRecord = (args: Record<string, unknown>) => ({ id: args.record_id, status: "ready" });
const mustNotRun = () => {
  throw new Error("Should not execute on replay");
};

const workflow = new Workflow("run-123", { path: "./data/workflow.db" });
const options = { input: { record_id: "rec-123" } };
const first = workflow.runStep("load_record", "load-rec-123", loadRecord, options);
// Same workflow ID, step key, and input returns the stored output without re-running.
const replayed = workflow.runStep("load_record", "load-rec-123", mustNotRun, options);
console.log(first.output, replayed.output);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::WorkflowCallbackStepRunRequest;
use ish_harness::{Cancellation, Workflow, WorkflowOptions};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

// This read is safe to repeat if the workflow retries it.
fn load_record(args: Args, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({"id": args["record_id"], "status": "ready"}))
}

fn must_not_run(_: Args, _: Cancellation) -> Result<Value, Error> {
    unreachable!("Should not execute on replay")
}

fn main() -> Result<(), Error> {
    let workflow = Workflow::new("run-123", WorkflowOptions::new().path("./data/workflow.db"))?;
    let options = || WorkflowCallbackStepRunRequest::new().input(json!({"record_id": "rec-123"}));
    let first = workflow.run_step_with("load_record", "load-rec-123", load_record, options())?;
    // Same workflow ID, step key, and input returns the stored output without re-running.
    let replayed = workflow.run_step_with("load_record", "load-rec-123", must_not_run, options())?;
    println!("{:?} {:?}", first.output, replayed.output);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"errors"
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

// This read is safe to repeat if the workflow retries it.
func loadRecord(args map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"id": args["record_id"], "status": "ready"}, nil
}

func mustNotRun(map[string]any, *ish.Cancellation) (any, error) {
	return nil, errors.New("should not execute on replay")
}

func main() {
	workflow := must(ish.NewWorkflow("run-123", ish.WorkflowOptions{Path: "./data/workflow.db"}))
	options := types.WorkflowCallbackStepRunRequest{Input: map[string]any{"record_id": "rec-123"}}
	first := must(workflow.RunStepWith("load_record", "load-rec-123", loadRecord, options))
	// Same workflow ID, step key, and input returns the stored output without re-running.
	replayed := must(workflow.RunStepWith("load_record", "load-rec-123", mustNotRun, options))
	fmt.Println(first.Output, replayed.Output)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

// This read is safe to repeat if the workflow retries it.
static object LoadRecord(JsonObject args, Cancellation c) => new { id = (string?)args["record_id"], status = "ready" };
static object MustNotRun(JsonObject args, Cancellation c) => throw new InvalidOperationException("Should not execute on replay");

var workflow = new Workflow("run-123", path: "./data/workflow.db");
var first = workflow.RunStep("load_record", "load-rec-123", LoadRecord, input: new { record_id = "rec-123" });
// Same workflow ID, step key, and input returns the stored output without re-running.
var replayed = workflow.RunStep("load_record", "load-rec-123", MustNotRun, input: new { record_id = "rec-123" });
Console.WriteLine($"{first.Output} {replayed.Output}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

public final class Main {
    // This read is safe to repeat if the workflow retries it.
    static Object loadRecord(ObjectNode args, Cancellation c) {
        return Map.of("id", args.get("record_id").asText(), "status", "ready");
    }

    static Object mustNotRun(ObjectNode args, Cancellation c) {
        throw new IllegalStateException("Should not execute on replay");
    }

    public static void main(String[] argv) throws Exception {
        var workflow = new Workflow("run-123", new WorkflowOptions().withPath("./data/workflow.db"));
        var options = new WorkflowCallbackStepRunRequest().withInput(Map.of("record_id", "rec-123"));
        var first = workflow.runStep("load_record", "load-rec-123", (args, c) -> loadRecord(args, c), options);
        // Same workflow ID, step key, and input returns the stored output without re-running.
        var replayed = workflow.runStep("load_record", "load-rec-123", (args, c) -> mustNotRun(args, c), options);
        System.out.println(first.getOutput() + " " + replayed.getOutput());
    }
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

The helper is the `SideEffect` class in every SDK. Build it from a
`Persistence` value and call `execute` with the intent ID, the step ID, the tool
name, the capability tier, and the function that performs the action. Rust
derives the idempotency key for the intent. The optional `status_lookup`
function looks up the status of an action whose outcome is unknown, and the
`arguments` option holds the arguments of the action. The function receives them
as a JSON object, `{}` when there are none; any other value fails the call with
`tool arguments must be a JSON object`.

With `status_lookup`, the worker that is told to run the action holds it under a
lease of one minute that ish renews while the store is open. A worker that was
replaced cannot record its result. `SideEffect.execute` handles this itself; if
you call `Persistence.prepare_side_effect` and `finish_side_effect` yourself,
pass the `claim_token` that `prepare_side_effect` answers.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Persistence, SideEffect


def charge_api(arguments, cancellation):
    # Make the charge safe to repeat, for example with a request ID the payment service supports.
    return {"charge_id": "ch_42", "amount_cents": arguments["amount_cents"]}


def lookup_charge_status(arguments, cancellation):
    # Ask the payment service whether the charge exists; None means it does not.
    return None


persistence = Persistence(path="./ish_state.db")
result = SideEffect(persistence).execute("intent-charge-1", "charge_customer", "stripe_charge", "status_lookup",
                                         charge_api, status_lookup=lookup_charge_status,
                                         arguments={"amount_cents": 2500})
print(result)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Persistence, SideEffect } from "ish-harness";

// Make the charge safe to repeat, for example with a request ID the payment service supports.
const chargeApi = (args: Record<string, unknown>) => ({ charge_id: "ch_42", amount_cents: args.amount_cents });
// Ask the payment service whether the charge exists; null means it does not.
const lookupChargeStatus = () => null;

const persistence = new Persistence({ path: "./ish_state.db" });
const result = new SideEffect(persistence).execute("intent-charge-1", "charge_customer", "stripe_charge", "status_lookup",
  chargeApi, { status_lookup: lookupChargeStatus, arguments: { amount_cents: 2500 } });
console.log(result);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{SideEffectCapabilityTier, TransactionalSideEffectRunRequest};
use ish_harness::{Cancellation, Persistence, SideEffect, PersistenceOptions};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

// Make the charge safe to repeat, for example with a request ID the payment service supports.
fn charge_api(args: Args, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({"charge_id": "ch_42", "amount_cents": args["amount_cents"]}))
}

// Ask the payment service whether the charge exists; null means it does not.
fn lookup_charge_status(_: Args, _: Cancellation) -> Result<Value, Error> {
    Ok(Value::Null)
}

fn main() -> Result<(), Error> {
    let persistence = Persistence::new(PersistenceOptions::new().path("./ish_state.db"))?;
    let result = SideEffect::new(&persistence).execute_with("intent-charge-1", "charge_customer", "stripe_charge",
        SideEffectCapabilityTier::STATUS_LOOKUP, charge_api,
        TransactionalSideEffectRunRequest::new()
            .status_lookup(lookup_charge_status)
            .arguments(json!({"amount_cents": 2500})))?;
    println!("{:?}", result);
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

// Make the charge safe to repeat, for example with a request ID the payment service supports.
func chargeAPI(args map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"charge_id": "ch_42", "amount_cents": args["amount_cents"]}, nil
}

// Ask the payment service whether the charge exists; nil means it does not.
func lookupChargeStatus(map[string]any, *ish.Cancellation) (any, error) {
	return nil, nil
}

func main() {
	persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./ish_state.db"}))
	effect := &ish.SideEffect{Persistence: persistence}
	result := must(effect.ExecuteWith("intent-charge-1", "charge_customer", "stripe_charge", "status_lookup", chargeAPI,
		types.TransactionalSideEffectRunRequest{
			StatusLookup: lookupChargeStatus,
			Arguments:    map[string]any{"amount_cents": 2500},
		}))
	fmt.Println(result)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

// Make the charge safe to repeat, for example with a request ID the payment service supports.
static object ChargeApi(JsonObject args, Cancellation c) => new { charge_id = "ch_42", amount_cents = (int)args["amount_cents"]! };
// Ask the payment service whether the charge exists; null means it does not.
static object LookupChargeStatus(JsonObject args, Cancellation c) => null!;

var persistence = new Persistence(path: "./ish_state.db");
var result = new SideEffect(persistence).Execute("intent-charge-1", "charge_customer", "stripe_charge", "status_lookup",
    ChargeApi, statusLookup: LookupChargeStatus, arguments: new { amount_cents = 2500 });
Console.WriteLine(result);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

public final class Main {
    // Make the charge safe to repeat, for example with a request ID the payment service supports.
    static Object chargeApi(ObjectNode args, Cancellation c) {
        return Map.of("charge_id", "ch_42", "amount_cents", args.get("amount_cents").asInt());
    }

    // Ask the payment service whether the charge exists; null means it does not.
    static Object lookupChargeStatus(ObjectNode args, Cancellation c) {
        return null;
    }

    public static void main(String[] argv) throws Exception {
        var persistence = new Persistence(new PersistenceOptions().withPath("./ish_state.db"));
        var result = new SideEffect(persistence).execute("intent-charge-1", "charge_customer", "stripe_charge",
            SideEffectCapabilityTier.STATUS_LOOKUP, (args, c) -> chargeApi(args, c),
            new TransactionalSideEffectRunRequest()
                .withStatusLookup((args, c) -> lookupChargeStatus(args, c))
                .withArguments(Map.of("amount_cents", 2500)));
        System.out.println(result);
    }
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
