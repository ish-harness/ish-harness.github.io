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
to control exposed tools and a suitable OS/container boundary for untrusted
commands.
:::

## Block commands and keywords

Python can configure the Rust guardrail stage directly with `guardrails=`. The
other SDK examples create a guardrail handle and check each `before_tool`
payload from a lifecycle callback; throwing or returning an error blocks the
call.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent


agent = Agent(
    name="secured_agent",
    model="gpt-4o-mini",
    tools=[execute_query],
    guardrails={
        "tool_input": [
            {
                "denied_commands": ["rm -rf"],
                "blocked_keywords": ["DROP TABLE", "SHUTDOWN"],
            }
        ]
    },
)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, GuardrailChecker, IshClient, type AgentOptions } from "ish-harness";

const client = new IshClient();
const guardrail = new GuardrailChecker(client, {
  deniedCommands: ["rm -rf"],
  blockedKeywords: ["DROP TABLE", "SHUTDOWN"],
});

const options: AgentOptions = {
  name: "secured_agent",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  lifecycle: ({ event, context }) => {
    if (event === "before_tool") {
      const payload = JSON.stringify(context.input_payload ?? {});
      const violation = guardrail.check({ payload });
      if (violation) {
        throw new Error(`Action blocked (${violation.type}): ${violation.message}`);
      }
    }
  },
};

const agent = new Agent();
const result = await agent.runAsync("Inspect recent logs.", options);
console.log(result.content);

agent.close();
guardrail.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use async_trait::async_trait;
use ish_harness::interceptors::{LifecycleContext, LifecycleEvent, LifecycleObserver};
use ish_harness::GuardrailChecker;

struct SecurityGuardrail {
    checker: GuardrailChecker,
}

#[async_trait]
impl LifecycleObserver for SecurityGuardrail {
    async fn dispatch(
        &self,
        event: LifecycleEvent,
        context: &mut LifecycleContext,
        _chunk: Option<&str>,
    ) -> Result<(), String> {
        if event == LifecycleEvent::BeforeTool {
            let payload = context
                .input_payload
                .as_ref()
                .map(|value| value.to_string())
                .unwrap_or_default();
            if let Some((kind, reason)) = self.checker.check(&payload) {
                return Err(format!("Action blocked ({kind}): {reason}"));
            }
        }
        Ok(())
    }
}

let guardrail = SecurityGuardrail {
    checker: GuardrailChecker::new(
        vec!["rm -rf".into()],
        vec!["DROP TABLE".into(), "SHUTDOWN".into()],
    ),
};
```

</TabItem>
<TabItem value="go" label="Go">

```go
guardrail, _, err := client.GuardrailCreateHandle(ish.GuardrailCreateRequest{
	DeniedCommands:  []string{"rm -rf"},
	BlockedKeywords: []string{"DROP TABLE", "SHUTDOWN"},
})
if err != nil {
	panic(err)
}
defer guardrail.Close()

lifecycle := func(_ context.Context, req map[string]any) (any, bool, error) {
	if req["event"] == "before_tool" {
		ctxMap, _ := req["context"].(map[string]any)
		raw, _ := json.Marshal(ctxMap["input_payload"])
		res, err := guardrail.Check(ish.GuardrailCheckRequest{Payload: string(raw)})
		if err != nil {
			return nil, false, err
		}
		if res.Violation != nil {
			return nil, false, fmt.Errorf("action blocked (%v): %v", res.Violation.Type, res.Violation.Message)
		}
	}
	return nil, false, nil
}

result, err := client.Run(context.Background(), ish.AgentRequest{
	Request: ish.AgentRunRequest{
		AgentName:  new("secured_agent"),
		Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		UserPrompt: new("Inspect recent logs."),
	},
	Lifecycle: lifecycle,
})
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var guardrail = client.GuardrailCreateHandle(new GuardrailCreateRequest
{
    DeniedCommands = ["rm -rf"],
    BlockedKeywords = ["DROP TABLE", "SHUTDOWN"],
});

using var request = new AgentRunRequest
{
    AgentName = "secured_agent",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    UserPrompt = "Inspect recent logs.",
    Lifecycle = req =>
    {
        if (req.GetProperty("event").GetString() == "before_tool")
        {
            var payload = req.GetProperty("context").TryGetProperty("input_payload", out var input)
                ? input.GetRawText()
                : "{}";
            var check = guardrail.Check(new GuardrailCheckRequest { Payload = payload });
            if (check.Violation is { } v)
            {
                throw new InvalidOperationException($"Action blocked ({v.Type}): {v.Message}");
            }
        }
        return null;
    },
};

var result = client.Run(request);
Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.GuardrailCheckRequest;
import io.github.ishharness.GuardrailCreateRequest;
import io.github.ishharness.IshClient;
import java.util.List;

