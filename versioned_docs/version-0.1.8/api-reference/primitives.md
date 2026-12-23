---
id: primitives
title: Primitives and Tool Definitions
description: "Reference for ISH host tools, durable workflow steps, and the generated API names in each SDK."
slug: /api-reference/primitives
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Workflow Primitives

Tools and durable workflow steps are shared runtime concepts. Every SDK is
generated from one description of the Rust core, so they use the same types and
operations with language-cased names:

| Language | Tools | Durable steps |
| --- | --- | --- |
| Python | `HostTool(descriptor=ToolDescriptor(...), handler=ToolHandler.blocking(fn))` | `DurableWorkflow.create(client, ...)`, then `run_host_step(request, handler)` |
| TypeScript | `{ descriptor, handler: ToolHandler.blocking(fn) }` | `DurableWorkflow.create(client, ...)`, then `runHostStep` / `runHostStepAsync` |
| Rust | `HostTool { descriptor: Some(descriptor), handler: Some(ToolHandler::blocking(f)) }` | `DurableWorkflow::create(&client, ...)`, then `run_host_step` / `run_host_step_async` |
| Go | `ish.HostTool{Descriptor: &descriptor, Handler: &handler}` with `handler := ish.ToolHandler{}.Blocking(fn)` | `ish.DurableWorkflow{}.Create(client, ...)`, then `RunHostStep` / `RunHostStepAsync` |
| C# | `new HostTool { Descriptor, Handler = ToolHandler.Blocking(fn) }` | `DurableWorkflow.Create(client, ...)`, then `RunHostStep` / `RunHostStepAsync` |
| Java | `new HostTool().withDescriptor(descriptor).withHandler(ToolHandler.blocking(fn))` | `DurableWorkflow.create(client, ...)`, then `runHostStep` / `runHostStepAsync` |

A handler can also be built with `asynchronous(...)` (`Asynchronous(...)` in Go and C#).
Blocking calls need blocking handlers; use the asynchronous form of the call for
asynchronous handlers.

## Tool definitions

This tool requires human approval before it runs. The descriptor carries the
safety and scheduling metadata; the handler is the code that runs once the call is
approved:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, HostTool, ToolDescriptor, ToolHandler


def update_account(name, arguments, cancellation):
    return {"account_id": arguments["account_id"], "status": arguments["status"]}


descriptor = ToolDescriptor(
    name="update_account",
    description="Update an account status after approval.",
    parameters={
        "type": "object",
        "properties": {"account_id": {"type": "string"}, "status": {"type": "string"}},
        "required": ["account_id", "status"],
    },
    requires_approval=True,
    read_only=False,
)
update_account_tool = HostTool(descriptor=descriptor, handler=ToolHandler.blocking(update_account))
handlers = AgentHandlers(tools=[update_account_tool])
print(descriptor.name, descriptor.requires_approval)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { type AgentHandlers, ToolHandler } from "ish-harness";

const updateAccountTool = {
  descriptor: {
    name: "update_account",
    description: "Update an account status after approval.",
    parameters: {
      type: "object",
      properties: { account_id: { type: "string" }, status: { type: "string" } },
      required: ["account_id", "status"],
    },
    requires_approval: true,
    read_only: false,
  },
  handler: ToolHandler.asynchronous(async (_name, args) => {
    const { account_id, status } = args as { account_id: string; status: string };
    return { account_id, status };
  }),
};
const handlers: AgentHandlers = { tools: [updateAccountTool] };
console.log(updateAccountTool.descriptor.name, updateAccountTool.descriptor.requires_approval);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, HostTool, ToolDescriptor, ToolHandler};
use serde_json::json;

let update_account_tool = HostTool {
    descriptor: Some(ToolDescriptor {
        name: Some("update_account".into()),
        description: Some("Update an account status after approval.".into()),
        parameters: Some(json!({
            "type": "object",
            "properties": { "account_id": { "type": "string" }, "status": { "type": "string" } },
            "required": ["account_id", "status"]
        })),
        requires_approval: Some(true),
        read_only: Some(false),
        ..Default::default()
    }),
    handler: Some(ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(json!({
            "account_id": arguments["account_id"],
            "status": arguments["status"]
        }))
    })),
};
let handlers = AgentHandlers { tools: vec![update_account_tool], ..Default::default() };
let descriptor = handlers.tools[0].descriptor.as_ref().unwrap();
println!("{:?} {:?}", descriptor.name, descriptor.requires_approval);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
name, description, requiresApproval, readOnly := "update_account", "Update an account status after approval.", true, false
handler := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
	args, _ := arguments.(map[string]any)
	return map[string]any{"account_id": args["account_id"], "status": args["status"]}, nil
})
updateAccountTool := ish.HostTool{
	Descriptor: &ish.ToolDescriptor{
		Name:             &name,
		Description:      &description,
		RequiresApproval: &requiresApproval,
		ReadOnly:         &readOnly,
		Parameters: map[string]any{
			"type": "object",
			"properties": map[string]any{
				"account_id": map[string]any{"type": "string"},
				"status":     map[string]any{"type": "string"},
			},
			"required": []string{"account_id", "status"},
		},
	},
	Handler: &handler,
}
handlers := ish.AgentHandlers{Tools: []ish.HostTool{updateAccountTool}}
descriptor := handlers.Tools[0].Descriptor
fmt.Println(*descriptor.Name, *descriptor.RequiresApproval)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var schema = JsonSerializer.Deserialize<JsonElement>(
    """{"type":"object","properties":{"account_id":{"type":"string"},"status":{"type":"string"}},"required":["account_id","status"]}""");
