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
| Python | Python 3.11+ and `ish-harness` 0.1.3. From a source checkout, set `ISH_NATIVE_LIBRARY` to the built `libish_core`. |
| TypeScript | Node.js 22+ and `ish-harness` 0.1.3. The npm package bundles the native library; a source checkout needs `npm run build:native`. |
| Rust | Rust 1.97+ and the `ish-harness` crate. |
| Go | Go 1.26+ with cgo, and `ISH_NATIVE_LIBRARY` pointing at a built `libish_core`. |
| C# | .NET 10+. The NuGet package bundles the native library for common platforms. |
| Java | JDK 25+. The jar bundles the native library for common platforms. |

## Run an agent

Each example configures an agent with `gpt-4o-mini`, passes a short system
instruction, runs one prompt, and prints the final text response.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent


async def main() -> None:
    agent = Agent(
        name="assistant",
        model="gpt-4o-mini",
        instructions="Answer clearly and briefly.",
        max_turns=8,
    )
    try:
        result = await agent.run(
            "What is the difference between a list and a tuple in Python?"
        )
        print(result.content)
    finally:
        agent.close()


if __name__ == "__main__":
    asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

async function main(): Promise<void> {
  const agent = new Agent();
  try {
    const result = await agent.run(
      "What is the difference between a list and a tuple in Python?",
      {
        name: "assistant",
        model: { provider: "openai_chat", name: "gpt-4o-mini" },
        instructions: "Answer clearly and briefly.",
        max_turns: 8,
      },
    );
    console.log(result.content);
  } finally {
    agent.close();
  }
}

main().catch(console.error);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::{env, io, sync::Arc};
use ish_harness::{Agent, OpenAIModel};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.2,
    );
    let agent = Agent::builder(Arc::new(model))
        .name("assistant")
        .instructions("Answer clearly and briefly.")
        .max_turns(8)
        .build()
        .map_err(io::Error::other)?;

    let result = agent
        .run("What is the difference between a list and a tuple in Python?")
        .await
        .map_err(io::Error::other)?;
    println!("{}", result.content);
    Ok(())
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
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	agent := ish.NewAgent(client)
	result, err := agent.Run(context.Background(), ish.AgentRequest{
		Request: ish.AgentRunRequest{
			AgentName: new("assistant"),
			Model: &ish.AgentRunRequestModel{
				Provider: new(ish.AgentRunRequestModelProviderOpenaiChat),
				Name:     new("gpt-4o-mini"),
			},
			SystemPrompt: new("Answer clearly and briefly."),
			UserPrompt:   new("What is the difference between a list and a tuple in Python?"),
			MaxTurns:     new(int64(8)),
		},
	})
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
var result = ish.Run(new AgentRunRequest
{
    AgentName = "assistant",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Answer clearly and briefly.",
    UserPrompt = "What is the difference between a list and a tuple in Python?",
    MaxTurns = 8,
});

Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import io.github.ishharness.IshClient;

