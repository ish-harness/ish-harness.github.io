---
id: primitives
title: Primitives and Tool Definitions
description: "Reference for ISH tools, subagents, durable workflow steps, and the generated API names in each SDK."
slug: /api-reference/primitives
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Workflow Primitives

Tools, subagents, and durable workflow steps are shared runtime concepts. Every
SDK is generated from one description of the Rust core, so they use the same
classes and members with language-cased names. Each one takes a plain function
that receives `(arguments, cancellation)`; there is no wrapper type around it.

| Language | Tools | Subagents | Durable steps |
| --- | --- | --- | --- |
| Python | `Tool(name, description, parameters, fn)`, `AsyncTool(...)` | `Subagent(name, description, fn)`, `AsyncSubagent(...)` | `Workflow(workflow_id).run_step(step_name, step_key, fn, ...)` / `run_step_async` |
| TypeScript | `new Tool(name, description, parameters, fn)`, `new AsyncTool(...)` | `new Subagent(name, description, fn)`, `new AsyncSubagent(...)` | `new Workflow(workflowId).runStep(...)` / `runStepAsync` |
| Rust | `Tool::new(name, description, parameters, f)`, `AsyncTool::new(...)` (returns a `Tool`) | `Subagent::new(name, description, f)`, `AsyncSubagent::new(...)` | `Workflow::new(workflow_id, WorkflowOptions::new())?.run_step(...)` / `run_step_with` |
| Go | `ish.Tool{Name, Description, Parameters, Function}`, with `IsAsync: true` for an asynchronous function | `ish.Subagent{Name, Description, Function}`, with `IsAsync: true` | `must(ish.NewWorkflow(id, ish.WorkflowOptions{})).RunStep(...)` / `RunStepWith` |
| C# | `new Tool(name, description, parameters, fn)`, `new AsyncTool(...)` | `new Subagent(name, description, fn)`, `new AsyncSubagent(...)` | `new Workflow(workflowId).RunStep(...)` / `RunStepAsync` |
| Java | `new Tool(name, description, parameters, fn)`, `new AsyncTool(...)` | `new Subagent(name, description, fn)`, `new AsyncSubagent(...)` | `new Workflow(workflowId, new WorkflowOptions()).runStep(...)` / `runStepAsync` |

`Tool` and `Subagent` take a blocking function; `AsyncTool` and
`AsyncSubagent` take an asynchronous one. In Go, which has no async functions,
both are the same struct with `IsAsync: true`. Every SDK reads the kind from
`is_async` (`IsAsync` in Go). Blocking calls need blocking functions: a
blocking call that reaches an asynchronous function fails with Rust's
`async_handler_in_sync_call` error, so use the asynchronous form of the call.

## Tool definitions

This tool requires human approval before it runs. The tool's options carry the
safety and scheduling metadata; the function is the code that runs once the
call is approved:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Tool


def update_account(arguments, cancellation):
    return {"account_id": arguments["account_id"], "status": arguments["status"]}


update_account_tool = Tool(
    "update_account",
    "Update an account status after approval.",
    "account_id: string, status: string",
    update_account,
    requires_approval=True,
    read_only=False,
)
print(update_account_tool.name, update_account_tool.requires_approval)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Tool } from "ish-harness";

const updateAccount = (args: Record<string, unknown>) => ({ account_id: args.account_id, status: args.status });

const updateAccountTool = new Tool(
  "update_account",
  "Update an account status after approval.",
  "account_id: string, status: string",
  updateAccount,
  { requires_approval: true, read_only: false },
);
console.log(updateAccountTool.name, updateAccountTool.requires_approval);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Cancellation, Tool};
use serde_json::{json, Map, Value};

fn update_account(args: Map<String, Value>, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({ "account_id": args["account_id"], "status": args["status"] }))
}

fn main() {
    let update_account_tool = Tool::new(
        "update_account",
        "Update an account status after approval.",
        "account_id: string, status: string",
        update_account,
    )
    .requires_approval(true)
    .read_only(false);
    println!("{:?} {:?}", update_account_tool.name, update_account_tool.requires_approval);
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func updateAccount(args map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"account_id": args["account_id"], "status": args["status"]}, nil
}

