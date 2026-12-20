---
title: Start Building with ISH
description: "A plain-language guide to choosing an ISH SDK, running an agent, adding tools, saving state, and building durable workflows."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Start Building with ISH

**ISH (Isolated State Harness)** is a library for building [agents](#glossary) (programs that ask a model what to do and call [tools](#glossary) you provide) and [durable workflows](#glossary) (application-defined steps whose saved results survive restarts).

- **Six-language SDKs:** Exposes one Rust runtime (`0.1.8`) across Python, TypeScript, Go, C#, Java, and Rust.
- **Standalone tools (optional):** [`ish-code`](./ish-code) is a separate Rust coding-agent CLI; `ish-studio` is forthcoming—neither is required to use the SDKs.
- **Responsibility:** ISH does not provide a model or remove the need to review actions that modify real systems.

## Safety before trying production tools

The examples use harmless local functions. Before connecting an agent to real files, commands, payments, or customer data, limit its tools and require review for irreversible actions. Model instructions alone do not enforce permissions. The detailed safety section appears below.

## Choose an SDK

Use the language already used by the application that will own the agent.
Python and TypeScript are the shortest paths for trying a local example.

All six SDKs have the same shape: you open an explicit `IshClient`, and every
operation takes one typed request and returns one typed response. The Python,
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

The registry packages are version `0.1.8`. See [Language SDKs](./getting-started/sdks)
for install commands and pins.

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

For a first check, use a local [mock model](#glossary) that returns
fixed replies. It needs no API key, network connection, or model account. A model
handler is a function that receives the model request and returns a
`ModelResponse`; you pass it in the `model` member of `AgentHandlers`:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ClientOptions, IshClient, ModelHandler, ModelResponse


def scripted_model(request, chunks, cancellation):
    return ModelResponse(content="ISH is ready.")


client = IshClient.open(ClientOptions())
request = AgentRunRequest(
    agent_name="hello",
    instructions="Answer in one short sentence.",
    user_prompt="Say hello.",
)
response = client.agent_run(request, AgentHandlers(model=ModelHandler.blocking(scripted_model)))
print(response.content)
client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, ModelHandler } from "ish-harness";

const scriptedModel = ModelHandler.blocking(() => ({ content: "ISH is ready." }));

const client = IshClient.open({});
const response = client.agentRun(
  {
    agent_name: "hello",
    instructions: "Answer in one short sentence.",
    user_prompt: "Say hello.",
  },
  { model: scriptedModel },
);
console.log(response.content);
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{
    AgentHandlers, AgentRunRequest, ClientOptions, Error, IshClient, ModelHandler, ModelResponse,
};

fn main() -> Result<(), Error> {
    let scripted_model = ModelHandler::blocking(|_request, _chunks, _cancel| {
        Ok(ModelResponse { content: Some("ISH is ready.".into()), ..Default::default() })
    });

    let client = IshClient::open(ClientOptions::default())?;
    let request = AgentRunRequest {
        agent_name: Some("hello".into()),
        instructions: Some("Answer in one short sentence.".into()),
        user_prompt: Some("Say hello.".into()),
        ..Default::default()
    };
    let handlers = AgentHandlers { model: Some(scripted_model), ..Default::default() };
    let response = client.agent_run(request, handlers, None)?;
    println!("{}", response.content.unwrap_or_default());
    client.close()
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
	scriptedModel := ish.ModelHandler{}.Blocking(func(request ish.HostModelRequest, chunks *ish.ModelChunks, cancellation *ish.Cancellation) (ish.ModelResponse, error) {
		return ish.ModelResponse{Content: new("ISH is ready.")}, nil
	})

	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	response, err := client.AgentRun(ish.AgentRunRequest{
		AgentName:    new("hello"),
		Instructions: new("Answer in one short sentence."),
		UserPrompt:   new("Say hello."),
	}, ish.AgentHandlers{Model: &scriptedModel}, nil)
	if err != nil {
		panic(err)
	}
	fmt.Println(*response.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var scriptedModel = ModelHandler.Blocking((request, chunks, cancellation) =>
    new ModelResponse { Content = "ISH is ready." });

using var client = IshClient.Open(new ClientOptions());
var request = new AgentRunRequest
{
    AgentName = "hello",
    Instructions = "Answer in one short sentence.",
    UserPrompt = "Say hello.",
};
var response = client.AgentRun(request, new AgentHandlers { Model = scriptedModel });
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelHandler;
import io.github.ishharness.ModelResponse;

public final class Hello {
  public static void main(String[] args) throws Exception {
    ModelHandler scriptedModel = ModelHandler.blocking((request, chunks, cancel) ->
        new ModelResponse().withContent("ISH is ready."));

    try (IshClient client = IshClient.open(new ClientOptions())) {
      AgentRunRequest request = new AgentRunRequest()
          .withAgentName("hello")
          .withInstructions("Answer in one short sentence.")
          .withUserPrompt("Say hello.");
      var response = client.agentRun(request, new AgentHandlers().withModel(scriptedModel), null);
      System.out.println(response.getContent());
    }
  }
}
```

  </TabItem>
</Tabs>

Expected output:

```text
ISH is ready.
```

The scripted model is defined in the example itself; the SDK does not ship a
mock model class. Every SDK has the same `ModelHandler`, and you can also point
a model at a local test server that speaks the OpenAI API format.

## Make an agent call your function

Register a tool with the agent, then provide a mock reply that asks it to call
that tool. This verifies the sequence of model reply, tool call, and final
model reply without using a real model service.

A host tool pairs a `ToolDescriptor` (its name, description, and JSON Schema)
with a `ToolHandler` that runs your function. The handler receives the tool
name, the arguments the model chose, and a cancellation object:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers, AgentRunRequest, ClientOptions, HostTool, IshClient, ModelHandler, ModelResponse,
    ToolCall, ToolDescriptor, ToolHandler,
)


def scripted_model(request, chunks, cancellation):
    if any(message.role == "tool" for message in request.messages or []):
        return ModelResponse(content="The answer is 42.")
    return ModelResponse(tool_calls=[ToolCall(id="call_1", name="add_one", arguments={"value": 41})])


def add_one(name, arguments, cancellation):
    return arguments["value"] + 1


add_one_tool = HostTool(
    descriptor=ToolDescriptor(
        name="add_one",
        description="Return the number plus one.",
        parameters={
            "type": "object",
            "properties": {"value": {"type": "integer"}},
            "required": ["value"],
        },
    ),
    handler=ToolHandler.blocking(add_one),
)
handlers = AgentHandlers(model=ModelHandler.blocking(scripted_model), tools=[add_one_tool])

client = IshClient.open(ClientOptions())
request = AgentRunRequest(
    agent_name="calculator",
    instructions="Use add_one for arithmetic.",
    user_prompt="Add one to 41.",
)
response = client.agent_run(request, handlers)
print(response.content)
print(f"Tool calls: {response.tool_calls_count}")
client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, ModelHandler, ToolHandler } from "ish-harness";

const scriptedModel = ModelHandler.blocking((request) => {
  if (request.messages?.some((message) => message.role === "tool")) {
    return { content: "The answer is 42." };
  }
  return { tool_calls: [{ id: "call_1", name: "add_one", arguments: { value: 41 } }] };
});

const addOneTool = {
  descriptor: {
    name: "add_one",
    description: "Return the number plus one.",
    parameters: {
      type: "object",
      properties: { value: { type: "integer" } },
      required: ["value"],
    },
  },
  handler: ToolHandler.blocking((_name, args) => (args as { value: number }).value + 1),
};
const handlers = { model: scriptedModel, tools: [addOneTool] };

const client = IshClient.open({});
const response = client.agentRun(
  {
    agent_name: "calculator",
    instructions: "Use add_one for arithmetic.",
    user_prompt: "Add one to 41.",
  },
  handlers,
);
console.log(response.content);
console.log(`Tool calls: ${response.tool_calls_count}`);
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{
    AgentHandlers, AgentRunRequest, ClientOptions, Error, HostTool, IshClient, ModelHandler,
    ModelResponse, ToolCall, ToolDescriptor, ToolHandler,
};
use serde_json::json;

fn main() -> Result<(), Error> {
    let scripted_model = ModelHandler::blocking(|request, _chunks, _cancel| {
        let tool_answered = request
            .messages
            .unwrap_or_default()
            .iter()
            .any(|message| message.role.as_deref() == Some("tool"));
        if tool_answered {
            return Ok(ModelResponse { content: Some("The answer is 42.".into()), ..Default::default() });
        }
        Ok(ModelResponse {
            tool_calls: Some(vec![ToolCall {
                id: Some("call_1".into()),
                name: Some("add_one".into()),
                arguments: Some(json!({ "value": 41 })),
            }]),
            ..Default::default()
        })
    });

    let add_one_tool = HostTool {
        descriptor: Some(ToolDescriptor {
            name: Some("add_one".into()),
            description: Some("Return the number plus one.".into()),
            parameters: Some(json!({
                "type": "object",
                "properties": { "value": { "type": "integer" } },
                "required": ["value"]
            })),
            ..Default::default()
        }),
        handler: Some(ToolHandler::blocking(|_name, arguments, _cancel| {
            Ok(json!(arguments["value"].as_i64().unwrap_or_default() + 1))
        })),
    };
    let handlers = AgentHandlers {
        model: Some(scripted_model),
        tools: vec![add_one_tool],
        ..Default::default()
    };

    let client = IshClient::open(ClientOptions::default())?;
    let request = AgentRunRequest {
        agent_name: Some("calculator".into()),
        instructions: Some("Use add_one for arithmetic.".into()),
        user_prompt: Some("Add one to 41.".into()),
        ..Default::default()
    };
    let response = client.agent_run(request, handlers, None)?;
    println!("{}", response.content.unwrap_or_default());
    println!("Tool calls: {}", response.tool_calls_count.unwrap_or_default());
    client.close()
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
	scriptedModel := ish.ModelHandler{}.Blocking(func(request ish.HostModelRequest, chunks *ish.ModelChunks, cancellation *ish.Cancellation) (ish.ModelResponse, error) {
		for _, message := range request.Messages {
			if message.Role != nil && *message.Role == "tool" {
				return ish.ModelResponse{Content: new("The answer is 42.")}, nil
			}
		}
		return ish.ModelResponse{ToolCalls: []ish.ToolCall{{
			Id:        new("call_1"),
			Name:      new("add_one"),
			Arguments: map[string]any{"value": 41},
		}}}, nil
	})

	addOne := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
		value, _ := arguments.(map[string]any)["value"].(int64)
		return value + 1, nil
	})
	addOneTool := ish.HostTool{
		Descriptor: &ish.ToolDescriptor{
			Name:        new("add_one"),
			Description: new("Return the number plus one."),
			Parameters: map[string]any{
				"type":       "object",
				"properties": map[string]any{"value": map[string]any{"type": "integer"}},
				"required":   []string{"value"},
			},
		},
		Handler: &addOne,
	}
	handlers := ish.AgentHandlers{Model: &scriptedModel, Tools: []ish.HostTool{addOneTool}}

	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	response, err := client.AgentRun(ish.AgentRunRequest{
		AgentName:    new("calculator"),
		Instructions: new("Use add_one for arithmetic."),
		UserPrompt:   new("Add one to 41."),
	}, handlers, nil)
	if err != nil {
		panic(err)
	}
	fmt.Println(*response.Content)
	fmt.Printf("Tool calls: %d\n", *response.ToolCallsCount)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var scriptedModel = ModelHandler.Blocking((request, chunks, cancellation) =>
{
    if (request.Messages?.Any(message => message.Role == "tool") == true)
    {
        return new ModelResponse { Content = "The answer is 42." };
    }
    return new ModelResponse
    {
        ToolCalls = [new ToolCall { Id = "call_1", Name = "add_one", Arguments = JsonSerializer.SerializeToElement(new { value = 41 }) }],
    };
});

var addOneTool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "add_one",
        Description = "Return the number plus one.",
        Parameters = JsonSerializer.Deserialize<JsonElement>(
            """{"type":"object","properties":{"value":{"type":"integer"}},"required":["value"]}"""),
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellation) =>
        JsonSerializer.SerializeToElement(arguments.GetProperty("value").GetInt64() + 1)),
};
var handlers = new AgentHandlers { Model = scriptedModel, Tools = [addOneTool] };

using var client = IshClient.Open(new ClientOptions());
var request = new AgentRunRequest
{
    AgentName = "calculator",
    Instructions = "Use add_one for arithmetic.",
    UserPrompt = "Add one to 41.",
};
var response = client.AgentRun(request, handlers);
Console.WriteLine(response.Content);
Console.WriteLine($"Tool calls: {response.ToolCallsCount}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.LongNode;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.HostTool;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelHandler;
import io.github.ishharness.ModelResponse;
import io.github.ishharness.ToolCall;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.List;

public final class Calculator {
  public static void main(String[] args) throws Exception {
    ObjectMapper mapper = new ObjectMapper();
    ModelHandler scriptedModel = ModelHandler.blocking((request, chunks, cancel) -> {
      if (request.getMessages() != null
          && request.getMessages().stream().anyMatch(message -> "tool".equals(message.getRole()))) {
        return new ModelResponse().withContent("The answer is 42.");
      }
      return new ModelResponse().withToolCalls(List.of(new ToolCall()
          .withId("call_1")
          .withName("add_one")
          .withArguments(mapper.readTree("{\"value\":41}"))));
    });

    HostTool addOneTool = new HostTool()
        .withDescriptor(new ToolDescriptor()
            .withName("add_one")
            .withDescription("Return the number plus one.")
            .withParameters(mapper.readTree(
                "{\"type\":\"object\",\"properties\":{\"value\":{\"type\":\"integer\"}},\"required\":[\"value\"]}")))
        .withHandler(ToolHandler.blocking((name, arguments, cancel) ->
            LongNode.valueOf(arguments.path("value").asLong() + 1)));
    AgentHandlers handlers = new AgentHandlers().withModel(scriptedModel).withTools(List.of(addOneTool));

    try (IshClient client = IshClient.open(new ClientOptions())) {
      AgentRunRequest request = new AgentRunRequest()
          .withAgentName("calculator")
          .withInstructions("Use add_one for arithmetic.")
          .withUserPrompt("Add one to 41.");
      var response = client.agentRun(request, handlers, null);
      System.out.println(response.getContent());
      System.out.println("Tool calls: " + response.getToolCallsCount());
    }
  }
}
```

  </TabItem>
</Tabs>

This example returned `The answer is 42.` after one tool call. A real model may
choose not to call a tool, so use explicit instructions and test the behavior
you expect.

## Save conversation history

Conversation history is the messages exchanged during one agent session. A
**session ID** ([glossary](#glossary)) is a stable name that tells ISH which conversation to continue.
A **persistence store** ([glossary](#glossary)) saves selected data. History is not saved across runs unless you give the agent a persistence store
and pass the same session ID on later runs.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers, AgentRunRequest, ClientOptions, IshClient, ModelHandler, ModelResponse,
    PersistenceCreateRequest, PersistenceSessionGetMessagesRequest, PersistenceStore,
)


def scripted_model(request, chunks, cancellation):
    return ModelResponse(content="Your order is ready.")


client = IshClient.open(ClientOptions())
store = PersistenceStore.create(client, PersistenceCreateRequest(path="agent-state.sqlite"))
try:
    request = AgentRunRequest(
        agent_name="assistant",
        user_prompt="Check order 42.",
        persistence_handle=store.handle_id(),
        session_id="customer-42",
    )
    answer = client.agent_run(request, AgentHandlers(model=ModelHandler.blocking(scripted_model)))
    saved = store.get_session_messages(PersistenceSessionGetMessagesRequest(session_id="customer-42"))
    print(answer.content)
    print(f"Saved messages: {len(saved.messages or [])}")
finally:
    store.close()
    client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, ModelHandler, PersistenceStore } from "ish-harness";

const scriptedModel = ModelHandler.blocking(() => ({ content: "Your order is ready." }));

const client = IshClient.open({});
const store = PersistenceStore.create(client, { path: "agent-state.sqlite" });
try {
  const answer = client.agentRun(
    {
      agent_name: "assistant",
      user_prompt: "Check order 42.",
      persistence_handle: store.handleId(),
      session_id: "customer-42",
    },
    { model: scriptedModel },
  );
  const saved = store.getSessionMessages({ session_id: "customer-42" });
  console.log(answer.content);
  console.log(`Saved messages: ${saved.messages?.length}`);
} finally {
  store.close();
  client.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{
    AgentHandlers, AgentRunRequest, ClientOptions, Error, IshClient, ModelHandler, ModelResponse,
    PersistenceCreateRequest, PersistenceSessionGetMessagesRequest, PersistenceStore,
};

fn main() -> Result<(), Error> {
    let scripted_model = ModelHandler::blocking(|_request, _chunks, _cancel| {
        Ok(ModelResponse { content: Some("Your order is ready.".into()), ..Default::default() })
    });

    let client = IshClient::open(ClientOptions::default())?;
    let store = PersistenceStore::create(
        &client,
        PersistenceCreateRequest { path: Some("agent-state.sqlite".into()), ..Default::default() },
    )?;
    let request = AgentRunRequest {
        agent_name: Some("assistant".into()),
        user_prompt: Some("Check order 42.".into()),
        persistence_handle: Some(store.handle_id()?.to_string()),
        session_id: Some("customer-42".into()),
        ..Default::default()
    };
    let handlers = AgentHandlers { model: Some(scripted_model), ..Default::default() };
    let answer = client.agent_run(request, handlers, None)?;
    let saved = store.get_session_messages(PersistenceSessionGetMessagesRequest {
        session_id: Some("customer-42".into()),
        ..Default::default()
    })?;
    println!("{}", answer.content.unwrap_or_default());
    println!("Saved messages: {}", saved.messages.unwrap_or_default().len());
    store.close()?;
    client.close()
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
	scriptedModel := ish.ModelHandler{}.Blocking(func(request ish.HostModelRequest, chunks *ish.ModelChunks, cancellation *ish.Cancellation) (ish.ModelResponse, error) {
		return ish.ModelResponse{Content: new("Your order is ready.")}, nil
	})

	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	store, err := ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{Path: new("agent-state.sqlite")})
	if err != nil {
		panic(err)
	}
	defer store.Close()
	handle, err := store.HandleID()
	if err != nil {
		panic(err)
	}

	answer, err := client.AgentRun(ish.AgentRunRequest{
		AgentName:         new("assistant"),
		UserPrompt:        new("Check order 42."),
		PersistenceHandle: &handle,
		SessionId:         new("customer-42"),
	}, ish.AgentHandlers{Model: &scriptedModel}, nil)
	if err != nil {
		panic(err)
	}
	saved, err := store.GetSessionMessages(ish.PersistenceSessionGetMessagesRequest{SessionId: new("customer-42")})
	if err != nil {
		panic(err)
	}
	fmt.Println(*answer.Content)
	fmt.Printf("Saved messages: %d\n", len(saved.Messages))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var scriptedModel = ModelHandler.Blocking((request, chunks, cancellation) =>
    new ModelResponse { Content = "Your order is ready." });

using var client = IshClient.Open(new ClientOptions());
using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "agent-state.sqlite" });
var request = new AgentRunRequest
{
    AgentName = "assistant",
    UserPrompt = "Check order 42.",
    PersistenceHandle = store.HandleId(),
    SessionId = "customer-42",
};
var answer = client.AgentRun(request, new AgentHandlers { Model = scriptedModel });
var saved = store.GetSessionMessages(new PersistenceSessionGetMessagesRequest { SessionId = "customer-42" });
Console.WriteLine(answer.Content);
Console.WriteLine($"Saved messages: {saved.Messages?.Count}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelHandler;
import io.github.ishharness.ModelResponse;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceSessionGetMessagesRequest;
import io.github.ishharness.PersistenceStore;

public final class History {
  public static void main(String[] args) throws Exception {
    ModelHandler scriptedModel = ModelHandler.blocking((request, chunks, cancel) ->
        new ModelResponse().withContent("Your order is ready."));

    try (IshClient client = IshClient.open(new ClientOptions());
        PersistenceStore store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("agent-state.sqlite"))) {
      AgentRunRequest request = new AgentRunRequest()
          .withAgentName("assistant")
          .withUserPrompt("Check order 42.")
          .withPersistenceHandle(store.handleId())
          .withSessionId("customer-42");
      var answer = client.agentRun(request, new AgentHandlers().withModel(scriptedModel), null);
      var saved = store.getSessionMessages(new PersistenceSessionGetMessagesRequest().withSessionId("customer-42"));
      System.out.println(answer.getContent());
      System.out.println("Saved messages: " + saved.getMessages().size());
    }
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
label that keeps saved groups separate. Give each store the same persistence
backend and namespace to save and reload it.

JSON ([glossary](#glossary)) is a text format for common values such as
objects, lists, numbers, and strings.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import (
    ClientOptions, ContextCreateRequest, ContextGetRequest, ContextSetRequest, ContextStore, IshClient,
    MemoryCreateRequest, MemoryGetRequest, MemoryStore, MemoryStoreRequest, PersistenceCreateRequest,
    PersistenceStore,
)

client = IshClient.open(ClientOptions())
store = PersistenceStore.create(client, PersistenceCreateRequest(path="agent-state.sqlite"))
handle = store.handle_id()

context = ContextStore.create(client, ContextCreateRequest(persistence_handle=handle, namespace="project-17"))
context.set(ContextSetRequest(key="ticket", value={"status": "open"}, author="app"))

memory = MemoryStore.create(client, MemoryCreateRequest(persistence_handle=handle, namespace="assistant-17"))
memory.store(MemoryStoreRequest(key="preferred_style", content="concise", scope="profile"))

# In a later process, recreate the stores with the same backend and names.
context_again = ContextStore.create(client, ContextCreateRequest(persistence_handle=handle, namespace="project-17"))
memory_again = MemoryStore.create(client, MemoryCreateRequest(persistence_handle=handle, namespace="assistant-17"))
ticket = context_again.get(ContextGetRequest(key="ticket")).entry
print(ticket.value if ticket else None)
print(memory_again.get(MemoryGetRequest(key="preferred_style", scope="profile")).value)
for resource in (context_again, memory_again, context, memory, store):
    resource.close()
client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient, MemoryStore, PersistenceStore } from "ish-harness";

const client = IshClient.open({});
const store = PersistenceStore.create(client, { path: "agent-state.sqlite" });
const handle = store.handleId();

const context = ContextStore.create(client, { persistence_handle: handle, namespace: "project-17" });
context.set({ key: "ticket", value: { status: "open" }, author: "app" });

const memory = MemoryStore.create(client, { persistence_handle: handle, namespace: "assistant-17" });
memory.store({ key: "preferred_style", content: "concise", scope: "profile" });

// In a later process, recreate the stores with the same backend and names.
const contextAgain = ContextStore.create(client, { persistence_handle: handle, namespace: "project-17" });
const memoryAgain = MemoryStore.create(client, { persistence_handle: handle, namespace: "assistant-17" });
console.log(contextAgain.get({ key: "ticket" }).entry?.value);
console.log(memoryAgain.get({ key: "preferred_style", scope: "profile" }).value);
for (const resource of [contextAgain, memoryAgain, context, memory, store]) {
  resource.close();
}
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{
    ClientOptions, ContextCreateRequest, ContextGetRequest, ContextSetRequest, ContextStore, Error,
    IshClient, MemoryCreateRequest, MemoryGetRequest, MemoryStore, MemoryStoreRequest,
    PersistenceCreateRequest, PersistenceStore,
};
use serde_json::json;

fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let store = PersistenceStore::create(
        &client,
        PersistenceCreateRequest { path: Some("agent-state.sqlite".into()), ..Default::default() },
    )?;
    let handle = store.handle_id()?.to_string();
    let context_request = || ContextCreateRequest {
        persistence_handle: Some(handle.clone()),
        namespace: Some("project-17".into()),
        ..Default::default()
    };
    let memory_request = || MemoryCreateRequest {
        persistence_handle: Some(handle.clone()),
        namespace: Some("assistant-17".into()),
        ..Default::default()
    };

    let context = ContextStore::create(&client, context_request())?;
    context.set(ContextSetRequest {
        key: Some("ticket".into()),
        value: Some(json!({ "status": "open" })),
        author: Some("app".into()),
        ..Default::default()
    })?;

    let memory = MemoryStore::create(&client, memory_request())?;
    memory.store(MemoryStoreRequest {
        key: Some("preferred_style".into()),
        content: Some("concise".into()),
        scope: Some("profile".into()),
        ..Default::default()
    })?;

    // In a later process, recreate the stores with the same backend and names.
    let context_again = ContextStore::create(&client, context_request())?;
    let memory_again = MemoryStore::create(&client, memory_request())?;
    let ticket = context_again.get(ContextGetRequest { key: Some("ticket".into()), ..Default::default() })?;
    let style = memory_again.get(MemoryGetRequest {
        key: Some("preferred_style".into()),
        scope: Some("profile".into()),
        ..Default::default()
    })?;
    println!("{}", ticket.entry.and_then(|entry| entry.value).unwrap_or_default());
    println!("{}", style.value.unwrap_or_default());
    context_again.close()?;
    memory_again.close()?;
    context.close()?;
    memory.close()?;
    store.close()?;
    client.close()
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
	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	store, err := ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{Path: new("agent-state.sqlite")})
	if err != nil {
		panic(err)
	}
	defer store.Close()
	handle, err := store.HandleID()
	if err != nil {
		panic(err)
	}
	contextRequest := ish.ContextCreateRequest{PersistenceHandle: &handle, Namespace: new("project-17")}
	memoryRequest := ish.MemoryCreateRequest{PersistenceHandle: &handle, Namespace: new("assistant-17")}

	context, err := ish.ContextStore{}.Create(client, contextRequest)
	if err != nil {
		panic(err)
	}
	defer context.Close()
	if _, err := context.Set(ish.ContextSetRequest{Key: new("ticket"), Value: map[string]any{"status": "open"}, Author: new("app")}); err != nil {
		panic(err)
	}

	memory, err := ish.MemoryStore{}.Create(client, memoryRequest)
	if err != nil {
		panic(err)
	}
	defer memory.Close()
	if err := memory.Store(ish.MemoryStoreRequest{Key: new("preferred_style"), Content: new("concise"), Scope: new("profile")}); err != nil {
		panic(err)
	}

	// In a later process, recreate the stores with the same backend and names.
	contextAgain, err := ish.ContextStore{}.Create(client, contextRequest)
	if err != nil {
		panic(err)
	}
	defer contextAgain.Close()
	memoryAgain, err := ish.MemoryStore{}.Create(client, memoryRequest)
	if err != nil {
		panic(err)
	}
	defer memoryAgain.Close()
	ticket, err := contextAgain.Get(ish.ContextGetRequest{Key: new("ticket")})
	if err != nil {
		panic(err)
	}
	style, err := memoryAgain.Get(ish.MemoryGetRequest{Key: new("preferred_style"), Scope: new("profile")})
	if err != nil {
		panic(err)
	}
	fmt.Println(ticket.Entry.Value)
	fmt.Println(*style.Value)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());
using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "agent-state.sqlite" });
var handle = store.HandleId();

using var context = ContextStore.Create(client, new ContextCreateRequest { PersistenceHandle = handle, Namespace = "project-17" });
context.Set(new ContextSetRequest
{
    Key = "ticket",
    Value = JsonSerializer.SerializeToElement(new { status = "open" }),
    Author = "app",
});

using var memory = MemoryStore.Create(client, new MemoryCreateRequest { PersistenceHandle = handle, Namespace = "assistant-17" });
memory.Store(new MemoryStoreRequest { Key = "preferred_style", Content = "concise", Scope = "profile" });

// In a later process, recreate the stores with the same backend and names.
using var contextAgain = ContextStore.Create(client, new ContextCreateRequest { PersistenceHandle = handle, Namespace = "project-17" });
using var memoryAgain = MemoryStore.Create(client, new MemoryCreateRequest { PersistenceHandle = handle, Namespace = "assistant-17" });
Console.WriteLine(contextAgain.Get(new ContextGetRequest { Key = "ticket" }).Entry?.Value);
Console.WriteLine(memoryAgain.Get(new MemoryGetRequest { Key = "preferred_style", Scope = "profile" }).Value);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.ContextCreateRequest;
import io.github.ishharness.ContextGetRequest;
import io.github.ishharness.ContextSetRequest;
import io.github.ishharness.ContextStore;
import io.github.ishharness.IshClient;
import io.github.ishharness.MemoryCreateRequest;
import io.github.ishharness.MemoryGetRequest;
import io.github.ishharness.MemoryStore;
import io.github.ishharness.MemoryStoreRequest;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceStore;

public final class SavedState {
  public static void main(String[] args) throws Exception {
    try (IshClient client = IshClient.open(new ClientOptions());
        PersistenceStore store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("agent-state.sqlite"))) {
      String handle = store.handleId();
      try (ContextStore context = ContextStore.create(client,
              new ContextCreateRequest().withPersistenceHandle(handle).withNamespace("project-17"));
          MemoryStore memory = MemoryStore.create(client,
              new MemoryCreateRequest().withPersistenceHandle(handle).withNamespace("assistant-17"))) {
        context.set(new ContextSetRequest()
            .withKey("ticket")
            .withValue(new ObjectMapper().readTree("{\"status\":\"open\"}"))
            .withAuthor("app"));
        memory.store(new MemoryStoreRequest().withKey("preferred_style").withContent("concise").withScope("profile"));
      }

      // In a later process, recreate the stores with the same backend and names.
      try (ContextStore contextAgain = ContextStore.create(client,
              new ContextCreateRequest().withPersistenceHandle(handle).withNamespace("project-17"));
          MemoryStore memoryAgain = MemoryStore.create(client,
              new MemoryCreateRequest().withPersistenceHandle(handle).withNamespace("assistant-17"))) {
        System.out.println(contextAgain.get(new ContextGetRequest().withKey("ticket")).getEntry().getValue());
        System.out.println(memoryAgain.get(new MemoryGetRequest().withKey("preferred_style").withScope("profile")).getValue());
      }
    }
  }
}
```

  </TabItem>
</Tabs>

Both reads print the saved values (`{"status": "open"}` and `concise`).
`ContextStore.get` returns a response whose `entry` holds the saved value under
`value`. Values must be
JSON-compatible; a value that is not JSON-serializable is rejected. Memory is not
silently collected from every conversation. The agent can save a memory when
you attach its memory tools and tell it when to do so.

## Choose an agent or a workflow

Use an agent when the model should choose among tools while working toward a
goal. Use a **durable workflow** ([glossary](#glossary)) when your application knows the steps and
their order. A **workflow step** ([glossary](#glossary)) is a named piece of work whose completed result can
be reused after a restart.

The example below has two steps. A **replay** ([glossary](#glossary)) is a later
run that loads saved results for completed steps. The second run constructs a
new workflow with the same [workflow ID](#glossary) and database; completed step functions
are not called again.
Give every terminal path an explicit `END` edge (a route that marks the workflow as finished).

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import (
    ClientOptions, DurableWorkflow, DurableWorkflowOptions, GraphNode, IshClient, PersistenceCreateRequest,
    ToolHandler, WorkflowGraph, WorkflowGraphRunRequest,
)

calls: list[str] = []


def load(name, state, cancellation):
    calls.append("load")
    return {"value": state["value"] + 1}


def double(name, state, cancellation):
    calls.append("double")
    return {"answer": state["value"] * 2}


handlers = {"load": ToolHandler.blocking(load), "double": ToolHandler.blocking(double)}
graph = WorkflowGraph(
    entry="load",
    nodes=[GraphNode(id="load", handler="load"), GraphNode(id="double", handler="double")],
    edges={"load": ["double"], "double": ["END"]},
)
request = WorkflowGraphRunRequest(graph=graph, initial_state={"value": 20})


def run_workflow(client):
    workflow = DurableWorkflow.create(
        client,
        PersistenceCreateRequest(path="workflow-state.sqlite"),
        DurableWorkflowOptions(workflow_id="order-42"),
    )
    try:
        return workflow.run_graph(request, handlers)
    finally:
        workflow.close()


client = IshClient.open(ClientOptions())
first = run_workflow(client)
calls_before_replay = len(calls)
resumed = run_workflow(client)
print(first.state)
print(resumed.state)
print(f"Callbacks during replay: {len(calls) - calls_before_replay}")
client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableWorkflow, IshClient, ToolHandler, type WorkflowGraphRunRequest } from "ish-harness";

const calls: string[] = [];
const handlers = {
  load: ToolHandler.blocking((_name, state) => {
    calls.push("load");
    return { value: (state as { value: number }).value + 1 };
  }),
  double: ToolHandler.blocking((_name, state) => {
    calls.push("double");
    return { answer: (state as { value: number }).value * 2 };
  }),
};
const request: WorkflowGraphRunRequest = {
  graph: {
    entry: "load",
    nodes: [{ id: "load", handler: "load" }, { id: "double", handler: "double" }],
    edges: { load: ["double"], double: ["END"] },
  },
  initial_state: { value: 20 },
};

function runWorkflow(client: IshClient) {
  const workflow = DurableWorkflow.create(client, { path: "workflow-state.sqlite" }, { workflow_id: "order-42" });
  try {
    return workflow.runGraph(request, handlers);
  } finally {
    workflow.close();
  }
}

const client = IshClient.open({});
const first = runWorkflow(client);
const callsBeforeReplay = calls.length;
const resumed = runWorkflow(client);
console.log(first.state);
console.log(resumed.state);
console.log(`Callbacks during replay: ${calls.length - callsBeforeReplay}`);
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};

use ish_harness::{
    ClientOptions, DurableWorkflow, DurableWorkflowOptions, Error, GraphNode, IshClient,
    PersistenceCreateRequest, ToolHandler, WorkflowGraph, WorkflowGraphRunRequest,
    WorkflowGraphRunResponse,
};
use serde_json::json;

fn run_workflow(client: &IshClient, calls: &Arc<AtomicUsize>) -> Result<WorkflowGraphRunResponse, Error> {
    let (load_calls, double_calls) = (calls.clone(), calls.clone());
    let handlers = BTreeMap::from([
        ("load".to_string(), ToolHandler::blocking(move |_name, state, _cancel| {
            load_calls.fetch_add(1, Ordering::SeqCst);
            Ok(json!({ "value": state["value"].as_i64().unwrap_or_default() + 1 }))
        })),
        ("double".to_string(), ToolHandler::blocking(move |_name, state, _cancel| {
            double_calls.fetch_add(1, Ordering::SeqCst);
            Ok(json!({ "answer": state["value"].as_i64().unwrap_or_default() * 2 }))
        })),
    ]);
    let node = |id: &str| GraphNode { id: Some(id.into()), handler: Some(id.into()), ..Default::default() };
    let request = WorkflowGraphRunRequest {
        graph: Some(WorkflowGraph {
            entry: Some("load".into()),
            nodes: Some(vec![node("load"), node("double")]),
            edges: Some(BTreeMap::from([
                ("load".to_string(), vec!["double".to_string()]),
                ("double".to_string(), vec!["END".to_string()]),
            ])),
            ..Default::default()
        }),
        initial_state: Some(json!({ "value": 20 })),
        ..Default::default()
    };
    let workflow = DurableWorkflow::create(
        client,
        PersistenceCreateRequest { path: Some("workflow-state.sqlite".into()), ..Default::default() },
        DurableWorkflowOptions { workflow_id: Some("order-42".into()) },
    )?;
    let result = workflow.run_graph(request, handlers, None, None);
    workflow.close()?;
    result
}

fn main() -> Result<(), Error> {
    let calls = Arc::new(AtomicUsize::new(0));
    let client = IshClient::open(ClientOptions::default())?;
    let first = run_workflow(&client, &calls)?;
    let calls_before_replay = calls.load(Ordering::SeqCst);
    let resumed = run_workflow(&client, &calls)?;
    println!("{}", first.state.unwrap_or_default());
    println!("{}", resumed.state.unwrap_or_default());
    println!("Callbacks during replay: {}", calls.load(Ordering::SeqCst) - calls_before_replay);
    client.close()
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
	calls := 0
	handlers := map[string]ish.ToolHandler{
		"load": ish.ToolHandler{}.Blocking(func(name string, state any, cancellation *ish.Cancellation) (any, error) {
			calls++
			value, _ := state.(map[string]any)["value"].(int64)
			return map[string]any{"value": value + 1}, nil
		}),
		"double": ish.ToolHandler{}.Blocking(func(name string, state any, cancellation *ish.Cancellation) (any, error) {
			calls++
			value, _ := state.(map[string]any)["value"].(int64)
			return map[string]any{"answer": value * 2}, nil
		}),
	}
	request := ish.WorkflowGraphRunRequest{
		Graph: &ish.WorkflowGraph{
			Entry: new("load"),
			Nodes: []ish.GraphNode{{Id: new("load"), Handler: new("load")}, {Id: new("double"), Handler: new("double")}},
			Edges: map[string][]string{"load": {"double"}, "double": {"END"}},
		},
		InitialState: map[string]any{"value": 20},
	}

	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	runWorkflow := func() ish.WorkflowGraphRunResponse {
		workflow, err := ish.DurableWorkflow{}.Create(client,
			ish.PersistenceCreateRequest{Path: new("workflow-state.sqlite")},
			ish.DurableWorkflowOptions{WorkflowId: new("order-42")})
		if err != nil {
			panic(err)
		}
		defer workflow.Close()
		result, err := workflow.RunGraph(request, handlers, nil, nil)
		if err != nil {
			panic(err)
		}
		return result
	}

	first := runWorkflow()
	callsBeforeReplay := calls
	resumed := runWorkflow()
	fmt.Println(first.State)
	fmt.Println(resumed.State)
	fmt.Printf("Callbacks during replay: %d\n", calls-callsBeforeReplay)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var calls = 0;
var handlers = new Dictionary<string, ToolHandler>
{
    ["load"] = ToolHandler.Blocking((name, state, cancellation) =>
    {
        calls++;
        return JsonSerializer.SerializeToElement(new { value = state.GetProperty("value").GetInt64() + 1 });
    }),
    ["double"] = ToolHandler.Blocking((name, state, cancellation) =>
    {
        calls++;
        return JsonSerializer.SerializeToElement(new { answer = state.GetProperty("value").GetInt64() * 2 });
    }),
};
var request = new WorkflowGraphRunRequest
{
    Graph = new WorkflowGraph
    {
        Entry = "load",
        Nodes = [new GraphNode { Id = "load", Handler = "load" }, new GraphNode { Id = "double", Handler = "double" }],
        Edges = new Dictionary<string, IReadOnlyList<string>> { ["load"] = ["double"], ["double"] = ["END"] },
    },
    InitialState = JsonSerializer.SerializeToElement(new { value = 20 }),
};

WorkflowGraphRunResponse RunWorkflow(IshClient client)
{
    using var workflow = DurableWorkflow.Create(
        client,
        new PersistenceCreateRequest { Path = "workflow-state.sqlite" },
        new DurableWorkflowOptions { WorkflowId = "order-42" });
    return workflow.RunGraph(request, handlers);
}

using var client = IshClient.Open(new ClientOptions());
var first = RunWorkflow(client);
var callsBeforeReplay = calls;
var resumed = RunWorkflow(client);
Console.WriteLine(first.State);
Console.WriteLine(resumed.State);
Console.WriteLine($"Callbacks during replay: {calls - callsBeforeReplay}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.DurableWorkflow;
import io.github.ishharness.DurableWorkflowOptions;
import io.github.ishharness.GraphNode;
import io.github.ishharness.IshClient;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.ToolHandler;
import io.github.ishharness.WorkflowGraph;
import io.github.ishharness.WorkflowGraphRunRequest;
import io.github.ishharness.WorkflowGraphRunResponse;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

public final class Replay {
  static final ObjectMapper MAPPER = new ObjectMapper();
  static final AtomicInteger CALLS = new AtomicInteger();
  static final Map<String, ToolHandler> HANDLERS = Map.of(
      "load", ToolHandler.blocking((name, state, cancel) -> {
        CALLS.incrementAndGet();
        return MAPPER.createObjectNode().put("value", state.path("value").asLong() + 1);
      }),
      "double", ToolHandler.blocking((name, state, cancel) -> {
        CALLS.incrementAndGet();
        return MAPPER.createObjectNode().put("answer", state.path("value").asLong() * 2);
      }));
  static final WorkflowGraphRunRequest REQUEST = new WorkflowGraphRunRequest()
      .withGraph(new WorkflowGraph()
          .withEntry("load")
          .withNodes(List.of(
              new GraphNode().withId("load").withHandler("load"),
              new GraphNode().withId("double").withHandler("double")))
          .withEdges(Map.of("load", List.of("double"), "double", List.of("END"))))
      .withInitialState(MAPPER.createObjectNode().put("value", 20));

  static WorkflowGraphRunResponse runWorkflow(IshClient client) {
    try (DurableWorkflow workflow = DurableWorkflow.create(client,
        new PersistenceCreateRequest().withPath("workflow-state.sqlite"),
        new DurableWorkflowOptions().withWorkflowId("order-42"))) {
      return workflow.runGraph(REQUEST, HANDLERS);
    }
  }

  public static void main(String[] args) throws Exception {
    try (IshClient client = IshClient.open(new ClientOptions())) {
      WorkflowGraphRunResponse first = runWorkflow(client);
      int callsBeforeReplay = CALLS.get();
      WorkflowGraphRunResponse resumed = runWorkflow(client);
      System.out.println(first.getState());
      System.out.println(resumed.getState());
      System.out.println("Callbacks during replay: " + (CALLS.get() - callsBeforeReplay));
    }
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
| Conversation history | User, assistant, and tool messages for a session | Only the current run | Pass a store's handle and a stable `session_id` on every run | `AgentRunRequest(persistence_handle=store.handle_id(), session_id="case-42")`, then `client.agent_run(request, handlers)` |
| Working context | Values and documents shared during a task | Memory | Give `ContextStore` a store and a namespace | `ContextCreateRequest(persistence_handle=store.handle_id(), namespace="project-17")` |
| Long-term memory | Searchable notes that can be reused across sessions | Memory | Give `MemoryStore` a store and a namespace | `MemoryCreateRequest(persistence_handle=store.handle_id(), namespace="assistant-17")` |
| Persistence store | Traces, saved messages, workflow results, and enabled durable state | A database file only when configured; otherwise many features remain in memory | Create the store with a file path or connect an external store | `PersistenceStore.create(client, PersistenceCreateRequest(path="agent-state.sqlite"))` |

SQLite is a small database stored in a file. It can hold private application
data; protect the file, set backups, and define retention. A connector-backed
store uses the external service you configure; ISH does not choose its database
or create tables for you.

## Names across languages

The following names were checked against the 0.1.8 API locks of each SDK. All
six SDKs have one shape: an explicit client opened with a factory, and one typed
request per operation. They differ only in casing and in how a request value is
written.

| Capability | Python | TypeScript | Rust |
| --- | --- | --- | --- |
| Client | `IshClient.open(ClientOptions())` | `IshClient.open({})` | `IshClient::open(ClientOptions::default())?` |
| Agent | `client.agent_run(AgentRunRequest(...), AgentHandlers())` (`agent_run_async` for the async form) | `client.agentRun(request, handlers)` (`agentRunAsync`) | `client.agent_run(request, handlers, None)?` (`agent_run_async`) |
| Tool | `HostTool(descriptor=ToolDescriptor(...), handler=ToolHandler.blocking(fn))` in `AgentHandlers(tools=[...])` | `{ descriptor, handler: ToolHandler.blocking(fn) }` in `handlers.tools` | `HostTool { descriptor, handler: ToolHandler::blocking(f) }` in `AgentHandlers { tools, .. }` |
| Working context | `ContextStore.create(client, ContextCreateRequest(...))` | `ContextStore.create(client, {...})` | `ContextStore::create(&client, ContextCreateRequest {..})?` |
| Long-term memory write | `memory.store(MemoryStoreRequest(key=..., content=..., scope=...))` | `memory.store({ key, content, scope })` | `memory.store(MemoryStoreRequest { key, content, scope, .. })?` |
| Persistence | `PersistenceStore.create(client, PersistenceCreateRequest(path=...))` | `PersistenceStore.create(client, { path })` | `PersistenceStore::create(&client, PersistenceCreateRequest { path, .. })?` |
| Durable workflow | `DurableWorkflow.create(client, PersistenceCreateRequest(path=...), DurableWorkflowOptions(workflow_id=...))`, then `run_graph(...)` | `DurableWorkflow.create(client, { path }, { workflow_id })`, then `runGraph(...)` | `DurableWorkflow::create(&client, PersistenceCreateRequest {..}, DurableWorkflowOptions {..})?`, then `run_graph(..)` |

| Capability | Go | C# | Java |
| --- | --- | --- | --- |
| Client | `ish.NewIshClient(ish.ClientOptions{})` | `IshClient.Open(new ClientOptions())` | `IshClient.open(new ClientOptions())` |
| Agent | `client.AgentRun(ish.AgentRunRequest{...}, ish.AgentHandlers{}, nil)` (`AgentRunAsync` returns a `*ish.Future`) | `client.AgentRun(request, new AgentHandlers())` (`AgentRunAsync`) | `client.agentRun(request, handlers, null)` (`agentRunAsync`) |
| Tool | `ish.HostTool{Descriptor: &..., Handler: &handler}` with `handler := ish.ToolHandler{}.Blocking(fn)`, in `ish.AgentHandlers{Tools: ...}` | `new HostTool { Descriptor = ..., Handler = ToolHandler.Blocking(fn) }` in `new AgentHandlers { Tools = [...] }` | `new HostTool().withDescriptor(...).withHandler(ToolHandler.blocking(fn))` in `new AgentHandlers().withTools(List.of(...))` |
| Working context | `ish.ContextStore{}.Create(client, ish.ContextCreateRequest{...})` | `ContextStore.Create(client, new ContextCreateRequest { ... })` | `ContextStore.create(client, new ContextCreateRequest().withNamespace(...))` |
| Long-term memory write | `memory.Store(ish.MemoryStoreRequest{Key: ..., Content: ..., Scope: ...})` | `memory.Store(new MemoryStoreRequest { Key = ..., Content = ..., Scope = ... })` | `memory.store(new MemoryStoreRequest().withKey(...).withContent(...).withScope(...))` |
| Persistence | `ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{Path: ...})` | `PersistenceStore.Create(client, new PersistenceCreateRequest { Path = ... })` | `PersistenceStore.create(client, new PersistenceCreateRequest().withPath(...))` |
| Durable workflow | `ish.DurableWorkflow{}.Create(client, request, ish.DurableWorkflowOptions{WorkflowId: ...})`, then `RunGraph(...)` | `DurableWorkflow.Create(client, request, new DurableWorkflowOptions { WorkflowId = ... })`, then `RunGraph(...)` | `DurableWorkflow.create(client, request, new DurableWorkflowOptions().withWorkflowId(...))`, then `runGraph(...)` |

Every SDK writes a memory the same way: one `MemoryStoreRequest` with `key`,
`content`, and `scope` members, so argument order never matters. In every
SDK each request member is optional in the type and an unset member is not
sent; Rust answers `invalid_argument` when a required member is missing. Java
sets members with `new T().withX(...)` and reads them with `getX()`.

How a value is spelled (keyword arguments, object literals, pointer fields,
object initializers), the async model, error wrappers, and cleanup syntax are
the only differences between the SDKs; the
[host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences)
lists them. The [changelog](./changelog) lists names renamed or removed by
each release.

## Safety before production

Agent instructions are not a security boundary. Limit the tools you register,
validate their arguments, and apply permission rules to sensitive file and
command operations. Require human approval before irreversible changes when
your application needs that review. Keep database files, provider credentials,
and tool outputs out of prompts and source control. Test behavior with the
exact model provider and operating system you deploy.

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
| Provider authentication error | Missing or invalid provider key | Set the provider's key in the environment; the mock examples need no key. |
| Workflow validation says a step has no outgoing edge | A terminal route is missing | Add an edge from the final step to `"END"`. |
| A later run starts with no prior conversation | No persistence store, no stable session ID, or a different ID | Reuse the same store and exact `session_id`. |
| Context or memory is empty after restart | It was created without a persistence store or namespace | Recreate it with the same store and namespace. |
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
- **Mock model:** A test model that returns replies you choose instead of calling a model service.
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
core. The Python, TypeScript, Go, C#, and Java SDKs call its stable C ABI 4.0
(`sdks/c/include/ish.h`); the Rust SDK links the core in process. They convert
values, call the shared runtime, and run application callbacks in their host
runtimes.

Every SDK takes one typed request per operation and returns one typed response;
`AgentRunResponse.content` is optional in every SDK (`Option<String>` in Rust). The low-level catalog uses
operation names such as `agent.run` and `abi.schema`; ordinary SDK users should
prefer the typed methods above. Details for that interface live in the [advanced API
reference](./api-reference/overview).

**Terms found in technical pages** (optional for ordinary agent use):

- **OCC:** rejecting a write when the saved revision changed first.
- **Compare-and-swap (CAS):** "write only if the current value still matches the expected version."
- **Write-ahead log (WAL):** a record of pending database changes used to recover after interruption.
- **OpenTelemetry Protocol (OTLP):** a standard format for sending traces.
- **W3C Trace Context:** a standard way to carry trace identity between services.
- **`$DATA:`:** an internal reference to data kept outside the model conversation.
- **Tombstoning:** replacing an old, large tool result in the conversation with a short note.
