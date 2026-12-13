---
id: tools
title: Tools
description: "Give an ISH agent tools: named actions that the model can request and your application can execute."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Tools

Tools are the actions an agent can request, such as looking up an order or
reading a file. Each tool has a name, a description, an input schema, and an
implementation. Before running it, ISH checks the arguments and configured
permissions; after it runs, ISH checks the result and returns it to the model.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, AgentRequest, tool


@tool
def double(value: int) -> int:
    """Double an integer."""
    return value * 2


agent = Agent(
    request=AgentRequest(
        agent_name="math_agent",
        model="gpt-4o-mini",
        instructions="Use the supplied tool when it helps answer.",
        tools=[double],
    ),
)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, type AgentRequest, IshClient, Tool } from "ish-harness";

const ish = new IshClient();

const options: Partial<AgentRequest> = {
  agent_name: "math_agent",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Use the supplied tool when it helps answer.",
  tools: [
    new Tool({
      name: "double",
      description: "Double an integer.",
      parameters: {
        type: "object",
        properties: { value: { type: "integer" } },
        required: ["value"],
      },
      read_only: true,
      execute: async (args) => (args as { value: number }).value * 2,
    }),
  ],
};
const agent = new Agent(ish, options);
// Pass the options on each call: agent.run("Double 21.")
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use async_trait::async_trait;
use ish_harness::{data_plane::tool_backend::ToolBackend, Agent, OpenAIModel};
use serde_json::{json, Value};

struct DoubleTool;

#[async_trait]
impl ToolBackend for DoubleTool {
    fn name(&self) -> &str {
        "double"
    }

    fn description(&self) -> &str {
        "Double an integer."
    }

    fn schema_json(&self) -> Option<Value> {
        Some(json!({
            "type": "object",
            "properties": { "value": { "type": "integer" } },
            "required": ["value"]
        }))
    }

    fn read_only(&self) -> bool {
        true
    }

    async fn call(&self, arguments: Value) -> Result<String, String> {
        let value = arguments["value"]
            .as_i64()
            .ok_or_else(|| "value must be an integer".to_string())?;
        Ok((value * 2).to_string())
    }
}

