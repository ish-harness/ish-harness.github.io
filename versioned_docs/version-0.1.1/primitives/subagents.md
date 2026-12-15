---
id: subagents
title: Subagents
description: "Delegate focused work to subagents with separate instructions and working context."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Subagents

A subagent lets an agent delegate a focused task to another agent with its own
working context. Use synchronous delegation when the parent needs the result
before continuing. Use background delegation when several tasks can run while
the parent does other work:

## Define a portable subagent

Use a declarative definition when the child should be configured the same way
across SDKs. Python also accepts an in-process `Agent` instance as a child;
that host-language composition is Python-specific.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, SubagentDefinition, tool


@tool
def lookup_status(service: str) -> str:
    """Return the current status for a service."""
    return f"{service}: operational"

# Build a coordinator with a declarative child agent.
coordinator = Agent(
    name="coordinator",
    model="gpt-4o-mini",
    instructions="Delegate service checks when useful and summarize the result.",
    tools=[lookup_status],
    subagents=[
        SubagentDefinition(
            name="service_researcher",
            description="Check the current status of a service.",
            instructions="Check the service status using lookup_status and report concisely.",
            tools=["lookup_status"],
            max_turns=6,
            return_direct=True,
        )
    ],
)

```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const coordinator = new Agent({
  name: "coordinator",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Delegate service checks when useful and summarize the result.",
  tools: [
    {
      name: "lookup_status",
      description: "Return the current status of a service.",
      parameters: {
        type: "object",
        properties: { service: { type: "string" } },
        required: ["service"],
      },
      execute: async (args) => {
        const { service } = args as { service: string };
        return `${service}: operational`;
      },
    },
  ],
  subagents: [
    {
      name: "service_researcher",
      description: "Check the current status of a service.",
      instructions: "Check the service status using lookup_status and report concisely.",
      tools: ["lookup_status"],
      max_turns: 6,
      return_direct: true,
    },
  ],
});
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::{
    data_plane::tool_backend::ToolBackend,
    subagents::build_dispatch_tool,
    Agent, OpenAIModel, RunnerConfig,
};
use serde_json::json;

fn build_coordinator(
    model: Arc<OpenAIModel>,
    parent_tools: Vec<Arc<dyn ToolBackend>>,
) -> Result<Agent, String> {
    let model_dyn: Arc<dyn ish_harness::ModelBackend> = model.clone();
    let definitions = json!([
        {
            "name": "service_researcher",
            "description": "Check the current status of a service.",
            "instructions": "Check the service status using lookup_status and report concisely.",
            "tools": ["lookup_status"],
            "max_turns": 6,
            "return_direct": true
        }
    ]);

    let mut tools = parent_tools;
    if let Some(task_tool) = build_dispatch_tool(
        &definitions,
        &model_dyn,
        &tools,
        &RunnerConfig::default(),
        0,
        Vec::new(),
        3,
        false,
        0,
    )? {
        tools.push(task_tool);
    }

    Agent::builder(model)
        .name("coordinator")
        .instructions("Delegate service checks when useful and summarize the result.")
        .tools(tools)
        .build()
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
coordinator := ish.NewAgent(client, ish.AgentRunRequest{
	AgentName:    "coordinator",
	Model:        &ish.AgentModel{Provider: "openai_chat", Name: "gpt-4o-mini"},
	SystemPrompt: ish.StringPtr("Delegate service checks when useful and summarize the result."),
	Tools: []ish.AgentTool{
		{
			Name:        "lookup_status",
			Description: "Return the current status for a service.",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"service": map[string]any{"type": "string"},
				},
				"required": []string{"service"},
			},
			Execute: func(ctx context.Context, args map[string]any) (any, error) {
				return fmt.Sprintf("%v: operational", args["service"]), nil
			},
		},
	},
	Subagents: []ish.AgentSubagent{
		{
			Name:         "service_researcher",
			Description:  "Check the current status of a service.",
			Instructions: "Check the service status using lookup_status and report concisely.",
			Tools:        []string{"lookup_status"},
			MaxTurns:     ish.IntPtr(6),
			ReturnDirect: ish.BoolPtr(true),
		},
	},
})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var schema = JsonDocument.Parse(
    """{"type":"object","properties":{"service":{"type":"string"}},"required":["service"]}""");

var request = new AgentRunRequest
{
    AgentName = "coordinator",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Delegate service checks when useful and summarize the result.",
    UserPrompt = "Check the status of billing-api.",
    Tools =
    [
        new AgentTool
        {
            Name = "lookup_status",
            Description = "Return the current status for a service.",
            Parameters = schema.RootElement.Clone(),
            Execute = (args, _) => ValueTask.FromResult<object?>(
                $"{args.GetProperty("service").GetString()}: operational"),
        },
    ],
    Subagents =
    [
        new AgentSubagent
        {
            Name = "service_researcher",
            Description = "Check the current status of a service.",
            Instructions = "Check the service status using lookup_status and report concisely.",
            Tools = ["lookup_status"],
            MaxTurns = 6,
            ReturnDirect = true,
        },
    ],
};
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;
import java.util.List;

var schema = new ObjectMapper().readTree(
    "{\"type\":\"object\",\"properties\":{\"service\":{\"type\":\"string\"}},\"required\":[\"service\"]}");

var child = new IshClient.AgentSubagent(
        "service_researcher",
        "Check the service status using lookup_status and report concisely.")
    .description("Check the current status of a service.")
    .tools(List.of("lookup_status"))
    .maxTurns(6)
    .returnDirect(true);

var request = new IshClient.AgentRequest(
        "gpt-4o-mini",
        "Delegate service checks when useful and summarize the result.",
        "Check the status of billing-api.")
    .provider("openai_chat")
    .agentName("coordinator")
    .tool(
        "lookup_status",
        "Return the current status for a service.",
        schema,
        args -> args.path("service").asText() + ": operational")
    .subagents(List.of(child));
```

  </TabItem>
