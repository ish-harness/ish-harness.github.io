---
title: Guardrails & Policy Enforcement
description: "End-to-end recipe: enforce Rust-backed command/keyword guardrails on tool inputs through the run request across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 4: Guardrails & Policy Enforcement

> **Step 4 of 10** — Now that the agent can call workspace and MCP tools, enforce deterministic input/command guardrails before execution. Previous: [Step 3: MCP Client & External Tools](./mcp-client-tools).

Before an agent executes a shell command, SQL query, or external tool call, a Rust guardrail stage evaluates the payload against denied commands and blocked keywords.

Declare the rules in the `guardrails` member of the agent run request, in the same shape in every SDK. A violation fails the run with the `guardrail_violation` error. For a one-off check outside a run, every SDK also has a `GuardrailChecker`.

```mermaid
flowchart LR
    Agent["Agent"] -->|"Tool Call"| Stage["tool_input guardrail stage"]
    Stage -->|"Check Payload"| Guard["Guardrail rules (Rust)"]
    Guard -->|"Violation"| Block["Block & Return Error"]
    Guard -->|"Safe"| Exec["Execute Tool"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    ProviderKind,
    AgentHandlers,
    AgentRunRequest,
    GuardrailSet,
    GuardrailRules,
    HostTool,
    IshError,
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
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    instructions="Help inspect database diagnostics safely.",
    user_prompt="Check row counts for the orders table.",
    max_turns=4,
    guardrails=GuardrailSet(
        input=[GuardrailRules(blocked_keywords=["ignore previous instructions"])],
        tool_input=[
            GuardrailRules(
                denied_commands=["rm -rf"],
                blocked_keywords=["DROP TABLE", "SHUTDOWN"],
            )
        ],
        tool_output=[GuardrailRules(blocked_keywords=["BEGIN PRIVATE KEY"])],
    ),
)
try:
    response = client.agent_run(request, AgentHandlers(tools=[tool]))
    print(response.content)
except IshError as error:
    print(f"Run blocked ({error.code}): {error.message}")
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, IshError, ToolHandler } from "ish-harness";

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
try {
  const response = client.agentRun(
    {
      agent_name: "secured_agent",
      model: { provider: "openai_chat", name: "gpt-4o-mini" },
      instructions: "Help inspect database diagnostics safely.",
      user_prompt: "Check row counts for the orders table.",
      max_turns: 4,
      guardrails: {
        input: [{ blocked_keywords: ["ignore previous instructions"] }],
        tool_input: [{ denied_commands: ["rm -rf"], blocked_keywords: ["DROP TABLE", "SHUTDOWN"] }],
        tool_output: [{ blocked_keywords: ["BEGIN PRIVATE KEY"] }],
      },
    },
    { tools: [executeQuery] },
  );
  console.log(response.content);
} catch (error) {
  if (!(error instanceof IshError)) throw error;
  console.log(`Run blocked (${error.code}): ${error.message}`);
}
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, GuardrailRules, GuardrailSet, HostTool, ModelConfig};
use ish_harness::{ToolDescriptor, ToolHandler};

let tool = HostTool {
    descriptor: Some(ToolDescriptor {
        name: Some("execute_query".into()),
        description: Some("Run a read-only diagnostic SQL query.".into()),
        parameters: Some(serde_json::json!({
            "type": "object",
            "properties": { "sql": { "type": "string" } },
            "required": ["sql"]
        })),
        ..Default::default()
    }),
    handler: Some(ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(serde_json::Value::String(format!("Executed query: {}", arguments["sql"])))
    })),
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
    guardrails: Some(GuardrailSet {
        input: Some(vec![GuardrailRules {
            blocked_keywords: Some(vec!["ignore previous instructions".into()]),
            ..Default::default()
        }]),
        tool_input: Some(vec![GuardrailRules {
            denied_commands: Some(vec!["rm -rf".into()]),
            blocked_keywords: Some(vec!["DROP TABLE".into(), "SHUTDOWN".into()]),
        }]),
        tool_output: Some(vec![GuardrailRules {
            blocked_keywords: Some(vec!["BEGIN PRIVATE KEY".into()]),
            ..Default::default()
        }]),
        ..Default::default()
    }),
    ..Default::default()
};
let handlers = AgentHandlers { tools: vec![tool], ..Default::default() };
match client.agent_run(request, handlers, None) {
    Ok(response) => println!("{}", response.content.unwrap_or_default()),
    Err(error) => println!("Run blocked ({}): {}", error.code().unwrap_or("unknown"), error.message()),
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
handler := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Executed query: %v", arguments.(map[string]any)["sql"]), nil
})
tool := ish.HostTool{
	Descriptor: &ish.ToolDescriptor{
		Name:        new("execute_query"),
		Description: new("Run a read-only diagnostic SQL query."),
		Parameters: map[string]any{
			"type":       "object",
			"properties": map[string]any{"sql": map[string]any{"type": "string"}},
			"required":   []string{"sql"},
		},
	},
	Handler: &handler,
}
response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:    new("secured_agent"),
	Model:        &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	Instructions: new("Help inspect database diagnostics safely."),
	UserPrompt:   new("Check row counts for the orders table."),
	MaxTurns:     new(int64(4)),
	Guardrails: &ish.GuardrailSet{
		Input: []ish.GuardrailRules{{BlockedKeywords: []string{"ignore previous instructions"}}},
		ToolInput: []ish.GuardrailRules{{
			DeniedCommands:  []string{"rm -rf"},
			BlockedKeywords: []string{"DROP TABLE", "SHUTDOWN"},
		}},
		ToolOutput: []ish.GuardrailRules{{BlockedKeywords: []string{"BEGIN PRIVATE KEY"}}},
	},
}, ish.AgentHandlers{Tools: []ish.HostTool{tool}}, nil)
var ishError *ish.Error
if errors.As(err, &ishError) {
	fmt.Printf("Run blocked (%v): %s\n", ishError.Code(), ishError.Message())
} else if err != nil {
	panic(err)
} else {
	fmt.Println(*response.Content)
}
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
        Parameters = JsonSerializer.SerializeToElement(new
        {
            type = "object",
            properties = new { sql = new { type = "string" } },
            required = new[] { "sql" },
        }),
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement($"Executed query: {arguments.GetProperty("sql")}")),
};
var request = new AgentRunRequest
{
    AgentName = "secured_agent",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Help inspect database diagnostics safely.",
    UserPrompt = "Check row counts for the orders table.",
    MaxTurns = 4,
    Guardrails = new GuardrailSet
    {
        Input = [new GuardrailRules { BlockedKeywords = ["ignore previous instructions"] }],
        ToolInput = [new GuardrailRules
        {
            DeniedCommands = ["rm -rf"],
            BlockedKeywords = ["DROP TABLE", "SHUTDOWN"],
        }],
        ToolOutput = [new GuardrailRules { BlockedKeywords = ["BEGIN PRIVATE KEY"] }],
    },
};
try
{
    var response = client.AgentRun(request, new AgentHandlers { Tools = [tool] });
    Console.WriteLine(response.Content);
}
catch (IshException error)
{
    Console.WriteLine($"Run blocked ({error.Code}): {error.Message}");
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.util.List;
import java.util.Map;

var mapper = new ObjectMapper();
var tool = new HostTool()
    .withDescriptor(new ToolDescriptor()
        .withName("execute_query")
        .withDescription("Run a read-only diagnostic SQL query.")
        .withParameters(mapper.valueToTree(Map.of(
            "type", "object",
            "properties", Map.of("sql", Map.of("type", "string")),
            "required", List.of("sql")))))
    .withHandler(ToolHandler.blocking((name, arguments, cancel) ->
        mapper.valueToTree("Executed query: " + arguments.path("sql").asText())));
var request = new AgentRunRequest()
    .withAgentName("secured_agent")
    .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withInstructions("Help inspect database diagnostics safely.")
    .withUserPrompt("Check row counts for the orders table.")
    .withMaxTurns(4L)
    .withGuardrails(new GuardrailSet()
        .withInput(List.of(new GuardrailRules()
            .withBlockedKeywords(List.of("ignore previous instructions"))))
        .withToolInput(List.of(new GuardrailRules()
            .withDeniedCommands(List.of("rm -rf"))
            .withBlockedKeywords(List.of("DROP TABLE", "SHUTDOWN"))))
        .withToolOutput(List.of(new GuardrailRules()
            .withBlockedKeywords(List.of("BEGIN PRIVATE KEY")))));
try {
  var response = client.agentRun(request, new AgentHandlers().withTools(List.of(tool)), null);
  System.out.println(response.getContent());
} catch (IshException error) {
  System.out.println("Run blocked (" + error.code.orElse("unknown") + "): " + error.getMessage());
}
```

</TabItem>
</Tabs>

---

## Related Docs

- [Guardrails](../interceptors/guardrails)
- [Interceptors Overview](../interceptors)
- [Permissions](../api-reference/permissions)
- **Next step:** [Step 5: Human-in-the-Loop Approval Gate →](./human-in-the-loop)