try (var client = IshClient.load();
     var guardrail = client.ops().guardrailCreateHandle(GuardrailCreateRequest.builder()
         .deniedCommands(List.of("rm -rf"))
         .blockedKeywords(List.of("DROP TABLE", "SHUTDOWN"))
         .build());
     var request = new IshClient.AgentRequest(
             "gpt-4o-mini",
             "Help safely inspect database diagnostics.",
             "Check table row counts.")
         .provider("openai_chat")
         .agentName("secured_agent")
         .lifecycle(req -> {
             if ("before_tool".equals(req.path("event").asText())) {
                 String payload = req.path("context").path("input_payload").toString();
                 var violation = guardrail.check(GuardrailCheckRequest.builder().payload(payload).build()).violation();
                 if (violation != null) {
                     throw new SecurityException(
                         "Action blocked (" + violation.type().value() + "): " + violation.message());
                 }
             }
             return null;
         })) {
    var result = client.run(request);
    System.out.println(result.path("content").asText());
}
```

</TabItem>
</Tabs>

The guides below separate four kinds of controls: content checks, tool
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

For an application-specific check, use the host lifecycle callback (Python uses
`lifecycle`). Rust invokes it at the documented stage. A `before_tool`
callback can also return an updated context to normalize tool arguments
(`input_payload`) before the tool receives them:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent


def sanitize_email_arguments(request: dict) -> dict | None:
    context = request["context"]
    payload = context.get("input_payload")
    if (
        request["event"] == "before_tool"
        and context.get("entity_name") == "send_email"
        and isinstance(payload, dict)
        and isinstance(payload.get("recipient"), str)
    ):
        return {
            **context,
            "input_payload": {
                **payload,
                "recipient": payload["recipient"].strip().lower(),
            },
        }
    return None


agent = Agent(
    name="email_assistant",
    model="gpt-4o-mini",
    lifecycle=sanitize_email_arguments,
)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, type AgentOptions } from "ish-harness";

const options: AgentOptions = {
  name: "email_assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  lifecycle: ({ event, context }) => {
    if (
      event === "before_tool" &&
      context.entity_name === "send_email" &&
      context.input_payload &&
      typeof context.input_payload === "object" &&
      !Array.isArray(context.input_payload) &&
      typeof context.input_payload.recipient === "string"
    ) {
      return {
        ...context,
        input_payload: {
          ...context.input_payload,
          recipient: context.input_payload.recipient.trim().toLowerCase(),
        },
      };
    }
  },
};

const agent = new Agent();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use async_trait::async_trait;
use ish_harness::interceptors::{LifecycleContext, LifecycleEvent, LifecycleObserver};

struct EmailSanitizerInterceptor;

#[async_trait]
impl LifecycleObserver for EmailSanitizerInterceptor {
    async fn dispatch(
        &self,
        event: LifecycleEvent,
        context: &mut LifecycleContext,
        _chunk: Option<&str>,
    ) -> Result<(), String> {
        if event == LifecycleEvent::BeforeTool && context.entity_name == "send_email" {
            if let Some(args) = context.input_payload.as_mut().and_then(|v| v.as_object_mut()) {
                if let Some(rec) = args.get("recipient").and_then(|v| v.as_str()) {
                    args.insert(
                        "recipient".to_string(),
                        serde_json::Value::String(rec.trim().to_lowercase()),
                    );
                }
            }
        }
        Ok(())
    }
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
lifecycle := func(_ context.Context, req map[string]any) (any, bool, error) {
	ctxMap, _ := req["context"].(map[string]any)
	if req["event"] == "before_tool" && ctxMap["entity_name"] == "send_email" {
		if args, ok := ctxMap["input_payload"].(map[string]any); ok {
			if rec, ok := args["recipient"].(string); ok {
				args["recipient"] = strings.ToLower(strings.TrimSpace(rec))
				return ctxMap, true, nil
			}
		}
	}
	return nil, false, nil
}

agentReq := ish.AgentRequest{
	Request: ish.AgentRunRequest{
		AgentName: new("email_assistant"),
		Model:     &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	},
	Lifecycle: lifecycle,
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using System.Text.Json.Nodes;
using Ish.Harness;

LifecycleHook sanitizeEmail = req =>
{
    if (req.GetProperty("event").GetString() != "before_tool")
    {
        return null;
    }
    var ctx = JsonNode.Parse(req.GetProperty("context").GetRawText())!.AsObject();
    if (ctx["entity_name"]?.GetValue<string>() == "send_email" &&
        ctx["input_payload"] is JsonObject args &&
        args["recipient"]?.GetValue<string>() is string recipient)
    {
        args["recipient"] = recipient.Trim().ToLowerInvariant();
        return JsonDocument.Parse(ctx.ToJsonString()).RootElement.Clone();
    }
    return null;
};

using var request = new AgentRunRequest
{
    AgentName = "email_assistant",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    Lifecycle = sanitizeEmail,
};
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.IshClient;

request.lifecycle(req -> {
    JsonNode contextNode = req.path("context");
    if ("before_tool".equals(req.path("event").asText())
            && "send_email".equals(contextNode.path("entity_name").asText())) {
        ObjectNode updated = ((ObjectNode) contextNode).deepCopy();
        JsonNode args = updated.get("input_payload");
        if (args instanceof ObjectNode obj && obj.hasNonNull("recipient")) {
            obj.put("recipient", obj.get("recipient").asText().trim().toLowerCase());
            return updated;
        }
    }
    return null;
});
```

