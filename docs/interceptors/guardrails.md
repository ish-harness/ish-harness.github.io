---
id: guardrails
title: Guardrails
description: "Add checks around model and tool calls to constrain agent behavior and handle unsafe requests."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Guardrails

Guardrails are checks around model and tool calls. Configure them to inspect
requests, restrict which tools can access files or execute commands, protect
secret values, and validate tool results before they return to the model.

:::warning[Text checks are not an execution boundary]
`denied_commands` and `blocked_keywords` use case-insensitive substring checks
after repeated whitespace is collapsed. They catch ordinary spelling and
spacing differences; they do not parse shell syntax and can be bypassed with
quoting, expansions, or other equivalent command forms. Use `PermissionsManager`
decisions in your tool handlers and a suitable OS/container boundary for
untrusted commands.
:::

## Block commands and keywords

Set the `guardrails` member of the agent run request to configure the Rust
guardrail stages directly. Each stage (`input`, `tool_input`, `tool_output`,
`output`) takes a list of items with `denied_commands` and `blocked_keywords`.
A violation fails the run with the `guardrail_violation` error, which carries
the `stage`, `violation_type`, and `message` in its details.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    AgentRunRequestGuardrails,
    AgentRunRequestGuardrailsToolInputItem,
    HostTool,
    ModelConfig,
    ToolDescriptor,
    ToolHandler,
)


def execute_query(name, arguments, cancellation):
    return f"Executed query: {arguments['sql']}"


tool = HostTool(
    descriptor=ToolDescriptor(
        name="execute_query",
        description="Run a read-only diagnostic SQL query.",
        parameters={
            "type": "object",
            "properties": {"sql": {"type": "string"}},
            "required": ["sql"],
        },
    ),
    handler=ToolHandler.blocking(execute_query),
)
request = AgentRunRequest(
    agent_name="secured_agent",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Help inspect database diagnostics safely.",
    user_prompt="Check row counts for the orders table.",
    max_turns=4,
    guardrails=AgentRunRequestGuardrails(
        tool_input=[
            AgentRunRequestGuardrailsToolInputItem(
                denied_commands=["rm -rf"],
                blocked_keywords=["DROP TABLE", "SHUTDOWN"],
            )
        ]
    ),
)
response = client.agent_run(request, AgentHandlers(tools=[tool]))
print(response.content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, ToolHandler } from "ish-harness";

const client = IshClient.open({});

const executeQuery = {
  descriptor: {
    name: "execute_query",
    description: "Run a read-only diagnostic SQL query.",
    parameters: {
      type: "object",
      properties: { sql: { type: "string" } },
      required: ["sql"],
    },
  },
  handler: ToolHandler.blocking((_name, args) => `Executed query: ${(args as { sql: string }).sql}`),
};
const response = client.agentRun(
  {
    agent_name: "secured_agent",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Help inspect database diagnostics safely.",
    user_prompt: "Check row counts for the orders table.",
    max_turns: 4,
    guardrails: {
      tool_input: [{ denied_commands: ["rm -rf"], blocked_keywords: ["DROP TABLE", "SHUTDOWN"] }],
    },
  },
  { tools: [executeQuery], workflows: [], hostSubagents: [], hostPersistence: {} },
);
console.log(response.content);
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, AgentRunRequestGuardrails, AgentRunRequestGuardrailsToolInputItem};
use ish_harness::{HostTool, Json, ModelConfig, ToolDescriptor, ToolHandler};

