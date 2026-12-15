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

1. **Synchronous isolated delegation (the `subagents` request members and the
   model-facing `task` tool):** the parent delegates a focused subtask, waits for the child to finish, and
   receives the child's final content. Use it when the parent needs the result
   before continuing.
2. **Parallel background delegation (`AsyncDelegationFleet`):** the parent
   launches several non-blocking child runs, tracked durably in `AsyncJobStore`
   (`ish_async_jobs` in SQLite WAL). It checks, updates, cancels, or reconciles
   them across turns.

## Define a portable subagent

Use a declarative definition when the child should be configured the same way
across SDKs. Each entry of the request's `subagents` list
(`AgentRunRequestSubagentsItem`) names the child, describes it, gives it
instructions, and lists the parent tool names it may use. Child tool names refer
to tools declared on the parent request.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    AgentRunRequestSubagentsItem,
    HostTool,
    ModelConfig,
    ToolDescriptor,
    ToolHandler,
)


def lookup_status(name, arguments, cancellation):
    return f"{arguments['service']}: operational"


status_tool = HostTool(
    descriptor=ToolDescriptor(
        name="lookup_status",
        description="Return the current status for a service.",
        parameters={
            "type": "object",
            "properties": {"service": {"type": "string"}},
            "required": ["service"],
        },
        read_only=True,
    ),
    handler=ToolHandler.blocking(lookup_status),
)
request = AgentRunRequest(
    agent_name="coordinator",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Delegate service checks when useful and summarize the result.",
    subagents=[
        AgentRunRequestSubagentsItem(
            name="service_researcher",
            description="Check the current status of a service.",
            instructions="Check the service status using lookup_status and report concisely.",
            tools=["lookup_status"],
            max_turns=6,
            return_direct=True,
        )
    ],
    user_prompt="Check the status of billing-api.",
)
response = client.agent_run(request, AgentHandlers(tools=[status_tool]))
print(response.content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ToolHandler } from "ish-harness";

const statusTool = {
  descriptor: {
    name: "lookup_status",
    description: "Return the current status for a service.",
    parameters: {
      type: "object",
      properties: { service: { type: "string" } },
      required: ["service"],
    },
    read_only: true,
  },
  handler: ToolHandler.blocking((_name, args) => `${(args as { service: string }).service}: operational`),
};
const handlers = { tools: [statusTool], workflows: [], hostSubagents: [], hostPersistence: {} };
const request = {
  agent_name: "coordinator",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Delegate service checks when useful and summarize the result.",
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
  user_prompt: "Check the status of billing-api.",
};

const response = await client.agentRunAsync(request, handlers);
console.log(response.content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, AgentRunRequestSubagentsItem, HostTool, Json, ModelConfig, ToolDescriptor, ToolHandler};
use serde_json::json;

let status_tool = HostTool {
    descriptor: ToolDescriptor {
        name: Some("lookup_status".into()),
        description: Some("Return the current status for a service.".into()),
        parameters: serde_json::from_value(json!({
            "type": "object",
            "properties": { "service": { "type": "string" } },
            "required": ["service"]
        }))
        .ok(),
        read_only: Some(true),
        ..Default::default()
    },
    handler: ToolHandler::blocking(|_name, arguments, _cancel| {
        let service = arguments["service"].as_str().unwrap_or("unknown");
        Ok(Json::String(format!("{service}: operational")))
    }),
};
let request = AgentRunRequest {
    agent_name: Some("coordinator".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    instructions: Some("Delegate service checks when useful and summarize the result.".into()),
    subagents: Some(vec![AgentRunRequestSubagentsItem {
        name: Some("service_researcher".into()),
        description: Some("Check the current status of a service.".into()),
        instructions: Some("Check the service status using lookup_status and report concisely.".into()),
        tools: Some(vec!["lookup_status".into()]),
        max_turns: Some(6),
        return_direct: Some(true),
        ..Default::default()
    }]),
    user_prompt: Some("Check the status of billing-api.".into()),
    ..Default::default()
};
let handlers = AgentHandlers { tools: vec![status_tool], ..Default::default() };
let response = client.agent_run(request, handlers, None)?;
println!("{}", response.content);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
name, description, readOnly := "lookup_status", "Return the current status for a service.", true
statusTool := ish.HostTool{
	Descriptor: ish.ToolDescriptor{
		Name:        &name,
		Description: &description,
		ReadOnly:    &readOnly,
		Parameters: map[string]any{
			"type":       "object",
			"properties": map[string]any{"service": map[string]any{"type": "string"}},
			"required":   []string{"service"},
		},
	},
	Handler: ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
		args, _ := arguments.(map[string]any)
		return fmt.Sprintf("%v: operational", args["service"]), nil
	}),
}
agentName, instructions, prompt := "coordinator", "Delegate service checks when useful and summarize the result.", "Check the status of billing-api."
provider, model := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini"
childName, childDescription := "service_researcher", "Check the current status of a service."
childInstructions, childMaxTurns, childReturnDirect := "Check the service status using lookup_status and report concisely.", int64(6), true
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:    &agentName,
	Model:        &ish.ModelConfig{Provider: &provider, Name: &model},
	Instructions: &instructions,
	Subagents: []ish.AgentRunRequestSubagentsItem{{
		Name:         &childName,
		Description:  &childDescription,
		Instructions: &childInstructions,
		Tools:        []string{"lookup_status"},
		MaxTurns:     &childMaxTurns,
		ReturnDirect: &childReturnDirect,
	}},
	UserPrompt: &prompt,
}, ish.AgentHandlers{Tools: []ish.HostTool{statusTool}})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var schema = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(
    """{"type":"object","properties":{"service":{"type":"string"}},"required":["service"]}""");
