---
id: migration
title: Migrating from 0.1.x
description: "What every 0.1.8 public symbol became in ish-harness 0.2.0: no client, Agent and Tool values, renamed classes, types and errors namespaces."
slug: /migration
sidebar_position: 4
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Migrating from 0.1.x to 0.2.0

0.2.0 replaces the request API of 0.1.x with plain values that you build from
their members. It is a breaking release in all six SDKs (Python, TypeScript,
Rust, Go, C#, and Java) at once, and it keeps no compatibility layer: there are
no aliases, shims, or deprecated names. A search for the old name in your code
finds every place to change. The old docs stay available as version
[0.1.8](/docs/0.1.8/intro) in the version menu.

The change is one idea. In 0.1.x, the smallest agent with one tool needed eight
symbols and two wrappers. In 0.2.0 an `Agent` is a value, a tool is a function
wrapped in `Tool`, and nothing is opened or closed.

```text title="0.1.8 (Python), no longer valid"
from ish import AgentHandlers, AgentRunRequest, ClientOptions, HostTool, IshClient, ModelConfig, ToolDescriptor, ToolHandler

def weather(name, arguments, cancellation):
    return f"Sunny in {arguments['city']}"

client = IshClient.open(ClientOptions())
response = client.agent_run(
    AgentRunRequest(model=ModelConfig(...), user_prompt="What's the weather in Oslo?"),
    AgentHandlers(tools=[HostTool(descriptor=ToolDescriptor(name="get_weather", ...), handler=ToolHandler.blocking(weather))]),
)
client.close()
```

The same program in 0.2.0, in every language:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def get_weather(arguments, cancellation):
    return f"Sunny in {arguments['city']}"


weather = Tool("get_weather", "Current weather for a city.", "city: string", get_weather)
agent = Agent(model="openai:gpt-4o-mini", tools=[weather])
print(agent.run("What's the weather in Oslo?").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const getWeather = (args: Record<string, unknown>) => `Sunny in ${args.city}`;

const weather = new Tool("get_weather", "Current weather for a city.", "city: string", getWeather);
const agent = new Agent({ model: "openai:gpt-4o-mini", tools: [weather] });
console.log(agent.run("What's the weather in Oslo?").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{Map, Value};

type Args = Map<String, Value>;

fn get_weather(args: Args, _: Cancellation) -> Result<String, Error> {
    Ok(format!("Sunny in {}", args["city"]))
}

fn main() -> Result<(), Error> {
    let weather = Tool::new("get_weather", "Current weather for a city.", "city: string", get_weather);
    let agent = Agent::new().model("openai:gpt-4o-mini").tools([&weather]);
    println!("{}", agent.run("What's the weather in Oslo?")?.content);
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

func getWeather(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Sunny in %v", args["city"]), nil
}

func main() {
	weather := ish.Tool{Name: "get_weather", Description: "Current weather for a city.", Parameters: "city: string", Function: getWeather}
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Tools: []ish.Tool{weather}}
	result, err := agent.Run("What's the weather in Oslo?")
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

static object GetWeather(JsonObject args, Cancellation cancellation) => $"Sunny in {args["city"]}";

var weather = new Tool("get_weather", "Current weather for a city.", "city: string", GetWeather);
var agent = new Agent { Model = "openai:gpt-4o-mini", Tools = [weather] };
Console.WriteLine(agent.Run("What's the weather in Oslo?").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.Agent;
import io.github.ishharness.Cancellation;
import io.github.ishharness.Tool;
import java.util.List;

public final class Weather {
  static Object getWeather(ObjectNode args, Cancellation cancellation) {
    return "Sunny in " + args.get("city").asText();
  }

  public static void main(String[] argv) throws Exception {
    var weather = new Tool("get_weather", "Current weather for a city.", "city: string", (args, cancellation) -> getWeather(args, cancellation));
    var agent = new Agent().withModel("openai:gpt-4o-mini").withTools(List.of(weather));
    System.out.println(agent.run("What's the weather in Oslo?").getContent());
  }
}
```

  </TabItem>
</Tabs>

## Summary

| Area | 0.1.8 | 0.2.0 |
| --- | --- | --- |
| Top-level names | 1,375 exports: 506 request types, 486 response types, 52 errors, classes and enums | 53, among them `Agent`, `Tool`, `AsyncTool`, `Subagent`, `AsyncSubagent`, `Model`, `Trace`, `EvalRun`, `Cancellation`, `AgentStream`, `AgentRunResponse`, `StreamEvent`, `ModelConfig`, `ProviderKind`, and the public classes |
| Request, response, and data types | exported at the top level | the same types in the `types` namespace |
| Errors | exported at the top level | the same errors in the `errors` namespace |
| `IshClient` and `ClientOptions` | `open`, `close`, 5 entry points, and 477 operation methods | removed; there is no client |
| Low-level agent API | `AgentRunRequest`, `AgentHandlers`, `HostTool`, `HostWorkflow`, `HostSubagent`, `ToolDescriptor`, `client.agent_run` | `Agent` and `Tool`; `AgentRunRequest` stays in `types` as the per-run override |
| Handler types | `ToolHandler`, `ModelHandler`, `StreamHandler`, `LifecycleHandler`, `PolicyCheckHandler`, `PolicyDecisionHandler`, `StorageHandler`, `StorageCloseHandler`, each with `blocking` and `asynchronous` forms | plain functions everywhere |
| Classes | 55 (52 facades, `AgentStream`, `AgentHttpServer`, `AsyncDelegationFleet`) | 41 public classes plus `Agent`, `Tool`, `AsyncTool`, `Subagent`, `AsyncSubagent`, `Model`, `Trace`; 6 classes are static-only |

## There is no client

In 0.1.x the client was only an id with an open flag: it owned no handles and
no state. In 0.2.0:

| 0.1.8 | 0.2.0 |
| --- | --- |
| `IshClient.open(ClientOptions())` and its per-language spellings | removed |
| `ClientOptions(native_library=...)` | removed; set `ISH_NATIVE_LIBRARY` (the Rust crate ignores it, as before) |
| `X.create(client, request)` for any class | `X(...)`: every class is built from its members, and no constructor takes a client |
| `client.close()`, `is_closed()`, `with IshClient.open(...)` | removed; an object that holds a resource still has its own `close` |
| `client.abi_version()` | internal; the SDKs check it when they load the library |
| error code `client_closed` | gone from the public surface |
| 477 operation methods on the client | methods of the public class that owns the operation (270 of them), a new home (17), a constructor (5), or internal (191) |

## Running an agent

| 0.1.8 | 0.2.0 |
| --- | --- |
| `client.agent_run(AgentRunRequest(...), AgentHandlers(...))` | `Agent(...).run(prompt)` |
| `client.agent_stream(request, handlers)` | `agent.stream(prompt)`, returning an `AgentStream` |
| `client.agent_options_validate(request)` | `agent.validate()` |
| `AgentRunRequest.agent_name` | `Agent.name` |
| `AgentRunRequest.system_prompt` and its alias `instructions` | `Agent.instructions` |
| `AgentRunRequest.model: ModelConfig` | `Agent.model` (a string such as `"openai:gpt-4o"`) or `Agent.model_config` (the full form; setting both is refused) |
| `AgentRunRequest.user_prompt` | the positional argument of `run`, `stream`, `run_async` |
| `AgentRunRequest.context_handle`, `persistence_handle`, `data_policy_handle`, `secret_masker_handle`, `object_table_handle`, `blob_table_handle` | `Agent.context`, `Agent.persistence`, `Agent.data_policy`, `Agent.secret_masker`, `Agent.object_table`, `Agent.blob_table`: the objects themselves |
| `AgentRunRequest.skill_catalog_handle` | `Agent.skills`, or `Agent.skill_paths` (a list of strings) |
| `ContextStore.agent_tools()`, `MemoryStore.agent_tools()`, `Sandbox.agent_tools()`, `EventBus.agent_tools()`, `Plan.agent_tools()`, `WebTools.agent_tools()`, `McpClient.agent_tools()` | `Agent.memory`, `Agent.sandbox`, `Agent.event_bus`, `Agent.plan`, `Agent.web` (a boolean), `Agent.mcp_clients`, and `Agent.mcp_servers` (strings) |
| `AgentHandlers.tools`, `workflows`, `host_subagents` | `Agent.tools`, `Agent.workflows`, `Agent.subagents` |
| `AgentHandlers.model`, `stream`, `lifecycle`, `policy_decision` | `Agent.model_handler`, `Agent.on_event`, `Agent.on_lifecycle`, `Agent.policy_handler`: plain functions |
| `RemoteAgent(client, RemoteAgentOptions(url=...))` | `RemoteAgent(url=...)` |
| `client.model_generate(ModelGenerateRequest(...))` | `Model("openai:gpt-4o").generate(prompt)` |

Per-run settings that are not part of the agent definition (the history of an
earlier turn, a `Cancellation`, a turn limit for one call) are optional
arguments of `run` and `stream`: named arguments in Python, TypeScript, and C#,
and a request value in Go (`RunWith`), Java, and Rust (`run_with`). Per-run
members remain in `types.AgentRunRequest`.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Cancellation

agent = Agent(model="openai:gpt-4o-mini", instructions="Answer briefly.")
first = agent.run("What is the capital of Norway?")
print(agent.run("And its population?", history=first.history).content)

cancellation = Cancellation()
stream = agent.stream("Plan a trip to Oslo.", cancellation=cancellation)
for event in stream:
    print(event.event_type)
print(stream.result().content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Cancellation } from "ish-harness";

const agent = new Agent({ model: "openai:gpt-4o-mini", instructions: "Answer briefly." });
const first = agent.run("What is the capital of Norway?");
console.log(agent.run("And its population?", { history: first.history }).content);

const cancellation = new Cancellation();
const stream = agent.stream("Plan a trip to Oslo.", { cancellation });
for (const event of stream) console.log(event.event_type);
console.log(stream.result().content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::AgentRunRequest;
use ish_harness::{Agent, Cancellation};

fn main() -> Result<(), Error> {
    let agent = Agent::new().model("openai:gpt-4o-mini").instructions("Answer briefly.");
    let first = agent.run("What is the capital of Norway?")?;
    println!("{}", agent.run_with("And its population?", AgentRunRequest::new().history(&first.history))?.content);

    let cancellation = Cancellation::new();
    let stream = agent.stream_with("Plan a trip to Oslo.", AgentRunRequest::new().cancellation(&cancellation))?;
    while let Some(event) = stream.next()? {
        println!("{:?}", event.event_type);
    }
    println!("{}", stream.result()?.content);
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
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Instructions: new("Answer briefly.")}
	first := must(agent.Run("What is the capital of Norway?"))
	fmt.Println(must(agent.RunWith("And its population?", types.AgentRunRequest{History: first.History})).Content)

	cancellation := ish.NewCancellation()
	stream := must(agent.StreamWith("Plan a trip to Oslo.", types.AgentRunRequest{Cancellation: cancellation}))
	for event := range stream.Events() {
		fmt.Println(event.EventType)
	}
	fmt.Println(must(stream.Result()).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Model = "openai:gpt-4o-mini", Instructions = "Answer briefly." };
var first = agent.Run("What is the capital of Norway?");
Console.WriteLine(agent.Run("And its population?", history: first.History).Content);

var cancellation = new Cancellation();
AgentStream stream = agent.Stream("Plan a trip to Oslo.", cancellation: cancellation);
foreach (StreamEvent e in stream) Console.WriteLine(e.EventType);
Console.WriteLine(stream.Result().Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.AgentStream;
import io.github.ishharness.Cancellation;
import io.github.ishharness.StreamEvent;
import io.github.ishharness.types.AgentRunRequest;

public final class History {
  public static void main(String[] args) throws Exception {
    var agent = new Agent().withModel("openai:gpt-4o-mini").withInstructions("Answer briefly.");
    var first = agent.run("What is the capital of Norway?");
    System.out.println(agent.run("And its population?", new AgentRunRequest().withHistory(first.getHistory())).getContent());

    var cancellation = new Cancellation();
    AgentStream stream = agent.stream("Plan a trip to Oslo.", new AgentRunRequest().withCancellation(cancellation));
    for (StreamEvent e : stream) System.out.println(e.getEventType());
    System.out.println(stream.result().getContent());
  }
}
```

  </TabItem>
</Tabs>

## Tools and subagents

| 0.1.8 | 0.2.0 |
| --- | --- |
| `HostTool(descriptor=ToolDescriptor(name, description, parameters), handler=ToolHandler.blocking(f))` | `Tool(name, description, parameters, f)` |
| `HostTool(..., handler=ToolHandler.asynchronous(f))` | `AsyncTool(name, description, parameters, f)` |
| `ToolDescriptor.parameters` (a JSON Schema) | `Tool.parameters`, a short form such as `"city: string, days: integer?"` that Rust expands, or `Tool.schema` for a JSON Schema |
| tool function `f(name, arguments, cancellation)` | `f(arguments, cancellation)`: the tool name is no longer passed |
| `ToolDescriptor(read_only=..., requires_approval=...)` | options of `Tool`: `read_only`, `requires_approval`, and the other descriptor members |
| `HostSubagent(descriptor=HostSubagentDescriptor(...), handler=...)` | `Subagent(name, description, f)`, or `AsyncSubagent` for an async function |
| `handlers: dict[str, ToolHandler]` on `A2ARouter.send`, `ACPServer.serve_rpc`, `McpServer.handle`, `McpServer.serve_stdio`, `open_http_server` | a list of `Tool` values |
| `DurableWorkflow.run_graph(request, handlers)` | `Graph(entry="plan")` and `add_node("plan", plan_step)`, then `Workflow(...).run_graph(graph, initial_state)`; no handler map |
| `client.open_async_fleet(...)` | `Fleet(subagents)` |

In Go, `Tool` and `Subagent` stay struct literals; an async function is
`ish.Tool{..., IsAsync: true}`. The other five languages choose `Tool` or
`AsyncTool` by class.

## Types and errors have their own namespaces

Every request, response, and data type that used to be a top-level export is in
`types`; every error is in `errors`. The names did not change.

| Language | 0.1.8 | 0.2.0 |
| --- | --- | --- |
| Python | `from ish import ContextSetRequest, ApprovalRequiredError` | `from ish import types` then `types.ContextSetRequest`; `from ish.errors import ApprovalRequiredError` |
| TypeScript | `import { ContextSetRequest, ApprovalRequiredError } from "ish-harness"` | `import { types, errors } from "ish-harness"`; `types.ContextSetRequest`, `errors.ApprovalRequiredError` |
| Rust | `use ish_harness::{ContextSetRequest, Error}` | `use ish_harness::types::ContextSetRequest; use ish_harness::errors::Error` |
| Go | `ish.ContextSetRequest` | `types.ContextSetRequest` from `.../ish/types`; errors from `.../ish/errors` |
| C# | `using Ish.Harness` | add `using Ish.Harness.Types;` and `using Ish.Harness.Errors;` |
| Java | `io.github.ishharness.ContextSetRequest` | `io.github.ishharness.types.ContextSetRequest`, `io.github.ishharness.errors.ApprovalRequiredError` |

The options types `AGUIEventOptions`, `DecisionsClientOptions`,
`DurableWorkflowOptions`, `ProgressiveContextOptions`, and
`RemoteAgentOptions` are gone: their members are constructor parameters.

## Renamed and merged classes

| 0.1.8 | 0.2.0 |
| --- | --- |
| `ContextStore` | `Context` |
| `MemoryStore` | `Memory` |
| `SkillCatalog` | `Skills` |
| `PersistenceStore` | `Persistence` |
| `PermissionsManager` | `Permissions` |
| `GuardrailChecker` | `Guardrail` |
| `DataPlanePolicy` | `DataPolicy` |
| `DurableWorkflow` | `Workflow` |
| `WorkflowGraphBuilder` | `Graph` |
| `TransactionalSideEffect` | `SideEffect` |
| `ApprovalResumeSession` | `ApprovalSession` |
| `AsyncDelegationFleet` | `Fleet` |
| `AgentHttpServer` | `HttpServer` |
| `A2ARouter`, `ACPServer` | `A2aRouter`, `AcpServer` |
| `AGUIEvent`, `AGUIStream` | `AguiEvent`, `AguiStream` |
| `AgentsMdMemory` | `AgentsMd` |
| `MetricsInterceptor`, `OTelInterceptor` | `Metrics`, `OtelExporter` |
| `WebTools` | `Web` |
| `EvaluationClient`, `SecurityClient`, `DecisionsClient` | `Evaluation`, `Security`, `Decisions` (static classes) |
| `BoundedMailbox`, `DurableMailbox` | `Mailbox`; it is durable when you give it a `path` |
| `McpToolSet` | merged into `McpClient`; `McpClient.tools()` lists the server's tools |

Several classes are now static-only, because they hold no state: `Security`,
`CodeEvaluator`, `Evaluation`, `Decisions`, `Web`, and `Trace`. Call them on the
class (`Security.sanitize(text)`, `Trace.parse(header)`).

Some helper classes are internal and no longer public: `AsyncJobStore`,
`HttpServerPolicy`, `BM25Index`, `SubagentSupport`, `PromptAssembler`,
`PromptCache`, `ToolDefinitions`, `ContextOffloader`, `ContextCompactor`,
`RunnerRegisters`, `RunnerCheckpointStore`, `ModelProviders`, and
`ProgressiveContext`. Their behavior is available through the agent setting or
the public class that owns it.

## Calls

- **Required members are positional.** `context.set(key, value)`, not
  `context.set(ContextSetRequest(key=..., value=...))`. Optional members are
  named arguments in Python, TypeScript, and C#, and a request value in Go, Java,
  and Rust (`SetWith`, `set_with`).
- **Results are bare.** A call whose response had a single member returns that
  member: `memory.prompt_text()` returns the text, `sandbox.read_file(path)` the
  content. Responses with several members are unchanged.
- **Some methods were renamed.** The `get_` and `to_` prefixes are dropped and
  formatted variants end in `_text` (`Context.read_text`, `Context.list_text`,
  `Memory.prompt_text`, `Context.search_text`).
- **`attach`, `borrow`, `handle_id` and `with_engine` are gone.** Objects join an
  agent directly, as members of `Agent`.
- **Async forms stay where a call can wait.** `agent.run_async(prompt)`, and
  `AsyncTool` and `AsyncSubagent` for async functions.

For every individual method, the
[before and after list](https://github.com/ish-harness/ish-harness/blob/main/docs/design/simple-api-before-after.md)
in the runtime repository shows the 0.1.8 signature next to its 0.2.0 form.
The [changelog](./changelog) summarizes the release.
