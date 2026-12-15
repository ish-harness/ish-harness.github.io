---
id: index
title: Core Primitives
description: "Choose between autonomous agents and deterministic durable workflows, then explore the core ISH building blocks."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Core primitives

Start with the choice that shapes the rest of your application:

- Use an **agent run** (`client.agent_run`, or `agentRun`, `AgentRun` in the
  other SDKs) when the model should decide which tool to call next.
- Use a **durable workflow** when your code should decide which step runs next.
  Every SDK exposes it as the generated `DurableWorkflow` class.

The example below runs an agent with one tool. It needs a configured model
provider.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    ClientOptions,
    HostTool,
    IshClient,
    ModelConfig,
    ToolDescriptor,
    ToolHandler,
)


def double(name, arguments, cancellation):
    return arguments["value"] * 2


client = IshClient.open(ClientOptions())
handlers = AgentHandlers(
    tools=[
        HostTool(
            descriptor=ToolDescriptor(
                name="double",
                description="Double an integer.",
                parameters={
                    "type": "object",
                    "properties": {"value": {"type": "integer"}},
                    "required": ["value"],
                },
            ),
            handler=ToolHandler.blocking(double),
        )
    ]
)
request = AgentRunRequest(
    agent_name="math_assistant",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Use the supplied tool when computing values.",
    user_prompt="Double 21.",
)
response = client.agent_run(request, handlers)
print(response.content)
client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, ToolHandler } from "ish-harness";

const client = IshClient.open({});
const double = {
  descriptor: {
    name: "double",
    description: "Double an integer.",
    parameters: {
      type: "object",
      properties: { value: { type: "integer" } },
      required: ["value"],
    },
  },
  handler: ToolHandler.blocking((_name, args) => (args as { value: number }).value * 2),
};
const handlers = { tools: [double], workflows: [], hostSubagents: [], hostPersistence: {} };
const request = {
  agent_name: "math_assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Use the supplied tool when computing values.",
  user_prompt: "Double 21.",
};

const response = await client.agentRunAsync(request, handlers);
console.log(response.content);
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{
    AgentHandlers, AgentRunRequest, ClientOptions, Error, HostTool, IshClient, Json, ModelConfig,
    ToolDescriptor, ToolHandler,
};

fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let handlers = AgentHandlers {
        tools: vec![HostTool {
            descriptor: ToolDescriptor {
                name: Some("double".into()),
                description: Some("Double an integer.".into()),
                parameters: Some(
                    serde_json::from_value(serde_json::json!({
                        "type": "object",
                        "properties": { "value": { "type": "integer" } },
                        "required": ["value"]
                    }))
                    .unwrap(),
                ),
                ..Default::default()
            },
            handler: ToolHandler::blocking(|_name, arguments, _cancel| {
                let value = arguments["value"].as_i64().unwrap_or(0);
                Ok(Json::from(value * 2))
            }),
        }],
        ..Default::default()
    };
    let request = AgentRunRequest {
        agent_name: Some("math_assistant".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some("Use the supplied tool when computing values.".into()),
        user_prompt: Some("Double 21.".into()),
        ..Default::default()
    };
    let response = client.agent_run(request, handlers, None)?;
    println!("{}", response.content);
    client.close()
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.OpenIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	name, description := "double", "Double an integer."
	handlers := ish.AgentHandlers{
		Tools: []ish.HostTool{{
			Descriptor: ish.ToolDescriptor{
				Name:        &name,
				Description: &description,
				Parameters: map[string]any{
					"type":       "object",
					"properties": map[string]any{"value": map[string]any{"type": "integer"}},
					"required":   []string{"value"},
				},
			},
			Handler: ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
				args, _ := arguments.(map[string]any)
				number, _ := args["value"].(json.Number) // JSON numbers arrive as json.Number
				value, err := number.Int64()
				if err != nil {
					return nil, err
				}
				return value * 2, nil
			}),
		}},
	}
	agentName, instructions, prompt := "math_assistant", "Use the supplied tool when computing values.", "Double 21."
	provider, model := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini"
	response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
		AgentName:    &agentName,
		Model:        &ish.ModelConfig{Provider: &provider, Name: &model},
		Instructions: &instructions,
		UserPrompt:   &prompt,
	}, handlers)
	if err != nil {
		panic(err)
	}
	fmt.Println(response.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());

