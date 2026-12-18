---
id: types
title: Types, Errors Reference
description: "Reference for shared ISH result, message, event, error, and configuration data types."
slug: /api-reference/types
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Types, Error Signals

The core runtime uses one JSON schema for the run result (`AgentRunResponse`),
stream events, `ChatMessage`, `ToolCall`, `ModelResponse`, approval
interruptions, and budget errors across all six SDKs. The SDKs are generated
from that schema: each wraps these contracts in native structs, records,
classes, and exceptions with the same members, and Rust supplies every error
code and message.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    ApprovalRequiredError,
    BudgetExceededError,
    HostTool,
    IshError,
    ModelConfig,
    ProviderKind,
    ToolDescriptor,
    ToolHandler,
)


def update_account(name, arguments, cancellation):
    return {"account_id": arguments["account_id"], "status": arguments["status"]}


tool = HostTool(
    descriptor=ToolDescriptor(
        name="update_account",
        description="Update an account status after approval.",
        parameters={
            "type": "object",
            "properties": {"account_id": {"type": "string"}, "status": {"type": "string"}},
            "required": ["account_id", "status"],
        },
        requires_approval=True,
        read_only=False,
    ),
    handler=ToolHandler.blocking(update_account),
)
request = AgentRunRequest(
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    user_prompt="Suspend account A-104.",
)
try:
    response = client.agent_run(request, AgentHandlers(tools=[tool]))
    print(response.content, response.total_tokens)
except ApprovalRequiredError as error:
    details = error.typed_details()
    assert details is not None
    print(f"Approval required: {details.reason} ({details.snapshot_id})")
except BudgetExceededError as error:
    details = error.typed_details()
    assert details is not None
    print(f"Budget exceeded: {details.reason} (tokens={details.total_tokens})")
except IshError as error:
    print(f"ISH error [{error.code}]: {error.message}")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ApprovalRequiredError, BudgetExceededError, IshError, ToolHandler } from "ish-harness";

const updateAccount = {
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
  handler: ToolHandler.blocking((_name, args) => args),
};
const handlers = { tools: [updateAccount] };
const request = {
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  user_prompt: "Suspend account A-104.",
};

try {
  const response = await client.agentRunAsync(request, handlers);
  console.log(response.content, response.total_tokens);
} catch (error) {
  if (error instanceof ApprovalRequiredError) {
    const details = error.typedDetails()!;
    console.log(`Approval required: ${details.reason} (${details.snapshot_id})`);
  } else if (error instanceof BudgetExceededError) {
    const details = error.typedDetails()!;
    console.log(`Budget exceeded: ${details.reason} (tokens=${details.total_tokens})`);
  } else if (error instanceof IshError) {
    console.log(`ISH error [${error.code}]: ${error.message}`);
  } else {
    throw error;
  }
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ApprovalRequiredError, BudgetExceededError, HostTool, ModelConfig, ToolDescriptor, ToolHandler};
use serde_json::json;