let tool = HostTool {
    descriptor: ToolDescriptor {
        name: Some("execute_query".into()),
        description: Some("Run a read-only diagnostic SQL query.".into()),
        parameters: Some(serde_json::from_value(serde_json::json!({
            "type": "object",
            "properties": { "sql": { "type": "string" } },
            "required": ["sql"]
        }))?),
        ..Default::default()
    },
    handler: ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(Json::String(format!("Executed query: {}", arguments["sql"])))
    }),
};
let request = AgentRunRequest {
    agent_name: Some("secured_agent".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    instructions: Some("Help inspect database diagnostics safely.".into()),
    user_prompt: Some("Check row counts for the orders table.".into()),
    max_turns: Some(4),
    guardrails: Some(AgentRunRequestGuardrails {
        tool_input: Some(vec![AgentRunRequestGuardrailsToolInputItem {
            denied_commands: Some(vec!["rm -rf".into()]),
            blocked_keywords: Some(vec!["DROP TABLE".into(), "SHUTDOWN".into()]),
        }]),
        ..Default::default()
    }),
    ..Default::default()
};
let handlers = AgentHandlers { tools: vec![tool], ..Default::default() };
let response = client.agent_run(request, handlers, None)?;
println!("{}", response.content);
```

</TabItem>
<TabItem value="go" label="Go">

```go
query := "sql"
tool := ish.HostTool{
	Descriptor: ish.ToolDescriptor{
		Name:        new("execute_query"),
		Description: new("Run a read-only diagnostic SQL query."),
		Parameters: map[string]any{
			"type":       "object",
			"properties": map[string]any{query: map[string]any{"type": "string"}},
			"required":   []string{query},
		},
	},
	Handler: ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
		return fmt.Sprintf("Executed query: %v", arguments.(map[string]any)[query]), nil
	}),
}
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:    new("secured_agent"),
	Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	Instructions: new("Help inspect database diagnostics safely."),
	UserPrompt:   new("Check row counts for the orders table."),
	MaxTurns:     new(int64(4)),
	Guardrails: &ish.AgentRunRequestGuardrails{
		ToolInput: []ish.AgentRunRequestGuardrailsToolInputItem{{
			DeniedCommands:  []string{"rm -rf"},
			BlockedKeywords: []string{"DROP TABLE", "SHUTDOWN"},
		}},
	},
}, ish.AgentHandlers{Tools: []ish.HostTool{tool}})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var tool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "execute_query",
        Description = "Run a read-only diagnostic SQL query.",
        Parameters = new Dictionary<string, JsonElement>
        {
            ["type"] = JsonSerializer.SerializeToElement("object"),
            ["properties"] = JsonSerializer.SerializeToElement(new { sql = new { type = "string" } }),
            ["required"] = JsonSerializer.SerializeToElement(new[] { "sql" }),
        },
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement($"Executed query: {arguments.GetProperty("sql")}")),
};
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "secured_agent",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Help inspect database diagnostics safely.",
    UserPrompt = "Check row counts for the orders table.",
    MaxTurns = 4,
    Guardrails = new AgentRunRequestGuardrails
    {
        ToolInput = [new AgentRunRequestGuardrailsToolInputItem
        {
            DeniedCommands = ["rm -rf"],
            BlockedKeywords = ["DROP TABLE", "SHUTDOWN"],
        }],
    },
}, new AgentHandlers { Tools = [tool] });
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.util.List;
import java.util.Map;

var mapper = new ObjectMapper();
var tool = new HostTool(
    new ToolDescriptor()
        .withName("execute_query")
        .withDescription("Run a read-only diagnostic SQL query.")
        .withParameters(Map.of(
            "type", mapper.valueToTree("object"),
            "properties", mapper.valueToTree(Map.of("sql", Map.of("type", "string"))),
            "required", mapper.valueToTree(List.of("sql")))),
    ToolHandler.blocking((name, arguments, cancel) ->
        mapper.valueToTree("Executed query: " + arguments.path("sql").asText())));
var request = new AgentRunRequest()
    .withAgentName("secured_agent")
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withInstructions("Help inspect database diagnostics safely.")
    .withUserPrompt("Check row counts for the orders table.")
    .withMaxTurns(4L)
    .withGuardrails(new AgentRunRequestGuardrails().withToolInput(List.of(
        new AgentRunRequestGuardrailsToolInputItem()
            .withDeniedCommands(List.of("rm -rf"))
            .withBlockedKeywords(List.of("DROP TABLE", "SHUTDOWN")))));
