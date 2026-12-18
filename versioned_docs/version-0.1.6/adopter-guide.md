---
title: Start Building with ISH
description: "A plain-language guide to choosing an ISH SDK, running an agent, adding tools, saving state, and building durable workflows."
sidebar_position: 1
---

# Start Building with ISH

**ISH (Isolated State Harness)** is a library for building [agents](#glossary) (programs that ask a model what to do and call [tools](#glossary) you provide) and [durable workflows](#glossary) (application-defined steps whose saved results survive restarts).

- **Six-language SDKs:** Exposes one Rust runtime (`0.1.6`) across Python, TypeScript, Go, C#, Java, and Rust.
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
C interface. The Python, TypeScript, C#, and Java packages bundle the compiled
[native library](#glossary) for common platforms. Go needs you to build it.
Rust applications use the Rust package, which links the runtime directly.

| Language | Minimum runtime | Registry package | Source checkout command |
| --- | --- | --- | --- |
| Python | Python 3.11 | [PyPI](https://pypi.org/project/ish-harness/) | Build `ish-core`, set `ISH_NATIVE_LIBRARY`, then `uv sync --locked --directory sdks/python --extra dev` |
| TypeScript | Node.js 22 | [npm](https://www.npmjs.com/package/ish-harness) | `cd sdks/typescript && npm ci && npm run build:native && npm run build` |
| Rust | Rust 1.97 | [crates.io](https://crates.io/crates/ish-harness) | `cargo build --release -p ish-core --locked` |
| Go | Go 1.26 | [Go module](https://pkg.go.dev/github.com/ish-harness/ish-harness/sdks/go) | Build `ish-core`, set `ISH_NATIVE_LIBRARY`, then `go -C sdks/go test ./tests/` |
| C# | .NET 10 | [NuGet](https://www.nuget.org/packages/Ish.Harness) | Build `ish-core`, set `ISH_NATIVE_LIBRARY`, then `dotnet build sdks/csharp/Ish.Harness.csproj` |
| Java | JDK 25 | [Maven Central](https://central.sonatype.com/artifact/io.github.ish-harness/ish-harness) | Build `ish-core`, set `ISH_NATIVE_LIBRARY`, then `mvn -f sdks/java/pom.xml test` |

The registry packages are version `0.1.6`. See [Language SDKs](./getting-started/sdks)
for install commands and pins.

### Build the native library from source

A source checkout has no bundled library. For Python, Go, C#, and Java, clone
the source repository, then build the shared library from its root:

```sh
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

For a first Python check, use a local [mock model](#glossary) that returns
fixed replies. It needs no API key, network connection, or model account. A model
handler is a function that receives the model request and returns a
`ModelResponse`; you pass it in the `model` member of `AgentHandlers`:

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

Expected output:

```text
ISH is ready.
```

`scripted_model` is defined in the example itself; the SDK does not ship a mock
model class. Every other SDK has the same `ModelHandler`, and you can also point
a model at a local test server that speaks the OpenAI API format.

## Make an agent call your function

Register a tool with the agent, then provide a mock reply that asks it to call
that tool. This verifies the sequence of model reply, tool call, and final
model reply without using a real model service.

A host tool pairs a `ToolDescriptor` (its name, description, and JSON Schema)
with a `ToolHandler` that runs your function. The handler receives the tool
name, the arguments the model chose, and a cancellation object:

```python
from ish import (
    AgentHandlers, AgentRunRequest, ClientOptions, HostTool, IshClient, ModelHandler, ModelResponse,
    ToolCall, ToolDescriptor, ToolHandler,
)


def scripted_model(request, chunks, cancellation):
    if any(message.role == "tool" for message in request.messages):
        return ModelResponse(content="The answer is 42.")
    return ModelResponse(tool_calls=[ToolCall(name="add_one", arguments={"value": 41})])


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

This example returned `The answer is 42.` after one tool call. A real model may
choose not to call a tool, so use explicit instructions and test the behavior
you expect.

## Save conversation history

Conversation history is the messages exchanged during one agent session. A
**session ID** ([glossary](#glossary)) is a stable name that tells ISH which conversation to continue.
A **persistence store** ([glossary](#glossary)) saves selected data. History is not saved across runs unless you give the agent a persistence store
and pass the same session ID on later runs.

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
    print(f"Saved messages: {len(saved.messages)}")
finally:
    store.close()
    client.close()
```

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
assert context_again.get(ContextGetRequest(key="ticket")).entry.value == {"status": "open"}
assert memory_again.get(MemoryGetRequest(key="preferred_style", scope="profile")).value == "concise"
for resource in (context_again, memory_again, context, memory, store):
    resource.close()
client.close()
```

This was verified against a temporary database. `ContextStore.get` returns a
response whose `entry` holds the saved value under `value`. Values must be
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

```python
from ish import (
    ClientOptions, ConditionalEdges, DurableWorkflow, DurableWorkflowOptions, GraphNode, IshClient,
    PersistenceCreateRequest, ToolHandler, WorkflowGraph, WorkflowGraphRunRequest,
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

The first run produced `{"value": 21, "answer": 42}`. The recreated workflow
returned the same state and called no step [callbacks](#glossary). This reuses recorded
results; it does not make an external payment, email, or other side effect
happen exactly once. Use an **idempotency key** ([glossary](#glossary)) or query the external service
before retrying an uncertain operation.

## State at a glance

| State | What it contains | Default | What makes it persist | Minimal setup |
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

The following names were checked against the 0.1.6 API locks of each SDK. All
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
| Durable workflow | `DurableWorkflow.create(client, PersistenceCreateRequest(path=...), DurableWorkflowOptions(workflow_id=...))`, then `run_graph(...)` | `DurableWorkflow.create(client, { path }, { workflowId })`, then `runGraph(...)` | `DurableWorkflow::create(&client, PersistenceCreateRequest {..}, DurableWorkflowOptions {..})?`, then `run_graph(..)` |

| Capability | Go | C# | Java |
| --- | --- | --- | --- |
| Client | `ish.OpenIshClient(ish.ClientOptions{})` | `IshClient.Open(new ClientOptions())` | `IshClient.open(new ClientOptions())` |
| Agent | `client.AgentRun(ctx, ish.AgentRunRequest{...}, ish.AgentHandlers{})` (`AgentRunAsync` returns a `*ish.Future`) | `client.AgentRun(request, new AgentHandlers())` (`AgentRunAsync`) | `client.agentRun(request, handlers, null)` (`agentRunAsync`) |
| Tool | `ish.HostTool{Descriptor: ..., Handler: ish.BlockingToolHandler(fn)}` in `ish.AgentHandlers{Tools: ...}` | `new HostTool { Descriptor = ..., Handler = ToolHandler.Blocking(fn) }` in `new AgentHandlers { Tools = [...] }` | `new HostTool(descriptor, ToolHandler.blocking(fn))` in `new AgentHandlers().withTools(List.of(...))` |
| Working context | `ish.CreateContextStore(client, ish.ContextCreateRequest{...})` | `ContextStore.Create(client, new ContextCreateRequest { ... })` | `ContextStore.create(client, new ContextCreateRequest().withNamespace(...))` |
| Long-term memory write | `memory.Store(ish.MemoryStoreRequest{Key: ..., Content: ..., Scope: ...})` | `memory.Store(new MemoryStoreRequest { Key = ..., Content = ..., Scope = ... })` | `memory.store(new MemoryStoreRequest().withKey(...).withContent(...).withScope(...))` |
| Persistence | `ish.CreatePersistenceStore(client, ish.PersistenceCreateRequest{Path: ...})` | `PersistenceStore.Create(client, new PersistenceCreateRequest { Path = ... })` | `PersistenceStore.create(client, new PersistenceCreateRequest().withPath(...))` |
| Durable workflow | `ish.CreateDurableWorkflow(client, request, ish.DurableWorkflowOptions{WorkflowId: ...})`, then `RunGraph(...)` | `DurableWorkflow.Create(client, request, new DurableWorkflowOptions { WorkflowId = ... })`, then `RunGraph(...)` | `DurableWorkflow.create(client, request, new DurableWorkflowOptions().withWorkflowId(...))`, then `runGraph(...)` |

Every SDK writes a memory the same way: one `MemoryStoreRequest` with `key`,
`content`, and `scope` members, so argument order never matters. Java records
have no builders: you write the constructor of the required members and add
optional members with `withX(...)`.

Check the language README before copying a constructor: optional members and
close methods use each language's conventions. Every SDK changed its public API
in 0.1.3, 0.1.4, and 0.1.6; the [changelog](./changelog) lists the renamed and
removed names.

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
| Native library cannot load | The library is missing or built for another OS/CPU | Rebuild it on the target platform and set `ISH_NATIVE_LIBRARY`. Go always needs it; the other packages need it only on platforms without a bundled build or in a source checkout. |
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
`AgentRunResponse.content` is a `String` in Rust. The low-level catalog uses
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
