---
id: mcp
title: Model Context Protocol (MCP)
description: "Connect agents to external tools, resources, and prompts through the Model Context Protocol."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Model Context Protocol (MCP)

MCP is a standard way to connect agents to external tools, resources, and prompts over `stdio` or streamable HTTP. Rust keeps JSON-RPC framing, protocol version negotiation, tool normalization, and structured schema validation. Every SDK exposes the same generated classes: `McpClient` for one connection to an MCP server, and `McpServer` for serving your own tools.

## Load MCP tools into an agent

Connect to a local stdio or remote HTTP MCP server and let an agent use its tools. The examples start `mcp_server.py` from the [server section](#serve-tools) below.

There are two ways to give an agent MCP tools, and both are members of `Agent`:

| Member | Use it when |
| --- | --- |
| `mcp_servers` | A server needs no settings: each entry is a string, a command for a stdio server or a URL for an HTTP server. |
| `mcp_clients` | A server needs settings: build an `McpClient` with its options (`env`, `headers`, `timeout`, and so on) and pass the object. |

Rust connects to each server, discovers its tool catalog, adds the tools to the agent, and calls the MCP server itself when the model uses one of them, with no host callback.

A stdio server starts with the variables a [non-isolated shell](../../coding/shell-and-jobs#what-a-command-sees) gets: `PATH`, `HOME`, the locale, toolchain variables (the active conda environment included), the paths of certificate bundles and, on Windows, the profile and system folders. ish's own provider keys are removed. Proxy variables (`HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY` and their lower-case forms) are not passed on, because a proxy URL can hold a password. Pass the other variables your server needs, such as an API key or a proxy, through the `env` option of `McpClient`, and give that client to the agent in `mcp_clients`. A variable in `env` wins over an inherited one.

On Windows, a command such as `npx` or `uvx` is found through `PATH` and `PATHEXT`, so `.cmd` and `.bat` launchers start.

`McpClient` opens a stdio (`command`) or HTTP (`url`) transport. Its methods are `tools`, `call_tool`, `resources`, `read_resource`, `prompts`, `prompt`, `request`, and `notify` (`callTool`, `readResource`, and so on in TypeScript and Java; `Tools`, `CallTool`, and so on in Go and C#).

`call_tool` returns a record with two members: `text`, the tool's text content joined by newlines (with a short note such
as `[image: image/png]` for each image), and `parts`, the tool's content in order as content parts, images (PNG, JPEG,
GIF and WebP) included. A result the server marks `isError` is a failed call: `call_tool` raises with the tool's text,
and an agent sees a failed tool call, not a successful one. When a result has `structuredContent` that none of its text
parts repeats, the structured content follows the other parts as JSON text.

HTTP is the Streamable HTTP transport of the MCP specification (revision 2025-11-25): every message is a POST to the
server's one endpoint, the server answers with JSON or with an SSE stream, and the session id the server returns is sent
on every later message. Closing the client ends the session. The older HTTP+SSE transport (protocol 2024-11-05) is not
supported: an MCP server given with `transport` `sse` in a [session](../../ui/events-and-sessions) is refused with
`invalid_request` and a message saying to use `http`.

- **URL:** it is sent exactly as you give it, so `/mcp` and `/mcp/` are different. A server that answers with a redirect
  is an error: ish does not follow it, because the request carries your headers. The error says where the redirect goes;
  configure that URL.
- **Headers:** `Accept`, `Content-Type`, `Content-Length`, `Transfer-Encoding`, `Mcp-Session-Id`, `MCP-Protocol-Version`,
  `Mcp-Method`, `Mcp-Name` and every name that begins with `Mcp-Param-` are set by ish. A server whose `headers` name one
  of them fails to start.
- **Ended sessions:** when the server answers 404 for the session id, ish opens a new session once and repeats the
  request on it. A `tools/call` the server had already received is not repeated, because what the server kept for the old
  session is gone. It fails with an error that says the call did not run and can be called again.
- **Parameters in headers:** with a server that speaks protocol revision 2026-07-28, a tool parameter whose schema carries
  `"x-mcp-header": "<Name>"` is sent in the header `Mcp-Param-<Name>` as well as in the body. It must be a string, an
  integer or a boolean. A tool whose annotation breaks the rules of the revision is left out of the listing; a session
  reports it in an `error` event with the code `mcp_tool_rejected`.

In a session, the tools of every MCP server are named `mcp__<server>__<tool>`, with characters other than letters,
digits, `_` and `-` replaced by `_`. A name longer than 64 characters, or one already in use by another tool of the turn, is
shortened and given a hash suffix, so the names the model sees are unique and at most 64 characters long.

MCP tools you give to an agent keep their own names. They never replace or hide another tool: when a name is already
taken by one of your tools, a built-in tool or another server's tool, the MCP tool is offered as `<name>_` and 16
hexadecimal digits.

A server may list up to 10,000 items and 32 MiB; a longer listing fails. A tool description is cut at 8,192 characters.

### Timeouts and cancelled requests

`timeout` on `McpClient`, or on a server's entry in a [session](../../ui/events-and-sessions#mcp-servers-per-session), is the
number of seconds each request to the server may take: more than 0 and at most 86,400. Without it, a tool call may take
300 seconds, and every other request, such as starting the server or listing its tools, 30 seconds.

When a request times out or its run is cancelled, ish tells the server to stop the work.

An agent's MCP tool without `readOnlyHint` counts as one that changes things: its calls do not run beside other calls.
On Windows a stdio server runs in a job object, so closing it ends what it started; a server that cannot be put in one
does not start.

### Long results

When the text of a tool result is longer than 12,000 characters, the model gets the first 4,000 and the last 8,000, with a
note between them that says how much was left out and where the whole text is stored. An agent or a session with MCP tools
offers one more tool, `read_mcp_output`, with which the model reads the stored text in pages.

The stored results are private files. One connection keeps at most 256 MiB, the oldest removed first, until it is closed.
The results of a session stay as long as the session: they are still readable after it is closed and loaded again, and go
when it is deleted. They are in the system's temporary folder, so the system may clean them up sooner.

When your program calls a tool itself with `McpClient.call_tool`, it gets the whole result.

### Errors and credentials

An error message of a server that is longer than 4,000 characters is shortened to its first 3,000 and last 1,000. In every
error, a value of the server's `env` or `headers` with eight or more characters is replaced by its name, for example
`[value of API_TOKEN]`, so the credentials you give a server do not reach the model or your logs through its errors.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```python
from ish import Agent

agent = Agent(
    name="mcp_user",
    model="openai:gpt-4o-mini",
    instructions="Use connected MCP tools when needed.",
    mcp_servers=["python3 mcp_server.py"],  # Rust calls the MCP server itself
    max_turns=4,
)
print(agent.run("Add 40 and 2 using the MCP tool.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  name: "mcp_user",
  model: "openai:gpt-4o-mini",
  instructions: "Use connected MCP tools when needed.",
  mcp_servers: ["python3 mcp_server.py"], // Rust calls the MCP server itself
  max_turns: 4,
});
console.log(agent.run("Add 40 and 2 using the MCP tool.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new()
        .name("mcp_user")
        .model("openai:gpt-4o-mini")
        .instructions("Use connected MCP tools when needed.")
        .mcp_servers(["python3 mcp_server.py"]) // Rust calls the MCP server itself
        .max_turns(4);
    println!("{}", agent.run("Add 40 and 2 using the MCP tool.")?.content);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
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
	agent := ish.Agent{
		Name:         new("mcp_user"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Use connected MCP tools when needed."),
		McpServers:   []string{"python3 mcp_server.py"}, // Rust calls the MCP server itself
		MaxTurns:     new(4),
	}
	fmt.Println(must(agent.Run("Add 40 and 2 using the MCP tool.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```csharp
using Ish.Harness;

var agent = new Agent
{
    Name = "mcp_user",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use connected MCP tools when needed.",
    McpServers = ["python3 mcp_server.py"], // Rust calls the MCP server itself
    MaxTurns = 4,
};
Console.WriteLine(agent.Run("Add 40 and 2 using the MCP tool.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```java
import io.github.ishharness.*;
import java.util.List;

public final class McpAgent {
    public static void main(String[] argv) throws Exception {
        var agent = new Agent()
            .withName("mcp_user")
            .withModel("openai:gpt-4o-mini")
            .withInstructions("Use connected MCP tools when needed.")
            .withMcpServers(List.of("python3 mcp_server.py")) // Rust calls the MCP server itself
            .withMaxTurns(4);
        System.out.println(agent.run("Add 40 and 2 using the MCP tool.").getContent());
    }
}
```

</TabItem>
</Tabs>

## Read resources and retrieve prompts

Inspect and fetch server-hosted resources and reusable prompt templates over stdio or remote HTTP transports. `resources` and `prompts` list them, `read_resource(uri)` reads one resource, and `prompt(name)` renders one prompt, with its `arguments` as an option:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```python
from ish import McpClient

mcp = McpClient(url="https://mcp.example.com/mcp", headers={"Authorization": "Bearer token"})
resources = mcp.resources()
doc = mcp.read_resource(resources[0]["uri"])
prompts = mcp.prompts()
rendered = mcp.prompt(prompts[0]["name"], arguments={"topic": "sandboxes"})
print(doc, rendered)
mcp.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```typescript
import { McpClient } from "ish-harness";

const mcp = new McpClient({ url: "https://mcp.example.com/mcp", headers: { Authorization: "Bearer token" } });
try {
  const resources = mcp.resources() as { uri: string }[];
  const doc = mcp.readResource(resources[0].uri);
  const prompts = mcp.prompts() as { name: string }[];
  const rendered = mcp.prompt(prompts[0].name, { arguments: { topic: "sandboxes" } });
  console.log(doc, rendered);
} finally {
  mcp.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```rust
use ish_harness::errors::Error;
use ish_harness::types::McpTransportGetPromptRequest;
use ish_harness::{McpClient, McpClientOptions};

fn main() -> Result<(), Error> {
    let mcp = McpClient::new(McpClientOptions::new().url("https://mcp.example.com/mcp").headers([("Authorization", "Bearer token")]))?;

    let resources = mcp.resources()?;
    let doc = mcp.read_resource(resources[0]["uri"].as_str().unwrap_or_default())?;

    let prompts = mcp.prompts()?;
    let name = prompts[0]["name"].as_str().unwrap_or_default();
    let rendered = mcp.prompt_with(name, McpTransportGetPromptRequest::new().arguments([("topic", "sandboxes")]))?;
    println!("{doc:?} {rendered:?}");
    mcp.close()?;
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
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
	mcp := must(ish.NewMcpClient(ish.McpClientOptions{URL: new("https://mcp.example.com/mcp"), Headers: map[string]string{"Authorization": "Bearer token"}}))
	defer mcp.Close()

	resources := must(mcp.Resources())
	uri := resources[0].(map[string]any)["uri"].(string)
	doc := must(mcp.ReadResource(uri))

	prompts := must(mcp.Prompts())
	name := prompts[0].(map[string]any)["name"].(string)
	rendered := must(mcp.PromptWith(name, types.McpTransportGetPromptRequest{Arguments: map[string]string{"topic": "sandboxes"}}))
	fmt.Println(doc, rendered)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```csharp
using System.Text.Json;
using Ish.Harness;

using var mcp = new McpClient(url: "https://mcp.example.com/mcp", headers: new Dictionary<string, string> { ["Authorization"] = "Bearer token" });

var resources = JsonSerializer.SerializeToElement(mcp.Resources());
var doc = mcp.ReadResource(resources[0].GetProperty("uri").GetString()!);

var prompts = JsonSerializer.SerializeToElement(mcp.Prompts());
var rendered = mcp.Prompt(prompts[0].GetProperty("name").GetString()!,
    arguments: new Dictionary<string, string> { ["topic"] = "sandboxes" });
Console.WriteLine($"{doc}\n{rendered}");
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

public final class McpResources {
    public static void main(String[] argv) throws Exception {
        var mapper = new ObjectMapper();
        try (var mcp = new McpClient(new McpClientOptions().withUrl("https://mcp.example.com/mcp").withHeaders(Map.of("Authorization", "Bearer token")))) {
            JsonNode resources = mapper.valueToTree(mcp.resources());
            var doc = mcp.readResource(resources.get(0).get("uri").asText());

            JsonNode prompts = mapper.valueToTree(mcp.prompts());
            var rendered = mcp.prompt(prompts.get(0).get("name").asText(),
                new McpTransportGetPromptRequest().withArguments(Map.of("topic", "sandboxes")));
            System.out.println(doc + "\n" + rendered);
        }
    }
}
```

</TabItem>
</Tabs>

## Serve tools

Expose your own tools over stdio, or embed request handling in your own server. Rust keeps the catalog, dispatches each JSON-RPC request, and builds the response; your tool functions only return results.

`McpServer` is built from its options (`server_name`, `server_version`). Its tools are `Tool` values, the same ones an `Agent` takes: the name, description, and parameters of each `Tool` become its MCP catalog entry, and its function answers the calls.

| Operation | What it does |
| --- | --- |
| `serve_stdio(tools)` | Reads JSON-RPC from stdin and writes responses to stdout until the input closes. |
| `handle(request, tools)` | Answers one JSON-RPC request in process, for example from your own HTTP server. |

An MCP client asks and decides itself, so `McpServer` refuses a tool that sets `requires_approval`, `requires_skill`
or `skills` with `invalid_argument`, naming the member. Put a check the server must make inside the function. A tool
with `exposed_to_model` false is refused too: do not register a tool that a client must not see. These members of a
`Tool` have no effect on a served one: `operation`, `base_payload`, `arguments_field`, `secret_inputs`,
`raw_handles`, `read_only`, `return_direct`, `max_result_chars`, `parallel_safe`, `mutates`, `staged`, `unfoldable`,
`unfold_strategy`, `result_text_field`, `result_parts_field`, `entity_type` and `output_schema`. The names are the
Python and TypeScript ones; the other SDKs spell them in their own case.

A tool function receives the call's arguments object. Go decodes a whole number in those arguments as `int64` and a number with a fraction as `float64`.

The first example is the `mcp_server.py` program that the client examples above start:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```python
from ish import McpServer, Tool

def add(arguments, cancellation):
    return arguments["a"] + arguments["b"]

server = McpServer(server_name="example-mcp", server_version="1.0.0")
server.serve_stdio([Tool("add", "Add two integers.", "a: integer, b: integer", add)])  # reads stdin, writes stdout
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```typescript
import { McpServer, Tool } from "ish-harness";

const add = (args: Record<string, unknown>) => Number(args.a) + Number(args.b);

const server = new McpServer({ server_name: "example-mcp", server_version: "1.0.0" });
server.serveStdio([new Tool("add", "Add two integers.", "a: integer, b: integer", add)]); // reads stdin, writes stdout
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```rust
use ish_harness::errors::Error;
use ish_harness::{Cancellation, McpServer, McpServerOptions, Tool};
use serde_json::{Map, Value};

fn add(args: Map<String, Value>, _: Cancellation) -> Result<i64, Error> {
    Ok(args["a"].as_i64().unwrap_or(0) + args["b"].as_i64().unwrap_or(0))
}

fn main() -> Result<(), Error> {
    let add = Tool::new("add", "Add two integers.", "a: integer, b: integer", add);
    let server = McpServer::new(McpServerOptions::new().server_name("example-mcp").server_version("1.0.0"))?;
    server.serve_stdio([&add])?; // reads stdin, writes stdout
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```go
package main

import "github.com/ish-harness/ish-harness/sdks/go/ish"

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func add(args map[string]any, _ *ish.Cancellation) (any, error) {
	a, _ := args["a"].(int64)
	b, _ := args["b"].(int64)
	return a + b, nil
}

func main() {
	tool := ish.Tool{Name: "add", Description: "Add two integers.", Parameters: "a: integer, b: integer", Function: add}
	server := must(ish.NewMcpServer(ish.McpServerOptions{ServerName: "example-mcp", ServerVersion: "1.0.0"}))
	defer server.Close()
	// Reads JSON-RPC from stdin and writes responses to stdout.
	if _, err := server.ServeStdio([]ish.Tool{tool}); err != nil {
		panic(err)
	}
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object Add(JsonObject args, Cancellation c) => (long)args["a"]! + (long)args["b"]!;

using var server = new McpServer(serverName: "example-mcp", serverVersion: "1.0.0");
server.ServeStdio([new Tool("add", "Add two integers.", "a: integer, b: integer", Add)]); // reads stdin, writes stdout
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```java
import io.github.ishharness.*;
import java.util.List;

public final class McpStdioServer {
    public static void main(String[] argv) throws Exception {
        var add = new Tool("add", "Add two integers.", "a: integer, b: integer",
            (args, c) -> args.get("a").asLong() + args.get("b").asLong());
        try (var server = new McpServer(new McpServerOptions().withServerName("example-mcp").withServerVersion("1.0.0"))) {
            server.serveStdio(List.of(add)); // reads stdin, writes stdout
        }
    }
}
```

</TabItem>
</Tabs>

To answer requests from your own transport instead, call `handle` with one JSON-RPC request. This runs without a client process:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import McpServer, Tool

def add(arguments, cancellation):
    return arguments["a"] + arguments["b"]

server = McpServer(server_name="example-mcp", server_version="1.0.0")
request = {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "add", "arguments": {"a": 40, "b": 2}}}
response = server.handle(request, [Tool("add", "Add two integers.", "a: integer, b: integer", add)])
assert response is not None
print(response["result"]["content"][0]["text"])
server.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { McpServer, Tool } from "ish-harness";

const add = (args: Record<string, unknown>) => Number(args.a) + Number(args.b);

const server = new McpServer({ server_name: "example-mcp", server_version: "1.0.0" });
const request = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "add", arguments: { a: 40, b: 2 } } };
const response = server.handle(request, [new Tool("add", "Add two integers.", "a: integer, b: integer", add)]) as any;
console.log(response.result.content[0].text);
server.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Cancellation, McpServer, McpServerOptions, Tool};
use serde_json::{json, Map, Value};

fn add(args: Map<String, Value>, _: Cancellation) -> Result<i64, Error> {
    Ok(args["a"].as_i64().unwrap_or(0) + args["b"].as_i64().unwrap_or(0))
}

fn main() -> Result<(), Error> {
    let add = Tool::new("add", "Add two integers.", "a: integer, b: integer", add);
    let server = McpServer::new(McpServerOptions::new().server_name("example-mcp").server_version("1.0.0"))?;
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": { "name": "add", "arguments": { "a": 40, "b": 2 } } });
    let response = server.handle(request, [&add])?.unwrap_or_default();
    println!("{}", response["result"]["content"][0]["text"]);
    server.close()?;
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

func add(args map[string]any, _ *ish.Cancellation) (any, error) {
	a, _ := args["a"].(int64)
	b, _ := args["b"].(int64)
	return a + b, nil
}

func main() {
	tool := ish.Tool{Name: "add", Description: "Add two integers.", Parameters: "a: integer, b: integer", Function: add}
	server := must(ish.NewMcpServer(ish.McpServerOptions{ServerName: "example-mcp", ServerVersion: "1.0.0"}))
	defer server.Close()

	response := must(server.Handle(map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  "tools/call",
		"params":  map[string]any{"name": "add", "arguments": map[string]any{"a": 40, "b": 2}},
	}, []ish.Tool{tool}))
	result := (*response).(map[string]any)["result"].(map[string]any)
	fmt.Println(result["content"].([]any)[0].(map[string]any)["text"])
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using System.Text.Json.Nodes;
using Ish.Harness;

static object Add(JsonObject args, Cancellation c) => (long)args["a"]! + (long)args["b"]!;

using var server = new McpServer(serverName: "example-mcp", serverVersion: "1.0.0");
var request = new
{
    jsonrpc = "2.0",
    id = 1,
    method = "tools/call",
    @params = new { name = "add", arguments = new { a = 40, b = 2 } },
};
var response = JsonSerializer.SerializeToElement(
    server.Handle(request, [new Tool("add", "Add two integers.", "a: integer, b: integer", Add)]));
Console.WriteLine(response.GetProperty("result").GetProperty("content")[0].GetProperty("text").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.util.List;
import java.util.Map;

public final class McpHandle {
    public static void main(String[] argv) throws Exception {
        var mapper = new ObjectMapper();
        var add = new Tool("add", "Add two integers.", "a: integer, b: integer",
            (args, c) -> args.get("a").asLong() + args.get("b").asLong());
        try (var server = new McpServer(new McpServerOptions().withServerName("example-mcp").withServerVersion("1.0.0"))) {
            var request = Map.of("jsonrpc", "2.0", "id", 1, "method", "tools/call",
                "params", Map.of("name", "add", "arguments", Map.of("a", 40, "b", 2)));
            JsonNode response = mapper.valueToTree(server.handle(request, List.of(add)));
            System.out.println(response.get("result").get("content").get(0).get("text").asText());
        }
    }
}
```

</TabItem>
</Tabs>