var schema = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(
    """{"type":"object","properties":{"value":{"type":"integer"}},"required":["value"]}""");
var handlers = new AgentHandlers
{
    Tools =
    [
        new HostTool
        {
            Descriptor = new ToolDescriptor
            {
                Name = "double",
                Description = "Double an integer.",
                Parameters = schema,
            },
            Handler = ToolHandler.Blocking((name, arguments, cancellationToken) =>
                JsonSerializer.SerializeToElement(arguments.GetProperty("value").GetInt64() * 2)),
        },
    ],
};
var request = new AgentRunRequest
{
    AgentName = "math_assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Use the supplied tool when computing values.",
    UserPrompt = "Double 21.",
};
var response = client.AgentRun(request, handlers);
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.HostTool;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.List;
import java.util.Map;

ObjectMapper mapper = new ObjectMapper();
ToolHandler doubler = ToolHandler.blocking(
    (name, arguments, cancel) -> mapper.valueToTree(arguments.path("value").asLong() * 2));
ToolDescriptor descriptor = new ToolDescriptor()
    .withName("double")
    .withDescription("Double an integer.")
    .withParameters(Map.<String, JsonNode>of(
        "type", mapper.valueToTree("object"),
        "properties", mapper.readTree("{\"value\":{\"type\":\"integer\"}}"),
        "required", mapper.valueToTree(List.of("value"))));
AgentHandlers handlers = new AgentHandlers().withTools(List.of(new HostTool(descriptor, doubler)));
AgentRunRequest request = new AgentRunRequest()
    .withAgentName("math_assistant")
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withInstructions("Use the supplied tool when computing values.")
    .withUserPrompt("Double 21.");
var response = client.agentRun(request, handlers, null);
System.out.println(response.content());
```

  </TabItem>
</Tabs>

Agents and workflows both use shared Rust runtime operations for portable
execution and state. SDKs also adapt user callbacks, language runtimes, and native or
HTTP/MCP transports. Public APIs and adapter
behavior can differ by language. Add tools, context, memory, permissions, and
persistence as needed.

## Shared execution model

Your application starts an agent or workflow. During execution, both can call
tools and use the same context and persistence facilities. Large values can be
kept outside the model conversation and fetched by the runtime when a tool needs
them.

```mermaid
flowchart LR
    App["Application"] --> Run{"Choose execution style"}
    Run --> Agent["Agent: model chooses actions"]
    Run --> Workflow["Workflow follows steps"]
    Agent --> Tools["Tools and configured policies"]
    Workflow --> Tools
    Agent <--> Context["Shared context and memory"]
    Workflow <--> Context
    Agent --> Store["Optional persistence"]
    Workflow --> Store
```

The diagram shows shared building blocks, not a required setup. An agent can
run without a database, and a workflow can use an in-memory store for local
work. Persistence is needed when you want state to survive process restarts.

## Choose the right primitive

| Need | Start with | Why |
| --- | --- | --- |
| Let a model choose tools based on results | [Agent run](./agents) | The next action can change as the model learns |
| Run known steps and branches with replay | [Durable workflow](../workflows) | Application-defined control flow is checkpointed |
| Share facts or documents with tools and subagents | [`ContextStore`](../context/blackboard) | State is stored separately from the conversation |
| Limit or approve sensitive tool calls | [Permissions and guardrails](../interceptors/guardrails) | Policy is applied around tool execution |
| Keep large results out of later prompts | [Tool output management](../context/tool-output-management) | Results can be stored and referenced compactly |

The runtime cannot guarantee that a model request succeeds or that a separate
service accepted an action only once. For actions such as sending a payment,
use a request ID that makes retries safe, or check the service's status before
retrying after an interruption.

## Building block ownership

| Building block | Owns | Add it when you need |
| --- | --- | --- |
| Agent run | Model and tool loop | The next action depends on model output |
| Durable workflow | Named steps and replay | The sequence is known and must survive restarts |
| `ContextStore` | Shared values and documents | Tools or subagents need common task data |
| Skills and memory | Reusable instructions and durable facts | Agents need repository or domain knowledge |
| Persistence | Run history and checkpoints | You need inspection, resume, or recovery |

## Continue reading

- [Agents](./agents)
- [Tools](./tools)
- [Subagents](./subagents)
- [Interceptors](../interceptors)
- [Durable workflows](../workflows)
- [Context](../context)
