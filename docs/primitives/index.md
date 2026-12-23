---
id: index
title: Core Primitives
description: "Choose between autonomous agents and deterministic durable workflows, then explore the core ISH building blocks."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Core primitives

Start with the choice that shapes the rest of your application:

- Use an **agent** (an `Agent` value, run with `agent.run(prompt)`) when the
  model should decide which tool to call next.
- Use a **durable workflow** when your code should decide which step runs next.
  Every SDK exposes it as the `Workflow` class.

The example below runs an agent with one tool. It needs a configured model
provider.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def double(arguments, cancellation):
    return arguments["value"] * 2


agent = Agent(
    name="math_assistant",
    model="openai:gpt-4o-mini",
    instructions="Use the supplied tool when computing values.",
    tools=[Tool("double", "Double an integer.", "value: integer", double)],
)
print(agent.run("Double 21.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const double = (args: Record<string, unknown>) => Number(args.value) * 2;

const agent = new Agent({
  name: "math_assistant",
  model: "openai:gpt-4o-mini",
  instructions: "Use the supplied tool when computing values.",
  tools: [new Tool("double", "Double an integer.", "value: integer", double)],
});
console.log(agent.run("Double 21.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{Map, Value};

fn double(args: Map<String, Value>, _: Cancellation) -> Result<i64, Error> {
    Ok(args["value"].as_i64().unwrap_or(0) * 2)
}

fn main() -> Result<(), Error> {
    let double_tool = Tool::new("double", "Double an integer.", "value: integer", double);
    let agent = Agent::new()
        .name("math_assistant")
        .model("openai:gpt-4o-mini")
        .instructions("Use the supplied tool when computing values.")
        .tools([&double_tool]);
    println!("{}", agent.run("Double 21.")?.content);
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

func double(args map[string]any, _ *ish.Cancellation) (any, error) {
	value, _ := args["value"].(int64) // a whole number arrives as int64
	return value * 2, nil
}

func main() {
	agent := ish.Agent{
		Name:         new("math_assistant"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Use the supplied tool when computing values."),
		Tools:        []ish.Tool{{Name: "double", Description: "Double an integer.", Parameters: "value: integer", Function: double}},
	}
	result, err := agent.Run("Double 21.")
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

static object DoubleValue(JsonObject args, Cancellation c) => (long)args["value"]! * 2;

var agent = new Agent
{
    Name = "math_assistant",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use the supplied tool when computing values.",
    Tools = [new Tool("double", "Double an integer.", "value: integer", DoubleValue)],
};
Console.WriteLine(agent.Run("Double 21.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Tool;
import java.util.List;

var agent = new Agent()
    .withName("math_assistant")
    .withModel("openai:gpt-4o-mini")
    .withInstructions("Use the supplied tool when computing values.")
    .withTools(List.of(new Tool("double", "Double an integer.", "value: integer",
        (args, cancellation) -> args.get("value").asLong() * 2)));
System.out.println(agent.run("Double 21.").getContent());
```

  </TabItem>
</Tabs>

Agents and workflows both run as Rust runtime operations. Nothing has to be
opened or closed first: an `Agent` is a value built from its members, and the model is a
`provider:name` string. Every SDK is generated from the same description of the
Rust core, so the six public APIs expose the same classes, members, and errors;
only the
[host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences)
(async model, error wrappers, cleanup syntax, and similar) differs by language.
Add tools, context, memory, permissions, and persistence as needed.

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
| Share facts or documents with tools and subagents | [`Context`](../context/blackboard) | State is stored separately from the conversation |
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
| `Context` | Shared values and documents | Tools or subagents need common task data |
| Skills and memory | Reusable instructions and durable facts | Agents need repository or domain knowledge |
| Persistence | Run history and checkpoints | You need inspection, resume, or recovery |

## Continue reading

- [Agents](./agents)
- [Tools](./tools)
- [Subagents](./subagents)
- [Interceptors](../interceptors)
- [Durable workflows](../workflows)
- [Context](../context)
