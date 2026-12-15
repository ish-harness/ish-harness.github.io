---
id: agents
title: Agents
description: "Build an ISH agent that asks a model what to do, runs requested tools, and continues until the task is complete."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agents

An agent gives a model instructions and tools, then repeats a simple cycle:
ask the model what to do, run any requested tool, and give the result back to
the model. The run ends when the model returns an answer or a configured limit
is reached. Your application provides the model and tool implementations; the
shared Rust runtime handles the cycle and configured policies.

The agent itself does not decide where every kind of state belongs. Use a
stable `session_id` plus a persistence store for dialogue that should continue
in a later run. Use `ContextStore` for mutable task data shared with tools or
subagents, and `MemoryStore` for reusable agent knowledge that can be recalled
across sessions. Context and memory are in memory unless persistence is
configured. See [Short-Term Dialogue](../memory/conversation-history),
[Context](../context), and [Memory](../memory).

## Create an agent

Every SDK runs an agent the same way: open an `IshClient`, describe the run
with one `AgentRunRequest`, and call the client's `agent_run` operation with the
request and an `AgentHandlers` value. The Rust execution loop does the rest.

- **The request** carries the model (`ModelConfig`), the instructions, the user
  prompt, limits such as `max_turns`, and one `ToolDescriptor` per tool: its
  name, description, and JSON Schema.
- **The handlers** carry the code that runs in your application: a `HostTool`
  pairs a `ToolDescriptor` with the `ToolHandler` that serves it. Build a
  handler with `ToolHandler.blocking(...)` or `ToolHandler.asynchronous(...)`.
- **The response** is one typed `AgentRunResponse`.

Every SDK declares tools with an explicit JSON Schema. See [Tools](./tools) for
details and for the `tool_schema_from_signature` operation, which builds a
schema from function facts.

Set the API key required by the selected provider before running the example.
See [Rust quickstart](../getting-started/rust) for Rust source-build setup and
[model integrations](../integrations/models) for provider configuration.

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


def lookup_order(name, arguments, cancellation):
    return f"Order {arguments['order_id']} is being prepared."


