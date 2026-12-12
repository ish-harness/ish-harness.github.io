---
id: primitives
title: Primitives, Decorators
description: "Reference for ISH agents, tools, durable workflow steps, and language-specific API names."
slug: /api-reference/primitives
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Workflow Primitives

Tools and durable workflow steps are shared runtime concepts with
language-idiomatic bindings:

| Language | Tools | Durable steps |
| --- | --- | --- |
| Python | `@tool` decorator, or a plain function | `DurableWorkflow.add_step(..., retries=..., backoff_seconds=...)`, or `run_host_step` |
| TypeScript | `ToolDefinition` objects | `DurableWorkflow.runHostStep` / `runHostStepAsync` |
| Rust | `ToolBackend` implementations | `run_durable_step` (`ish-workflows` crate) |
| Go | `ish.AgentTool` | `client.WorkflowCallbackStepRunHandler` |
| C# | `AgentTool` | `ish.WorkflowCallbackStepRunHandler` |
| Java | `AgentRequest.addTool(IshClient.AgentTool.of(...))` | `ops().workflowCallbackStepRunHandler` |

## Tool definitions

This tool requires human approval before it runs:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import tool


@tool(requires_approval=True, read_only=False)
async def update_account(account_id: str, status: str) -> dict[str, str]:
    """Update an account status after approval."""
    return {"account_id": account_id, "status": status}
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import type { ToolDefinition } from "ish-harness";

const updateAccount: ToolDefinition = {
  name: "update_account",
  description: "Update an account status after approval.",
  parameters: {
    type: "object",
    properties: {
      account_id: { type: "string" },
      status: { type: "string" },
    },
    required: ["account_id", "status"],
  },
  requires_approval: true,
  read_only: false,
  execute: async (args) => {
    const { account_id, status } = args as { account_id: string; status: string };
    return { account_id, status };
  },
};
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use async_trait::async_trait;
use ish_harness::data_plane::tool_backend::ToolBackend;
use serde_json::{json, Value};

struct UpdateAccountTool;

#[async_trait]
impl ToolBackend for UpdateAccountTool {
    fn name(&self) -> &str {
        "update_account"
    }

    fn description(&self) -> &str {
        "Update an account status after approval."
    }

    fn schema_json(&self) -> Option<Value> {
        Some(json!({
            "type": "object",
            "properties": {
                "account_id": { "type": "string" },
                "status": { "type": "string" }
            },
            "required": ["account_id", "status"]
        }))
    }

    fn requires_approval(&self) -> Result<bool, String> {
        Ok(true)
    }

    fn read_only(&self) -> bool {
        false
    }