func main() {
	updateAccountTool := ish.Tool{
		Name:             "update_account",
		Description:      "Update an account status after approval.",
		Parameters:       "account_id: string, status: string",
		Function:              updateAccount,
		RequiresApproval: true,
		ReadOnly:         new(false),
	}
	fmt.Println(updateAccountTool.Name, updateAccountTool.RequiresApproval)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object UpdateAccount(JsonObject args, Cancellation c) =>
    new { account_id = (string?)args["account_id"], status = (string?)args["status"] };

var updateAccountTool = new Tool(
    "update_account",
    "Update an account status after approval.",
    "account_id: string, status: string",
    UpdateAccount,
    requiresApproval: true,
    readOnly: false);
Console.WriteLine($"{updateAccountTool.Name} {updateAccountTool.RequiresApproval}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Tool;
import java.util.Map;

var updateAccountTool = new Tool(
        "update_account",
        "Update an account status after approval.",
        "account_id: string, status: string",
        (args, cancellation) -> Map.of(
            "account_id", args.get("account_id").asText(),
            "status", args.get("status").asText()))
    .withRequiresApproval(true)
    .withReadOnly(false);
System.out.println(updateAccountTool.getName() + " " + updateAccountTool.getRequiresApproval());
```

  </TabItem>
</Tabs>

### Parameters and options

`parameters` is a short form that Rust expands into JSON Schema:
`"name: type"` entries separated by commas, where the type is `string`,
`integer`, `number`, `boolean`, `array`, or `object`, and a trailing `?` makes
the parameter optional. A full JSON Schema goes in the `schema` member instead.
See [Tools](../primitives/tools#describe-the-parameters).

Every language carries the same safety and scheduling options on the tool:
`requires_approval`, `read_only`, `return_direct`, `secret_inputs`,
`unfoldable`, `mutates`, and `parallel_safe`. `Subagent` and `AsyncSubagent`
take `return_direct` and `requires_approval` the same way.

## Durable workflow steps

`Workflow(workflow_id)` runs named steps durably; the optional `path` option
names its SQLite database. `run_step(step_name, step_key, function)` runs one
step with the plain function, and accepts `input`, `retries`,
`backoff_seconds`, and `backoff_factor` as options, evaluated by the shared
Rust retry policy. A retried function may run more than once, so keep external
side effects idempotent.

Each example runs the `validate_record` step of the `record_check` workflow
with two retries:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Workflow


def validate_record(arguments, cancellation):
    return {"record_id": arguments["record_id"], "status": "valid"}


workflow = Workflow("record_check", path="record-check.db")
result = workflow.run_step(
    "validate_record",
    "validate-rec-1",
    validate_record,
    input={"record_id": "rec-1"},
    retries=2,
)
print(result.status, result.output)  # completed {'record_id': 'rec-1', 'status': 'valid'}
workflow.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Workflow } from "ish-harness";

const validateRecord = (args: Record<string, unknown>) => ({ record_id: args.record_id, status: "valid" });

const workflow = new Workflow("record_check", { path: "record-check.db" });
const result = workflow.runStep("validate_record", "validate-rec-1", validateRecord, {
  input: { record_id: "rec-1" },
  retries: 2,
});
console.log(result.status, result.output); // completed { record_id: 'rec-1', status: 'valid' }
workflow.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::WorkflowCallbackStepRunRequest;
use ish_harness::{Cancellation, Workflow, WorkflowOptions};
use serde_json::{json, Map, Value};

fn validate_record(args: Map<String, Value>, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({ "record_id": args["record_id"], "status": "valid" }))
}

fn main() -> Result<(), Error> {
    let workflow = Workflow::new("record_check", WorkflowOptions::new().path("record-check.db"))?;
    let result = workflow.run_step_with(
        "validate_record",
        "validate-rec-1",
        validate_record,
        WorkflowCallbackStepRunRequest::new().input(json!({ "record_id": "rec-1" })).retries(2),
    )?;
    println!("{:?} {:?}", result.status, result.output);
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

func validateRecord(args map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"record_id": args["record_id"], "status": "valid"}, nil
}

func main() {
	workflow := must(ish.NewWorkflow("record_check", ish.WorkflowOptions{Path: "record-check.db"}))
	defer workflow.Close()
	result, err := workflow.RunStepWith("validate_record", "validate-rec-1", validateRecord,
		types.WorkflowCallbackStepRunRequest{Input: map[string]any{"record_id": "rec-1"}, Retries: 2})
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Status, result.Output) // completed map[record_id:rec-1 status:valid]
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object ValidateRecord(JsonObject args, Cancellation c) =>
    new { record_id = (string?)args["record_id"], status = "valid" };

using var workflow = new Workflow("record_check", path: "record-check.db");
var result = workflow.RunStep("validate_record", "validate-rec-1", ValidateRecord,
    input: new { record_id = "rec-1" }, retries: 2);
Console.WriteLine($"{result.Status} {result.Output}"); // completed {"record_id":"rec-1","status":"valid"}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Workflow;
import io.github.ishharness.types.WorkflowCallbackStepRunRequest;
import io.github.ishharness.WorkflowOptions;
import java.util.Map;

try (var workflow = new Workflow("record_check", new WorkflowOptions().withPath("record-check.db"))) {
    var result = workflow.runStep("validate_record", "validate-rec-1",
        (args, cancellation) -> Map.of("record_id", args.get("record_id").asText(), "status", "valid"),
        new WorkflowCallbackStepRunRequest().withInput(Map.of("record_id", "rec-1")).withRetries(2));
    System.out.println(result.getStatus() + " " + result.getOutput()); // completed {"record_id":"rec-1","status":"valid"}
}
```

  </TabItem>
</Tabs>

To expose a workflow to an agent as a callable primitive instead, pass a `Tool`
whose function runs it in the agent's `workflows` member. That is an
agent-callable primitive, not a durable workflow.

See [Tools](../primitives/tools), [Subagents](../primitives/subagents),
[Durable workflows](../workflows), and the individual SDK READMEs for current
API details.
