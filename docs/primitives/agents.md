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
in a later run. Use `Context` for mutable task data shared with tools or
subagents, and `Memory` for reusable agent knowledge that can be recalled
across sessions. Context and memory are in memory unless persistence is
configured. See [Short-Term Dialogue](../memory/conversation-history),
[Context](../context), and [Memory](../memory).

## Create an agent

Every SDK runs an agent the same way: build an `Agent` value from its members
and call `agent.run(prompt)`. The Rust execution loop does the rest. Nothing is
opened first and nothing has to be closed afterwards: the agent holds no Rust
state of its own.

- **The members** describe the agent: its `name`, the `model` as a
  `provider:name` string (or the full `model_config`, see
  [Model providers](../api-reference/models)), the `instructions`, limits such
  as `max_turns`, and its `tools`.
- **The tools** are `Tool` values: a name, a description, the parameters in a
  short form such as `"order_id: string"`, and the plain function that runs in
  your application. The function receives `(arguments, cancellation)`.
- **The result** is one `AgentRunResponse`.

See [Tools](./tools) for the parameter short form, tool options, and
asynchronous tools.

Set the API key required by the selected provider before running the example.
See [Rust quickstart](../getting-started/rust) for Rust source-build setup and
[model integrations](../integrations/models) for provider configuration.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def lookup_order(arguments, cancellation):
    return f"Order {arguments['order_id']} is being prepared."