var updateAccountTool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "update_account",
        Description = "Update an account status after approval.",
        Parameters = schema,
        RequiresApproval = true,
        ReadOnly = false,
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellationToken) => JsonSerializer.SerializeToElement(new
    {
        account_id = arguments.GetProperty("account_id").GetString(),
        status = arguments.GetProperty("status").GetString(),
    })),
};
var handlers = new AgentHandlers { Tools = [updateAccountTool] };
Console.WriteLine($"{updateAccountTool.Descriptor.Name} {updateAccountTool.Descriptor.RequiresApproval}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.HostTool;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.List;
import java.util.Map;

ObjectMapper mapper = new ObjectMapper();
ToolDescriptor descriptor = new ToolDescriptor()
    .withName("update_account")
    .withDescription("Update an account status after approval.")
    .withParameters(mapper.readTree(
        "{\"type\":\"object\",\"properties\":{\"account_id\":{\"type\":\"string\"},\"status\":{\"type\":\"string\"}},\"required\":[\"account_id\",\"status\"]}"))
    .withRequiresApproval(true)
    .withReadOnly(false);
HostTool updateAccountTool = new HostTool()
    .withDescriptor(descriptor)
    .withHandler(ToolHandler.blocking((name, arguments, cancel) -> JsonNodeFactory.instance.objectNode()
        .put("account_id", arguments.path("account_id").asText())
        .put("status", arguments.path("status").asText())));
AgentHandlers handlers = new AgentHandlers().withTools(List.of(updateAccountTool));
System.out.println(updateAccountTool.getDescriptor().getName() + " " + updateAccountTool.getDescriptor().getRequiresApproval());
```

  </TabItem>
</Tabs>

### Schema inference

Every SDK declares a tool's JSON Schema in the descriptor's `parameters`. To
derive one from a function's facts (name, docstring, and parameters with type
descriptors and defaults), call the shared `tool_schema_from_signature`
operation: `client.tool_schema_from_signature(request)` in Python and Rust,
`client.toolSchemaFromSignature(request)` in TypeScript and Java, and
`client.ToolSchemaFromSignature(request)` in Go and C#. It returns the tool's
`name`, `description`, and `parameters_schema`. Explicit `name`, `description`,
and `parameters_schema` members of the request always win. See
[Tools](../primitives/tools#build-a-schema-from-a-function).

Every language carries the same safety and scheduling metadata on the
descriptor: `requires_approval`, `read_only`, `return_direct`, `secret_inputs`,
`unfoldable`, `mutates`, and `parallel_safe`.

## Durable workflow steps

Steps accept `retries`, `backoff_seconds`, and `backoff_factor`, evaluated by
the shared Rust `RetryPolicy`. A retried callback may run more than once, so
keep external side effects idempotent.

Each example runs the `validate_record` step of the `record_check` workflow
with two retries:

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


def validate_record(name, arguments, cancellation):
    return {"record_id": arguments["record_id"], "status": "valid"}


workflow = DurableWorkflow.create(
    client,
    PersistenceCreateRequest(path="record-check.db"),
    DurableWorkflowOptions(workflow_id="record_check"),
)
result = workflow.run_host_step(
    WorkflowCallbackStepRunRequest(
        step_name="validate_record",
        step_key="validate-rec-1",
        input={"record_id": "rec-1"},
        retries=2,
        backoff_seconds=0.5,
    ),
    ToolHandler.blocking(validate_record),
)
print(result.status, result.output)  # completed {'record_id': 'rec-1', 'status': 'valid'}
workflow.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, ToolHandler } from "ish-harness";

const workflow = DurableWorkflow.create(
  client,
  { path: "record-check.db" },
  { workflow_id: "record_check" },
);
const result = workflow.runHostStep(
  {
    step_name: "validate_record",
    step_key: "validate-rec-1",
    input: { record_id: "rec-1" },
    retries: 2,
    backoff_seconds: 0.5,
  },
  ToolHandler.blocking((_name, args) => ({ record_id: (args as { record_id: string }).record_id, status: "valid" })),
);
console.log(result.status, result.output); // completed { record_id: 'rec-1', status: 'valid' }
workflow.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{DurableWorkflow, DurableWorkflowOptions, PersistenceCreateRequest, ToolHandler, WorkflowCallbackStepRunRequest};
use serde_json::json;

let workflow = DurableWorkflow::create(
    &client,
    PersistenceCreateRequest {
        path: Some("record-check.db".into()),
        ..Default::default()
    },
    DurableWorkflowOptions {
        workflow_id: Some("record_check".into()),
    },
)?;
let result = workflow.run_host_step(
    WorkflowCallbackStepRunRequest {
        step_name: Some("validate_record".into()),
        step_key: Some("validate-rec-1".into()),
        input: Some(json!({ "record_id": "rec-1" })),
        retries: Some(2),
        backoff_seconds: Some(0.5),
        ..Default::default()
    },
    ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(json!({ "record_id": arguments["record_id"], "status": "valid" }))
    }),
    None,
)?;
println!("{:?} {:?}", result.status, result.output); // Some("completed") Some(Object {...})
workflow.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
path, workflowID := "record-check.db", "record_check"
workflow, err := ish.DurableWorkflow{}.Create(client, ish.PersistenceCreateRequest{Path: &path}, ish.DurableWorkflowOptions{WorkflowId: &workflowID})
if err != nil {
	panic(err)
}
defer workflow.Close()

stepName, stepKey, retries, backoff := "validate_record", "validate-rec-1", int64(2), 0.5
result, err := workflow.RunHostStep(ish.WorkflowCallbackStepRunRequest{
	StepName:       &stepName,
	StepKey:        &stepKey,
	Input:          map[string]any{"record_id": "rec-1"},
	Retries:        &retries,
	BackoffSeconds: &backoff,
}, ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
	args, _ := arguments.(map[string]any)
	return map[string]any{"record_id": args["record_id"], "status": "valid"}, nil
}), nil)
if err != nil {
	panic(err)
}
fmt.Println(*result.Status, result.Output) // completed map[record_id:rec-1 status:valid]
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var workflow = DurableWorkflow.Create(
    client,
    new PersistenceCreateRequest { Path = "record-check.db" },
    new DurableWorkflowOptions { WorkflowId = "record_check" });
var result = workflow.RunHostStep(
    new WorkflowCallbackStepRunRequest
    {
        StepName = "validate_record",
        StepKey = "validate-rec-1",
        Input = JsonSerializer.SerializeToElement(new { record_id = "rec-1" }),
        Retries = 2,
        BackoffSeconds = 0.5,
    },
    ToolHandler.Blocking((name, arguments, cancellationToken) => JsonSerializer.SerializeToElement(new
    {
        record_id = arguments.GetProperty("record_id").GetString(),
        status = "valid",
    })));
Console.WriteLine($"{result.Status} {result.Output}"); // completed {"record_id":"rec-1","status":"valid"}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.DurableWorkflow;
import io.github.ishharness.DurableWorkflowOptions;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.ToolHandler;
import io.github.ishharness.WorkflowCallbackStepRunRequest;
import java.util.Map;

ObjectMapper mapper = new ObjectMapper();
try (var workflow = DurableWorkflow.create(
        client,
        new PersistenceCreateRequest().withPath("record-check.db"),
        new DurableWorkflowOptions().withWorkflowId("record_check"))) {
    var result = workflow.runHostStep(
        new WorkflowCallbackStepRunRequest()
            .withStepName("validate_record")
            .withStepKey("validate-rec-1")
            .withInput(mapper.valueToTree(Map.of("record_id", "rec-1")))
            .withRetries(2L)
            .withBackoffSeconds(0.5),
        ToolHandler.blocking((name, arguments, cancel) -> mapper.valueToTree(Map.of(
            "record_id", arguments.path("record_id").asText(),
            "status", "valid"))),
        null);
    System.out.println(result.getStatus() + " " + result.getOutput()); // completed {"record_id":"rec-1","status":"valid"}
}
```

  </TabItem>
</Tabs>

To expose a workflow to an agent as a callable primitive instead, pass a
`HostWorkflow` (a `ToolDescriptor` and the `ToolHandler` that runs it) in
`AgentHandlers.workflows`. That is an agent-callable primitive, not a durable
workflow.

See [Tools](../primitives/tools), [Durable workflows](../workflows), and the
individual SDK READMEs for current API details.