</Tabs>

1. **Synchronous isolated delegation (`task` / `SubagentDispatchTool`):** The
   parent delegates a focused subtask, blocks for the child's completion, and
   receives the child's final content.
2. **Parallel background delegation (`AsyncDelegationFleet`):** The parent
   launches multiple non-blocking child runs tracked durably in `AsyncJobStore`
   (`ish_async_jobs` in SQLite WAL) and checks, updates, cancels, or reconciles
   them across turns.

## How delegation works

The runtime creates an isolated child run for each definition while reusing the configured tool implementations. It enforces context boundaries and recursion limits consistently across SDKs:

```mermaid
flowchart LR
    Parent["Parent agent"] -->|delegates task| Child["Subagent with isolated context"]
    Child -->|uses its tools| Work["Perform focused work"]
    Work -->|returns a report| Parent
    Parent -->|continues with report| Model["Next model turn"]
```

### What is shared

A child receives only the tools and context configured for it. It cannot modify the parent's context directly. The parent receives the child's final report and can decide how to use it. Nested delegation is allowed only when explicitly configured and is bounded to prevent runaway recursion.

For background work, `AsyncDelegationFleet` exposes six tools to launch, check,
update, cancel, list, and reconcile tasks. Rust supplies those tool schemas,
validates the requested actions, owns durable job state and result formatting,
and persists jobs when a database path is supplied. The language adapters only
register and schedule the host callback that performs each child task. If a
process stops during a task, inspect external effects before reconciling or
retrying it.

## Isolated child subagents

Portable subagent definitions share Rust-owned task schemas, tool allowlists,
context scoping, recursion limits, and direct-return behavior. A
`AsyncDelegationFleet` callback is different: the host SDK invokes the
application's callback, while Rust provides the callback's job, validates its
result transition, and records the outcome.



## Parallel background delegation (`AsyncDelegationFleet`)

When a coordinator needs to launch multiple independent subagent tasks
concurrently and check, update, cancel, or reconcile them across turns, use
`AsyncDelegationFleet`. Each launched task runs in the background. The default
job store is in memory; pass a SQLite database path to retain job records
across process restarts. The Rust runtime owns the six model-callable tool
schemas and the job action/state transitions:

| Tool | Purpose |
| --- | --- |
| `launch_subagent` | Start a background task |
| `check_subagent` | Read task status and result |
| `update_subagent` | Add guidance to a task |
| `cancel_subagent` | Stop a running task |
| `list_subagents` | Review known tasks |
| `reconcile_subagent` | Record a verified outcome after interruption |

If a process exits while one of its callbacks is still running, Rust marks that
job interrupted when the durable store is reopened. Reconcile it only after
checking whether its external work took effect. SQLite claims and leases are
available for workers using the job-store APIs; `AsyncDelegationFleet` itself
schedules callbacks in the current host process.


