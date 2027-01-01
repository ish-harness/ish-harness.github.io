---
id: tools
title: Tools
description: "Give an ISH agent tools: named actions that the model can request and your application can execute."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Tools

Tools are the actions an agent can request, such as looking up an order or
reading a file. A tool is a `Tool` value with four required members, given in
order: a name, a description, its parameters, and the plain function that
implements it. Optional members such as `read_only` follow as named options.
Before running a tool, ISH checks the arguments and configured permissions;
after it runs, ISH checks the result and returns it to the model.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def double(arguments, cancellation):
    return arguments["value"] * 2


double_tool = Tool(
    "double",
    "Double an integer.",
    "value: integer",
    double,
    read_only=True,
    parallel_safe=True,
)
agent = Agent(
    name="math_agent",
    model="openai:gpt-4o-mini",
    instructions="Use the supplied tool when it helps answer.",
    tools=[double_tool],
)
print(agent.run("Double 21.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const doubleTool = new Tool(
  "double",
  "Double an integer.",
  "value: integer",
  (args: Record<string, unknown>) => Number(args.value) * 2,
  { read_only: true, parallel_safe: true },
);
const agent = new Agent({
  name: "math_agent",
  model: "openai:gpt-4o-mini",
  instructions: "Use the supplied tool when it helps answer.",
  tools: [doubleTool],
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
    let double_tool = Tool::new("double", "Double an integer.", "value: integer", double)
        .read_only(true)
        .parallel_safe(true);
    let agent = Agent::new()
        .name("math_agent")
        .model("openai:gpt-4o-mini")
        .instructions("Use the supplied tool when it helps answer.")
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
	doubleTool := ish.Tool{
		Name:         "double",
		Description:  "Double an integer.",
		Parameters:   "value: integer",
		Function:          double,
		ReadOnly:     new(true),
		ParallelSafe: new(true),
	}
	agent := ish.Agent{
		Name:         new("math_agent"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Use the supplied tool when it helps answer."),
		Tools:        []ish.Tool{doubleTool},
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

var doubleTool = new Tool("double", "Double an integer.", "value: integer", DoubleValue, readOnly: true, parallelSafe: true);
var agent = new Agent
{
    Name = "math_agent",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use the supplied tool when it helps answer.",
    Tools = [doubleTool],
};
Console.WriteLine(agent.Run("Double 21.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Tool;
import java.util.List;

var doubleTool = new Tool("double", "Double an integer.", "value: integer",
    (args, cancellation) -> args.get("value").asLong() * 2)
    .withReadOnly(true)
    .withParallelSafe(true);
var agent = new Agent()
    .withName("math_agent")
    .withModel("openai:gpt-4o-mini")
    .withInstructions("Use the supplied tool when it helps answer.")
    .withTools(List.of(doubleTool));
System.out.println(agent.run("Double 21.").getContent());
```

  </TabItem>
</Tabs>

The function receives the call's arguments as the language's JSON object type
(`dict` in Python, `Record<string, unknown>` in TypeScript, `map[string]any` in
Go, `JsonObject` in C#, `ObjectNode` in Java, `serde_json::Map` in Rust) and a
`Cancellation`. It returns any JSON-serializable value. A call with no arguments
gives an empty object. Arguments that are not a JSON object are refused with
`invalid_argument`, and the function is not called.

A `Tool` may be built without a function when it names an `operation`, which Rust
then runs. A tool with neither is refused before the model is asked. Two tools of
one name given to an agent, an `HttpServer`, a `Fleet`, a call of `McpServer` or
`A2aRouter.send` fail with `Duplicate tool name: <name>`.

## Describe the parameters

The third member, `parameters`, is a short form that Rust expands into JSON
Schema, so every SDK sends the same text and gets the same schema:

- Each parameter is written `name: type`, separated by commas:
  `"city: string, days: integer?"`.
- The type is one of `string`, `integer`, `number`, `boolean`, `array`, or
  `object`. A parameter is required unless its type ends with `?`.
- Rust writes `{"type": "object", "properties": ..., "required": [...]}` in
  declaration order and refuses an unknown type name with a catalogue error.

When a tool needs more than the short form (enums, descriptions, nested
objects), give the full JSON Schema in the tool's `schema` member instead.

The weather tool below has one required and one optional parameter:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def get_weather(arguments, cancellation):
    return f"Sunny in {arguments['city']} for the next {arguments.get('days', 3)} days."


weather = Tool("get_weather", "Get the weather for a city.", "city: string, days: integer?", get_weather)
agent = Agent(model="openai:gpt-4o-mini", tools=[weather])
print(agent.run("What is the weather in Oslo?").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const getWeather = (args: Record<string, unknown>) =>
  `Sunny in ${args.city} for the next ${args.days ?? 3} days.`;

const weather = new Tool("get_weather", "Get the weather for a city.", "city: string, days: integer?", getWeather);
const agent = new Agent({ model: "openai:gpt-4o-mini", tools: [weather] });
console.log(agent.run("What is the weather in Oslo?").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{Map, Value};

fn get_weather(args: Map<String, Value>, _: Cancellation) -> Result<String, Error> {
    let days = args.get("days").and_then(Value::as_i64).unwrap_or(3);
    Ok(format!("Sunny in {} for the next {days} days.", args["city"]))
}

fn main() -> Result<(), Error> {
    let weather = Tool::new("get_weather", "Get the weather for a city.", "city: string, days: integer?", get_weather);
    let agent = Agent::new().model("openai:gpt-4o-mini").tools([&weather]);
    println!("{}", agent.run("What is the weather in Oslo?")?.content);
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
	days, ok := args["days"]
	if !ok {
		days = 3
	}
	return fmt.Sprintf("Sunny in %v for the next %v days.", args["city"], days), nil
}

func main() {
	agent := ish.Agent{
		Model: "openai:gpt-4o-mini",
		Tools: []ish.Tool{{
			Name:        "get_weather",
			Description: "Get the weather for a city.",
			Parameters:  "city: string, days: integer?",
			Function:         getWeather,
		}},
	}
	result, err := agent.Run("What is the weather in Oslo?")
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

static object GetWeather(JsonObject args, Cancellation c) =>
    $"Sunny in {args["city"]} for the next {args["days"]?.ToString() ?? "3"} days.";

var weather = new Tool("get_weather", "Get the weather for a city.", "city: string, days: integer?", GetWeather);
var agent = new Agent { Model = "openai:gpt-4o-mini", Tools = [weather] };
Console.WriteLine(agent.Run("What is the weather in Oslo?").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Tool;
import java.util.List;

var weather = new Tool("get_weather", "Get the weather for a city.", "city: string, days: integer?",
    (args, cancellation) -> "Sunny in " + args.get("city").asText() + " for the next "
        + args.path("days").asInt(3) + " days.");
var agent = new Agent().withModel("openai:gpt-4o-mini").withTools(List.of(weather));
System.out.println(agent.run("What is the weather in Oslo?").getContent());
```

  </TabItem>
</Tabs>

## Blocking and asynchronous tools

`Tool` takes a blocking function and works under both `agent.run` and the
asynchronous `run_async` form. `AsyncTool` takes the same four members and an
asynchronous function (an awaitable in Python, a `Promise` in TypeScript, a
`Task` in C#, a `CompletableFuture` in Java, an `async fn` in Rust). In Go,
which has no async functions, an asynchronous tool is a `Tool` with
`IsAsync: true`. Read `is_async` (`IsAsync` in Go) to tell the two apart in
every SDK. An `AsyncTool` needs the asynchronous run form: a blocking
`agent.run` with an asynchronous tool fails with Rust's
`async_handler_in_sync_call` error.

## How tool calls are checked

Before a tool runs, the runtime checks its arguments against the declared schema and applies configured permissions and guardrails. If an argument contains an authorized data reference, the runtime resolves it before calling the tool. It checks the result before returning it to the model and can save large output outside the prompt.

A model can set only the parameters a tool declares. For a tool backed by a Rust operation (the sandbox, web, skill, memory, context and plan tools, and your own tools with an `operation`), any other argument is refused with an error that lists the tool's parameters, so the model can correct the call. Settings for the host, such as `allow_private_hosts` of `fetch_page`, come only from your code: put them in the tool's `base_payload`. A tool of your own with an `operation` must declare its parameters.

Models often write a common variant of a parameter's name, such as `file_path` for `path` or `cmd` for `command`. ish rewrites it to the declared name. ish's own tools and your tools with an `operation` accept many variants, your tools with a function and MCP tools only those of `path`, `command`, `old_string`, `new_string`, `content` and `cwd`. When a call of a tool with an `operation` gives a parameter under two names, the values must be the same; otherwise the call is refused. A tool with a function, or an MCP tool, receives both arguments as the model sent them.

Tools that read without changing state may run concurrently when a model requests them together. Tools that need approval or rely on ordered checks run in sequence, and so do tools that write, except parallel-safe ones whose calls have different `path` arguments. See [How independent tools run](./agents#how-independent-tools-run). At most 32 calls of one reply run at the same time. For sensitive tools, declare the schema precisely and apply least-privilege permissions.

Every call has an id that is unique in the run. The provider's id is kept when it is new; a call with no id, or with an id an earlier call already used, gets a generated one: `call_` followed by 24 hexadecimal digits.

## Choose tool behavior

| Behavior | Tool option | Use it for |
| --- | --- | --- |
| Read-only | `read_only` | Looking up data without changing it. The default is true, unless `mutates` is true |
| Parallel-safe | `parallel_safe` | Independent calls that can run together. The default is the value of `read_only` |
| Approval required | `requires_approval` | Actions that need a person to confirm |
| Skill-gated | `requires_skill`, `skills` | Tools that should appear only for an active skill. `skills` takes a `Skills` object; a tool that holds its own catalog is gated by it, not by the agent's |
| Result size | `max_result_chars` | The most characters of a result the model gets ([the cap](../context/tool-output-management#your-own-tools)); `0` for no limit |
| Direct return | `return_direct` | A tool whose result should end the agent turn |

Declare the input schema and side effects honestly. Set `read_only` to false for a tool that changes something: without it, the runtime takes the tool as read-only and may run its calls together. The runtime uses those declarations to decide which tools to expose and whether they may run concurrently. See the [API reference](../api-reference/primitives) for every tool option.

## Secret arguments

ish hides an argument that takes a secret from events, hooks, permission requests and the stored conversation of a
session. It reads this from the argument's name, only when the argument takes text (never a boolean, number or list).
The name, split into words at `_`, `-` and camel case, has to end in one of these:

- `secret`, `password`, `passwd`, `passphrase`, `pass_phrase`, `pwd`, `credential`, `jwt`, `cookie`, `auth`,
  `authorization`, `auth_header` or `authorization_header` (`secret`, `password`, `credential` and `cookie` also in
  the plural);
- `token`, unless the word directly before it counts or places it, such as `max`, `count`, `page`, `next`,
  `pagination`, `cursor`, `sync`, `resume`, `stop`, `start`, `end`, `pad` or `mask` (so `end_user_token` is a secret
  and `pagination_token` is not);
- `key` or `keys` right after `api`, `access`, `secret`, `private`, `auth`, `signing`, `encryption`, `client`, `ssh`,
  `account`, `consumer`, `hmac`, `deploy`, `license`, `storage`, `shared`, `master` or `service`;
- one word such as `apikey`, `accesstoken`, `secretkey` or `clientsecret`.

An argument whose type the schema does not say is not taken for a secret when an earlier word of its name makes it a
flag, such as `require`, `show`, `is`, `has` or `use`.

In a path such as `auth.value` the last part decides. A part before it counts only when the last is `value`, `text`,
`data` or `content`. For any other name, mark the argument with `x-ish-secret-input` in the schema or list it in
`secret_inputs`.

## Tool errors, staged results

A recoverable error is returned to the model as a tool result so it can adjust its next action. A fatal error stops the run when continuing would be unsafe. Staged changes are published only when the result passes configured checks.

When a run is cancelled, a tool function that is still running gets the cancellation signal. A function that ignores it and does not return within 10 seconds is recorded as a failed call (the run stops waiting for it and ignores its late result), and the run returns with stop reason `cancelled`. A read-only tool that is not staged is not waited for at all. The same holds when a reply asked for several tools: the cancel reaches every call that is running, and no other call starts.

Tool functions execute in your application. Pair them with [Guardrails](../interceptors/guardrails), [Tool Output Management](../context/tool-output-management), and [skill gating](../skills/agent-integration) when they access sensitive resources.