</TabItem>
</Tabs>

---

## Filesystem permission decisions

`PermissionsManager` evaluates a proposed operation against Rust-owned path
rules. It is not automatically attached to an agent or sandbox. Your
application must check the returned decision before executing a host-owned
tool. The example denies secret paths, then allows reads and writes elsewhere:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import PermissionRule, PermissionsManager

rules = [
    PermissionRule(paths=[".env*", "secrets/**"], operations=["*"], mode="deny"),
    PermissionRule(paths=["**"], operations=["read", "write"], mode="allow"),
]
permissions = PermissionsManager(rules=rules, default_mode="deny")
decision = permissions.explain_tool("read_file", "secrets/api-key")
if not decision["allowed"]:
    raise PermissionError(decision["reason"])
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, PermissionsManager, Sandbox, type AgentOptions } from "ish-harness";

const client = new IshClient();
const sandbox = new Sandbox(client, { rootDir: "./workspace" });
const permissions = new PermissionsManager(client, {
  rules: [
    { paths: [".env*", "secrets/**"], operations: ["*"], mode: "deny" },
    { paths: ["**"], operations: ["read", "write"], mode: "allow" },
  ],
  defaultMode: "deny",
});

const options: AgentOptions = {
  name: "sandboxed_bot",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  tools: sandbox.agentTools(),
  lifecycle: ({ event, context }) => {
    if (
      event === "before_tool" &&
      context.input_payload &&
      typeof context.input_payload === "object" &&
      !Array.isArray(context.input_payload) &&
      typeof context.input_payload.path === "string"
    ) {
      const allowed = permissions.checkFileTool({
        toolName: context.entity_name,
        path: context.input_payload.path,
      });
      if (allowed === false) {
        throw new Error(`Permission denied for ${context.entity_name}`);
      }
    }
  },
};

const agent = new Agent();
const result = await agent.runAsync("List workspace files.", options);
console.log(result.content);

agent.close();
permissions.close();
sandbox.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::permissions::{PermissionRule, PermissionsManager};
use ish_harness::LocalSandbox;

let _sandbox = LocalSandbox::new("./workspace");
let rules = vec![
    PermissionRule {
        paths: vec![".env*".into(), "secrets/**".into()],
        operations: vec!["*".into()],
        mode: "deny".into(),
    },
    PermissionRule {
        paths: vec!["**".into()],
        operations: vec!["read".into(), "write".into()],
        mode: "allow".into(),
    },
];

let permissions = PermissionsManager::new(rules, "deny");
assert!(!permissions.check("read", ".env.production"));
assert_eq!(permissions.check_file_tool("read_file", ".env.production"), Some(false));
assert!(permissions.check("write", "workspace/output.txt"));
```

</TabItem>
<TabItem value="go" label="Go">

```go
sandbox, err := ish.NewSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
if err != nil {
	panic(err)
}
defer sandbox.Close()

// Sandbox tools are Rust operation descriptors; decode them into request tools.
descriptors, err := sandbox.AgentTools(ish.SandboxToolsRequest{})
if err != nil {
	panic(err)
}
raw, _ := json.Marshal(descriptors)
var tools []ish.AgentRunRequestToolsItem
if err := json.Unmarshal(raw, &tools); err != nil {
	panic(err)
}

permissions, err := ish.NewPermissionsManager(client, ish.PermissionsCreateRequest{
	Rules: []ish.PermissionsCreateRequestRulesItem{
		{Paths: []string{".env*", "secrets/**"}, Operations: []string{"*"}, Mode: new("deny")},
		{Paths: []string{"**"}, Operations: []string{"read", "write"}, Mode: new("allow")},
	},
	DefaultMode: new("deny"),
})
if err != nil {
	panic(err)
}
defer permissions.Close()