<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, AsyncDelegationFleet

async def research(prompt: str) -> str:
    return f"Checked: {prompt} -> operational"

async with AsyncDelegationFleet(
    subagents={"service_researcher": research},
    persistence_path="async-jobs.sqlite",
) as fleet:
    coordinator = Agent(
        name="fleet_coordinator",
        model="gpt-4o-mini",
        instructions="Launch background checks and summarize results once completed.",
        tools=fleet.get_tools(),
    )
    result = await coordinator.run("Check billing-api in the background.")
    print(result.content)
    coordinator.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, AsyncDelegationFleet, createClient } from "ish-harness";

const client = createClient();
const fleet = new AsyncDelegationFleet(client, {
  service_researcher: async (prompt) => `Checked: ${prompt} -> operational`,
}, "async-jobs.sqlite");

const coordinator = new Agent({
  name: "fleet_coordinator",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Launch background checks and summarize results once completed.",
  tools: fleet.tools(),
});
const result = await coordinator.run("Check billing-api in the background.");
console.log(result.content);
await fleet.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::{Agent, AsyncDelegationFleet, OpenAIModel};

fn build_fleet_coordinator(
    model: Arc<OpenAIModel>,
    researcher: Arc<Agent>,
) -> Result<Agent, String> {
    let fleet = Arc::new(AsyncDelegationFleet::new(None)?);
    fleet.register_subagent(researcher)?;

    Agent::builder(model)
        .name("fleet_coordinator")
        .instructions("Launch background checks and summarize results once completed.")
        .async_subagents(fleet)
        .build()
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil { panic(err) }
	defer client.Close()
	fleet, err := ish.NewAsyncDelegationFleet(client, "async-jobs.sqlite")
	if err != nil { panic(err) }
	defer fleet.Close()
	if err := fleet.RegisterSubagent("service_researcher", func(ctx context.Context, prompt string) (string, error) {
		return fmt.Sprintf("Checked: %s -> operational", prompt), nil
	}); err != nil { panic(err) }
	tools, err := fleet.GetTools()
	if err != nil { panic(err) }
	result, err := client.RunAgent(ish.AgentRunRequest{
		AgentName: "fleet_coordinator",
		Model: &ish.AgentModel{Provider: "openai_chat", Name: "gpt-4o-mini"},
		SystemPrompt: ish.StringPtr("Launch background checks and summarize results once completed."),
		UserPrompt: ish.StringPtr("Check billing-api in the background."),
		Tools: tools,
	})
	if err != nil { panic(err) }
	fmt.Println(result["content"])
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var fleet = new AsyncDelegationFleet(ish, "async-jobs.sqlite");
fleet.RegisterSubagent("service_researcher", (_, prompt) =>
    ValueTask.FromResult($"Checked: {prompt} -> operational"));

var request = new AgentRunRequest
{
    AgentName = "fleet_coordinator",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Launch background checks and summarize results once completed.",
    UserPrompt = "Check billing-api and auth-api in the background.",
    Tools = fleet.GetTools(),
};
var result = ish.Run(request);
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AsyncDelegationFleet;
import io.github.ishharness.IshClient;
import java.nio.file.Path;
import java.util.concurrent.CompletableFuture;

try (var ish = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
     var fleet = new AsyncDelegationFleet(ish, "async-jobs.sqlite")) {
  fleet.registerSubagent(
      "service_researcher",
      prompt -> CompletableFuture.completedFuture("Checked: " + prompt + " -> operational"));

  var request = new IshClient.AgentRequest(
          "gpt-4o-mini",
          "Launch background checks and summarize results once completed.",
          "Check billing-api and auth-api in the background.")
      .provider("openai_chat")
      .agentName("fleet_coordinator");
  fleet.addTools(request);

  var result = ish.runAgent(request);
  System.out.println(result.path("content").asText());
}
```

  </TabItem>
</Tabs>

Subagents are useful when a delegated task needs a separate model interaction.
They still consume model and tool resources, and the parent may need to call the
child's delegation tool explicitly. Context sharing and isolation depend on the
child configuration; see the [context guide](../context/blackboard).

## Remote agents

`RemoteAgent` is a typed SDK wrapper in Python, TypeScript, Go, C#, and Java, backed by the shared Rust `remote_agent.run` operation. It invokes a remote ISH server; local child-agent definitions continue to run under the parent agent's shared orchestration.