var response = client.agentRun(request, new AgentHandlers().withTools(List.of(tool)), null);
System.out.println(response.content());
```

</TabItem>
</Tabs>

To check a payload yourself, create a `GuardrailChecker` and call `check(...)`
(or `check_all(...)` to check one payload against several checkers). The response has a
`violation` with a `type` and a `message` when the payload is rejected.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import GuardrailChecker, GuardrailCheckRequest, GuardrailCreateRequest

checker = GuardrailChecker.create(
    client,
    GuardrailCreateRequest(denied_commands=["rm -rf"], blocked_keywords=["DROP TABLE", "SHUTDOWN"]),
)
result = checker.check(GuardrailCheckRequest(payload="drop   table orders"))
if result.violation:
    print(f"Blocked ({result.violation.type}): {result.violation.message}")
checker.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { GuardrailChecker, IshClient } from "ish-harness";

const client = IshClient.open({});
const checker = GuardrailChecker.create(client, {
  denied_commands: ["rm -rf"],
  blocked_keywords: ["DROP TABLE", "SHUTDOWN"],
});
const result = checker.check({ payload: "drop   table orders" });
if (result.violation) {
  console.log(`Blocked (${result.violation.type}): ${result.violation.message}`);
}
checker.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{GuardrailCheckRequest, GuardrailChecker, GuardrailCreateRequest};

let checker = GuardrailChecker::create(
    &client,
    GuardrailCreateRequest {
        denied_commands: Some(vec!["rm -rf".into()]),
        blocked_keywords: Some(vec!["DROP TABLE".into(), "SHUTDOWN".into()]),
    },
)?;
let result = checker.check(GuardrailCheckRequest {
    payload: Some("drop   table orders".into()),
    ..Default::default()
})?;
if let Some(violation) = result.violation {
    println!("Blocked ({}): {}", violation.r#type.as_str(), violation.message);
}
checker.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
checker, err := ish.CreateGuardrailChecker(client, ish.GuardrailCreateRequest{
	DeniedCommands:  []string{"rm -rf"},
	BlockedKeywords: []string{"DROP TABLE", "SHUTDOWN"},
})
if err != nil {
	panic(err)
}
defer checker.Close()
result, err := checker.Check(ish.GuardrailCheckRequest{Payload: new("drop   table orders")})
if err != nil {
	panic(err)
}
if result.Violation != nil {
	fmt.Printf("Blocked (%s): %s\n", result.Violation.Type, result.Violation.Message)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var checker = GuardrailChecker.Create(client, new GuardrailCreateRequest
{
    DeniedCommands = ["rm -rf"],
    BlockedKeywords = ["DROP TABLE", "SHUTDOWN"],
});
var result = checker.Check(new GuardrailCheckRequest { Payload = "drop   table orders" });
if (result.Violation is not null)
{
    Console.WriteLine($"Blocked ({result.Violation.Type}): {result.Violation.Message}");
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var checker = GuardrailChecker.create(client, new GuardrailCreateRequest()
    .withDeniedCommands(List.of("rm -rf"))
    .withBlockedKeywords(List.of("DROP TABLE", "SHUTDOWN")))) {
  var result = checker.check(new GuardrailCheckRequest().withPayload("drop   table orders"));
  result.violation().ifPresent(violation ->
      System.out.println("Blocked (" + violation.type() + "): " + violation.message()));
}
```

</TabItem>
</Tabs>

The sections below separate four kinds of controls: content checks, tool
permissions, data access policy, and secret handling. They run in the shared
Rust runtime; the language SDKs provide configuration and callbacks.

## How a tool call is checked

```mermaid
flowchart LR
    Call["Proposed tool call"] --> Input["Check arguments and permissions"]
    Input -->|Denied| Stop["Return a policy error"]
    Input -->|Allowed| Secrets["Resolve authorized secrets"]
    Secrets --> Run["Execute the tool"]
    Run --> Output["Check and mask the result"]
    Output -->|Accepted| Publish["Return result and update context"]
    Output -->|Rejected| Rollback["Discard staged result"]
```

## When secret references are allowed

Secret references are resolved only when the current run is authorized to use them. The runtime checks that a reference was issued for the active session, belongs to the same tenant, is allowed for the calling tool and argument path, and has not expired or been revoked. Secret masking and data-access rules are applied before the value reaches a tool.

The checks fail closed: an invalid reference is rejected instead of being passed through as ordinary text.

### Validation order

| Check | What it protects |
| --- | --- |
| Reference and ownership | Prevents reuse across sessions or tenants |
| Caller and destination | Restricts which tools can receive a secret |
| Argument path | Limits which tool fields accept secret values |
| Expiration and revocation | Blocks stale or withdrawn references |
| Masking policy | Prevents secrets from leaking in tool output |

## Where guardrails run

The runtime can inspect the user's request, tool arguments, tool results, and final response. Configure only the stages you need; checks run before content is exposed to the next step. A failed check blocks that content and returns a clear error.

| Stage | Check |
| --- | --- |
| Input | User request before the first model call |
| Tool input | Proposed arguments before a tool runs |
| Tool output | Result before it enters context or the next prompt |
| Final output | Completed response before it is streamed or returned |

Use permission rules for filesystem and command access, data policies for sensitive values, and content guardrails for application-specific terms or patterns. The [permissions reference](../api-reference/permissions) lists available controls.