client = IshClient.open(ClientOptions())
handlers = AgentHandlers(
    tools=[
        HostTool(
            descriptor=ToolDescriptor(
                name="lookup_order",
                description="Return the current status of an order.",
                parameters={
                    "type": "object",
                    "properties": {"order_id": {"type": "string"}},
                    "required": ["order_id"],
                },
                read_only=True,
            ),
            handler=ToolHandler.blocking(lookup_order),
        )
    ]
)
request = AgentRunRequest(
    agent_name="order_assistant",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Answer using the available order lookup tool when needed.",
    max_turns=6,
    user_prompt="Where is order A-104?",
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
const lookupOrder = {
  descriptor: {
    name: "lookup_order",
    description: "Return the current status of an order.",
    parameters: {
      type: "object",
      properties: { order_id: { type: "string" } },
      required: ["order_id"],
    },
    read_only: true,
  },
  handler: ToolHandler.asynchronous(async (_name, args) => {
    const { order_id } = args as { order_id: string };
    return `Order ${order_id} is being prepared.`;
  }),
};
const handlers = { tools: [lookupOrder], workflows: [], hostSubagents: [], hostPersistence: {} };
const request = {
  agent_name: "order_assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Answer using the available order lookup tool when needed.",
  max_turns: 6,
  user_prompt: "Where is order A-104?",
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
use serde_json::json;

fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let handlers = AgentHandlers {
        tools: vec![HostTool {
            descriptor: ToolDescriptor {
                name: Some("lookup_order".into()),
                description: Some("Return the current status of an order.".into()),
                parameters: serde_json::from_value(json!({
                    "type": "object",
                    "properties": { "order_id": { "type": "string" } },
                    "required": ["order_id"]
                }))
                .ok(),
                read_only: Some(true),
                ..Default::default()
            },
            handler: ToolHandler::blocking(|_name, arguments, _cancel| {
                let order_id = arguments["order_id"].as_str().unwrap_or("unknown");
                Ok(Json::String(format!("Order {order_id} is being prepared.")))
            }),
        }],
        ..Default::default()
    };
    let request = AgentRunRequest {
        agent_name: Some("order_assistant".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some("Answer using the available order lookup tool when needed.".into()),
        max_turns: Some(6),
        user_prompt: Some("Where is order A-104?".into()),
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
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.OpenIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	name, description, readOnly := "lookup_order", "Return the current status of an order.", true
	handlers := ish.AgentHandlers{
		Tools: []ish.HostTool{{
			Descriptor: ish.ToolDescriptor{
				Name:        &name,
				Description: &description,
				ReadOnly:    &readOnly,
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
		}},
	}
	agentName, instructions, prompt := "order_assistant", "Answer using the available order lookup tool when needed.", "Where is order A-104?"
	provider, model, maxTurns := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini", int64(6)
	response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
		AgentName:    &agentName,
		Model:        &ish.ModelConfig{Provider: &provider, Name: &model},
		Instructions: &instructions,
		MaxTurns:     &maxTurns,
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
    """{"type":"object","properties":{"order_id":{"type":"string"}},"required":["order_id"]}""");
var handlers = new AgentHandlers
{
    Tools =
    [
        new HostTool
        {
            Descriptor = new ToolDescriptor
            {
                Name = "lookup_order",
                Description = "Return the current status of an order.",
                Parameters = schema,
                ReadOnly = true,
            },
            Handler = ToolHandler.Blocking((name, arguments, cancellationToken) =>
            {
                var orderId = arguments.GetProperty("order_id").GetString();
                return JsonSerializer.SerializeToElement($"Order {orderId} is being prepared.");
            }),
        },
    ],
};
var request = new AgentRunRequest
{
    AgentName = "order_assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Answer using the available order lookup tool when needed.",
    MaxTurns = 6,
    UserPrompt = "Where is order A-104?",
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
import io.github.ishharness.HostTool;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.List;
import java.util.Map;

ObjectMapper mapper = new ObjectMapper();
ToolHandler lookupOrder = ToolHandler.blocking((name, arguments, cancel) ->
    mapper.valueToTree("Order " + arguments.path("order_id").asText() + " is being prepared."));
ToolDescriptor descriptor = new ToolDescriptor()
    .withName("lookup_order")
    .withDescription("Return the current status of an order.")
    .withReadOnly(true)
    .withParameters(Map.<String, JsonNode>of(
        "type", mapper.valueToTree("object"),
        "properties", mapper.readTree("{\"order_id\":{\"type\":\"string\"}}"),
        "required", mapper.valueToTree(List.of("order_id"))));
AgentHandlers handlers = new AgentHandlers().withTools(List.of(new HostTool(descriptor, lookupOrder)));
AgentRunRequest request = new AgentRunRequest()
    .withAgentName("order_assistant")
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withInstructions("Answer using the available order lookup tool when needed.")
    .withMaxTurns(6L)
    .withUserPrompt("Where is order A-104?");
var response = client.agentRun(request, handlers, null);
System.out.println(response.content());
```

  </TabItem>
</Tabs>

## How the agent loop works

Before the first model call, the runtime validates the request and applies input
checks. If configured, it also loads prior session history. Each turn then asks
the model for an answer or tool call. Tool calls pass through permissions and
guardrails before execution, and their results become input for the next turn.
The runtime can batch eligible independent read-only tools; other calls run in
order. Advanced options such as speculative prefetch and compaction are described
below.

```mermaid
flowchart LR
    Request["User request"] --> Model["Ask the model what to do"]
    Model --> Choice{"Tool call?"}
    Choice -->|No| Answer["Return the answer"]
    Choice -->|Yes| Check["Check policy and approval"]
    Check -->|Allowed| Tool["Run the tool"]
    Check -->|Blocked| Blocked["Report the reason"]
    Tool --> Result["Add tool result"]
    Result --> Model
```

### How independent tools run

When a model requests multiple independent, read-only tools in one turn, the runtime may run them concurrently. Calls that can write data, require approval, or pass through configured policy hooks remain ordered so checks happen consistently.

The runtime can also prefetch likely read-only work when you configure a draft model. Prefetch uses the run’s token and cost budgets. Context compaction can archive older turns before the model’s context window fills; the agent can retrieve those turns when needed.

### Configure run limits

| Setting | What it controls |
| --- | --- |
| `max_turns` | Maximum number of model/tool cycles |
| `max_total_tokens` and `max_cost_usd` | Optional run budgets |
| `context_window_tokens` | Starts proactive compaction before the context limit |
| `auto_virtualize` and `virtualize_threshold` | Stores large tool results out of the prompt |
| `context_offload` | Saves large results to files with a short preview |
| `tombstone_observations` | Replaces older tool results in the conversation with a short note; tools can still access the original result during the run |
| `enable_circuit_breaker` | Stops repeated identical tool calls |

See the [API reference](../api-reference/agent) for every option and its defaults.

## Streaming events

`agent_stream` takes the same request and handlers as `agent_run` and returns an
`AgentStream` instead of waiting for the answer. The run starts with the first
pull. The stream is a synchronous and an asynchronous iterator of events;
`result()` returns the final `AgentRunResponse` and `close()` stops the run
early.

The runtime enriches each event with a monotonic per-run `sequence`,
`trace_id`, optional `session_id`, `event_id` (`"<trace_id>:<16-hex sequence>"`),
and `tool_call_id` when present. The terminal `"done"` event carries the
serialized run result (`content`, token counts, `model_usages`,
`total_cost_usd`, and `verification`).

The snippet below streams a run that has no tools and prints each event.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig

request = AgentRunRequest(
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    user_prompt="Summarize order A-104.",
)
with client.agent_stream(request, AgentHandlers()) as stream:
    for event in stream:
        if event["event_type"] == "token":
            print(event["data"], end="", flush=True)
    print()
    print("Final:", stream.result().content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
const request = {
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  user_prompt: "Summarize order A-104.",
};
const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };

const stream = await client.agentStreamAsync(request, handlers);
for await (const event of stream) {
  if (event.event_type === "token") {
    process.stdout.write(String(event.data));
  }
}
console.log();
console.log("Final:", (await stream.resultAsync())?.content);
await stream.closeAsync();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig};

let request = AgentRunRequest {
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Summarize order A-104.".into()),
    ..Default::default()
};
let stream = client.agent_stream(request, AgentHandlers::default(), None)?;
while let Some(event) = stream.next()? {
    println!("{:?}: {:?}", event.get("event_type"), event.get("data"));
}
if let Some(result) = stream.result()? {
    println!("Final: {}", result.content);
}
stream.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
prompt, provider, model := "Summarize order A-104.", ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini"
stream, err := client.AgentStream(context.Background(), ish.AgentRunRequest{
	Model:      &ish.ModelConfig{Provider: &provider, Name: &model},
	UserPrompt: &prompt,
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
defer stream.Close()
for event, err := range stream.Iter() {
	if err != nil {
		panic(err)
	}
	fmt.Println(event["event_type"], event["data"])
}
result, err := stream.Result()
if err != nil {
	panic(err)
}
fmt.Println("Final:", result.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var request = new AgentRunRequest
{
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Summarize order A-104.",
};
using var stream = client.AgentStream(request, new AgentHandlers());
foreach (var item in stream)
{
    Console.WriteLine($"{item["event_type"]}: {item["data"]}");
}
Console.WriteLine($"Final: {stream.Result()?.Content}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;

AgentRunRequest request = new AgentRunRequest()
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withUserPrompt("Summarize order A-104.");
try (var stream = client.agentStream(request, new AgentHandlers(), null)) {
    for (var event : stream) {
        System.out.println(event.get("event_type") + ": " + event.get("data"));
    }
    stream.result().ifPresent(result -> System.out.println("Final: " + result.content()));
}
```

  </TabItem>
</Tabs>

## Results, checkpoints

`AgentRunResponse` reports `trace_id`, `content`, `history`,
`tool_calls_count`, `duration_ms`, `prompt_tokens`, `completion_tokens`,
`total_tokens`, `total_cost_usd`, `cost_is_estimate`, `model_usages`, `data`,
and `warnings`. The response is an open object: members the runtime adds
(`reasoning_tokens`, `cost_estimate_complete`, and `verification`) are read from
its `extra` members. `verification` has a `status` of `"passed"`,
`"incomplete"`, or `"not_configured"`.

Durable runner checkpoints bind the saved run to a fingerprint of its tools,
instructions, and settings. Set `checkpoint_run_id` (and `resume_checkpoint` to
resume) on the request; `execution_fingerprint` names the host callback and
model identity, and the `runner_checkpoint_fingerprint` operation computes one.
If these inputs change before resume, ISH stops instead of continuing with a
different setup. See [SQLite storage](../persistence/sqlite-wal) for details.

For language-specific names and signatures, consult the package guides:

- [Python SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/python/README.md)
- [TypeScript SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/typescript/README.md)
- [Rust crate](https://github.com/ish-harness/ish-harness/blob/main/crates/ish-harness/README.md)
- [Go SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/go/README.md)
- [C# SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/csharp/README.md)
- [Java SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/java/README.md)

All six SDKs are generated from one description of the Rust core, so they expose
the same operations, request and response types, and errors. Only casing, the
asynchronous primitive, and the cancellation primitive differ. The shared
conformance suite checks selected portable behavior across the six SDKs; it
does not cover every possible input. See [SDK coverage](../getting-started/sdks)
for its scope.

## Blocking, asynchronous, and remote agents

There is no agent class to construct: every SDK runs agents from the client.
Every operation has a blocking form and an asynchronous form, named the same way
in each SDK: the bare name blocks (`agent_run`, `agent_stream`), and the
asynchronous form is `agent_run_async` in Python and Rust, `agentRunAsync` in
TypeScript and Java, and `AgentRunAsync` in C# and Go (Go returns a
`*ish.Future`). Use the asynchronous form from `async` code, and whenever a
handler you registered is itself asynchronous: a blocking call whose handler
returns a pending awaitable fails with Rust's `async_handler_in_sync_call`
error (`AsyncHandlerInSyncCallError`, `AsyncHandlerInSyncCallException` in C#
and Java).

To run an agent on a remote ISH server, call the `remote_agent_run` operation
with a `RemoteAgentRunRequest` (`url`, `prompt`, and optional `api_key` and
`timeout`). The response's `result` is the remote run's result object.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```python
from ish import RemoteAgentRunRequest

response = client.remote_agent_run(
    RemoteAgentRunRequest(url="http://127.0.0.1:8080/agent", prompt="Where is order A-104?", timeout=30.0)
)
print(response.result)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```typescript
const response = client.remoteAgentRun({
  url: "http://127.0.0.1:8080/agent",
  prompt: "Where is order A-104?",
  timeout: 30,
});
console.log(response.result);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```rust
use ish_harness::RemoteAgentRunRequest;

let response = client.remote_agent_run(RemoteAgentRunRequest {
    url: Some("http://127.0.0.1:8080/agent".into()),
    prompt: Some("Where is order A-104?".into()),
    timeout: Some(30.0.into()),
    ..Default::default()
})?;
println!("{:?}", response.result);
```

  </TabItem>
  <TabItem value="go" label="Go">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```go
url, prompt, timeout := "http://127.0.0.1:8080/agent", "Where is order A-104?", 30.0
response, err := client.RemoteAgentRun(ish.RemoteAgentRunRequest{Url: &url, Prompt: &prompt, Timeout: &timeout})
if err != nil {
	panic(err)
}
fmt.Println(response.Result)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```csharp
using Ish.Harness;

var response = client.RemoteAgentRun(new RemoteAgentRunRequest
{
    Url = "http://127.0.0.1:8080/agent",
    Prompt = "Where is order A-104?",
    Timeout = 30.0,
});
Console.WriteLine(response.Result);
```

  </TabItem>
  <TabItem value="java" label="Java">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```java
import io.github.ishharness.RemoteAgentRunRequest;

var response = client.remoteAgentRun(new RemoteAgentRunRequest()
    .withUrl("http://127.0.0.1:8080/agent")
    .withPrompt("Where is order A-104?")
    .withTimeout(30.0));
System.out.println(response.result());
```

  </TabItem>
</Tabs>

For coding tasks, compose the workspace tools, context, skills, memory,
planning, policy gates, and child-agent definitions exposed by your SDK. There
is no one-call coding-agent constructor in the public SDK surface. The
`ish-code` command-line application is a separate Rust application.

## Continue reading

- [Tools](./tools)
- [Subagents](./subagents)
- [Interceptors](../interceptors)
- [Workflows](../workflows)