var statusTool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "lookup_status",
        Description = "Return the current status for a service.",
        Parameters = schema,
        ReadOnly = true,
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement($"{arguments.GetProperty("service").GetString()}: operational")),
};
var request = new AgentRunRequest
{
    AgentName = "coordinator",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Delegate service checks when useful and summarize the result.",
    Subagents =
    [
        new AgentRunRequestSubagentsItem
        {
            Name = "service_researcher",
            Description = "Check the current status of a service.",
            Instructions = "Check the service status using lookup_status and report concisely.",
            Tools = ["lookup_status"],
            MaxTurns = 6,
            ReturnDirect = true,
        },
    ],
    UserPrompt = "Check the status of billing-api.",
};
var response = client.AgentRun(request, new AgentHandlers { Tools = [statusTool] });
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.AgentRunRequestSubagentsItem;
import io.github.ishharness.HostTool;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.List;
import java.util.Map;

ObjectMapper mapper = new ObjectMapper();
ToolHandler lookupStatus = ToolHandler.blocking((name, arguments, cancel) ->
    mapper.valueToTree(arguments.path("service").asText() + ": operational"));
ToolDescriptor descriptor = new ToolDescriptor()
    .withName("lookup_status")
    .withDescription("Return the current status for a service.")
    .withReadOnly(true)
    .withParameters(Map.<String, JsonNode>of(
        "type", mapper.valueToTree("object"),
        "properties", mapper.readTree("{\"service\":{\"type\":\"string\"}}"),
        "required", mapper.valueToTree(List.of("service"))));
AgentRunRequest request = new AgentRunRequest()
    .withAgentName("coordinator")
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withInstructions("Delegate service checks when useful and summarize the result.")
    .withSubagents(List.of(new AgentRunRequestSubagentsItem()
        .withName("service_researcher")
        .withDescription("Check the current status of a service.")
        .withInstructions("Check the service status using lookup_status and report concisely.")
        .withTools(List.of("lookup_status"))
        .withMaxTurns(6L)
        .withReturnDirect(true)))
    .withUserPrompt("Check the status of billing-api.");
AgentHandlers handlers = new AgentHandlers().withTools(List.of(new HostTool(descriptor, lookupStatus)));
var response = client.agentRun(request, handlers, null);
System.out.println(response.content());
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
and persists jobs when a database path is supplied. The SDKs only serve the host
handler that performs each child task. If a
process stops during a task, inspect external effects before reconciling or
retrying it.

## Host subagents and delegation

A host subagent is a child agent that runs in your application instead of in
Rust. Pair a `HostSubagentDescriptor` (`name`, `description`, `return_direct`,
and `requires_approval`) with the `ToolHandler` that runs it in a
`HostSubagent`, and pass it in `AgentHandlers.host_subagents`. Rust exposes one
model-facing `task` tool, answers unknown names itself, and calls your handler
with the invocation: `subagent_name`, `prompt`, `context`, `prepared_prompt`,
`source_data`, and `delegation`.

A host subagent call forwards its `delegation` (depth, maximum depth, and the
chain of agent names) to agent runs started inside the handler. Pass it
unchanged as the `delegation` member of the nested `AgentRunRequest`. Rust
enforces the depth and cycle rules in every SDK: a nested run whose agent name
is already in the chain fails with `subagent_cycle`, and one that reaches the
depth limit fails with `subagent_depth_exceeded`. A host subagent run cannot be
combined with declarative `subagents` on the same request.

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