## Sanitize tool arguments

For an application-specific check, set a lifecycle handler on `AgentHandlers`.
Rust invokes it at the documented stage. A `before_tool` handler can also return
the context members to replace, here `input_payload`, to normalize tool
arguments before the tool receives them. Members the handler does not name stay
as they are.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    HostTool,
    LifecycleHandler,
    ModelConfig,
    ToolDescriptor,
    ToolHandler,
)


def send_email(name, arguments, cancellation):
    return f"Sent to {arguments['recipient']}"


def sanitize_email_arguments(request, cancellation):
    context = request.context
    payload = context.input_payload
    if (
        request.event == "before_tool"
        and context.entity_name == "send_email"
        and isinstance(payload, dict)
        and isinstance(payload.get("recipient"), str)
    ):
        cleaned = {**payload, "recipient": payload["recipient"].strip().lower()}
        return {"input_payload": cleaned}
    return None


tool = HostTool(
    descriptor=ToolDescriptor(
        name="send_email",
        description="Send an email to a recipient.",
        parameters={
            "type": "object",
            "properties": {"recipient": {"type": "string"}},
            "required": ["recipient"],
        },
    ),
    handler=ToolHandler.blocking(send_email),
)
handlers = AgentHandlers(tools=[tool], lifecycle=LifecycleHandler.blocking(sanitize_email_arguments))
request = AgentRunRequest(
    agent_name="email_assistant",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    user_prompt="Email the weekly report to Ada.",
)
print(client.agent_run(request, handlers).content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, LifecycleHandler, ToolHandler } from "ish-harness";

const client = IshClient.open({});

const sendEmail = {
  descriptor: {
    name: "send_email",
    description: "Send an email to a recipient.",
    parameters: {
      type: "object",
      properties: { recipient: { type: "string" } },
      required: ["recipient"],
    },
  },
  handler: ToolHandler.blocking((_name, args) => `Sent to ${(args as { recipient: string }).recipient}`),
};
const sanitize = LifecycleHandler.blocking((request) => {
  const context = request.context;
  const payload = context?.input_payload as { recipient?: unknown } | undefined;
  if (
    request.event === "before_tool" &&
    context?.entity_name === "send_email" &&
    typeof payload?.recipient === "string"
  ) {
    return { input_payload: { ...payload, recipient: payload.recipient.trim().toLowerCase() } };
  }
  return null;
});
const response = client.agentRun(
  {
    agent_name: "email_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    user_prompt: "Email the weekly report to Ada.",
  },
  { tools: [sendEmail], workflows: [], hostSubagents: [], hostPersistence: {}, lifecycle: sanitize },
);
console.log(response.content);
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, HostTool, Json, LifecycleHandler, ModelConfig};
use ish_harness::{ToolDescriptor, ToolHandler};