public final class Quickstart {
  public static void main(String[] args) {
    try (IshClient ish = IshClient.load()) {
      var request = new IshClient.AgentRequest(
              "gpt-4o-mini",
              "Answer clearly and briefly.",
              "What is the difference between a list and a tuple in Python?")
          .provider("openai_chat")
          .agentName("assistant")
          .maxTurns(8);

      JsonNode result = ish.runAgent(request);
      System.out.println(result.path("content").asText());
    }
  }
}
```

  </TabItem>
</Tabs>

The Rust runtime executes the model loop and returns a result whose `content`
field contains the final assistant response. Go returns a typed
`*ish.AgentRunResponse`; C# and Java return the result as JSON. Provider names,
model options, and credentials are described in
[Model integrations](../integrations/models).

## Add a tool

Tools expose application operations to the model. How you describe a tool's
parameters depends on the language:

- **Python:** pass a plain function, or decorate it with `@tool` to set
  options. The Rust core infers the tool name, description, and JSON Schema
  from the signature and docstring through the `tool.schema_from_signature`
  operation.
- **TypeScript, Go, C#, and Java:** register an explicit JSON Schema next to
  the host callback.
- **Rust:** implement the `ToolBackend` trait.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, tool


@tool
async def lookup_order(order_id: str) -> str:
    """Look up the current status of an order."""
    return f"Order {order_id} is being prepared."


async def main() -> None:
    agent = Agent(
        name="order_assistant",
        model="gpt-4o-mini",
        instructions="Use the order lookup tool when relevant.",
        tools=[lookup_order],
    )
    try:
        result = await agent.run("Where is order A-104?")
        print(result.content)
    finally:
        agent.close()


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent();
try {
  const result = await agent.run("Where is order A-104?", {
    name: "order_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Use the order lookup tool when relevant.",
    tools: [
      {
        name: "lookup_order",
        description: "Look up the current status of an order.",
        parameters: {
          type: "object",
          properties: { order_id: { type: "string" } },
          required: ["order_id"],
        },
        execute: async (args) => {
          const { order_id } = args as { order_id: string };
          return `Order ${order_id} is being prepared.`;
        },
      },
    ],
  });
  console.log(result.content);
} finally {
  agent.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::{env, io, sync::Arc};
use async_trait::async_trait;
use ish_harness::{data_plane::tool_backend::ToolBackend, Agent, OpenAIModel};
use serde_json::{json, Value};

struct LookupOrder;

#[async_trait]
impl ToolBackend for LookupOrder {
    fn name(&self) -> &str {
        "lookup_order"
    }

    fn description(&self) -> &str {
        "Look up the current status of an order."
    }

    fn schema_json(&self) -> Option<Value> {
        Some(json!({
            "type": "object",
            "properties": { "order_id": { "type": "string" } },
            "required": ["order_id"]
        }))
    }

    async fn call(&self, arguments: Value) -> Result<String, String> {
        let order_id = arguments["order_id"]
            .as_str()
            .ok_or_else(|| "order_id must be a string".to_string())?;
        Ok(format!("Order {order_id} is being prepared."))
    }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.2,
    );
    let agent = Agent::builder(Arc::new(model))
        .name("order_assistant")
        .instructions("Use the order lookup tool when relevant.")
        .tool(Arc::new(LookupOrder))
        .build()
        .map_err(io::Error::other)?;

    let result = agent
        .run("Where is order A-104?")
        .await
        .map_err(io::Error::other)?;
    println!("{}", result.content);
    Ok(())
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
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	lookupOrder := ish.AgentTool{
		Descriptor: ish.AgentRunRequestToolsItem{
			Name:        "lookup_order",
			Description: new("Look up the current status of an order."),
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"order_id": map[string]any{"type": "string"},
				},
				"required": []string{"order_id"},
			},
		},
		Execute: func(ctx context.Context, args map[string]any) (any, error) {
			return fmt.Sprintf("Order %v is being prepared.", args["order_id"]), nil
		},
	}

	agent := ish.NewAgent(client)
	result, err := agent.Run(context.Background(), ish.AgentRequest{
		Request: ish.AgentRunRequest{
			AgentName: new("order_assistant"),
			Model: &ish.AgentRunRequestModel{
				Provider: new(ish.AgentRunRequestModelProviderOpenaiChat),
				Name:     new("gpt-4o-mini"),
			},
			SystemPrompt: new("Use the order lookup tool when relevant."),
			UserPrompt:   new("Where is order A-104?"),
		},
		Tools: []ish.AgentTool{lookupOrder},
	})
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var ish = new IshClient();
using var schemaDoc = JsonDocument.Parse(
    """{"type":"object","properties":{"order_id":{"type":"string"}},"required":["order_id"]}""");

var result = ish.Run(new AgentRunRequest
{
    AgentName = "order_assistant",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Use the order lookup tool when relevant.",
    UserPrompt = "Where is order A-104?",
    Tools =
    [
        new AgentTool
        {
            Name = "lookup_order",
            Description = "Look up the current status of an order.",
            Parameters = schemaDoc.RootElement.Clone(),
            Execute = (args, _) =>
            {
                var orderId = args.GetProperty("order_id").GetString();
                return ValueTask.FromResult<object?>($"Order {orderId} is being prepared.");
            },
        },
    ],
});

Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;

public final class OrderAssistant {
  public static void main(String[] args) throws Exception {
    var schema = new ObjectMapper().readTree(
        "{\"type\":\"object\",\"properties\":{\"order_id\":{\"type\":\"string\"}},\"required\":[\"order_id\"]}");

    try (IshClient ish = IshClient.load()) {
      var request = new IshClient.AgentRequest(
              "gpt-4o-mini",
              "Use the order lookup tool when relevant.",
              "Where is order A-104?")
          .provider("openai_chat")
          .agentName("order_assistant")
          .tool(
              "lookup_order",
              "Look up the current status of an order.",
              schema,
              toolArgs -> "Order " + toolArgs.path("order_id").asText() + " is being prepared.");

      JsonNode result = ish.runAgent(request);
      System.out.println(result.path("content").asText());
    }
  }
}
```

  </TabItem>
</Tabs>

TypeScript can apply the same inference rules as Python. Describe the function
and call `toolSchemaFromSignature`; explicit values you pass win:

```typescript
import { createClient, toolSchemaFromSignature } from "ish-harness";

const client = createClient();
try {
  const schema = toolSchemaFromSignature(client, {
    name: "lookup_order",
    doc: "Look up the current status of an order.",
    parameters: [{ name: "order_id", annotation: { type: "str" } }],
  });
  console.log(JSON.stringify(schema));
} finally {
  client.close();
}
```

This prints the name, the description, and a `parameters_schema` that marks
`order_id` as a required string.

See [Tools](../primitives/tools) for schemas, return values, and execution
controls.

## Continue learning

- [Language SDKs](./sdks) — setup notes and the scope of cross-SDK validation.
- [Agents](../primitives/agents) — run configuration, streaming, and results.
- [Subagents](../primitives/subagents) — isolated delegation and async fleets.
- [Context](../context) — store state and expose selected values to an agent.