result, err := client.Run(ctx, ish.AgentRequest{
	Request: ish.AgentRunRequest{
		AgentName:  new("sandboxed_bot"),
		Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		UserPrompt: new("List workspace files."),
		Tools:      tools,
	},
	Lifecycle: func(_ context.Context, req map[string]any) (any, bool, error) {
		ctxMap, _ := req["context"].(map[string]any)
		if req["event"] == "before_tool" {
			args, _ := ctxMap["input_payload"].(map[string]any)
			if path, ok := args["path"].(string); ok {
				toolName, _ := ctxMap["entity_name"].(string)
				allowed, err := permissions.CheckFileTool(ish.PermissionsCheckFileToolRequest{ToolName: toolName, Path: path})
				if err != nil {
					return nil, false, err
				}
				if allowed != nil && !*allowed {
					return nil, false, fmt.Errorf("permission denied for %s on %s", toolName, path)
				}
			}
		}
		return nil, false, nil
	},
})
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
using var sandbox = new Sandbox(client, new SandboxCreateRequest { RootDir = "./workspace" });
using var permissions = new PermissionsManager(client, new PermissionsCreateRequest
{
    Rules =
    [
        new PermissionsCreateRequestRulesItem { Paths = [".env*", "secrets/**"], Operations = ["*"], Mode = "deny" },
        new PermissionsCreateRequestRulesItem { Paths = ["**"], Operations = ["read", "write"], Mode = "allow" },
    ],
    DefaultMode = "deny",
});

using var request = new AgentRunRequest
{
    AgentName = "sandboxed_bot",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    Tools = AgentTool.FromDescriptors(sandbox.AgentTools()),
    UserPrompt = "List workspace files.",
    Lifecycle = req =>
    {
        if (req.GetProperty("event").GetString() == "before_tool")
        {
            var ctx = req.GetProperty("context");
            if (ctx.TryGetProperty("input_payload", out var input) &&
                input.ValueKind == JsonValueKind.Object &&
                input.TryGetProperty("path", out var pathProp) &&
                pathProp.GetString() is string targetPath)
            {
                var toolName = ctx.GetProperty("entity_name").GetString() ?? "";
                var allowed = permissions.CheckFileTool(new PermissionsCheckFileToolRequest
                {
                    ToolName = toolName,
                    Path = targetPath,
                });
                if (allowed == false)
                {
                    throw new UnauthorizedAccessException($"Permission denied for {toolName} on {targetPath}");
                }
            }
        }
        return null;
    },
};

var result = client.Run(request);
Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.IshJson;
import io.github.ishharness.PermissionsCheckFileToolRequest;
import io.github.ishharness.PermissionsCreateRequest;
import io.github.ishharness.PermissionsCreateRequestRulesItem;
import io.github.ishharness.PermissionsManager;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxCreateRequest;
import java.util.List;

try (var client = IshClient.load();
     var sandbox = new Sandbox(client.ops(), SandboxCreateRequest.builder().rootDir("./workspace").build());
     var permissions = new PermissionsManager(client.ops(), PermissionsCreateRequest.builder()
         .rules(List.of(
             PermissionsCreateRequestRulesItem.builder()
                 .paths(List.of(".env*", "secrets/**")).operations(List.of("*")).mode("deny").build(),
             PermissionsCreateRequestRulesItem.builder()
                 .paths(List.of("**")).operations(List.of("read", "write")).mode("allow").build()))
         .defaultMode("deny")
         .build());
     var request = new IshClient.AgentRequest(
             "gpt-4o-mini",
             "Stay inside workspace files.",
             "List workspace files.")
         .provider("openai_chat")
         .agentName("sandboxed_bot")) {
    for (var tool : sandbox.agentTools()) {
        request.operationTool(IshJson.MAPPER.valueToTree(tool));
    }
    request.lifecycle(req -> {
        if ("before_tool".equals(req.path("event").asText())) {
            var ctx = req.path("context");
            var pathNode = ctx.path("input_payload").path("path");
            if (pathNode.isTextual()) {
                String toolName = ctx.path("entity_name").asText();
                Boolean allowed = permissions.checkFileTool(PermissionsCheckFileToolRequest.builder()
                    .toolName(toolName)
                    .path(pathNode.asText())
                    .build());
                if (Boolean.FALSE.equals(allowed)) {
                    throw new SecurityException("Permission denied for " + toolName + " on " + pathNode.asText());
                }
            }
        }
        return null;
    });
    var result = client.run(request);
    System.out.println(result.path("content").asText());
}
```

</TabItem>
</Tabs>

---

## Guarantees and limits

- **Literal vs. handle-backed arguments**: Enable `sanitize_literal_arguments` to run host-policy sanitizers on plain literal strings inside tool arguments; handle-backed and `[SECRET:...]` references always traverse their typed resolver (`SecretMasker` / `Core` vs `HostAdapter` resolution mode).
- **Stage rollback safety**: Tool backends staging shared-context side data during execution must wait for `finish_tool_output(true)`—if the `tool_output` guardrail rejects the response, the runtime rejects the staged result so rejected outputs are never published to `ContextStore`.