fn build_agent(model: Arc<OpenAIModel>) -> Result<Agent, String> {
    Agent::builder(model)
        .name("math_agent")
        .instructions("Use the supplied tool when it helps answer.")
        .tool(Arc::new(DoubleTool))
        .build()
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
res, err := client.Run(ctx, ish.AgentRequest{
		AgentName:    new("math_agent"),
		Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new("Use the supplied tool when it helps answer."),
		UserPrompt:   new("Double 21."),
	Tools: []ish.Tool{{
		Descriptor: ish.AgentRunRequestToolsItem{
			Name:        "double",
			Description: new("Double an integer."),
			ReadOnly:    new(true),
			Parameters: map[string]any{
				"type":       "object",
				"properties": map[string]any{"value": map[string]any{"type": "integer"}},
				"required":   []string{"value"},
			},
		},
		// Numbers arrive as json.Number, not float64.
		Execute: func(ctx context.Context, args map[string]any) (any, error) {
			v, err := args["value"].(json.Number).Int64()
			if err != nil {
				return nil, err
			}
			return v * 2, nil
		},
	}},
})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var schema = JsonDocument.Parse(
    """{"type":"object","properties":{"value":{"type":"integer"}},"required":["value"]}""");

var request = new AgentRequest
{
    AgentName = "math_agent",
    Model = new ModelProviders(ish).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Use the supplied tool when it helps answer.",
    UserPrompt = "Double 21.",
    Tools =
    [
        new Tool
        {
            Name = "double",
            Description = "Double an integer.",
            Parameters = schema.RootElement.Clone(),
            ReadOnly = true,
            Execute = (args, _) => ValueTask.FromResult<object?>(args.GetProperty("value").GetInt64() * 2),
        },
    ],
};
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;

var schema = new ObjectMapper().readTree(
    "{\"type\":\"object\",\"properties\":{\"value\":{\"type\":\"integer\"}},\"required\":[\"value\"]}");

var request = new IshClient.AgentRequest(
        "gpt-4o-mini",
        "Use the supplied tool when it helps answer.",
        "Double 21.")
    .agentName("math_agent")
    .addTool(IshClient.Tool.of(
            "double",
            "Double an integer.",
            schema,
            args -> args.path("value").asLong() * 2)
        .options(new IshClient.AgentToolOptions().readOnly(true)));
```

  </TabItem>
</Tabs>

## Infer a tool from a function

In Python, a plain function or an `@tool` function becomes a tool. The SDK
reads the function's name, docstring, and signature; Rust's
`tool.schema_from_signature` operation turns them into the tool's name,
description, and JSON Schema:

- **Name**: the function name.
- **Description**: the docstring, or `tool: <name>` when there is none.
- **Schema**: one property per parameter. Parameters without a default are
  required; other defaults become the property's `default`.
- **Secrets**: a parameter whose name contains `token`, `secret`, `key`,
  `password`, `auth`, or `credential` is marked `x-ish-secret-input`.

Explicit `name=`, `description=`, and `parameters_schema=` always win.

TypeScript types are not available at run time, so TypeScript exports the same
operation as `toolSchemaFromSignature(client, fn, explicit?)`. It takes the
function facts (name, doc, and parameters with type descriptors and defaults)
and returns `name`, `description`, and `parameters_schema`. Go, C#, and Java
declare the JSON Schema explicitly, as in the example above. Every SDK uses the
same Rust execution and policy rules.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import tool


def get_weather(city: str, days: int = 3) -> str:
    """Get weather for a city."""
    return f"{city}: sunny for {days} days"


weather = tool(get_weather)  # or decorate the function with @tool
print(weather.name)               # get_weather
print(weather.description)        # Get weather for a city.
print(weather.parameters_schema)  # city is required; days defaults to 3
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient } from "ish-harness";

const client = new IshClient();
const schema = client.toolSchemaFromSignature({
  function: {
    name: "get_weather",
    doc: "Get weather for a city.",
    parameters: [
      { name: "city", annotation: { type: "str" } },
      { name: "days", annotation: { type: "int" }, has_default: true, default: 3 },
    ],
  },
});
console.log(schema.name, schema.description, JSON.stringify(schema.parameters_schema));
client.close();
```

  </TabItem>
</Tabs>

## How tool calls are checked

Before a tool runs, the runtime checks its arguments against the declared schema and applies configured permissions and guardrails. If an argument contains an authorized data reference, the runtime resolves it before calling the tool. It checks the result before returning it to the model and can save large output outside the prompt.

Tools that read without changing state may run concurrently when a model requests them together. Tools that write, need approval, or rely on ordered checks run in sequence. For sensitive tools, declare the schema precisely and apply least-privilege permissions.

## Choose tool behavior

| Behavior | Use it for |
| --- | --- |
| Read-only | Looking up data without changing it |
| Parallel-safe | Independent reads that can run together |
| Approval required | Actions that need a person to confirm |
| Skill-gated | Tools that should appear only for an active skill |
| Direct return | A tool whose result should end the agent turn |

Declare the input schema and side effects honestly. The runtime uses those declarations to decide which tools to expose and whether they may run concurrently. See the [API reference](../api-reference/primitives) for advanced tool options and staged execution.

## Tool errors, staged results

A recoverable error is returned to the model as a tool result so it can adjust its next action. A fatal error stops the run when continuing would be unsafe. Staged changes are published only when the result passes configured checks.

Tool callbacks execute in your application. Pair them with [Guardrails](../interceptors/guardrails), [Tool Output Management](../context/tool-output-management), and [skill gating](../skills/agent-integration) when they access sensitive resources.