Pass the name-to-handler map when you open the fleet with
`client.open_async_fleet(request, handlers)`, or add a subagent name to a running
fleet with its `register_subagent` operation (the fleet's host handlers must
serve the name). The request's `db_path` member
selects the durable job store. A handler receives the `job_id` and the `prompt`
and returns the child's result as a string.

The fleet describes its six tools with `tool_definitions`. Each definition
becomes a `ToolDescriptor` on the coordinator's request, and Rust runs the tool
itself, so the coordinator needs no host handler for them. `drain` waits for
running jobs to finish before the fleet is closed.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    AsyncFleetDrainRequest,
    AsyncFleetToolDefinitionsRequest,
    AsyncJobsOpenFleetRequest,
    ModelConfig,
    ToolDescriptor,
    ToolHandler,
)


def research(name, arguments, cancellation):
    return f"Checked: {arguments['prompt']} -> operational"


fleet = client.open_async_fleet(
    AsyncJobsOpenFleetRequest(db_path="async-jobs.sqlite"),
    {"service_researcher": ToolHandler.blocking(research)},
)
definitions = fleet.tool_definitions(AsyncFleetToolDefinitionsRequest())
tools = [
    ToolDescriptor(
        name=tool.name,
        description=tool.description,
        parameters=tool.parameters,
        operation=tool.operation,
        base_payload=tool.base_payload,
        result_text_field=tool.result_text_field,
    )
    for tool in definitions.tools
]
request = AgentRunRequest(
    agent_name="fleet_coordinator",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Launch background checks and summarize results once completed.",
    tools=tools,
    user_prompt="Check billing-api and auth-api in the background.",
)
response = client.agent_run(request, AgentHandlers())
print(response.content)
fleet.drain(AsyncFleetDrainRequest(timeout_seconds=10))
fleet.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ToolHandler } from "ish-harness";

const fleet = client.openAsyncFleet(
  { db_path: "async-jobs.sqlite" },
  {
    service_researcher: ToolHandler.blocking(
      (_name, args) => `Checked: ${(args as { prompt: string }).prompt} -> operational`,
    ),
  },
);
const definitions = fleet.toolDefinitions({});
const request = {
  agent_name: "fleet_coordinator",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Launch background checks and summarize results once completed.",
  tools: definitions.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
    operation: tool.operation,
    base_payload: tool.base_payload,
    result_text_field: tool.result_text_field,
  })),
  user_prompt: "Check billing-api and auth-api in the background.",
};
const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };

const response = await client.agentRunAsync(request, handlers);
console.log(response.content);
fleet.drain({ timeout_seconds: 10 });
fleet.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;
use ish_harness::{AgentHandlers, AgentRunRequest, AsyncFleetDrainRequest, AsyncFleetToolDefinitionsRequest, AsyncJobsOpenFleetRequest, Json, ModelConfig, ToolDescriptor, ToolHandler};

let mut handlers = BTreeMap::new();
handlers.insert(
    "service_researcher".to_string(),
    ToolHandler::blocking(|_name, arguments, _cancel| {
        let prompt = arguments["prompt"].as_str().unwrap_or("");
        Ok(Json::String(format!("Checked: {prompt} -> operational")))
    }),
);
let fleet = client.open_async_fleet(
    AsyncJobsOpenFleetRequest {
        db_path: Some("async-jobs.sqlite".into()),
        ..Default::default()
    },
    handlers,
)?;
let definitions = fleet.tool_definitions(AsyncFleetToolDefinitionsRequest::default())?;
let tools: Vec<ToolDescriptor> = definitions
    .tools
    .into_iter()
    .map(|tool| ToolDescriptor {
        name: Some(tool.name),
        description: Some(tool.description),
        parameters: Some(tool.parameters),
        operation: Some(tool.operation),
        base_payload: Some(tool.base_payload),
        result_text_field: Some(tool.result_text_field),
        ..Default::default()
    })
    .collect();
let request = AgentRunRequest {
    agent_name: Some("fleet_coordinator".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    instructions: Some("Launch background checks and summarize results once completed.".into()),
    tools: Some(tools),
    user_prompt: Some("Check billing-api and auth-api in the background.".into()),
    ..Default::default()
};
let response = client.agent_run(request, AgentHandlers::default(), None)?;
println!("{}", response.content);
fleet.drain(AsyncFleetDrainRequest { timeout_seconds: Some(10.0.into()), ..Default::default() })?;
fleet.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
handler := ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
	args, _ := arguments.(map[string]any)
	return fmt.Sprintf("Checked: %v -> operational", args["prompt"]), nil
})
dbPath := "async-jobs.sqlite"
fleet, err := client.OpenAsyncFleet(ish.AsyncJobsOpenFleetRequest{DbPath: &dbPath}, map[string]ish.ToolHandler{"service_researcher": handler})
if err != nil {
	panic(err)
}
defer fleet.Close()

