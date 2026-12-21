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
| Python | Python 3.11+ and `ish-harness` 0.2.0. The wheel bundles the native library; from a source checkout, run `python3 sdks/generator/generate.py`, then set `ISH_NATIVE_LIBRARY` to the built `libish_core`. |
| TypeScript | Node.js 22+ and `ish-harness` 0.2.0. The npm package bundles the native library; a source checkout needs `python3 sdks/generator/generate.py` and then `npm run build:native`. |
| Rust | Rust 1.97+ and the `ish-harness` 0.2.0 crate. It links the Rust core directly; no shared library is needed. |
| Go | Go 1.26+ with cgo and `github.com/ish-harness/ish-harness/sdks/go` 0.2.0. `go get` fetches the native library of your platform in a per-platform module; on other platforms, build `libish_core` and set `ISH_NATIVE_LIBRARY`. |
| C# | .NET 10+ and the `Ish.Harness` 0.2.0 NuGet package, which bundles the native library for common platforms. |
| Java | JDK 25+ and `io.github.ish-harness:ish-harness` 0.2.0, which bundles the native library for common platforms. |

## No setup

There is no client to open, no options object and nothing to close. An agent is
a value you build from its members, and `agent.run(prompt)` runs it. The same
holds for every other class: `Context()`, `Memory()`, `Sandbox(root_dir="./work")`
and the rest are built from their members and used directly.

- **Required members are positional.** A call passes what it needs, such as the
  prompt of `run`.
- **Optional members are named arguments** in Python, TypeScript and C#
  (`agent.run("And tomorrow?", history=...)`), and a request literal in Go, Java
  and Rust only when one is actually set (`RunWith`, `run_with`).
- **Models are strings.** `"openai:gpt-4o-mini"` names the provider and the model;
  Rust resolves it.
- **Tools are plain functions** wrapped in `Tool` (or `AsyncTool` for an
  `async` function).
- **Results are bare values.** `agent.run` returns an `AgentRunResponse` whose
  `content` holds the final text.

The only differences between the languages are how a call is written: case,
construction syntax, error handling (`must` in Go, `?` in Rust), and the async
model. They are listed in the
[host-ergonomics table](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences).
Snippets on the other pages of this site are complete programs, or imports plus
statements you can paste into a `main`.

## Run an agent

