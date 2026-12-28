---
id: agent
title: Agent API Overview
description: "Reference for configuring and running ISH agents, handling results, streaming events, and managing agent resources."
slug: /api-reference/agent
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent API overview

An agent is one `Agent` value: a model, instructions, tools, and optional
runtime controls, all members of the value. `agent.run(prompt)` sends the
agent's members and the prompt to Rust's agent loop and returns one
`AgentRunResponse` in every SDK; `agent.stream(prompt)` returns an
`AgentStream` of `StreamEvent` values instead. The agent holds no Rust state,
so it has no `close`, and a variant is a copy with one member changed.

Member names are snake_case in Python, TypeScript, and Rust, and PascalCase or
`withX`/`getX` in Go, C#, and Java. Members follow each language's
construction syntax (keyword arguments in Python, an object literal in
TypeScript, chained setters in Rust, a struct literal in Go, object
initializers in C#, and `withX` methods in Java); an unset member is absent on
the wire. See the [SDK references](./overview) for complete package details.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(
    name="assistant",
    model="openai:gpt-4o-mini",
    instructions="Answer clearly and briefly.",
    max_turns=8,
)
result = agent.run("Summarize the request.")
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
const result = agent.run("Summarize the request.");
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
    let result = agent.run("Summarize the request.")?;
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
	result, err := agent.Run("Summarize the request.")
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
var result = agent.Run("Summarize the request.");
Console.WriteLine(result.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;

var agent = new Agent()
    .withName("assistant")
    .withModel("openai:gpt-4o-mini")
    .withInstructions("Answer clearly and briefly.")
    .withMaxTurns(8);
var result = agent.run("Summarize the request.");
System.out.println(result.getContent());
```

  </TabItem>
</Tabs>

## Configure an agent

The examples above show the minimum inputs: a model, agent instructions, and a
prompt. Configure the provider credentials required by the selected model
before starting a run. Add tools and runtime options only when the application
needs them. `agent.validate()` checks the agent's members in Rust without
running it.

| Member | Holds |
| --- | --- |
| `name`, `instructions` | The agent's name and system instructions |
| `model` | A `provider:name` string such as `"openai:gpt-4o-mini"`; Rust resolves the provider |
| `model_config` | The full `ModelConfig`, instead of `model` (Rust refuses an agent that sets both); see [Model providers](./models) |
| `tools`, `workflows` | `Tool` and `AsyncTool` values |
| `subagents` | `Subagent` and `AsyncSubagent` values |
| `context`, `memory`, `sandbox`, `skills`, `plan`, `event_bus`, `persistence`, `data_policy`, `secret_masker`, `object_table`, `blob_table` | Objects the agent uses; Rust adds their tools and prompt blocks, and the agent never closes them |
| `skill_paths`, `mcp_servers`, `web` | Plain values for one-setting objects: skill directories, MCP server commands or URLs, and the web tools flag |
| `mcp_clients` | Configured `McpClient` objects |
| `max_turns` and the other limits | Run limits; see [Agents](../primitives/agents#configure-run-limits) |
| `model_handler`, `async_model_handler`, `on_event`, `on_lifecycle`, `policy_handler` | Plain functions your application serves (a host model, event and lifecycle observers, a policy decision) |

## Tools and options

Tools are callable capabilities exposed to the model. Their descriptions and
input schemas are sent with model requests, and tool outputs are returned to the
execution loop.

See [Tools](../primitives/tools) for `Tool` and `AsyncTool`: a name, a
description, the parameters in a short form that Rust expands into JSON
Schema, and a plain function. See [Primitives and tool definitions](./primitives)
for every tool option.

Consult each SDK's README and types for exact option names, defaults, and
behavior. See [SDK conformance](../getting-started/sdks) for cross-language
coverage.

## Run, stream, and remote operations

Every call has a blocking form and an asynchronous form. Options that apply to
one run only (`history`, `session_id`, `checkpoint_run_id`, `cancellation`, or
any agent member to override) are named options of `run` and `stream`; Go and
Rust pass them as a `types.AgentRunRequest` to the `With` form, and Java as the
last argument. The agent itself is not changed. A `null` (TypeScript) or `None` (Python) among these options counts as
not given, so the agent's value stays; for another value in one run, give it (`{ tools: [] }` for no tools).

| Language | Run | Asynchronous run | Stream | Remote ISH endpoint |
| --- | --- | --- | --- | --- |
| Python | `agent.run(prompt, history=...)` | `await agent.run_async(prompt)` | `agent.stream(prompt)` | `RemoteAgent(url=...).run(prompt)` |
| TypeScript | `agent.run(prompt, { history })` | `await agent.runAsync(prompt)` | `agent.stream(prompt)` | `new RemoteAgent({ url }).run(prompt)` |
| Rust | `agent.run(prompt)?`, `agent.run_with(prompt, AgentRunRequest::new().history(...))?` | `agent.run_async(prompt).await?` | `agent.stream(prompt)?`, `agent.stream_with(...)?` | `RemoteAgent::new().url(url).run(prompt)?` |
| Go | `agent.Run(prompt)`, `agent.RunWith(prompt, types.AgentRunRequest{History: ...})` | `agent.RunAsync(prompt).Wait()` | `agent.Stream(prompt)`, `agent.StreamWith(...)` | `ish.RemoteAgent{URL: url}.Run(prompt)` |
| C# | `agent.Run(prompt, history: ...)` | `await agent.RunAsync(prompt)` | `agent.Stream(prompt)` | `new RemoteAgent { Url = url }.Run(prompt)` |
| Java | `agent.run(prompt)`, `agent.run(prompt, new AgentRunRequest().withHistory(...))` | `agent.runAsync(prompt).get()` | `agent.stream(prompt)` | `new RemoteAgent().withUrl(url).run(prompt)` |

The asynchronous form returns a future in Go (`*ish.Future[T]`), a `Task` in C#,
a `CompletableFuture` in Java, a promise in TypeScript, and an awaitable in
Python and Rust. A run is cancelled through a `Cancellation` passed as the
`cancellation` option; `cancellation.cancel()` stops later dispatches. A callback
registered with `on_cancel` (`onCancel` in TypeScript and Java, `OnCancel` in Go
and C#) runs when the token is cancelled. If one throws or panics, that is one
warning of ish and the others still run. In Python and TypeScript the callback
may be async; C# refuses an async lambda with `invalid_argument`, as it does for
every callback that returns nothing (`OnEvent`, a `close` function). In Go,
`Cancel()` returns an error, and `OnCancel(fn)` returns the unsubscribe function,
which returns an error itself, and an error. These
async forms are part of the
[host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences):
they change how a call is written, never what Rust does.

The example continues a conversation with the first run's `history`, limits
the second run to four turns, and streams a third run with a `Cancellation`:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Cancellation

agent = Agent(model="openai:gpt-4o-mini", instructions="Answer clearly and briefly.")
first = agent.run("Plan a trip to Oslo.")
second = agent.run("Make it two days shorter.", history=first.history, max_turns=4)
print(second.content)

cancellation = Cancellation()
stream = agent.stream("Summarize the plan.", cancellation=cancellation)
for event in stream:
    print(event.event_type)
print(stream.result().content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Cancellation } from "ish-harness";

const agent = new Agent({ model: "openai:gpt-4o-mini", instructions: "Answer clearly and briefly." });
const first = agent.run("Plan a trip to Oslo.");
const second = agent.run("Make it two days shorter.", { history: first.history, max_turns: 4 });
console.log(second.content);

const cancellation = new Cancellation();
const stream = agent.stream("Summarize the plan.", { cancellation });
for (const event of stream) {
  console.log(event.event_type);
}
console.log(stream.result().content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::AgentRunRequest;
use ish_harness::{Agent, Cancellation};

fn main() -> Result<(), Error> {
    let agent = Agent::new().model("openai:gpt-4o-mini").instructions("Answer clearly and briefly.");
    let first = agent.run("Plan a trip to Oslo.")?;
    let second = agent.run_with(
        "Make it two days shorter.",
        AgentRunRequest::new().history(&first.history).max_turns(4),
    )?;
    println!("{}", second.content);

    let cancellation = Cancellation::new();
    let stream = agent.stream_with("Summarize the plan.", AgentRunRequest::new().cancellation(&cancellation))?;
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
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Instructions: new("Answer clearly and briefly.")}
	first := must(agent.Run("Plan a trip to Oslo."))
	second := must(agent.RunWith("Make it two days shorter.", types.AgentRunRequest{History: first.History, MaxTurns: new(4)}))
	fmt.Println(second.Content)

	cancellation := must(ish.NewCancellation())
	stream := must(agent.StreamWith("Summarize the plan.", types.AgentRunRequest{Cancellation: cancellation}))
	for event, err := range stream.Events() {
		if err != nil {
			panic(err)
		}
		fmt.Println(event.EventType)
	}
	fmt.Println(must(stream.Result()).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Model = "openai:gpt-4o-mini", Instructions = "Answer clearly and briefly." };
var first = agent.Run("Plan a trip to Oslo.");
var second = agent.Run("Make it two days shorter.", history: first.History, maxTurns: 4);
Console.WriteLine(second.Content);

var cancellation = new Cancellation();
var stream = agent.Stream("Summarize the plan.", cancellation: cancellation);
foreach (StreamEvent e in stream)
{
    Console.WriteLine(e.EventType);
}
Console.WriteLine(stream.Result().Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Cancellation;
import io.github.ishharness.StreamEvent;
import io.github.ishharness.types.AgentRunRequest;

var agent = new Agent().withModel("openai:gpt-4o-mini").withInstructions("Answer clearly and briefly.");
var first = agent.run("Plan a trip to Oslo.");
var second = agent.run("Make it two days shorter.",
    new AgentRunRequest().withHistory(first.getHistory()).withMaxTurns(4));
System.out.println(second.getContent());

var cancellation = new Cancellation();
var stream = agent.stream("Summarize the plan.", new AgentRunRequest().withCancellation(cancellation));
for (StreamEvent e : stream) {
    System.out.println(e.getEventType());
}
System.out.println(stream.result().getContent());
```

  </TabItem>
</Tabs>

## Results and streams

`AgentRunResponse` is the result of `run` and of `AgentStream.result()`; its
members are listed in [Agents](../primitives/agents#results-checkpoints).
A run you cancel with a `Cancellation` returns a result whose `stop_reason` is
`cancelled` and carries the usage recorded so far (including when cancelled
during compaction or streaming); it does not raise. Use an `AgentSession` for a long-lived,
cancellable conversation (see [events and sessions](../ui/events-and-sessions)).
`AgentStream` is iterable in every SDK, and also has `next()` for one event at
a time, `demand(n)` to request more events, `result()` (which fails with
`stream_not_finished` before the last event), and `close()` to stop the run
early. Closing a stream, or dropping it so that it is garbage-collected, cancels its
run; `result()` on a closed stream fails with `stream_closed`. Leaving a `for` loop
early closes the stream in Python, TypeScript, Go and C#. In Java, use
try-with-resources or `close()`: Java does not tell a stream that a `for` loop
over it was left early. In Rust, dropping the stream closes it. A loop whose
pull fails, also for an event that cannot be decoded (`decode_failed`), closes the
stream and raises one error; when the close fails too, that failure is its cause. A
loop over a closed stream, also one released by its handle id, fails with `stream_closed`. A stream that fails to
start raises that error (`spawn_failed`, for one). Each `StreamEvent` has an
`event_type` and `data`, and token and reasoning chunks carry the reply `attempt`
they belong to; see [Types and errors](./types). `RemoteAgent` runs a prompt on a remote ISH
server and returns that run's result. A response over 8 MiB is an error, and the
error of a failed response quotes at most the first 512 bytes of its body.

`agent.run` with a cancellation stops when the cancellation is triggered and
returns the run with `stop_reason` `cancelled`. An agent stream carries one run: a
second run that names a stream in use fails and leaves the first run as it is.
