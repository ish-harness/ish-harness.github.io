---
id: subagents
title: Subagents
description: "Delegate focused work to subagents with separate instructions and working context."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Subagents

A subagent lets an agent delegate a focused task to another agent with its own
working context. ISH supports two styles:

1. **Synchronous isolated delegation (`task` / `SubagentDispatchTool`):** the
   parent delegates a focused subtask, waits for the child to finish, and
   receives the child's final content. Use it when the parent needs the result
   before continuing.
2. **Parallel background delegation (`AsyncDelegationFleet`):** the parent
   launches several non-blocking child runs, tracked durably in `AsyncJobStore`
   (`ish_async_jobs` in SQLite WAL). It checks, updates, cancels, or reconciles
   them across turns.

## Define a portable subagent

Use a declarative definition when the child should be configured the same way
across SDKs. Python also accepts an in-process `Agent` instance as a child;
that host-language composition is Python-specific.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, AgentRequest, SubagentDefinition, tool


@tool
def lookup_status(service: str) -> str:
    """Return the current status for a service."""
    return f"{service}: operational"

# Build a coordinator with a declarative child agent.
coordinator = Agent(
    request=AgentRequest(
        agent_name="coordinator",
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
    ),
)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, SubagentDefinition, Tool } from "ish-harness";

const ish = new IshClient();

const coordinator = new Agent(ish, {
  agent_name: "coordinator",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Delegate service checks when useful and summarize the result.",
  tools: [
    new Tool({
      name: "lookup_status",
      description: "Return the current status for a service.",
      parameters: {
        type: "object",
        properties: { service: { type: "string" } },
        required: ["service"],
      },
      execute: async (args) => {
        const { service } = args as { service: string };
        return `${service}: operational`;
      },
    }),
  ],
  subagents: [
    new SubagentDefinition({
      name: "service_researcher",
      description: "Check the current status of a service.",
      instructions: "Check the service status using lookup_status and report concisely.",
      tools: ["lookup_status"],
      max_turns: 6,
      return_direct: true,
    }),
  ],
});
const result = await coordinator.runAsync("Check the status of billing-api.");
console.log(result.content);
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
    let model_dyn: Arc<dyn ish_harness::models::ModelBackend> = model.clone();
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
result, err := client.Run(ctx, ish.AgentRequest{
		AgentName:    new("coordinator"),
		Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new("Delegate service checks when useful and summarize the result."),
		UserPrompt:   new("Check the status of billing-api."),
		Subagents: []any{&ish.SubagentDefinition{
			Name:         "service_researcher",
			Description:  "Check the current status of a service.",
			Instructions: new("Check the service status using lookup_status and report concisely."),
			Tools:        []string{"lookup_status"},
			MaxTurns:     new(int64(6)),
			ReturnDirect: new(true),
		}},
	Tools: []ish.Tool{{
		Name:        "lookup_status",
		Description: new("Return the current status for a service."),
		Parameters: map[string]any{
			"type":       "object",
			"properties": map[string]any{"service": map[string]any{"type": "string"}},
			"required":   []string{"service"},
		},
		Execute: ish.ToolFunc(func(ctx context.Context, args map[string]any) (any, error) {
			return fmt.Sprintf("%v: operational", args["service"]), nil
		}),
	}},
})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var schema = JsonDocument.Parse(
    """{"type":"object","properties":{"service":{"type":"string"}},"required":["service"]}""");