Each example builds an agent for `gpt-4o-mini`, gives it a short system
instruction, runs one prompt, and prints the final text response.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(
    name="assistant",
    model="openai:gpt-4o-mini",
    instructions="Answer clearly and briefly.",
    max_turns=8,
)
result = agent.run("What is the difference between a list and a tuple in Python?")
print(result.content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  name: "assistant",
  model: "openai:gpt-4o-mini",
  instructions: "Answer clearly and briefly.",
  max_turns: 8,
});
const result = agent.run("What is the difference between a list and a tuple in Python?");
console.log(result.content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new()
        .name("assistant")
        .model("openai:gpt-4o-mini")
        .instructions("Answer clearly and briefly.")
        .max_turns(8);
    let result = agent.run("What is the difference between a list and a tuple in Python?")?;
    println!("{}", result.content);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	agent := ish.Agent{
		Name:         new("assistant"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Answer clearly and briefly."),
		MaxTurns:     new(8),
	}
	result, err := agent.Run("What is the difference between a list and a tuple in Python?")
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

var agent = new Agent
{
    Name = "assistant",
    Model = "openai:gpt-4o-mini",
    Instructions = "Answer clearly and briefly.",
    MaxTurns = 8,
};
AgentRunResponse result = agent.Run("What is the difference between a list and a tuple in Python?");
Console.WriteLine(result.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.AgentRunResponse;

public final class Quickstart {
  public static void main(String[] args) throws Exception {
    var agent = new Agent()
        .withName("assistant")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("Answer clearly and briefly.")
        .withMaxTurns(8);
    AgentRunResponse result = agent.run("What is the difference between a list and a tuple in Python?");
    System.out.println(result.getContent());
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

Tools expose application operations to the model. A tool is a `Tool` value: a
name, a description, the parameters (`"order_id: string"` is the short form) and
a plain function that runs when the model selects it. The function receives the
arguments the model chose as plain JSON and a `Cancellation`, and returns any
JSON value. Use `AsyncTool` with an `async` function for work that awaits. Pass
the tools in the agent's `tools` member.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def lookup_order(arguments, cancellation):
    return f"Order {arguments['order_id']} is being prepared."


lookup = Tool("lookup_order", "Look up the current status of an order.", "order_id: string", lookup_order)
agent = Agent(
    name="order_assistant",
    model="openai:gpt-4o-mini",
    instructions="Use the order lookup tool when relevant.",
    tools=[lookup],
)
print(agent.run("Where is order A-104?").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const lookupOrder = (args: Record<string, unknown>) => `Order ${args.order_id} is being prepared.`;

const lookup = new Tool("lookup_order", "Look up the current status of an order.", "order_id: string", lookupOrder);
const agent = new Agent({
  name: "order_assistant",
  model: "openai:gpt-4o-mini",
  instructions: "Use the order lookup tool when relevant.",
  tools: [lookup],
});
console.log(agent.run("Where is order A-104?").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{Map, Value};

type Args = Map<String, Value>;

fn lookup_order(args: Args, _: Cancellation) -> Result<String, Error> {
    Ok(format!("Order {} is being prepared.", args["order_id"]))
}

fn main() -> Result<(), Error> {
    let lookup = Tool::new("lookup_order", "Look up the current status of an order.", "order_id: string", lookup_order);
    let agent = Agent::new()
        .name("order_assistant")
        .model("openai:gpt-4o-mini")
        .instructions("Use the order lookup tool when relevant.")
        .tools([&lookup]);
    println!("{}", agent.run("Where is order A-104?")?.content);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func lookupOrder(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Order %v is being prepared.", args["order_id"]), nil
}

func main() {
	lookup := ish.Tool{
		Name:        "lookup_order",
		Description: "Look up the current status of an order.",
		Parameters:  "order_id: string",
		Function:         lookupOrder,
	}
	agent := ish.Agent{
		Name:         new("order_assistant"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Use the order lookup tool when relevant."),
		Tools:        []ish.Tool{lookup},
	}
	result, err := agent.Run("Where is order A-104?")
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object LookupOrder(JsonObject args, Cancellation cancellation) => $"Order {args["order_id"]} is being prepared.";

var lookup = new Tool("lookup_order", "Look up the current status of an order.", "order_id: string", LookupOrder);
var agent = new Agent
{
    Name = "order_assistant",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use the order lookup tool when relevant.",
    Tools = [lookup],
};
Console.WriteLine(agent.Run("Where is order A-104?").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.Agent;
import io.github.ishharness.Cancellation;
import io.github.ishharness.Tool;
import java.util.List;

public final class OrderAssistant {
  static Object lookupOrder(ObjectNode args, Cancellation cancellation) {
    return "Order " + args.get("order_id").asText() + " is being prepared.";
  }

  public static void main(String[] argv) throws Exception {
    var lookup = new Tool("lookup_order", "Look up the current status of an order.", "order_id: string", (args, cancellation) -> lookupOrder(args, cancellation));
    var agent = new Agent()
        .withName("order_assistant")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("Use the order lookup tool when relevant.")
        .withTools(List.of(lookup));
    System.out.println(agent.run("Where is order A-104?").getContent());
  }
}
```

  </TabItem>
</Tabs>

The short parameter form (`"order_id: string"`) is expanded to a JSON Schema by
Rust, so the name, description, and required parameters come from one place. See
[Tools](../primitives/tools) for schemas, return values, and execution controls.

## Continue learning

- [Language SDKs](./sdks) — setup notes and the scope of cross-SDK validation.
- [Agents](../primitives/agents) — run configuration, streaming, and results.
- [Subagents](../primitives/subagents) — isolated delegation and async fleets.
- [Context](../context) — store state and expose selected values to an agent.
- [Migrating from 0.1.x](../migration) — what each 0.1.8 symbol became.