    async fn call(&self, arguments: Value) -> Result<String, String> {
        Ok(json!({
            "account_id": arguments["account_id"],
            "status": arguments["status"]
        })
        .to_string())
    }
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
updateAccountTool := ish.AgentTool{
	Descriptor: ish.AgentRunRequestToolsItem{
		Name:             "update_account",
		Description:      new("Update an account status after approval."),
		RequiresApproval: new(true),
		ReadOnly:         new(false),
		Parameters: map[string]any{
			"type": "object",
			"properties": map[string]any{
				"account_id": map[string]any{"type": "string"},
				"status":     map[string]any{"type": "string"},
			},
			"required": []string{"account_id", "status"},
		},
	},
	Execute: func(ctx context.Context, args map[string]any) (any, error) {
		return map[string]any{"account_id": args["account_id"], "status": args["status"]}, nil
	},
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var schema = JsonDocument.Parse(
    """{"type":"object","properties":{"account_id":{"type":"string"},"status":{"type":"string"}},"required":["account_id","status"]}""");

var updateAccountTool = new AgentTool
{
    Name = "update_account",
    Description = "Update an account status after approval.",
    Parameters = schema.RootElement.Clone(),
    RequiresApproval = true,
    ReadOnly = false,
    Execute = (args, _) => ValueTask.FromResult<object?>(new
    {
        account_id = args.GetProperty("account_id").GetString(),
        status = args.GetProperty("status").GetString(),
    }),
};
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;
import java.util.Map;

var mapper = new ObjectMapper();
var schema = mapper.readTree(
    "{\"type\":\"object\",\"properties\":{\"account_id\":{\"type\":\"string\"},\"status\":{\"type\":\"string\"}},\"required\":[\"account_id\",\"status\"]}");

request.addTool(IshClient.AgentTool.of(
        "update_account",
        "Update an account status after approval.",
        schema,
        (IshClient.ToolHandler) args -> Map.of(
            "account_id", args.path("account_id").asText(),
            "status", args.path("status").asText()))
    .options(new IshClient.AgentToolOptions().requiresApproval(true).readOnly(false)));
```

  </TabItem>
</Tabs>

### Schema inference

In Python, a plain function passed as a tool, `tool(fn)`, or a bare `@tool`
gets its name, description, and JSON Schema inferred. Python reads the facts
off the function (name, docstring, parameter annotations, and defaults). Rust
applies the rules through the shared `tool.schema_from_signature` operation.
Explicit `name=`, `description=`, and `parameters_schema=` always win.

TypeScript exports the same rules as
`toolSchemaFromSignature(client, fn, explicit?)`, which turns function facts
into a tool name, description, and parameters schema.

Go, C#, Java, and Rust tools pass an explicit JSON Schema or implement
`ToolBackend`. Every language carries the same safety and scheduling metadata:
`requires_approval`, `read_only`, `return_direct`, `secret_inputs`,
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
import asyncio
from ish import DurableWorkflow, PersistenceStore


async def validate_record(state: dict) -> dict:
    return {**state, "status": "valid"}


async def main() -> None:
    store = PersistenceStore(path="./data/workflow.db")
    record_check = (
        DurableWorkflow.with_persistence_store(store, "record_check-rec-1")
        .entry("validate_record")
        .add_step("validate_record", validate_record, retries=2, backoff_seconds=0.5)
        .add_edge("validate_record", "END")
    )
    try:
        result = await record_check.run_async({"record_id": "rec-1"})
        print(result["state"])  # {'record_id': 'rec-1', 'status': 'valid'}
    finally:
        record_check.close()
        store.close()


asyncio.run(main())
```

The `@workflow` decorator is different: it wraps a function as an
agent-callable primitive, not a durable workflow.

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, IshClient } from "ish-harness";

const client = new IshClient();
const wf = new DurableWorkflow(client, "record_check", { path: "./data/workflow.db" });

const result = await wf.runHostStepAsync(
  {
    stepName: "validate_record",
    stepKey: "validate-rec-1",
    input: { record_id: "rec-1" },
    retries: 2,
    backoffSeconds: 0.5,
  },
  async (input) => {
    const { record_id } = input as { record_id: string };
    return { record_id, status: "valid" };
  },
);
console.log(result);

wf.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use async_trait::async_trait;
use ish_harness::{SqliteWalLogger, StepFn};
use ish_workflows::run_durable_step; // add the ish-workflows crate
use serde_json::{json, Value};

struct ValidateRecord;

#[async_trait]
impl StepFn for ValidateRecord {
    async fn execute(&self, input: Value) -> Result<Value, String> {
        Ok(json!({ "record_id": input["record_id"], "status": "valid" }))
    }
}

let logger = SqliteWalLogger::new("./data/workflow.db")?;
let result = run_durable_step(
    &logger,
    "record_check",
    "validate_record",
    "validate-rec-1",
    json!({ "record_id": "rec-1" }),
    false, // requires_approval
    2,     // retries
    0.5,   // backoff_seconds
    2.0,   // backoff_factor
    &ValidateRecord,
)
.await?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.NewPersistenceStore(client, ish.PersistenceCreateRequest{Path: new("./data/workflow.db")})
if err != nil {
	panic(err)
}
defer store.Close()

result, err := client.WorkflowCallbackStepRunHandler(ctx, ish.WorkflowCallbackStepRunRequest{
	Handle:         store.Handle,
	WorkflowId:     "record_check",
	StepName:       "validate_record",
	StepKey:        "validate-rec-1",
	Input:          map[string]any{"record_id": "rec-1"},
	Retries:        new(int64(2)),
	BackoffSeconds: new(0.5),
}, func(_ context.Context, input any) (any, error) {
	m := input.(map[string]any)
	return map[string]any{"record_id": m["record_id"], "status": "valid"}, nil
})
if err != nil {
	panic(err)
}
fmt.Println(result.Output)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var store = new PersistenceStore(ish, new PersistenceCreateRequest { Path = "./data/workflow.db" });

var result = ish.WorkflowCallbackStepRunHandler(
    new WorkflowCallbackStepRunRequest
    {
        Handle = store.Handle,
        WorkflowId = "record_check",
        StepName = "validate_record",
        StepKey = "validate-rec-1",
        Input = new { record_id = "rec-1" },
        Retries = 2,
        BackoffSeconds = 0.5,
    },
    input => new
    {
        record_id = input.GetProperty("record_id").GetString(),
        status = "valid",
    });
Console.WriteLine(result.Output);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceStore;
import io.github.ishharness.WorkflowCallbackStepRunRequest;
import java.util.Map;

try (var client = IshClient.load();
     var store = new PersistenceStore(client.ops(),
         PersistenceCreateRequest.builder().path("./data/workflow.db").build())) {
  var request = WorkflowCallbackStepRunRequest.builder()
      .handle(store.handle())
      .workflowId("record_check")
      .stepName("validate_record")
      .stepKey("validate-rec-1")
      .input(Map.of("record_id", "rec-1"))
      .retries(2L)
      .backoffSeconds(0.5)
      .build();
  var result = client.ops().workflowCallbackStepRunHandler(request, input ->
      Map.of("record_id", input.path("record_id").asText(), "status", "valid"));
  System.out.println(result.output());
}
```

  </TabItem>
</Tabs>

See [Tools](../primitives/tools), [Durable workflows](../workflows), and the
individual SDK READMEs for current API details.