let tool = HostTool {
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
    handler: Some(ToolHandler::blocking(|_name, arguments, _cancel| Ok(arguments))),
};
let handlers = AgentHandlers { tools: vec![tool], ..Default::default() };
let request = AgentRunRequest {
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Suspend account A-104.".into()),
    ..Default::default()
};
match client.agent_run(request, handlers, None) {
    Ok(response) => println!("{:?} {:?}", response.content, response.total_tokens),
    Err(error) => match ApprovalRequiredError::try_from(error) {
        Ok(approval) => {
            let details = approval.typed_details()?.unwrap_or_default();
            println!("Approval required: {:?} ({:?})", details.reason, details.snapshot_id);
        }
        Err(error) => match BudgetExceededError::try_from(error) {
            Ok(budget) => {
                let details = budget.typed_details()?.unwrap_or_default();
                println!("Budget exceeded: {:?} (tokens={:?})", details.reason, details.total_tokens);
            }
            Err(error) => println!("ISH error [{:?}]: {}", error.code(), error.message()),
        },
    },
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
name, description, readOnly := "update_account", "Update an account status after approval.", false
requiresApproval := true
handler := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
	return arguments, nil
})
tool := ish.HostTool{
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
prompt, provider, model := "Suspend account A-104.", ish.ProviderKindOpenaiChat, "gpt-4o-mini"
response, err := client.AgentRun(ish.AgentRunRequest{
	Model:      &ish.ModelConfig{Provider: &provider, Name: &model},
	UserPrompt: &prompt,
}, ish.AgentHandlers{Tools: []ish.HostTool{tool}}, nil)

var approval *ish.ApprovalRequiredError
var budget *ish.BudgetExceededError
var ishError *ish.Error
switch {
case err == nil:
	if response.Content != nil {
		fmt.Println(*response.Content)
	}
case errors.As(err, &approval):
	if details := approval.TypedDetails(); details != nil && details.Reason != nil {
		fmt.Println("Approval required:", *details.Reason)
	}
case errors.As(err, &budget):
	if details := budget.TypedDetails(); details != nil && details.Reason != nil {
		fmt.Println("Budget exceeded:", *details.Reason)
	}
case errors.As(err, &ishError):
	fmt.Printf("ISH error [%v]: %s\n", ishError.Code(), ishError.Error())
default:
	panic(err)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var schema = JsonSerializer.Deserialize<JsonElement>(
    """{"type":"object","properties":{"account_id":{"type":"string"},"status":{"type":"string"}},"required":["account_id","status"]}""");
var tool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "update_account",
        Description = "Update an account status after approval.",
        Parameters = schema,
        RequiresApproval = true,
        ReadOnly = false,
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellationToken) => arguments),
};
var request = new AgentRunRequest
{
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Suspend account A-104.",
};
try
{
    var response = client.AgentRun(request, new AgentHandlers { Tools = [tool] });
    Console.WriteLine($"{response.Content} {response.TotalTokens}");
}
catch (ApprovalRequiredException error)
{
    var details = error.TypedDetails()!;
    Console.WriteLine($"Approval required: {details.Reason} ({details.SnapshotId})");
}
catch (BudgetExceededException error)
{
    var details = error.TypedDetails()!;
    Console.WriteLine($"Budget exceeded: {details.Reason} (tokens={details.TotalTokens})");
}
catch (IshException error)
{
    Console.WriteLine($"ISH error [{error.Code}]: {error.Message}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ApprovalRequiredException;
import io.github.ishharness.BudgetExceededException;
import io.github.ishharness.HostTool;
import io.github.ishharness.IshException;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.List;

ObjectMapper mapper = new ObjectMapper();
ToolDescriptor descriptor = new ToolDescriptor()
    .withName("update_account")
    .withDescription("Update an account status after approval.")
    .withParameters(mapper.readTree(
        "{\"type\":\"object\",\"properties\":{\"account_id\":{\"type\":\"string\"},\"status\":{\"type\":\"string\"}},\"required\":[\"account_id\",\"status\"]}"))
    .withRequiresApproval(true)
    .withReadOnly(false);
HostTool tool = new HostTool()
    .withDescriptor(descriptor)
    .withHandler(ToolHandler.blocking((name, arguments, cancel) -> arguments));
AgentRunRequest request = new AgentRunRequest()
    .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withUserPrompt("Suspend account A-104.");
try {
    var response = client.agentRun(request, new AgentHandlers().withTools(List.of(tool)), null);
    System.out.println(response.getContent() + " " + response.getTotalTokens());
} catch (ApprovalRequiredException error) {
    var details = error.typedDetails().orElseThrow();
    System.out.println("Approval required: " + details.getReason() + " (" + details.getSnapshotId() + ")");
} catch (BudgetExceededException error) {
    var details = error.typedDetails().orElseThrow();
    System.out.println("Budget exceeded: " + details.getReason() + " (tokens=" + details.getTotalTokens() + ")");
} catch (IshException error) {
    System.out.println("ISH error [" + error.code.orElse("") + "]: " + error.getMessage());
}
```

  </TabItem>
</Tabs>

## Results, approvals, runtime errors

Every Rust failure reaches the host as one base error type that carries a
stable `code`, `details`, and Rust's message. Each code in Rust's error
catalogue (`crates/ish-core/schemas/error-codes.json`) also has a typed error,
so you can catch an approval interrupt or a budget stop directly:

| SDK | Base error | Typed error for `approval_required` |
| --- | --- | --- |
| Python | `IshError` (`code`, `message`, `details`, `cause`) | `ApprovalRequiredError` (`typed_details()`: `reason`, `action`, `snapshot_id`, `history`, `source_data`) |
| TypeScript | `IshError` (`code`, `message`, `details`, `cause`) | `ApprovalRequiredError` (`typedDetails()`: `reason`, `action`, `snapshot_id`, `history`, `source_data`) |
| Rust | `Error` (`code()`, `message()`, `details()`, `cause()`) | `ApprovalRequiredError::try_from(error)` (`typed_details()`: `reason`, `action`, `snapshot_id`, `history`, `source_data`) |
| Go | `*ish.Error` (`Code()`, `Message()`, `Details()`, `Cause()`) | `*ish.ApprovalRequiredError` through `errors.As` (`TypedDetails()`) |
| C# | `IshException` (`Code`, `Details`, `Message`, `InnerException`) | `ApprovalRequiredException` (`TypedDetails()`) |
| Java | `IshException` (`code`, `details`, `getMessage()`, `getCause()`) | `ApprovalRequiredException` (`typedDetails()`) |

A callback you supply can throw a typed error itself (for example
`ApprovalRequiredError(message, details)`), and Rust applies its code and
details. When a callback you supplied fails a call, the error's cause is the
exception your callback raised.

Durable workflow step approval is returned as a `pending_approval` result with
a snapshot ID. A workflow graph run request can ask Rust to raise it instead
(`raise_on_pending_approval`), which ends the run with `ApprovalRequiredError`
carrying `step_name` and `state`. Inspect the result before resuming.

## Core shared fields

| Type | Key fields shared across SDKs |
| --- | --- |
| `AgentRunResponse` | `trace_id`, `content`, `history`, `tool_calls_count`, `duration_ms`, `total_tokens`, `prompt_tokens`, `completion_tokens`, `total_cost_usd`, `cost_is_estimate`, `model_usages`, `data`, `warnings` |
| Stream event | a `StreamEvent` with `event_type` (`token`, `tool_call`, `observation`, `done`), `data`, `trace_id`, `sequence`, and `event_id` |
| `ChatMessage` | `role` (`user`, `assistant`, `system`, `tool`), `content`, `tool_calls`, `tool_call_id`, `name` |
| `ToolCall` | `id`, `name`, `arguments` |
| `ModelResponse` | `content`, `tool_calls`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `provider`, `model` |

## Error signal catalog

| Condition | Python / TypeScript | Rust | Go | C# / Java |
| --- | --- | --- | --- | --- |
| Human approval interrupt | `ApprovalRequiredError` | `ApprovalRequiredError::try_from(error)` | `*ish.ApprovalRequiredError` (code `approval_required`) | `ApprovalRequiredException` |
| Workflow step approval | `pending_approval` result with `snapshot_id`, or `ApprovalRequiredError` with `raise_on_pending_approval` | `pending_approval` result, or `ApprovalRequiredError` with `raise_on_pending_approval` | `pending_approval` result, or `*ish.ApprovalRequiredError` with `RaiseOnPendingApproval` set | `pending_approval` result, or `ApprovalRequiredException` with `RaiseOnPendingApproval` / `withRaiseOnPendingApproval` |
| Budget stop | `BudgetExceededError` | `BudgetExceededError::try_from(error)` | `*ish.BudgetExceededError` | `BudgetExceededException` |
| Policy denial | `DataPlanePolicyViolationError` | `DataPlanePolicyViolationError::try_from(error)` | `*ish.DataPlanePolicyViolationError` | `DataPlanePolicyViolationException` |
| Other native ABI failure | `IshError` or its typed subclass | `Error` | `*ish.Error` | `IshException` or its typed subclass |