definitions, err := fleet.ToolDefinitions(ish.AsyncFleetToolDefinitionsRequest{})
if err != nil {
	panic(err)
}
var tools []ish.ToolDescriptor
for _, tool := range definitions.Tools {
	name, description, operation, resultTextField := tool.Name, tool.Description, tool.Operation, tool.ResultTextField
	tools = append(tools, ish.ToolDescriptor{
		Name:            &name,
		Description:     &description,
		Parameters:      tool.Parameters,
		Operation:       &operation,
		BasePayload:     tool.BasePayload,
		ResultTextField: &resultTextField,
	})
}
agentName, instructions, prompt := "fleet_coordinator", "Launch background checks and summarize results once completed.", "Check billing-api and auth-api in the background."
provider, model := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini"
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:    &agentName,
	Model:        &ish.ModelConfig{Provider: &provider, Name: &model},
	Instructions: &instructions,
	Tools:        tools,
	UserPrompt:   &prompt,
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
timeout := 10.0
if _, err := fleet.Drain(ish.AsyncFleetDrainRequest{TimeoutSeconds: &timeout}); err != nil {
	panic(err)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var handlers = new Dictionary<string, ToolHandler>
{
    ["service_researcher"] = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement($"Checked: {arguments.GetProperty("prompt").GetString()} -> operational")),
};
using var fleet = client.OpenAsyncFleet(new AsyncJobsOpenFleetRequest { DbPath = "async-jobs.sqlite" }, handlers);
var definitions = fleet.ToolDefinitions(new AsyncFleetToolDefinitionsRequest());
var request = new AgentRunRequest
{
    AgentName = "fleet_coordinator",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Launch background checks and summarize results once completed.",
    Tools = definitions.Tools.Select(tool => new ToolDescriptor
    {
        Name = tool.Name,
        Description = tool.Description,
        Parameters = tool.Parameters,
        Operation = tool.Operation,
        BasePayload = tool.BasePayload,
        ResultTextField = tool.ResultTextField,
    }).ToList(),
    UserPrompt = "Check billing-api and auth-api in the background.",
};
var response = client.AgentRun(request, new AgentHandlers());
Console.WriteLine(response.Content);
fleet.Drain(new AsyncFleetDrainRequest { TimeoutSeconds = 10 });
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.AsyncFleetDrainRequest;
import io.github.ishharness.AsyncFleetToolDefinitionsRequest;
import io.github.ishharness.AsyncJobsOpenFleetRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.Map;

ObjectMapper mapper = new ObjectMapper();
ToolHandler research = ToolHandler.blocking((name, arguments, cancel) ->
    mapper.valueToTree("Checked: " + arguments.path("prompt").asText() + " -> operational"));
try (var fleet = client.openAsyncFleet(
        new AsyncJobsOpenFleetRequest().withDbPath("async-jobs.sqlite"),
        Map.of("service_researcher", research))) {
    var definitions = fleet.toolDefinitions(new AsyncFleetToolDefinitionsRequest());
    var tools = definitions.tools().stream()
        .map(tool -> new ToolDescriptor()
            .withName(tool.name())
            .withDescription(tool.description())
            .withParameters(tool.parameters())
            .withOperation(tool.operation())
            .withBasePayload(tool.basePayload())
            .withResultTextField(tool.resultTextField()))
        .toList();
    AgentRunRequest request = new AgentRunRequest()
        .withAgentName("fleet_coordinator")
        .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
        .withInstructions("Launch background checks and summarize results once completed.")
        .withTools(tools)
        .withUserPrompt("Check billing-api and auth-api in the background.");
    var response = client.agentRun(request, new AgentHandlers(), null);
    System.out.println(response.content());
    fleet.drain(new AsyncFleetDrainRequest().withTimeoutSeconds(10.0));
}
```

  </TabItem>
</Tabs>

Subagents are useful when a delegated task needs a separate model interaction.
They still consume model and tool resources, and the parent may need to call the
child's delegation tool explicitly. Context sharing and isolation depend on the
child configuration; see the [context guide](../context/blackboard).

## Remote agents

To delegate to an agent on a remote ISH server, call the shared Rust
`remote_agent_run` operation on the client with a `RemoteAgentRunRequest`; see
[Agents](./agents#blocking-asynchronous-and-remote-agents). Local child-agent
definitions continue to run under the parent agent's shared orchestration.
