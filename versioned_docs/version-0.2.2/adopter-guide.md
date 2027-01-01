---
title: Start Building with ISH
description: "A plain-language guide to choosing an ISH SDK, running an agent, adding tools, saving state, and building durable workflows."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Start Building with ISH

**ISH (Isolated State Harness)** is a library for building [agents](#glossary) (programs that ask a model what to do and call [tools](#glossary) you provide) and [durable workflows](#glossary) (application-defined steps whose saved results survive restarts).

- **Six-language SDKs:** Exposes one Rust runtime (`0.2.2`) across Python, TypeScript, Go, C#, Java, and Rust.
- **Standalone tools (optional):** [`ish code`](./ish-code) is the coding-agent CLI in the `ish` binary; `ish-studio` is forthcoming—neither is required to use the SDKs.
- **Responsibility:** ISH does not provide a model or remove the need to review actions that modify real systems.

## Safety before trying production tools

The examples use harmless local functions. Before connecting an agent to real files, commands, payments, or customer data, limit its tools and require review for irreversible actions. Model instructions alone do not enforce permissions. The detailed safety section appears below.

## Choose an SDK

Use the language already used by the application that will own the agent.
Python and TypeScript are the shortest paths for trying a local example.

All six SDKs have the same shape: there is no setup object to open first. You build
an `Agent` from its members (a name, a model string such as
`"openai:gpt-4o-mini"`, instructions, tools) and call `agent.run(prompt)`. Every
other class (`Context`, `Memory`, `Persistence`, `Workflow`, and so on) is a
value built the same way. Required values are positional arguments, optional
ones are named, and a method returns its result directly. The Python,
TypeScript, Go, C#, and Java SDKs call the same Rust runtime through its stable
C interface. The Python, TypeScript, Go, C#, and Java packages bundle the compiled
[native library](#glossary) for common platforms (Go fetches it in a
per-platform module). Rust applications use the Rust package, which links the
runtime directly.

| Language | Minimum runtime | Registry package | Source checkout command |
| --- | --- | --- | --- |
| Python | Python 3.11 | [PyPI](https://pypi.org/project/ish-harness/) | Generate the SDK, build `ish-core`, set `ISH_NATIVE_LIBRARY`, then `uv sync --locked --directory sdks/python --extra dev` |
| TypeScript | Node.js 22 | [npm](https://www.npmjs.com/package/ish-harness) | `python3 sdks/generator/generate.py`, then `cd sdks/typescript && npm ci && npm run build:native && npm run build` |
| Rust | Rust 1.97 | [crates.io](https://crates.io/crates/ish-harness) | `cargo build --release -p ish-core --locked` |
| Go | Go 1.26 | [Go module](https://pkg.go.dev/github.com/ish-harness/ish-harness/sdks/go) | Generate the SDK, build `ish-core`, set `ISH_NATIVE_LIBRARY`, then `go -C sdks/go test ./tests/` |
| C# | .NET 10 | [NuGet](https://www.nuget.org/packages/Ish.Harness) | Generate the SDK, build `ish-core`, set `ISH_NATIVE_LIBRARY`, then `dotnet build sdks/csharp/Ish.Harness.csproj` |
| Java | JDK 25 | [Maven Central](https://central.sonatype.com/artifact/io.github.ish-harness/ish-harness) | Generate the SDK, build `ish-core`, set `ISH_NATIVE_LIBRARY`, then `mvn -f sdks/java/pom.xml test` |

The registry packages are version `0.2.2`. See [Language SDKs](./getting-started/sdks)
for install commands and pins. Moving from a `0.1.x` release? The
[migration guide](./migration) maps every removed name to its replacement.

### Build the native library from source

A source checkout has no bundled library and no SDK sources: the generated code is
not committed. Clone the source repository, write the SDKs with the generator (it
needs only Python 3, `gofmt`, and `rustfmt`), then, for Python, Go, C#, and Java,
build the shared library from the repository root:

```sh
python3 sdks/generator/generate.py
cargo build -p ish-core --release --locked
export ISH_NATIVE_LIBRARY="$PWD/target/release/libish_core.dylib"
```

That filename is for macOS. On Linux, use `libish_core.so`. On Windows, use
`ish_core.dll` and set the variable in PowerShell with
`$env:ISH_NATIVE_LIBRARY = "...\ish_core.dll"`.

Keep the repository root as the working directory when setting the variable,
or provide an absolute path. Then run the SDK command from the table. The
TypeScript `build:native` script builds and copies the library itself.

The library must be built for the same operating system and CPU as the
application. The examples repository has additional setup instructions.

For a first check, run one agent against a hosted model. The `model` member is a
string of the form `provider:name`; Rust resolves the provider and reads its key
from the environment, so set `OPENAI_API_KEY` before running the examples below.
To test without a model account, point the agent at a local test server that
speaks the OpenAI API format (the `base_url` member of `ModelConfig`), or serve
replies from your own function with the agent's `model_handler` member.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(
    name="hello",
    model="openai:gpt-4o-mini",
    instructions="Answer in one short sentence.",
)
print(agent.run("Say hello.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  name: "hello",
  model: "openai:gpt-4o-mini",
  instructions: "Answer in one short sentence.",
});
console.log(agent.run("Say hello.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new()
        .name("hello")
        .model("openai:gpt-4o-mini")
        .instructions("Answer in one short sentence.");
    println!("{}", agent.run("Say hello.")?.content);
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
		Name:         new("hello"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Answer in one short sentence."),
	}
	result, err := agent.Run("Say hello.")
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
    Name = "hello",
    Model = "openai:gpt-4o-mini",
    Instructions = "Answer in one short sentence.",
};
Console.WriteLine(agent.Run("Say hello.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;

public final class Hello {
  public static void main(String[] args) throws Exception {
    var agent = new Agent()
        .withName("hello")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("Answer in one short sentence.");
    System.out.println(agent.run("Say hello.").getContent());
  }
}
```

  </TabItem>
</Tabs>

The program prints the model's one-sentence greeting. The exact wording depends
on the model. An `Agent` holds no runtime state, so there is nothing to open or
close: build it once and call `run` as often as you need.

## Make an agent call your function

Register a tool with the agent, then ask a question the tool answers. This
verifies the sequence of model reply, tool call, and final model reply.

A tool is a `Tool` value with four members: its name, a description, its
parameters, and the function to run. The parameters use a short form such as
`"value: integer"` (append `?` to make a parameter optional); Rust expands it
into JSON Schema. The function receives the arguments the model chose, as a JSON
object, and a cancellation object. Use `AsyncTool` for a function that is
asynchronous.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def add_one(arguments, cancellation):
    return arguments["value"] + 1


agent = Agent(
    name="calculator",
    model="openai:gpt-4o-mini",
    instructions="Use add_one for arithmetic.",
    tools=[Tool("add_one", "Return the number plus one.", "value: integer", add_one)],
)
print(agent.run("Add one to 41.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const addOne = (args: Record<string, unknown>) => Number(args.value) + 1;

const agent = new Agent({
  name: "calculator",
  model: "openai:gpt-4o-mini",
  instructions: "Use add_one for arithmetic.",
  tools: [new Tool("add_one", "Return the number plus one.", "value: integer", addOne)],
});
console.log(agent.run("Add one to 41.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{json, Map, Value};

fn add_one(args: Map<String, Value>, _: Cancellation) -> Result<Value, Error> {
    Ok(json!(args["value"].as_i64().unwrap_or_default() + 1))
}

fn main() -> Result<(), Error> {
    let add_one_tool = Tool::new("add_one", "Return the number plus one.", "value: integer", add_one);
    let agent = Agent::new()
        .name("calculator")
        .model("openai:gpt-4o-mini")
        .instructions("Use add_one for arithmetic.")
        .tools([&add_one_tool]);
    println!("{}", agent.run("Add one to 41.")?.content);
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

func addOne(args map[string]any, _ *ish.Cancellation) (any, error) {
	value, _ := args["value"].(int64)
	return value + 1, nil
}

func main() {
	agent := ish.Agent{
		Name:         new("calculator"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Use add_one for arithmetic."),
		Tools: []ish.Tool{
			{Name: "add_one", Description: "Return the number plus one.", Parameters: "value: integer", Function: addOne},
		},
	}
	result, err := agent.Run("Add one to 41.")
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

static object AddOne(JsonObject args, Cancellation c) => (long)args["value"]! + 1;

var agent = new Agent
{
    Name = "calculator",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use add_one for arithmetic.",
    Tools = [new Tool("add_one", "Return the number plus one.", "value: integer", AddOne)],
};
Console.WriteLine(agent.Run("Add one to 41.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.Agent;
import io.github.ishharness.Cancellation;
import io.github.ishharness.Tool;
import java.util.List;

public final class Calculator {
  static Object addOne(ObjectNode args, Cancellation c) {
    return args.get("value").asLong() + 1;
  }

  public static void main(String[] argv) throws Exception {
    var agent = new Agent()
        .withName("calculator")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("Use add_one for arithmetic.")
        .withTools(List.of(new Tool("add_one", "Return the number plus one.", "value: integer", (args, c) -> addOne(args, c))));
    System.out.println(agent.run("Add one to 41.").getContent());
  }
}
```

  </TabItem>
</Tabs>

A model that follows the instructions calls `add_one` once and answers with 42.
A real model may choose not to call a tool, so use explicit instructions and
test the behavior you expect.

## Save conversation history

Conversation history is the messages exchanged during one agent session. A
**session ID** ([glossary](#glossary)) is a stable name that tells ISH which conversation to continue.
A **persistence store** ([glossary](#glossary)) saves selected data. An agent does not remember
the conversation between runs: history is saved only when you give the agent a
`Persistence` object and pass the same session ID on later runs. (For a quick
multi-turn exchange in one process, pass the previous result's `history` to the
next run instead.)

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Persistence

persistence = Persistence(path="agent-state.sqlite")
agent = Agent(name="assistant", model="openai:gpt-4o-mini", persistence=persistence)

answer = agent.run("Check order 42.", session_id="customer-42")
saved = persistence.session_messages("customer-42")
print(answer.content)
print(f"Saved messages: {len(saved)}")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Persistence } from "ish-harness";

const persistence = new Persistence({ path: "agent-state.sqlite" });
const agent = new Agent({ name: "assistant", model: "openai:gpt-4o-mini", persistence });

const answer = agent.run("Check order 42.", { session_id: "customer-42" });
const saved = persistence.sessionMessages("customer-42");
console.log(answer.content);
console.log(`Saved messages: ${saved.length}`);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::AgentRunRequest;
use ish_harness::{Agent, Persistence, PersistenceOptions};

fn main() -> Result<(), Error> {
    let persistence = Persistence::new(PersistenceOptions::new().path("agent-state.sqlite"))?;
    let agent = Agent::new().name("assistant").model("openai:gpt-4o-mini").persistence(&persistence);

    let answer = agent.run_with("Check order 42.", AgentRunRequest::new().session_id("customer-42"))?;
    let saved = persistence.session_messages("customer-42")?;
    println!("{}", answer.content);
    println!("Saved messages: {}", saved.len());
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
	persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "agent-state.sqlite"}))
	agent := ish.Agent{Name: new("assistant"), Model: "openai:gpt-4o-mini", Persistence: persistence}

	answer := must(agent.RunWith("Check order 42.", types.AgentRunRequest{SessionID: new("customer-42")}))
	saved := must(persistence.SessionMessages("customer-42"))
	fmt.Println(answer.Content)
	fmt.Printf("Saved messages: %d\n", len(saved))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var persistence = new Persistence(path: "agent-state.sqlite");
var agent = new Agent { Name = "assistant", Model = "openai:gpt-4o-mini", Persistence = persistence };

var answer = agent.Run("Check order 42.", sessionId: "customer-42");
var saved = persistence.SessionMessages("customer-42");
Console.WriteLine(answer.Content);
Console.WriteLine($"Saved messages: {saved.Count}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Persistence;
import io.github.ishharness.PersistenceOptions;
import io.github.ishharness.types.AgentRunRequest;

public final class History {
  public static void main(String[] args) throws Exception {
    var persistence = new Persistence(new PersistenceOptions().withPath("agent-state.sqlite"));
    var agent = new Agent().withName("assistant").withModel("openai:gpt-4o-mini").withPersistence(persistence);

    var answer = agent.run("Check order 42.", new AgentRunRequest().withSessionId("customer-42"));
    var saved = persistence.sessionMessages("customer-42");
    System.out.println(answer.getContent());
    System.out.println("Saved messages: " + saved.size());
  }
}
```

  </TabItem>
</Tabs>

SQLite ([glossary](#glossary)) is a database stored in a local file. The
database file is `agent-state.sqlite` in the current directory. Use a
stable session ID only for the same conversation; use a different ID for a
new conversation. The saved messages are application data, so choose database
access and retention rules that fit your product.

## Keep working context or memory

**Working context** ([glossary](#glossary)) is temporary information such as a
task status or a document reference. **Long-term memory** ([glossary](#glossary))
is reusable information an agent can search across separate conversations.
Both are in memory by default. A **namespace** ([glossary](#glossary)) is a
label that keeps saved groups separate. Give each `Context` and `Memory` the same
`Persistence` object and namespace to save and reload it.

JSON ([glossary](#glossary)) is a text format for common values such as
objects, lists, numbers, and strings.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Context, Memory, Persistence

persistence = Persistence(path="agent-state.sqlite")

context = Context(persistence=persistence, namespace="project-17")
context.set("ticket", {"status": "open"})

memory = Memory(persistence=persistence, namespace="assistant-17")
memory.store("preferred_style", "concise")

# In a later process, recreate the objects with the same backend and namespaces.
context_again = Context(persistence=persistence, namespace="project-17")
memory_again = Memory(persistence=persistence, namespace="assistant-17")
ticket = context_again.get("ticket")
print(ticket.value if ticket else None)
print(memory_again.get("preferred_style"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Context, Memory, Persistence } from "ish-harness";

const persistence = new Persistence({ path: "agent-state.sqlite" });

const context = new Context({ persistence, namespace: "project-17" });
context.set("ticket", { status: "open" });

const memory = new Memory({ persistence, namespace: "assistant-17" });
memory.store("preferred_style", "concise");

// In a later process, recreate the objects with the same backend and namespaces.
const contextAgain = new Context({ persistence, namespace: "project-17" });
const memoryAgain = new Memory({ persistence, namespace: "assistant-17" });
console.log(contextAgain.get("ticket")?.value);
console.log(memoryAgain.get("preferred_style"));
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Context, Memory, Persistence, ContextOptions, MemoryOptions, PersistenceOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let persistence = Persistence::new(PersistenceOptions::new().path("agent-state.sqlite"))?;

    let context = Context::new(ContextOptions::new().persistence(&persistence).namespace("project-17"))?;
    context.set("ticket", json!({"status": "open"}))?;

    let memory = Memory::new(MemoryOptions::new().persistence(&persistence).namespace("assistant-17"))?;
    memory.store("preferred_style", "concise")?;

    // In a later process, recreate the objects with the same backend and namespaces.
    let context_again = Context::new(ContextOptions::new().persistence(&persistence).namespace("project-17"))?;
    let memory_again = Memory::new(MemoryOptions::new().persistence(&persistence).namespace("assistant-17"))?;
    println!("{:?}", context_again.get("ticket")?.map(|entry| entry.value));
    println!("{:?}", memory_again.get("preferred_style")?);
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

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "agent-state.sqlite"}))

	context := must(ish.NewContext(ish.ContextOptions{Persistence: persistence, Namespace: new("project-17")}))
	must(context.Set("ticket", map[string]any{"status": "open"}))

	memory := must(ish.NewMemory(ish.MemoryOptions{Persistence: persistence, Namespace: new("assistant-17")}))
	check(memory.Store("preferred_style", "concise"))

	// In a later process, recreate the objects with the same backend and namespaces.
	contextAgain := must(ish.NewContext(ish.ContextOptions{Persistence: persistence, Namespace: new("project-17")}))
	memoryAgain := must(ish.NewMemory(ish.MemoryOptions{Persistence: persistence, Namespace: new("assistant-17")}))
	fmt.Println(must(contextAgain.Get("ticket")).Value)
	fmt.Println(must(memoryAgain.Get("preferred_style")))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var persistence = new Persistence(path: "agent-state.sqlite");

var context = new Context(persistence: persistence, @namespace: "project-17");
context.Set("ticket", new { status = "open" });

var memory = new Memory(persistence: persistence, @namespace: "assistant-17");
memory.Store("preferred_style", "concise");

// In a later process, recreate the objects with the same backend and namespaces.
var contextAgain = new Context(persistence: persistence, @namespace: "project-17");
var memoryAgain = new Memory(persistence: persistence, @namespace: "assistant-17");
Console.WriteLine(contextAgain.Get("ticket")?.Value);
Console.WriteLine(memoryAgain.Get("preferred_style"));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Context;
import io.github.ishharness.ContextOptions;
import io.github.ishharness.Memory;
import io.github.ishharness.MemoryOptions;
import io.github.ishharness.Persistence;
import io.github.ishharness.PersistenceOptions;
import java.util.Map;

public final class SavedState {
  public static void main(String[] args) throws Exception {
    var persistence = new Persistence(new PersistenceOptions().withPath("agent-state.sqlite"));

    var context = new Context(new ContextOptions().withPersistence(persistence).withNamespace("project-17"));
    context.set("ticket", Map.of("status", "open"));

    var memory = new Memory(new MemoryOptions().withPersistence(persistence).withNamespace("assistant-17"));
    memory.store("preferred_style", "concise");

    // In a later process, recreate the objects with the same backend and namespaces.
    var contextAgain = new Context(new ContextOptions().withPersistence(persistence).withNamespace("project-17"));
    var memoryAgain = new Memory(new MemoryOptions().withPersistence(persistence).withNamespace("assistant-17"));
    System.out.println(contextAgain.get("ticket").getValue());
    System.out.println(memoryAgain.get("preferred_style"));
  }
}
```

  </TabItem>
</Tabs>

Both reads print the saved values (`{"status": "open"}` and `concise`).
`Context.get` returns the saved entry (or nothing when the key is absent), and
the entry holds the saved value under `value`; `Memory.get` returns the saved
text. Values must be JSON-compatible; a value that is not JSON-serializable is
rejected. Memory is not silently collected from every conversation. The agent
can save a memory when you pass the `Memory` object as the agent's `memory`
member and tell it when to do so.

## Choose an agent or a workflow

Use an agent when the model should choose among tools while working toward a
goal. Use a **durable workflow** ([glossary](#glossary)) when your application knows the steps and
their order. A **workflow step** ([glossary](#glossary)) is a named piece of work whose completed result can
be reused after a restart.

The example below has two steps. A `Graph` holds the steps: each node is a name
and a plain function that receives the current state and a cancellation object.
A `Workflow` runs the graph and saves each completed step. A **replay**
([glossary](#glossary)) is a later run that loads saved results for completed
steps. The second run constructs a new `Workflow` with the same
[workflow ID](#glossary) and database; completed step functions are not called again.
Give every terminal path an explicit `END` edge (a route that marks the workflow as finished).

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Graph, Workflow

calls: list[str] = []


def load(state, cancellation):
    calls.append("load")
    return {"value": state["value"] + 1}


def double(state, cancellation):
    calls.append("double")
    return {"answer": state["value"] * 2}


graph = Graph(entry="load")
graph.add_node("load", load)
graph.add_node("double", double)
graph.add_edge("load", "double")
graph.add_edge("double", "END")

first = Workflow("order-42", path="workflow-state.sqlite").run_graph(graph, {"value": 20})
calls_before_replay = len(calls)
resumed = Workflow("order-42", path="workflow-state.sqlite").run_graph(graph, {"value": 20})
print(first.state)
print(resumed.state)
print(f"Callbacks during replay: {len(calls) - calls_before_replay}")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Graph, Workflow } from "ish-harness";

const calls: string[] = [];
const load = (state: Record<string, unknown>) => {
  calls.push("load");
  return { value: Number(state.value) + 1 };
};
const double = (state: Record<string, unknown>) => {
  calls.push("double");
  return { answer: Number(state.value) * 2 };
};

const graph = new Graph({ entry: "load" });
graph.addNode("load", load);
graph.addNode("double", double);
graph.addEdge("load", "double");
graph.addEdge("double", "END");

const first = new Workflow("order-42", { path: "workflow-state.sqlite" }).runGraph(graph, { value: 20 });
const callsBeforeReplay = calls.length;
const resumed = new Workflow("order-42", { path: "workflow-state.sqlite" }).runGraph(graph, { value: 20 });
console.log(first.state);
console.log(resumed.state);
console.log(`Callbacks during replay: ${calls.length - callsBeforeReplay}`);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

use ish_harness::errors::Error;
use ish_harness::{Cancellation, Graph, Workflow, GraphOptions, WorkflowOptions};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

fn main() -> Result<(), Error> {
    let calls = Arc::new(AtomicUsize::new(0));
    let (load_calls, double_calls) = (calls.clone(), calls.clone());

    let graph = Graph::new(GraphOptions::new().entry("load"))?;
    graph.add_node("load", move |state: Args, _: Cancellation| {
        load_calls.fetch_add(1, Ordering::SeqCst);
        Ok(json!({"value": state["value"].as_i64().unwrap_or_default() + 1}))
    })?;
    graph.add_node("double", move |state: Args, _: Cancellation| {
        double_calls.fetch_add(1, Ordering::SeqCst);
        Ok(json!({"answer": state["value"].as_i64().unwrap_or_default() * 2}))
    })?;
    graph.add_edge("load", "double")?;
    graph.add_edge("double", "END")?;

    let first = Workflow::new("order-42", WorkflowOptions::new().path("workflow-state.sqlite"))?.run_graph(&graph, json!({"value": 20}))?;
    let calls_before_replay = calls.load(Ordering::SeqCst);
    let resumed = Workflow::new("order-42", WorkflowOptions::new().path("workflow-state.sqlite"))?.run_graph(&graph, json!({"value": 20}))?;
    println!("{:?}", first.state);
    println!("{:?}", resumed.state);
    println!("Callbacks during replay: {}", calls.load(Ordering::SeqCst) - calls_before_replay);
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

var calls = 0

func load(state map[string]any, _ *ish.Cancellation) (any, error) {
	calls++
	value, _ := state["value"].(int64)
	return map[string]any{"value": value + 1}, nil
}

func double(state map[string]any, _ *ish.Cancellation) (any, error) {
	calls++
	value, _ := state["value"].(int64)
	return map[string]any{"answer": value * 2}, nil
}

func main() {
	graph := must(ish.NewGraph(ish.GraphOptions{Entry: new("load")}))
	must(graph.AddNode("load", load))
	must(graph.AddNode("double", double))
	must(graph.AddEdge("load", "double"))
	must(graph.AddEdge("double", "END"))

	first := must(must(ish.NewWorkflow("order-42", ish.WorkflowOptions{Path: "workflow-state.sqlite"})).RunGraph(graph, map[string]any{"value": 20}))
	callsBeforeReplay := calls
	resumed := must(must(ish.NewWorkflow("order-42", ish.WorkflowOptions{Path: "workflow-state.sqlite"})).RunGraph(graph, map[string]any{"value": 20}))
	fmt.Println(first.State)
	fmt.Println(resumed.State)
	fmt.Printf("Callbacks during replay: %d\n", calls-callsBeforeReplay)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var calls = 0;
var graph = new Graph(entry: "load");
graph.AddNode("load", (state, c) =>
{
    calls++;
    return new { value = (long)state["value"]! + 1 };
});
graph.AddNode("double", (state, c) =>
{
    calls++;
    return new { answer = (long)state["value"]! * 2 };
});
graph.AddEdge("load", "double");
graph.AddEdge("double", "END");

var first = new Workflow("order-42", path: "workflow-state.sqlite").RunGraph(graph, new { value = 20 });
var callsBeforeReplay = calls;
var resumed = new Workflow("order-42", path: "workflow-state.sqlite").RunGraph(graph, new { value = 20 });
Console.WriteLine(first.State);
Console.WriteLine(resumed.State);
Console.WriteLine($"Callbacks during replay: {calls - callsBeforeReplay}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Graph;
import io.github.ishharness.GraphOptions;
import io.github.ishharness.Workflow;
import io.github.ishharness.WorkflowOptions;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

public final class Replay {
  public static void main(String[] args) throws Exception {
    var calls = new AtomicInteger();
    var graph = new Graph(new GraphOptions().withEntry("load"));
    graph.addNode("load", (state, c) -> {
      calls.incrementAndGet();
      return Map.of("value", state.get("value").asLong() + 1);
    });
    graph.addNode("double", (state, c) -> {
      calls.incrementAndGet();
      return Map.of("answer", state.get("value").asLong() * 2);
    });
    graph.addEdge("load", "double");
    graph.addEdge("double", "END");

    var first = new Workflow("order-42", new WorkflowOptions().withPath("workflow-state.sqlite")).runGraph(graph, Map.of("value", 20));
    int callsBeforeReplay = calls.get();
    var resumed = new Workflow("order-42", new WorkflowOptions().withPath("workflow-state.sqlite")).runGraph(graph, Map.of("value", 20));
    System.out.println(first.getState());
    System.out.println(resumed.getState());
    System.out.println("Callbacks during replay: " + (calls.get() - callsBeforeReplay));
  }
}
```

  </TabItem>
</Tabs>

The first run produced `{"value": 21, "answer": 42}`. The recreated workflow
returned the same state and called no step [callbacks](#glossary). This reuses recorded
results; it does not make an external payment, email, or other side effect
happen exactly once. Use an **idempotency key** ([glossary](#glossary)) or query the external service
before retrying an uncertain operation.

## State at a glance

| State | What it contains | Default | What makes it persist | Minimal setup (Python) |
| --- | --- | --- | --- | --- |
| Conversation history | User, assistant, and tool messages for a session | Only the current run | Give the agent a `Persistence` object and pass a stable `session_id` on every run | `Agent(model=..., persistence=persistence).run(prompt, session_id="case-42")` |
| Working context | Values and documents shared during a task | Memory | Give `Context` a `Persistence` object and a namespace | `Context(persistence=persistence, namespace="project-17")` |
| Long-term memory | Searchable notes that can be reused across sessions | Memory | Give `Memory` a `Persistence` object and a namespace | `Memory(persistence=persistence, namespace="assistant-17")` |
| Persistence store | Traces, saved messages, workflow results, and enabled durable state | A database file only when configured; otherwise many features remain in memory | Create it with a file path or connect an external store | `Persistence(path="agent-state.sqlite")` |

SQLite is a small database stored in a file. It can hold private application
data; protect the file, set backups, and define retention. A connector-backed
store uses the external service you configure; ISH does not choose its database
or create tables for you.

## Names across languages

The following names are the 0.2.2 public surface of each SDK. All six SDKs have
one shape: every class is built eagerly by its constructor, required values are
positional, and optional values are named. They differ only in casing and in
how an optional value is written.

| Capability | Python | TypeScript | Rust |
| --- | --- | --- | --- |
| Agent | `Agent(name=..., model="openai:gpt-4o-mini", tools=[...]).run(prompt)` (`run_async` for the async form) | `new Agent({ name, model, tools }).run(prompt)` (`runAsync`) | `Agent::new().name(..).model(..).tools([..]).run(prompt)?` (`run_async`) |
| Per-run option | `agent.run(prompt, session_id="case-42")` | `agent.run(prompt, { session_id: "case-42" })` | `agent.run_with(prompt, AgentRunRequest::new().session_id("case-42"))?` |
| Tool | `Tool("add_one", description, "value: integer", fn)` in `Agent(tools=[...])` | `new Tool("add_one", description, "value: integer", fn)` in `tools` | `Tool::new("add_one", description, "value: integer", f)` in `.tools([..])` |
| Working context | `Context(persistence=persistence, namespace="project-17")` | `new Context({ persistence, namespace: "project-17" })` | `Context::new(ContextOptions::new().persistence(&persistence).namespace("project-17"))?` |
| Long-term memory write | `memory.store("preferred_style", "concise")` | `memory.store("preferred_style", "concise")` | `memory.store("preferred_style", "concise")?` |
| Persistence | `Persistence(path="agent-state.sqlite")` | `new Persistence({ path: "agent-state.sqlite" })` | `Persistence::new(PersistenceOptions::new().path("agent-state.sqlite"))?` |
| Durable workflow | `Workflow("order-42", path=...).run_graph(graph, state)` | `new Workflow("order-42", { path }).runGraph(graph, state)` | `Workflow::new("order-42", WorkflowOptions::new().path(..))?.run_graph(&graph, state)?` |

| Capability | Go | C# | Java |
| --- | --- | --- | --- |
| Agent | `ish.Agent{Name: ..., Model: "openai:gpt-4o-mini", Tools: ...}.Run(prompt)` (`RunAsync(prompt).Wait()` for the async form) | `new Agent { Name = ..., Model = ..., Tools = [...] }.Run(prompt)` (`await RunAsync`) | `new Agent().withName(...).withModel(...).withTools(List.of(...)).run(prompt)` (`runAsync` returns a `CompletableFuture`) |
| Per-run option | `agent.RunWith(prompt, types.AgentRunRequest{SessionID: new("case-42")})` | `agent.Run(prompt, sessionId: "case-42")` | `agent.run(prompt, new AgentRunRequest().withSessionId("case-42"))` |
| Tool | `ish.Tool{Name: "add_one", Description: ..., Parameters: "value: integer", Function: fn}` in `ish.Agent{Tools: ...}` | `new Tool("add_one", description, "value: integer", Fn)` in `Tools = [...]` | `new Tool("add_one", description, "value: integer", Cls::fn)` in `withTools(List.of(...))` |
| Working context | `must(ish.NewContext(ish.ContextOptions{Persistence: persistence, Namespace: new("project-17")}))` | `new Context(persistence: persistence, @namespace: "project-17")` | `new Context(new ContextOptions().withPersistence(persistence).withNamespace("project-17"))` |
| Long-term memory write | `memory.Store("preferred_style", "concise")` | `memory.Store("preferred_style", "concise")` | `memory.store("preferred_style", "concise")` |
| Persistence | `must(ish.NewPersistence(ish.PersistenceOptions{Path: "agent-state.sqlite"}))` | `new Persistence(path: "agent-state.sqlite")` | `new Persistence(new PersistenceOptions().withPath("agent-state.sqlite"))` |
| Durable workflow | `must(ish.NewWorkflow("order-42", ish.WorkflowOptions{Path: ...})).RunGraph(graph, state)` | `new Workflow("order-42", path: ...).RunGraph(graph, state)` | `new Workflow("order-42", new WorkflowOptions().withPath(...)).runGraph(graph, state)` |

Every SDK writes a memory the same way: `store(key, content)`, with the key and
content as positional arguments in that order. Optional values are named
arguments in Python, TypeScript, and C#. In Go and Rust a method that takes
optional values has a second form ending in `With` (`RunWith`, `run_with`) that
takes the request type from `types`; Java passes the same request type as an
extra argument. Java sets members with `withX(...)` and reads them with `getX()`.
Methods return their result directly: `memory.get(key)` returns the saved text,
not a response object.

How a value is spelled (keyword arguments, option objects, options structs,
named arguments), the async model, error wrappers, and cleanup syntax are
the only differences between the SDKs; the
[host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences)
lists them. The [changelog](./changelog) lists names renamed or removed by
each release, and the [migration guide](./migration) covers upgrading to `0.2.1`
and the change from `0.1.x`.

## Safety before production

Agent instructions are not a security boundary. Limit the tools you register,
validate their arguments, and apply permission rules to sensitive file and
command operations. Require human approval before irreversible changes when
your application needs that review (set `requires_approval` on the `Tool`).
Keep database files, provider credentials, and tool outputs out of prompts and
source control. Test behavior with the exact model provider and operating
system you deploy.

Durable workflow replay saves completed results, but it cannot know whether an
external service completed a request just before a process stopped. Give
payments, emails, and similar operations an idempotency key; otherwise query
the service before retrying. A completed workflow step is not proof that an
external side effect happened exactly once.

## Troubleshooting

| Symptom | Likely cause | Check |
| --- | --- | --- |
| `No matching distribution found` | Registry package is not published | Use the source checkout commands above. |
| Native library cannot load | The library is missing or built for another OS/CPU | Rebuild it on the target platform and set `ISH_NATIVE_LIBRARY`. The packages need it only on platforms without a bundled build or in a source checkout. |
| Provider authentication error | Missing or invalid provider key | Set the provider's key (for `openai:` models, `OPENAI_API_KEY`) in the environment, or use a local OpenAI-compatible test server. |
| Workflow validation says a step has no outgoing edge | A terminal route is missing | Add an edge from the final step to `"END"`. |
| A later run starts with no prior conversation | No `Persistence` object, no stable session ID, or a different ID | Reuse the same `Persistence` and exact `session_id`. |
| Context or memory is empty after restart | It was created without a `Persistence` object or namespace | Recreate it with the same `Persistence` and namespace. |
| External action might have run twice | The process stopped after the service accepted the request | Use an idempotency key or check the service before retrying. |

## Recommended reading order

1. This guide.
2. [Quickstart](./getting-started/quickstart) for provider-backed runs.
3. [Agent guide](./primitives/agents) for tools and run options.
4. [Context guide](./context) or [Memory guide](./memory) for state.
5. [Durable workflows](./workflows) when your application controls the steps.
6. [Safety rules](./interceptors/guardrails) before registering sensitive tools.
7. The relevant [language README](https://github.com/ish-harness/ish-harness/tree/main/sdks) for exact API details.

### Old page names

| Existing page | Use it for |
| --- | --- |
| `docs/intro` | Product overview |
| `docs/getting-started/sdks` | Prerequisites, package status, and source builds |
| `docs/primitives` | Agent concepts |
| `docs/context` | Working context and documents |
| `docs/memory` | Conversation history and saved knowledge |
| `docs/persistence` | Database-backed state |
| `docs/workflows` | Multi-step durable work |
| `docs/integrations` | Model, server, and protocol connections |
| `docs/api-reference` | Typed API details and low-level interface details |

## Glossary

- **Agent:** A program that asks a model to choose a response or registered tool.
- **Tool:** A function the application makes available for an agent to call.
- **Model string:** A `provider:name` value such as `openai:gpt-4o-mini` that tells the runtime which model to call.
- **SDK:** A language package used by application code.
- **Session ID:** A stable name for one conversation whose messages should be loaded again.
- **Workflow ID:** A stable name that lets ISH find the saved state for the same workflow.
- **Working context:** Temporary task data an agent or application can read and update.
- **Long-term memory:** Searchable notes that can be reused across conversations.
- **Persistence store:** A configured file database or external service used to save selected state.
- **Namespace:** A label that separates one saved context or memory collection from another.
- **Durable workflow:** A named sequence of steps whose completed results can be reused after restart.
- **Workflow step:** A named piece of application work in a durable workflow.
- **Replay:** Running a workflow again and reusing saved results for matching completed steps.
- **Idempotency key:** A stable request ID that lets an external service recognize a retry of the same action.
- **SQLite:** A database stored in a local file.
- **JSON:** A common text format for objects, lists, numbers, and strings.
- **Callback:** An application function that ISH calls at a defined point, such as when a tool runs.
- **Native library:** A compiled file that must match the operating system and CPU of the application.

## Internals: optional reference

You do not need this section to build an agent. ISH's shared implementation is
written in Rust. All six SDKs are generated from one description of the Rust
core. The Python, TypeScript, Go, C#, and Java SDKs call its stable C ABI
(`sdks/c/include/ish.h`); the Rust SDK links the core in process. They convert
values, call the shared runtime, and run application functions (tools, graph
nodes, callbacks) in their host runtimes.

Each public method sends one operation to the runtime: its positional
arguments and named options become that operation's request, and Rust checks
it the same way for every SDK. `agent.run(prompt)` is the `agent.run`
operation with the agent's members and the prompt. Request and response types
remain available in the `types` namespace and errors in the `errors` namespace
for code that needs to name them. Details for the low-level interface live in
the [advanced API reference](./api-reference/overview).

**Terms found in technical pages** (optional for ordinary agent use):

- **OCC:** rejecting a write when the saved revision changed first.
- **Compare-and-swap (CAS):** "write only if the current value still matches the expected version."
- **Write-ahead log (WAL):** a record of pending database changes used to recover after interruption.
- **OpenTelemetry Protocol (OTLP):** a standard format for sending traces.
- **W3C Trace Context:** a standard way to carry trace identity between services.
- **`$DATA:`:** an internal reference to data kept outside the model conversation.
- **Tombstoning:** replacing an old, large tool result in the conversation with a short note.
