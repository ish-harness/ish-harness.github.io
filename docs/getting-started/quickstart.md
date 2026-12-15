---
title: Quickstart
description: "Run your first ish-harness (ISH) agent and register a custom tool in Python, TypeScript, Rust, Go, C#, or Java."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Quickstart

This guide runs a first agent and registers a custom tool against OpenAI in all
six supported languages: **Python**, **TypeScript**, **Rust**, **Go**, **C#**,
and **Java**. See [Language SDKs](./sdks) for install commands, source builds,
and runtime prerequisites.

If you are deciding whether an agent or workflow fits your task, see the
[plain-language adopter guide](../adopter-guide) first.

## Prerequisites

Set an OpenAI API key in your environment before running any example:

```bash
export OPENAI_API_KEY="your-api-key"
```

| Language | Requirement |
| --- | --- |
| Python | Python 3.11+ and `ish-harness` 0.1.6. The wheel bundles the native library; from a source checkout, set `ISH_NATIVE_LIBRARY` to the built `libish_core`. |
| TypeScript | Node.js 22+ and `ish-harness` 0.1.6. The npm package bundles the native library; a source checkout needs `npm run build:native`. |
| Rust | Rust 1.97+ and the `ish-harness` 0.1.6 crate. It links the Rust core directly; no shared library is needed. |
| Go | Go 1.26+ with cgo, and `ISH_NATIVE_LIBRARY` pointing at a built `libish_core`. |
| C# | .NET 10+ and the `Ish.Harness` 0.1.6 NuGet package, which bundles the native library for common platforms. |
| Java | JDK 25+ and `io.github.ish-harness:ish-harness` 0.1.6, which bundles the native library for common platforms. |

## The explicit client

Every SDK has the same shape. You open an `IshClient` with a factory, call
operations on it, and close it. Each operation takes **one typed request** and
returns **one typed response**, and each has a blocking form and an async form
(`agent_run` / `agent_run_async`, `agentRun` / `agentRunAsync`, `AgentRun` /
`AgentRunAsync`).

| Language | Open the client |
| --- | --- |
| Python | `IshClient.open(ClientOptions())`, or `await IshClient.open_async(ClientOptions())` |
| TypeScript | `IshClient.open({})` |
| Rust | `IshClient::open(ClientOptions::default())?` |
| Go | `ish.OpenIshClient(ish.ClientOptions{})` |
| C# | `IshClient.Open(new ClientOptions())` |
| Java | `IshClient.open(new ClientOptions())` |

Java records have no builders: build one with the constructor of its required
members and add optional members with `withX(...)`, for example
`new AgentRunRequest().withUserPrompt("...")`. Snippets on the other pages of
this site are fragments that assume `client` is an open `IshClient`, as in the
programs below.

## Run an agent

Each example opens a client, configures an agent with `gpt-4o-mini`, passes a
short system instruction, runs one prompt, and prints the final text response.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ClientOptions, IshClient, ModelConfig

client = IshClient.open(ClientOptions())
request = AgentRunRequest(
    agent_name="assistant",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Answer clearly and briefly.",
    max_turns=8,
    user_prompt="What is the difference between a list and a tuple in Python?",
)
response = client.agent_run(request, AgentHandlers())
print(response.content)
client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient } from "ish-harness";

const client = IshClient.open({});
const response = await client.agentRunAsync(
  {
    agent_name: "assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Answer clearly and briefly.",
    max_turns: 8,
    user_prompt: "What is the difference between a list and a tuple in Python?",
  },
  { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} },
);
console.log(response.content);
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ClientOptions, Error, IshClient, ModelConfig};

fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let request = AgentRunRequest {
        agent_name: Some("assistant".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some("Answer clearly and briefly.".into()),
        max_turns: Some(8),
        user_prompt: Some("What is the difference between a list and a tuple in Python?".into()),
        ..Default::default()
    };
    let response = client.agent_run(request, AgentHandlers::default(), None)?;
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
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.OpenIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
		AgentName: new("assistant"),
		Model: &ish.ModelConfig{
			Provider: new(ish.ModelConfigProviderOpenaiChat),
			Name:     new("gpt-4o-mini"),
		},
		Instructions: new("Answer clearly and briefly."),
		MaxTurns:     new(int64(8)),
		UserPrompt:   new("What is the difference between a list and a tuple in Python?"),
	}, ish.AgentHandlers{})
	if err != nil {
		panic(err)
	}
	fmt.Println(response.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());
var request = new AgentRunRequest
{
    AgentName = "assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Answer clearly and briefly.",
    MaxTurns = 8,
    UserPrompt = "What is the difference between a list and a tuple in Python?",
};
var response = client.AgentRun(request, new AgentHandlers());
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;

public final class Quickstart {
  public static void main(String[] args) throws Exception {
    try (IshClient client = IshClient.open(new ClientOptions())) {
      AgentRunRequest request = new AgentRunRequest()
          .withAgentName("assistant")
          .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
          .withInstructions("Answer clearly and briefly.")
          .withMaxTurns(8L)
          .withUserPrompt("What is the difference between a list and a tuple in Python?");
      var response = client.agentRun(request, new AgentHandlers(), null);
      System.out.println(response.content());
    }
  }
}
```

  </TabItem>
</Tabs>

The Rust runtime executes the model loop and returns a typed response whose
`content` member holds the final assistant response. Provider names, model
options, and credentials are described in
[Model integrations](../integrations/models).

## Add a tool

Tools expose application operations to the model. A host tool is a
`ToolDescriptor` (name, description, JSON Schema) paired with a `ToolHandler`
that runs it. Pass the tools in the `AgentHandlers` you give to `agent_run`.
Every SDK builds handlers the same way: `ToolHandler.blocking(...)` for a
function that returns directly, `ToolHandler.asynchronous(...)` for an async
function (with the async form of the call).

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ClientOptions, HostTool, IshClient, ModelConfig, ToolDescriptor, ToolHandler


def lookup_order(name, arguments, cancellation):
    return f"Order {arguments['order_id']} is being prepared."


lookup_tool = HostTool(
    descriptor=ToolDescriptor(
        name="lookup_order",
        description="Look up the current status of an order.",
        parameters={
            "type": "object",
            "properties": {"order_id": {"type": "string"}},
            "required": ["order_id"],
        },
    ),
    handler=ToolHandler.blocking(lookup_order),
)
client = IshClient.open(ClientOptions())
request = AgentRunRequest(
    agent_name="order_assistant",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Use the order lookup tool when relevant.",
    user_prompt="Where is order A-104?",
)
response = client.agent_run(request, AgentHandlers(tools=[lookup_tool]))
print(response.content)
client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, ToolHandler } from "ish-harness";

const client = IshClient.open({});
const lookupTool = {
  descriptor: {
    name: "lookup_order",
    description: "Look up the current status of an order.",
    parameters: {
      type: "object",
      properties: { order_id: { type: "string" } },
      required: ["order_id"],
    },
  },
  handler: ToolHandler.blocking((_name, args) => `Order ${(args as { order_id: string }).order_id} is being prepared.`),
};
const response = await client.agentRunAsync(
  {
    agent_name: "order_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Use the order lookup tool when relevant.",
    user_prompt: "Where is order A-104?",
  },
  { tools: [lookupTool], workflows: [], hostSubagents: [], hostPersistence: {} },
);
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
use serde_json::json;

fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let lookup_tool = HostTool {
        descriptor: ToolDescriptor {
            name: Some("lookup_order".into()),
            description: Some("Look up the current status of an order.".into()),
            parameters: serde_json::from_value(json!({
                "type": "object",
                "properties": { "order_id": { "type": "string" } },
                "required": ["order_id"]
            }))
            .ok(),
            ..Default::default()
        },
        handler: ToolHandler::blocking(|_name, arguments, _cancel| {
            let order_id = arguments["order_id"].as_str().unwrap_or_default();
            Ok(Json::String(format!("Order {order_id} is being prepared.")))
        }),
    };
    let request = AgentRunRequest {
        agent_name: Some("order_assistant".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some("Use the order lookup tool when relevant.".into()),
        user_prompt: Some("Where is order A-104?".into()),
        ..Default::default()
    };
    let handlers = AgentHandlers { tools: vec![lookup_tool], ..Default::default() };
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
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.OpenIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	lookupTool := ish.HostTool{
		Descriptor: ish.ToolDescriptor{
			Name:        new("lookup_order"),
			Description: new("Look up the current status of an order."),
			Parameters: map[string]any{
				"type":       "object",
				"properties": map[string]any{"order_id": map[string]any{"type": "string"}},
				"required":   []string{"order_id"},
			},
		},
		Handler: ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
			args, _ := arguments.(map[string]any)
			return fmt.Sprintf("Order %v is being prepared.", args["order_id"]), nil
		}),
	}
	response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
		AgentName: new("order_assistant"),
		Model: &ish.ModelConfig{
			Provider: new(ish.ModelConfigProviderOpenaiChat),
			Name:     new("gpt-4o-mini"),
		},
		Instructions: new("Use the order lookup tool when relevant."),
		UserPrompt:   new("Where is order A-104?"),
	}, ish.AgentHandlers{Tools: []ish.HostTool{lookupTool}})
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
    """{"type":"object","properties":{"order_id":{"type":"string"}},"required":["order_id"]}""");
var lookupTool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "lookup_order",
        Description = "Look up the current status of an order.",
        Parameters = schema,
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement($"Order {arguments.GetProperty("order_id").GetString()} is being prepared.")),
};
var request = new AgentRunRequest
{
    AgentName = "order_assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Use the order lookup tool when relevant.",
    UserPrompt = "Where is order A-104?",
};
var response = client.AgentRun(request, new AgentHandlers { Tools = [lookupTool] });
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.HostTool;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.List;
import java.util.Map;

public final class OrderAssistant {
  public static void main(String[] args) throws Exception {
    ObjectMapper mapper = new ObjectMapper();
    ToolDescriptor descriptor = new ToolDescriptor()
        .withName("lookup_order")
        .withDescription("Look up the current status of an order.")
        .withParameters(Map.<String, JsonNode>of(
            "type", mapper.valueToTree("object"),
            "properties", mapper.readTree("{\"order_id\":{\"type\":\"string\"}}"),
            "required", mapper.valueToTree(List.of("order_id"))));
    HostTool lookupTool = new HostTool(descriptor, ToolHandler.blocking(
        (name, arguments, cancel) -> mapper.valueToTree(
            "Order " + arguments.path("order_id").asText() + " is being prepared.")));

    try (IshClient client = IshClient.open(new ClientOptions())) {
      AgentRunRequest request = new AgentRunRequest()
          .withAgentName("order_assistant")
          .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
          .withInstructions("Use the order lookup tool when relevant.")
          .withUserPrompt("Where is order A-104?");
      var response = client.agentRun(request, new AgentHandlers().withTools(List.of(lookupTool)), null);
      System.out.println(response.content());
    }
  }
}
```

  </TabItem>
</Tabs>

Every SDK can also build a tool schema from a function description with the
`tool.schema_from_signature` operation, so the name, description, and required
parameters come from Rust. See [Tools](../primitives/tools) for schemas, return
values, and execution controls.

## Continue learning

- [Language SDKs](./sdks) — setup notes and the scope of cross-SDK validation.
- [Agents](../primitives/agents) — run configuration, streaming, and results.
- [Subagents](../primitives/subagents) — isolated delegation and async fleets.
- [Context](../context) — store state and expose selected values to an agent.