let tool = HostTool {
    descriptor: ToolDescriptor {
        name: Some("send_email".into()),
        description: Some("Send an email to a recipient.".into()),
        parameters: Some(serde_json::from_value(serde_json::json!({
            "type": "object",
            "properties": { "recipient": { "type": "string" } },
            "required": ["recipient"]
        }))?),
        ..Default::default()
    },
    handler: ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(Json::String(format!("Sent to {}", arguments["recipient"])))
    }),
};
let sanitize = LifecycleHandler::blocking(|request, _cancel| {
    let Some(context) = request.context else { return Ok(Json::Null) };
    let is_email = request.event.as_ref().map(|e| e.as_str()) == Some("before_tool")
        && context.entity_name.as_deref() == Some("send_email");
    if let (true, Some(Json::Object(arguments))) = (is_email, context.input_payload) {
        if let Some(recipient) = arguments.get("recipient").and_then(|v| v.as_str()) {
            let mut cleaned = arguments.clone();
            cleaned.insert("recipient".into(), Json::String(recipient.trim().to_lowercase()));
            return Ok(serde_json::json!({ "input_payload": cleaned }));
        }
    }
    Ok(Json::Null)
});
let request = AgentRunRequest {
    agent_name: Some("email_assistant".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Email the weekly report to Ada.".into()),
    ..Default::default()
};
let handlers = AgentHandlers { tools: vec![tool], lifecycle: Some(sanitize), ..Default::default() };
println!("{}", client.agent_run(request, handlers, None)?.content);
```

</TabItem>
<TabItem value="go" label="Go">

```go
tool := ish.HostTool{
	Descriptor: ish.ToolDescriptor{
		Name:        new("send_email"),
		Description: new("Send an email to a recipient."),
		Parameters: map[string]any{
			"type":       "object",
			"properties": map[string]any{"recipient": map[string]any{"type": "string"}},
			"required":   []string{"recipient"},
		},
	},
	Handler: ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
		return fmt.Sprintf("Sent to %v", arguments.(map[string]any)["recipient"]), nil
	}),
}
sanitize := ish.BlockingLifecycleHandler(func(ctx context.Context, request ish.LifecycleRequest) (any, error) {
	if request.Event == nil || *request.Event != "before_tool" || request.Context == nil {
		return nil, nil
	}
	current := request.Context
	arguments, ok := current.InputPayload.(map[string]any)
	if !ok || current.EntityName == nil || *current.EntityName != "send_email" {
		return nil, nil
	}
	if recipient, ok := arguments["recipient"].(string); ok {
		cleaned := map[string]any{"recipient": strings.ToLower(strings.TrimSpace(recipient))}
		return map[string]any{"input_payload": cleaned}, nil
	}
	return nil, nil
})
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:  new("email_assistant"),
	Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt: new("Email the weekly report to Ada."),
}, ish.AgentHandlers{Tools: []ish.HostTool{tool}, Lifecycle: &sanitize})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var tool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "send_email",
        Description = "Send an email to a recipient.",
        Parameters = new Dictionary<string, JsonElement>
        {
            ["type"] = JsonSerializer.SerializeToElement("object"),
            ["properties"] = JsonSerializer.SerializeToElement(new { recipient = new { type = "string" } }),
            ["required"] = JsonSerializer.SerializeToElement(new[] { "recipient" }),
        },
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement($"Sent to {arguments.GetProperty("recipient")}")),
};
var sanitize = LifecycleHandler.Blocking((request, cancellationToken) =>
{
    var context = request.Context;
    if (request.Event != "before_tool" || context?.EntityName != "send_email" || context.InputPayload is not JsonElement payload
        || payload.ValueKind != JsonValueKind.Object || !payload.TryGetProperty("recipient", out var recipient)
        || recipient.ValueKind != JsonValueKind.String)
    {
        return default;
    }
    var cleaned = new { recipient = recipient.GetString()!.Trim().ToLowerInvariant() };
    return JsonSerializer.SerializeToElement(new { input_payload = cleaned });
});
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "email_assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Email the weekly report to Ada.",
}, new AgentHandlers { Tools = [tool], Lifecycle = sanitize });
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import java.util.List;
import java.util.Map;

var mapper = new ObjectMapper();
var tool = new HostTool(
    new ToolDescriptor()
        .withName("send_email")
        .withDescription("Send an email to a recipient.")
        .withParameters(Map.of(
            "type", mapper.valueToTree("object"),
            "properties", mapper.valueToTree(Map.of("recipient", Map.of("type", "string"))),
            "required", mapper.valueToTree(List.of("recipient")))),
    ToolHandler.blocking((name, arguments, cancel) ->
        mapper.valueToTree("Sent to " + arguments.path("recipient").asText())));