var request = new AgentRequest
{
    AgentName = "coordinator",
    Model = new ModelProviders(ish).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Delegate service checks when useful and summarize the result.",
    UserPrompt = "Check the status of billing-api.",
    Tools =
    [
        new Tool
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
        new SubagentDefinition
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

var child = new IshClient.SubagentDefinition("service_researcher")
    .instructions("Check the service status using lookup_status and report concisely.")
    .description("Check the current status of a service.")
    .tools(List.of("lookup_status"))
    .maxTurns(6)
    .returnDirect(true);

var request = new IshClient.AgentRequest(
        "gpt-4o-mini",
        "Delegate service checks when useful and summarize the result.",
        "Check the status of billing-api.")
    .agentName("coordinator")
    .addTool(new IshClient.Tool("lookup_status")
        .description("Return the current status for a service.")
        .parameters(schema)
        .execute(args -> args.path("service").asText() + ": operational"))
    .addSubagent(child);
```

  </TabItem>
</Tabs>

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

## Delegation scope (`DelegationScope`)

A host subagent call forwards its delegation (depth, path and cycle state) to agent runs started inside the handler. `with_delegation` / `withDelegation` returns a `DelegationScope` that sets the delegation for code you run yourself, for example a thread or task that starts a nested run. Closing the scope restores the previous delegation. Rust enforces the depth and cycle rules in every SDK.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import delegation_from_context, with_delegation

with with_delegation({"depth": 1, "path": ["coordinator"]}):
    print(delegation_from_context())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { delegationFromContext, withDelegation } from "ish-harness";

const scope = withDelegation({ depth: 1, path: ["coordinator"] });
try {
  console.log(delegationFromContext());
} finally {
  scope.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

Rust passes the delegation through the runner configuration; the scope object is an SDK type.

  </TabItem>
  <TabItem value="go" label="Go">

```go
scope := ish.WithDelegation(ctx, map[string]any{"depth": 1, "path": []any{"coordinator"}})
defer scope.Close()
fmt.Println(ish.DelegationFromContext(scope))
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using (AgentDelegation.WithDelegation(JsonNode.Parse("""{"depth": 1, "path": ["coordinator"]}""")))
{
    Console.WriteLine(AgentDelegation.DelegationFromContext());
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
try (var scope = AgentDelegation.withDelegation(new ObjectMapper().readTree("{\"depth\":1,\"path\":[\"coordinator\"]}"))) {
  System.out.println(AgentDelegation.delegationFromContext());
}
```

  </TabItem>
</Tabs>

## Isolated child subagents

Portable subagent definitions share Rust-owned task schemas, tool allowlists,
context scoping, recursion limits, and direct-return behavior. An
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

Pass the name-to-handler map when you create the fleet, or add a subagent to a
running fleet with `register_subagent` (Python), `registerSubagent`
(TypeScript and Java), or `RegisterSubagent` (Go and C#).

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio

from ish import Agent, AgentRequest, AsyncDelegationFleet


async def research(prompt: str) -> str:
    return f"Checked: {prompt} -> operational"


async def main() -> None:
    async with AsyncDelegationFleet(
        subagents={"service_researcher": research},
        database_path="async-jobs.sqlite",
    ) as fleet:
        coordinator = Agent(
            request=AgentRequest(
                agent_name="fleet_coordinator",
                model="gpt-4o-mini",
                instructions="Launch background checks and summarize results once completed.",
                tools=fleet.get_tools(),
            ),
        )
        result = await coordinator.run_async("Check billing-api in the background.")
        print(result.content)


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, AsyncDelegationFleet, IshClient } from "ish-harness";

const client = new IshClient();
const fleet = new AsyncDelegationFleet({
  service_researcher: async (prompt) => `Checked: ${prompt} -> operational`,
}, "async-jobs.sqlite");

const coordinator = new Agent(client, {
  agent_name: "fleet_coordinator",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Launch background checks and summarize results once completed.",
  tools: fleet.getTools(),
});
const result = await coordinator.runAsync("Check billing-api in the background.");
console.log(result.content);
await fleet.closeAsync();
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

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.NewClient("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	// The initial subagents are passed when the fleet is created.
	fleet, err := ish.NewAsyncDelegationFleet(map[string]ish.AsyncSubagentHandler{
		"service_researcher": ish.SubagentFunc(func(ctx context.Context, prompt string) (string, error) {
			return fmt.Sprintf("Checked: %s -> operational", prompt), nil
		}),
	}, "async-jobs.sqlite", nil, nil)
	if err != nil {
		panic(err)
	}
	defer fleet.Close()

	tools, err := fleet.GetTools()
	if err != nil {
		panic(err)
	}
	result, err := client.Run(context.Background(), ish.AgentRequest{
			AgentName:    new("fleet_coordinator"),
			Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Launch background checks and summarize results once completed."),
			UserPrompt:   new("Check billing-api in the background."),
		Tools: tools,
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
// The initial subagents are passed when the fleet is created.
using var fleet = new AsyncDelegationFleet(
    new Dictionary<string, AsyncSubagentHandler>
    {
        ["service_researcher"] = (_, prompt) =>
            ValueTask.FromResult($"Checked: {prompt} -> operational"),
    },
    "async-jobs.sqlite");

var request = new AgentRequest
{
    AgentName = "fleet_coordinator",
    Model = new ModelProviders(ish).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Launch background checks and summarize results once completed.",
    UserPrompt = "Check billing-api and auth-api in the background.",
    Tools = fleet.GetTools(),
};
var result = await ish.RunAsync(request);
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AsyncDelegationFleet;
import io.github.ishharness.IshClient;
import java.util.Map;

// The initial subagents are passed when the fleet is created.
Map<String, AsyncDelegationFleet.SubagentHandler> subagents = Map.of(
    "service_researcher", (prompt, cancellation) -> "Checked: " + prompt + " -> operational");

try (var ish = new IshClient();
     var fleet = new AsyncDelegationFleet(subagents, "async-jobs.sqlite")) {
  var request = new IshClient.AgentRequest( "gpt-4o-mini", "Launch background checks and summarize results once completed.", "Check billing-api and auth-api in the background.") .agentName("fleet_coordinator");
  request.addTools(fleet.getTools());
  var result = ish.run(request);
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

To delegate to an agent on a remote ISH server, use the shared Rust
`remote_agent.run` operation. Python and TypeScript wrap it as `RemoteAgent`;
Go, C#, and Java call it directly (`client.RemoteAgentRun`,
`ish.RemoteAgentRun`, and `ish.remoteAgentRun`). Local child-agent
definitions continue to run under the parent agent's shared orchestration.