agent = Agent(
    name="order_assistant",
    model="openai:gpt-4o-mini",
    instructions="Answer using the available order lookup tool when needed.",
    tools=[
        Tool(
            "lookup_order",
            "Return the current status of an order.",
            "order_id: string",
            lookup_order,
            read_only=True,
        )
    ],
    max_turns=6,
)
result = agent.run("Where is order A-104?")
print(result.content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const lookupOrder = (args: Record<string, unknown>) => `Order ${args.order_id} is being prepared.`;

const agent = new Agent({
  name: "order_assistant",
  model: "openai:gpt-4o-mini",
  instructions: "Answer using the available order lookup tool when needed.",
  tools: [
    new Tool("lookup_order", "Return the current status of an order.", "order_id: string", lookupOrder, {
      read_only: true,
    }),
  ],
  max_turns: 6,
});
const result = agent.run("Where is order A-104?");
console.log(result.content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{Map, Value};

fn lookup_order(args: Map<String, Value>, _: Cancellation) -> Result<String, Error> {
    let order_id = args["order_id"].as_str().unwrap_or("unknown");
    Ok(format!("Order {order_id} is being prepared."))
}

fn main() -> Result<(), Error> {
    let lookup = Tool::new(
        "lookup_order",
        "Return the current status of an order.",
        "order_id: string",
        lookup_order,
    )
    .read_only(true);
    let agent = Agent::new()
        .name("order_assistant")
        .model("openai:gpt-4o-mini")
        .instructions("Answer using the available order lookup tool when needed.")
        .tools([&lookup])
        .max_turns(6);
    let result = agent.run("Where is order A-104?")?;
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

func lookupOrder(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Order %v is being prepared.", args["order_id"]), nil
}

func main() {
	agent := ish.Agent{
		Name:         new("order_assistant"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Answer using the available order lookup tool when needed."),
		Tools: []ish.Tool{{
			Name:        "lookup_order",
			Description: "Return the current status of an order.",
			Parameters:  "order_id: string",
			Function:         lookupOrder,
			ReadOnly:    new(true),
		}},
		MaxTurns: new(6),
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

static object LookupOrder(JsonObject args, Cancellation c) => $"Order {args["order_id"]} is being prepared.";

var agent = new Agent
{
    Name = "order_assistant",
    Model = "openai:gpt-4o-mini",
    Instructions = "Answer using the available order lookup tool when needed.",
    Tools = [new Tool("lookup_order", "Return the current status of an order.", "order_id: string", LookupOrder, readOnly: true)],
    MaxTurns = 6,
};
var result = agent.Run("Where is order A-104?");
Console.WriteLine(result.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Tool;
import java.util.List;

var lookupOrder = new Tool("lookup_order", "Return the current status of an order.", "order_id: string",
    (args, cancellation) -> "Order " + args.get("order_id").asText() + " is being prepared.")
    .withReadOnly(true);
var agent = new Agent()
    .withName("order_assistant")
    .withModel("openai:gpt-4o-mini")
    .withInstructions("Answer using the available order lookup tool when needed.")
    .withTools(List.of(lookupOrder))
    .withMaxTurns(6);
var result = agent.run("Where is order A-104?");
System.out.println(result.getContent());
```

  </TabItem>
</Tabs>

An agent does not remember the conversation between runs. To continue one,
pass the previous result's `history` as a per-run option:
`agent.run("And tomorrow?", history=result.history)` in Python, with the same
option in the other SDKs (`RunWith` in Go, `run_with` in Rust; see the
[Agent API overview](../api-reference/agent)). For durable conversations, use
`session_id` with persistence.

### Pass a history

A history must pair its tool calls and results. After an assistant message with tool calls comes one tool message per
call, in the order of the calls. Anything else fails before the first model request with `invalid_argument`;
`details.kind` is `invalid_history`, and the message says which call is wrong. The same holds for the history of a
checkpoint and for one that a before-model hook returns. An assistant message with tool calls may have `content: null`,
which means no text; any other message may not.

A tool call's `arguments` are an object. `agent.run` refuses a `history` of yours that says otherwise with
`invalid_type`. In a history that ish reads from a session store, a persistence object of yours, a checkpoint or a
before-model hook, arguments that are no object are read as `{}`, and text that holds an object is read as that object.
The stored rows are not rewritten.

The `history` of a cancelled run can be passed on as it is. A call that finished keeps its real result. A call that did
not has this one: "The call was cancelled before it finished: it may not have run, or may have run in part. Check its
effects before you rely on them."

### Images in a prompt

A prompt can carry images through [`prompt_parts`](../ui/events-and-sessions#controls) of a session or an ACP image
block. They are scaled to the model's limits before they are sent. A prompt with an image that cannot be decoded is refused with
`invalid_argument`: `details.kind` is `invalid_image` and `details.index` is the part's position, counted from 0. No turn
starts and nothing is stored, and the session can take the next prompt.
[Guardrails](../interceptors/guardrails) check the text of a prompt, not its images.

## How the agent loop works

Before the first model call, the runtime validates the agent and applies input
checks. If configured, it also loads prior session history. Each turn then asks
the model for an answer or tool call. Tool calls pass through permissions and
guardrails before execution, and their results become input for the next turn.
The runtime can run independent calls at the same time; other
calls run in order. Advanced options such as speculative prefetch and compaction are described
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

When a model requests several tools in one turn, the runtime may run them concurrently, at most 32 at a time. These calls can run together:

- calls of read-only tools that are parallel-safe;
- calls of parallel-safe tools that have a `path` argument, also when they write, as long as no writing call shares its path, or a parent folder of it, with another one.

Any other call waits for the calls before it, and the calls after it wait for it. All calls of the turn run in order when one of them requires approval, returns its result directly, uses a tool that can unfold a list, or takes a `$SOURCE_DATA` reference or a secret marker. They also run in order when the agent has a secret masker, a data-plane policy or access control, or lifecycle hooks.

The runtime can also prefetch likely read-only work when you configure a draft model. Prefetch uses the run’s token and cost budgets. Context compaction can archive older turns before the model’s context window fills; the agent can retrieve those turns when needed.

### Configure run limits

These are members of `Agent`, and any of them can also be overridden for a
single run as a per-run option.

| Setting | What it controls |
| --- | --- |
| `max_turns` | Maximum number of model/tool cycles |
| `max_total_tokens` and `max_cost_usd` | Optional run budgets |
| `context_window_tokens` | The model's window, used by [compaction](../context/conversation-compaction), which is on by default. A `model_config` takes it too |
| `compaction` and `compaction_ceiling` | Turns compaction off, or compacts earlier at a fixed ceiling |
| `tool_toggles` | Turns on the built-in tools the [`coding` preset](../coding/preset) leaves off |

Large tool results are cut for the model and kept whole, those of your own tools too; `max_tool_result_chars` changes the limit for your functions. See [the output cap](../context/tool-output-management).

See the [API reference](../api-reference/agent) for the run, stream, and
per-run options.

## Streaming events

`agent.stream(prompt)` takes the same options as `agent.run` and returns an
`AgentStream` instead of waiting for the answer. The run starts with the first
pull. The stream is a synchronous and an asynchronous iterator of
`StreamEvent` values; `result()` returns the final `AgentRunResponse` (it fails
with `stream_not_finished` before the last event) and `close()` stops the run
early. A stream that is closed or garbage-collected cancels its run, and `result()`
on a closed stream fails with `stream_closed`, and so does a loop over one, also a stream released by its handle id.
Leaving a `for` loop early closes the stream in Python, TypeScript, Go and C#; in Java use try-with-resources or
`close()`.

The runtime enriches each event with a monotonic per-run `sequence`,
`trace_id`, optional `session_id`, `event_id` (`"<trace_id>:<16-hex sequence>"`),
and `tool_call_id` when present. The terminal `"done"` event carries the
serialized run result (`content`, token counts, `model_usages`,
`total_cost_usd`, and `verification`).

The snippet below streams a run that has no tools and prints each event type.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(model="openai:gpt-4o-mini")
stream = agent.stream("Summarize order A-104.")
for event in stream:
    print(event.event_type)
print("Final:", stream.result().content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ model: "openai:gpt-4o-mini" });
const stream = agent.stream("Summarize order A-104.");
for (const event of stream) {
  console.log(event.event_type);
}
console.log("Final:", stream.result().content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new().model("openai:gpt-4o-mini");
    let stream = agent.stream("Summarize order A-104.")?;
    while let Some(event) = stream.next()? {
        println!("{:?}", event.event_type);
    }
    println!("Final: {}", stream.result()?.content);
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
	agent := ish.Agent{Model: "openai:gpt-4o-mini"}
	stream, err := agent.Stream("Summarize order A-104.")
	if err != nil {
		panic(err)
	}
	for event, err := range stream.Events() {
		if err != nil {
			panic(err)
		}
		fmt.Println(event.EventType)
	}
	result, err := stream.Result()
	if err != nil {
		panic(err)
	}
	fmt.Println("Final:", result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Model = "openai:gpt-4o-mini" };
var stream = agent.Stream("Summarize order A-104.");
foreach (StreamEvent e in stream)
{
    Console.WriteLine(e.EventType);
}
Console.WriteLine($"Final: {stream.Result().Content}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.StreamEvent;

var agent = new Agent().withModel("openai:gpt-4o-mini");
var stream = agent.stream("Summarize order A-104.");
for (StreamEvent e : stream) {
    System.out.println(e.getEventType());
}
System.out.println("Final: " + stream.result().getContent());
```

  </TabItem>
</Tabs>

## Results, checkpoints

`AgentRunResponse` reports `trace_id`, `content`, `history`,
`tool_calls_count`, `duration_ms`, `prompt_tokens`, `completion_tokens`,
`reasoning_tokens`, `total_tokens`, `total_cost_usd`, `cost_is_estimate`,
`cost_estimate_complete`, `model_usages`, `data`, `stop_reason`,
`background_jobs`, `warnings`, and `verification`. `stop_reason` is one of
`end_turn`, `empty_final`, `max_turns`, `length_error`, `refusal`, or
`cancelled` (a cancelled run returns its result; it does not raise). Each
`model_usages` entry is a `ModelUsage` with eleven typed fields and no `extra`
map, and a message in `history` holds its content as a list of parts
(`TextPart`, `ImagePart`, `ReasoningPart`). `verification` (a `RunVerification`)
has a `status` of `"passed"`, `"incomplete"`, or `"not_configured"`.

The token and cost totals of a result count every model call the run paid for:
its own replies, [compaction](../context/conversation-compaction) summaries,
attempts that failed and were [retried](../integrations/retries-and-timeouts),
the subagents Rust runs, host subagents and `Fleet` jobs whose function passes
the `delegation` it received to its own agent run (see
[Subagents](./subagents#host-subagents-and-delegation)), and what such a
background job spends until the launching run returns. When the launching run
was itself nested, what the job spends after that counts in the nearest
enclosing run that is still going. Otherwise it is in no run's totals (read it
from the job's `usage`). The totals do not count a nested
run that was not given the `delegation`, runs in another process, or model
calls your code makes outside a run.

`max_total_tokens` and `max_cost_usd` bound the same totals, so a subagent or a
job's nested run spends from the budget of the run that started it. Under
`max_cost_usd` every call must be priced from a known source: a call or failed
attempt with no price (for example cached tokens without a cache rate) or with
no rate provenance ends the run with `model_usage_error` rather than being
counted as free. Resuming such a run from its checkpoint fails with the same
error.

When a run is cancelled during a model call, the failed attempts before the
cancel count if the provider reported them. The cost of an attempt that was still
under way is not known: when calls of the run have prices,
`cost_estimate_complete` is then false.

### Error codes of a failed run

The `code` of the error says what failed:

| Code | What failed |
| --- | --- |
| `model_failure` | A model call, summary calls included |
| `context_overflow` | The request does not fit the model's context window, even after a [compaction](../context/conversation-compaction) |
| `auth_required` | The provider's API key is missing; `details.variables` names the environment variables that can hold it |
| `invalid_argument` | An option or the history; no model request was made for it |
| `invalid_type` | A value of the wrong type; no model request was made for it |
| `budget_exceeded` | `max_total_tokens` or `max_cost_usd` was reached and `on_budget_exceeded` is `raise` (the default, `summarize_and_exit`, ends the run with a result) |
| `model_usage_error` | The cost of a call is unknown or not valid, for example a call without a price under `max_cost_usd` |
| `guardrail_violation` | A guardrail refused a prompt, call, result or answer |
| `cost_configuration`, `structured_output_configuration` | The settings for cost or the output schema are not valid |
| `structured_output_invalid` | The answer never matched the schema, repairs included |
| `approval_required` | Nothing: the run waits for an [approval](../persistence/state-snapshots) |
| `sandbox_unavailable`, `sandbox_gone` | A container or an application's [sandbox](../integrations/sandboxes) cannot be reached, or was lost with its files |
| `stream_cancelled` | A function of your own sandbox reported that it was cancelled |
| `host_callback_failed` | One of your own functions, such as a tool when `tool_errors` is `raise`, and no other code fits |
| `tool_dispatch_error` | A call could not be made, for example one that would unfold into more than `max_unfolded_calls` calls |
| `lifecycle_hook_failed` | One of your lifecycle hooks |
| `data_plane_policy_violation` | A data-plane policy refused something, or could not be applied |
| `security_policy_violation` | A call holds a `[SECRET:…]` marker that may not be used there |
| `host_handle_access_denied` | Your access control denied a handle to a tool |
| `source_register_missing`, `source_register_ambiguous_local`, `source_register_ambiguous_inherited`, `source_register_policy_error`, `missing_handle`, `ambiguity` | A `$SOURCE_DATA` reference or a handle in a call names nothing, or more than one thing, or was refused |
| `checkpoint_error`, `session_history` | A checkpoint or the stored session messages could not be saved or read |
| `subagent_cycle`, `subagent_depth_exceeded` | A [delegation](./subagents#host-subagents-and-delegation) broke the cycle or depth rule |

A failed turn of a session has the same `code` and `details` in its `error` event.

### Unknown and unreadable options

A call refuses what it cannot read instead of ignoring it, before any model call:

- A member or option that a constructor, value, method or request does not declare fails with `invalid_argument`
  (`unknown option '<name>'`). The details have the `name` and, where the member is nested, its `path`. This holds for
  the request of every operation and for a member at the top of an agent. `model_config.extra` takes members for the
  provider; the run options have no `extra`.
- An unknown key of a `model_config` fails with `invalid_argument` (`unknown option 'modle'; options are [...]`),
  wherever the configuration is read. `model` is still read as `name`. Put members this version does not list under
  `extra`; a key of `extra` that names a member of `ModelConfig`, or `model`, `host` or `extra`, is refused. A `null` `extra`
  is none. A name that the type lacks in JSON you read into a `ModelConfig` (Go, Rust, C#, Java) is not moved to
  `extra`: it is written back where it was, and Rust refuses it.
- A value of another type than the call declares fails with `invalid_type`, at any depth, and the message says where:
  `TypeError: allowed_domains[1] must be a string`. Nothing is left out of a list or replaced by its default. This
  covers, among others, the members of a run and of a `model_config`, a `data_plane_policy`, `known_secrets`, tool
  descriptors, and a `*_handle` member of a run or tool written as JSON.
- A value of the right type that is not accepted fails with `invalid_argument`, for example `-1` for
  `max_total_tokens`.
- A whole number written as a float (`5.0`) is accepted where an integer is declared, and a `null` member counts as
  not given. The `Persistence` and approval resume calls write nothing when they refuse a value.
- An unknown `preset` or a misspelled choice, such as a permission `mode`, fails with `invalid_argument` and the
  accepted names.

A `model_config` takes `context_window_tokens`, the model's context window (at least 4), in place of the one ish knows
for the model. The agent's own `context_window_tokens` counts before it.

Durable runner checkpoints bind the saved run to a fingerprint of its tools,
instructions, and settings. Set `checkpoint_run_id` (and `resume_checkpoint` to
resume) as per-run options of `agent.run`. If these inputs change before
resume, ISH stops instead of continuing with a different setup. See
[SQLite storage](../persistence/sqlite-wal) for details.

For language-specific names and signatures, consult the package guides:

- [Python SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/python/README.md)
- [TypeScript SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/typescript/README.md)
- [Rust crate](https://github.com/ish-harness/ish-harness/blob/main/crates/ish-harness/README.md)
- [Go SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/go/README.md)
- [C# SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/csharp/README.md)
- [Java SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/java/README.md)

All six SDKs are generated from one description of the Rust core, so they expose
the same classes, members, and errors. Only casing and the
[host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences)
(async model, error wrappers, cleanup syntax, and similar) differ. The shared
conformance suite checks selected portable behavior across the six SDKs; it
does not cover every possible input. See [SDK coverage](../getting-started/sdks)
for its scope.

## Blocking, asynchronous, and remote agents

`Agent` has a blocking and an asynchronous form of each call, named the same
way in each SDK: the bare name blocks (`run`, `stream`), and the asynchronous
form is `run_async` in Python and Rust, `runAsync` in TypeScript and Java, and
`RunAsync` in C# and Go (Go returns a future: `agent.RunAsync(prompt).Wait()`).
Use the asynchronous form from `async` code, and whenever a tool or subagent is
an `AsyncTool` or `AsyncSubagent`: a blocking run with an asynchronous function
fails with Rust's `async_handler_in_sync_call` error.

To run an agent on a remote ISH server, build a `RemoteAgent` with the server's
`url` (and optionally `api_key` and `timeout`) and call `run(prompt)`. It
returns the remote run's result. A response over 8 MiB is an error. The error of a
failed response quotes at most the first 512 bytes of its body.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```python
from ish import RemoteAgent

remote = RemoteAgent(url="http://127.0.0.1:8080/agent")
print(remote.run("Where is order A-104?"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```typescript
import { RemoteAgent } from "ish-harness";

const remote = new RemoteAgent({ url: "http://127.0.0.1:8080/agent" });
console.log(remote.run("Where is order A-104?"));
```

  </TabItem>
  <TabItem value="rust" label="Rust">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```rust
use ish_harness::errors::Error;
use ish_harness::RemoteAgent;

fn main() -> Result<(), Error> {
    let remote = RemoteAgent::new().url("http://127.0.0.1:8080/agent");
    println!("{:?}", remote.run("Where is order A-104?")?);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	remote := ish.RemoteAgent{URL: new("http://127.0.0.1:8080/agent")}
	result, err := remote.Run("Where is order A-104?")
	if err != nil {
		panic(err)
	}
	fmt.Println(result)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```csharp
using Ish.Harness;

var remote = new RemoteAgent { Url = "http://127.0.0.1:8080/agent" };
Console.WriteLine(remote.Run("Where is order A-104?"));
```

  </TabItem>
  <TabItem value="java" label="Java">

{/* ish:no-run: needs a remote ISH agent server listening at the given URL */}
```java
import io.github.ishharness.RemoteAgent;

var remote = new RemoteAgent().withUrl("http://127.0.0.1:8080/agent");
System.out.println(remote.run("Where is order A-104?"));
```

  </TabItem>
</Tabs>

For coding tasks, compose the workspace tools, context, skills, memory,
planning, policy gates, and subagents that `Agent` accepts as members. The
[`coding` preset](../coding/preset#in-an-sdk) removes the default turn cap; the
tools come from the sandbox, and the prompt is your own `instructions`.
<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

sandbox = Sandbox(root_dir=".")
agent = Agent(name="coder", model="openai:gpt-4o-mini", preset="coding", sandbox=sandbox)
print(agent.run("Which files are in the workspace root? Answer in one sentence.").content)
sandbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

const sandbox = new Sandbox({ root_dir: "." });
const agent = new Agent({ name: "coder", model: "openai:gpt-4o-mini", preset: "coding", sandbox });
console.log(agent.run("Which files are in the workspace root? Answer in one sentence.").content);
sandbox.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir("."))?;
    let agent = Agent::new().name("coder").model("openai:gpt-4o-mini").preset("coding").sandbox(&sandbox);
    println!("{}", agent.run("Which files are in the workspace root? Answer in one sentence.")?.content);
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

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new(".")}))
	defer sandbox.Close()

	agent := ish.Agent{Name: new("coder"), Model: "openai:gpt-4o-mini", Preset: "coding", Sandbox: sandbox}
	fmt.Println(must(agent.Run("Which files are in the workspace root? Answer in one sentence.")).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = new Sandbox(rootDir: ".");
var agent = new Agent { Name = "coder", Model = "openai:gpt-4o-mini", Preset = "coding", Sandbox = sandbox };
Console.WriteLine(agent.Run("Which files are in the workspace root? Answer in one sentence.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var sandbox = new Sandbox(new SandboxOptions().withRootDir("."))) {
  var agent = new Agent().withName("coder").withModel("openai:gpt-4o-mini").withPreset("coding").withSandbox(sandbox);
  System.out.println(agent.run("Which files are in the workspace root? Answer in one sentence.").getContent());
}
```

  </TabItem>
</Tabs>

## Continue reading

- [Tools](./tools)
- [Subagents](./subagents)
- [Interceptors](../interceptors)
- [Workflows](../workflows)