var sanitize = LifecycleHandler.blocking((request, cancel) -> {
  var context = request.context().orElseThrow();
  var payload = context.inputPayload().orElse(null);
  if (!LifecycleEvent.BEFORE_TOOL.equals(request.event().orElse(null))
      || !"send_email".equals(context.entityName().orElse(null))
      || !(payload instanceof ObjectNode arguments)
      || !arguments.path("recipient").isTextual()) {
    return null;
  }
  var cleaned = arguments.deepCopy();
  cleaned.put("recipient", arguments.path("recipient").asText().trim().toLowerCase());
  return mapper.createObjectNode().set("input_payload", cleaned);
});
var request = new AgentRunRequest()
    .withAgentName("email_assistant")
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withUserPrompt("Email the weekly report to Ada.");
var handlers = new AgentHandlers().withTools(List.of(tool)).withLifecycle(sanitize);
System.out.println(client.agentRun(request, handlers, null).content());
```

</TabItem>
</Tabs>

---

## Filesystem permission decisions

`PermissionsManager` evaluates a proposed operation against Rust-owned path
rules. It is not automatically attached to an agent or sandbox. Your
application must check the returned decision before executing a host-owned
tool. The example denies secret paths, then allows reads and writes elsewhere:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import PermissionRule, PermissionsCheckRequest, PermissionsCreateRequest, PermissionsManager

permissions = PermissionsManager.create(
    client,
    PermissionsCreateRequest(
        default_mode="deny",
        rules=[
            PermissionRule(paths=[".env*", "secrets/**"], operations=["*"], mode="deny"),
            PermissionRule(paths=["**"], operations=["read", "write"], mode="allow"),
        ],
    ),
)
decision = permissions.explain(PermissionsCheckRequest(operation="read", path="secrets/api-key"))
if not decision.allowed:
    print("Denied:", decision.reason)
permissions.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, PermissionsManager } from "ish-harness";

const client = IshClient.open({});
const permissions = PermissionsManager.create(client, {
  default_mode: "deny",
  rules: [
    { paths: [".env*", "secrets/**"], operations: ["*"], mode: "deny" },
    { paths: ["**"], operations: ["read", "write"], mode: "allow" },
  ],
});
const decision = permissions.explain({ operation: "read", path: "secrets/api-key" });
if (!decision.allowed) {
  console.log("Denied:", decision.reason);
}
permissions.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{PermissionRule, PermissionsCheckRequest, PermissionsCreateRequest, PermissionsManager};

let permissions = PermissionsManager::create(
    &client,
    PermissionsCreateRequest {
        default_mode: Some("deny".into()),
        rules: Some(vec![
            PermissionRule {
                paths: Some(vec![".env*".into(), "secrets/**".into()]),
                operations: Some(vec!["*".into()]),
                mode: Some("deny".into()),
            },
            PermissionRule {
                paths: Some(vec!["**".into()]),
                operations: Some(vec!["read".into(), "write".into()]),
                mode: Some("allow".into()),
            },
        ]),
    },
)?;
let decision = permissions.explain(PermissionsCheckRequest {
    operation: Some("read".into()),
    path: Some("secrets/api-key".into()),
    ..Default::default()
})?;
if !decision.allowed {
    println!("Denied: {}", decision.reason);
}
permissions.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
permissions, err := ish.CreatePermissionsManager(client, ish.PermissionsCreateRequest{
	DefaultMode: new("deny"),
	Rules: []ish.PermissionRule{
		{Paths: []string{".env*", "secrets/**"}, Operations: []string{"*"}, Mode: new("deny")},
		{Paths: []string{"**"}, Operations: []string{"read", "write"}, Mode: new("allow")},
	},
})
if err != nil {
	panic(err)
}
defer permissions.Close()
decision, err := permissions.Explain(ish.PermissionsCheckRequest{Operation: new("read"), Path: new("secrets/api-key")})
if err != nil {
	panic(err)
}
if !decision.Allowed {
	fmt.Println("Denied:", decision.Reason)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var permissions = PermissionsManager.Create(client, new PermissionsCreateRequest
{
    DefaultMode = "deny",
    Rules =
    [
        new PermissionRule { Paths = [".env*", "secrets/**"], Operations = ["*"], Mode = "deny" },
        new PermissionRule { Paths = ["**"], Operations = ["read", "write"], Mode = "allow" },
    ],
});
var decision = permissions.Explain(new PermissionsCheckRequest { Operation = "read", Path = "secrets/api-key" });
if (!decision.Allowed)
{
    Console.WriteLine($"Denied: {decision.Reason}");
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var permissions = PermissionsManager.create(client, new PermissionsCreateRequest()
    .withDefaultMode("deny")
    .withRules(List.of(
        new PermissionRule().withPaths(List.of(".env*", "secrets/**")).withOperations(List.of("*")).withMode("deny"),
        new PermissionRule().withPaths(List.of("**")).withOperations(List.of("read", "write")).withMode("allow"))))) {
  var decision = permissions.explain(new PermissionsCheckRequest().withOperation("read").withPath("secrets/api-key"));
  if (!decision.allowed()) {
    System.out.println("Denied: " + decision.reason());
  }
}
```

</TabItem>
</Tabs>

---

## Guarantees and limits

- **Literal vs. handle-backed arguments**: Enable `sanitize_literal_arguments` to run host-policy sanitizers on plain literal strings inside tool arguments; handle-backed and `[SECRET:...]` references always traverse their typed resolver (`SecretMasker`).
- **Stage rollback safety**: Tool backends staging shared-context side data during execution are published only after the tool output passes. If the `tool_output` guardrail rejects the response, the runtime discards the staged result so rejected outputs are never published to a `ContextStore`.
