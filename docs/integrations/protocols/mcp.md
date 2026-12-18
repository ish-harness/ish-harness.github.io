---
id: mcp
title: Model Context Protocol (MCP)
description: "Connect agents to external tools, resources, and prompts through the Model Context Protocol."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Model Context Protocol (MCP)

MCP is a standard way to connect agents to external tools, resources, and prompts over `stdio` or streamable HTTP. Rust keeps JSON-RPC framing, protocol version negotiation, tool normalization, and structured schema validation. Every SDK exposes the same generated classes: `McpClient` and `McpToolSet` for the transport, and `McpServer` for serving your own tools.

## Load MCP tools into an agent

Connect to a local stdio or remote HTTP MCP server, discover its tool catalog, and wire those tools into an agent run. The examples start `mcp_server.py` from the [server section](#serve-tools-resources-and-prompts) below.

A stdio server starts with a cleared environment that keeps only `PATH`, temporary-directory, locale, `TERM`, and .NET runtime variables. Pass the variables your server needs, such as an API key, through the `env` member of `McpTransportStartRequest`.

`McpClient.create(client, request)` opens a stdio (`command`) or HTTP (`url`) transport. It has `list_tools`, `call_tool`, `list_resources`, `read_resource`, `list_prompts`, `get_prompt`, `request`, and `notify` methods (`listTools`, `callTool`, and so on in TypeScript and Java; `ListTools`, `CallTool`, and so on in Go and C#), and `agent_tools` returns the server's tools as agent tool descriptors that Rust calls itself, with no host callback. `McpToolSet` starts the same transport and lists the same tools through `tools`; `McpToolSet.borrow(client, handle)` wraps a transport that an `McpClient` owns. Keep the client or tool set open for the whole run.

In every SDK the discovered descriptors are `ToolDescriptor` values, so they go straight into the `tools` member of the agent request.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```python
from ish import (
    ProviderKind,
    AgentHandlers,
    AgentRunRequest,
    McpToolSet,
    McpTransportAgentToolsRequest,
    McpTransportStartRequest,
    ModelConfig,
)

start = McpTransportStartRequest(command=["python3", "mcp_server.py"])
with McpToolSet.create(client, start) as tool_set:
    tools = tool_set.tools(McpTransportAgentToolsRequest()).tools  # Rust calls the MCP server itself
    request = AgentRunRequest(
        agent_name="mcp_user",
        model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
        system_prompt="Use connected MCP tools when needed.",
        user_prompt="Add 40 and 2 using the MCP tool.",
        tools=tools,
        max_turns=4,
    )
    print(client.agent_run(request, AgentHandlers()).content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```typescript
import { McpToolSet } from "ish-harness";

const toolSet = McpToolSet.create(
  client,
  { command: ["python3", "mcp_server.py"] },
);
try {
  const tools = toolSet.tools({}).tools; // Rust calls the MCP server itself
  const response = client.agentRun(
    {
      agent_name: "mcp_user",
      model: { provider: "openai_chat", name: "gpt-4o-mini" },
      system_prompt: "Use connected MCP tools when needed.",
      user_prompt: "Add 40 and 2 using the MCP tool.",
      tools,
      max_turns: 4,
    },
    {},
  );
  console.log(response.content);
} finally {
  toolSet.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```rust
use ish_harness::{AgentHandlers, AgentRunRequest, McpToolSet, McpTransportAgentToolsRequest, McpTransportStartRequest, ModelConfig, ProviderKind};

let tool_set = McpToolSet::create(
    &client,
    McpTransportStartRequest {
        command: Some(vec!["python3".into(), "mcp_server.py".into()]),
        ..Default::default()
    },
)?;
// Rust calls the MCP server itself.
let listed = tool_set.tools(McpTransportAgentToolsRequest::default(), None)?;

let request = AgentRunRequest {
    agent_name: Some("mcp_user".into()),
    model: Some(ModelConfig {
        provider: Some(ProviderKind::OPENAI_CHAT),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    system_prompt: Some("Use connected MCP tools when needed.".into()),
    user_prompt: Some("Add 40 and 2 using the MCP tool.".into()),
    tools: listed.tools,
    max_turns: Some(4),
    ..Default::default()
};
let response = client.agent_run(request, AgentHandlers::default(), None)?;
println!("{}", response.content.unwrap_or_default());
tool_set.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```go
toolSet, err := ish.McpToolSet{}.Create(client, ish.McpTransportStartRequest{
	Command: []string{"python3", "mcp_server.py"},
})
if err != nil {
	panic(err)
}
defer toolSet.Close()

// Rust calls the MCP server itself.
listed, err := toolSet.Tools(ish.McpTransportAgentToolsRequest{}, nil)
if err != nil {
	panic(err)
}
tools := listed.Tools

response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:    new("mcp_user"),
	Model:        &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	SystemPrompt: new("Use connected MCP tools when needed."),
	UserPrompt:   new("Add 40 and 2 using the MCP tool."),
	Tools:        tools,
	MaxTurns:     new(int64(4)),
}, ish.AgentHandlers{}, nil)
if err != nil {
	panic(err)
}
fmt.Println(*response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```csharp
using System;
using System.Collections.Generic;
using System.Text.Json;
using Ish.Harness;

using var toolSet = McpToolSet.Create(client, new McpTransportStartRequest { Command = ["python3", "mcp_server.py"] });

// Rust calls the MCP server itself.
var listed = toolSet.Tools(new McpTransportAgentToolsRequest());
var tools = listed.Tools;

var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "mcp_user",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Use connected MCP tools when needed.",
    UserPrompt = "Add 40 and 2 using the MCP tool.",
    Tools = tools,
    MaxTurns = 4,
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.McpToolSet;
import io.github.ishharness.McpTransportAgentToolsRequest;
import io.github.ishharness.McpTransportStartRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;
import io.github.ishharness.ToolDescriptor;
import java.util.List;

try (var toolSet = McpToolSet.create(client, new McpTransportStartRequest().withCommand(List.of("python3", "mcp_server.py")))) {
  // Rust calls the MCP server itself.
  var listed = toolSet.tools(new McpTransportAgentToolsRequest());
  List<ToolDescriptor> tools = listed.getTools();

  var request = new AgentRunRequest()
      .withAgentName("mcp_user")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withSystemPrompt("Use connected MCP tools when needed.")
      .withUserPrompt("Add 40 and 2 using the MCP tool.")
      .withTools(tools)
      .withMaxTurns(4L);
  System.out.println(client.agentRun(request, new AgentHandlers(), null).getContent());
}
```

</TabItem>
</Tabs>

## Read resources and retrieve prompts

Inspect and fetch server-hosted resources and reusable prompt templates over stdio or remote HTTP transports:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```python
from ish import (
    McpClient,
    McpTransportGetPromptRequest,
    McpTransportListPromptsRequest,
    McpTransportListResourcesRequest,
    McpTransportReadResourceRequest,
    McpTransportStartRequest,
)

start = McpTransportStartRequest(
    url="https://mcp.example.com/mcp",
    headers={"Authorization": "Bearer token"},
)
with McpClient.create(client, start) as mcp:
    resources = mcp.list_resources(McpTransportListResourcesRequest()).resources or []
    doc = mcp.read_resource(McpTransportReadResourceRequest(uri=resources[0]["uri"]))
    prompts = mcp.list_prompts(McpTransportListPromptsRequest()).prompts or []
    rendered = mcp.get_prompt(McpTransportGetPromptRequest(name=prompts[0]["name"], arguments={"topic": "sandboxes"}))
    print(doc.resource, rendered.prompt)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```typescript
import { McpClient } from "ish-harness";

const mcp = McpClient.create(
  client,
  { url: "https://mcp.example.com/mcp", headers: { Authorization: "Bearer token" } },
);
try {
  const resources = (mcp.listResources({}).resources ?? []) as { uri: string }[];
  const doc = mcp.readResource({ uri: resources[0].uri });
  const prompts = (mcp.listPrompts({}).prompts ?? []) as { name: string }[];
  const rendered = mcp.getPrompt({ name: prompts[0].name, arguments: { topic: "sandboxes" } });
  console.log(doc.resource, rendered.prompt);
} finally {
  mcp.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```rust
use std::collections::BTreeMap;

use ish_harness::{McpClient, McpTransportGetPromptRequest, McpTransportListPromptsRequest, McpTransportListResourcesRequest, McpTransportReadResourceRequest, McpTransportStartRequest};

let mcp = McpClient::create(
    &client,
    McpTransportStartRequest {
        url: Some("https://mcp.example.com/mcp".into()),
        headers: Some(BTreeMap::from([("Authorization".to_string(), "Bearer token".to_string())])),
        ..Default::default()
    },
)?;

let resources = mcp.list_resources(McpTransportListResourcesRequest::default())?.resources.unwrap_or_default();
let uri = resources[0]["uri"].as_str().map(String::from);
let doc = mcp.read_resource(McpTransportReadResourceRequest { uri, ..Default::default() })?;

let prompts = mcp.list_prompts(McpTransportListPromptsRequest::default())?.prompts.unwrap_or_default();
let name = prompts[0]["name"].as_str().map(String::from);
let rendered = mcp.get_prompt(McpTransportGetPromptRequest {
    name,
    arguments: Some(BTreeMap::from([("topic".to_string(), "sandboxes".to_string())])),
    ..Default::default()
})?;
println!("{:?} {:?}", doc.resource, rendered.prompt);
mcp.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```go
mcp, err := ish.McpClient{}.Create(client, ish.McpTransportStartRequest{
	Url:     new("https://mcp.example.com/mcp"),
	Headers: map[string]string{"Authorization": "Bearer token"},
})
if err != nil {
	panic(err)
}
defer mcp.Close()

resources, err := mcp.ListResources(ish.McpTransportListResourcesRequest{})
if err != nil {
	panic(err)
}
uri := resources.Resources[0].(map[string]any)["uri"].(string)
doc, err := mcp.ReadResource(ish.McpTransportReadResourceRequest{Uri: &uri})
if err != nil {
	panic(err)
}

prompts, err := mcp.ListPrompts(ish.McpTransportListPromptsRequest{})
if err != nil {
	panic(err)
}
name := prompts.Prompts[0].(map[string]any)["name"].(string)
rendered, err := mcp.GetPrompt(ish.McpTransportGetPromptRequest{
	Name:      &name,
	Arguments: map[string]string{"topic": "sandboxes"},
})
if err != nil {
	panic(err)
}
fmt.Println(doc.Resource, rendered.Prompt)
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```csharp
using System;
using System.Collections.Generic;
using Ish.Harness;

using var mcp = McpClient.Create(client, new McpTransportStartRequest
{
    Url = "https://mcp.example.com/mcp",
    Headers = new Dictionary<string, string> { ["Authorization"] = "Bearer token" },
});

var resources = mcp.ListResources(new McpTransportListResourcesRequest()).Resources!;
var doc = mcp.ReadResource(new McpTransportReadResourceRequest { Uri = resources[0].GetProperty("uri").GetString() });

var prompts = mcp.ListPrompts(new McpTransportListPromptsRequest()).Prompts!;
var rendered = mcp.GetPrompt(new McpTransportGetPromptRequest
{
    Name = prompts[0].GetProperty("name").GetString(),
    Arguments = new Dictionary<string, string> { ["topic"] = "sandboxes" },
});
Console.WriteLine($"{doc.Resource}\n{rendered.Prompt}");
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: connects to a remote MCP server over HTTP (mcp.example.com), which does not exist offline */}
```java
import io.github.ishharness.McpClient;
import io.github.ishharness.McpTransportGetPromptRequest;
import io.github.ishharness.McpTransportListPromptsRequest;
import io.github.ishharness.McpTransportListResourcesRequest;
import io.github.ishharness.McpTransportReadResourceRequest;
import io.github.ishharness.McpTransportStartRequest;
import java.util.Map;

var start = new McpTransportStartRequest()
    .withUrl("https://mcp.example.com/mcp")
    .withHeaders(Map.of("Authorization", "Bearer token"));
try (var mcp = McpClient.create(client, start)) {
  var resources = mcp.listResources(new McpTransportListResourcesRequest()).getResources();
  var doc = mcp.readResource(new McpTransportReadResourceRequest().withUri(resources.get(0).get("uri").asText()));

  var prompts = mcp.listPrompts(new McpTransportListPromptsRequest()).getPrompts();
  var rendered = mcp.getPrompt(new McpTransportGetPromptRequest()
      .withName(prompts.get(0).get("name").asText())
      .withArguments(Map.of("topic", "sandboxes")));
  System.out.println(doc.getResource() + "\n" + rendered.getPrompt());
}
```

</TabItem>
</Tabs>

## Serve tools, resources, and prompts

Expose custom tools, read-only resources, and prompt definitions over stdio, or embed request handling in your own server. Rust keeps the catalog and dispatches each JSON-RPC request and builds the response; your handlers only return results.

`McpServer.create(client, request)` makes the server. `register` adds one entry of `kind` `tool`, `resource`, `template`, or `prompt` with its descriptor and answers the handler name Rust calls for it; keep that name and the handler function in a map, which `handle` and `serve_stdio` take.

| Operation | What it does |
| --- | --- |
| `serve_stdio(request, handlers)` | Reads JSON-RPC from stdin and writes responses to stdout until the input closes. |
| `handle(request, handlers)` | Answers one JSON-RPC request in process, for example from your own HTTP server. |

A tool, template, or prompt handler receives the call's arguments object; a resource handler receives `{"uri"}`. Go decodes a whole number in those arguments as `int64` and a number with a fraction as `float64`.

The first example is the `mcp_server.py` program that the client examples above start:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```python
from ish import McpServer, McpServerCreateRequest, McpServerRegisterRequest, McpServerServeStdioRequest, ToolHandler

server = McpServer.create(client, McpServerCreateRequest(server_name="example-mcp", server_version="1.0.0"))
handlers = {}

def register(kind, descriptor, function):
    registered = server.register(McpServerRegisterRequest(kind=kind, descriptor=descriptor, has_handler=True))
    handlers[registered.handler] = ToolHandler.blocking(function)

register(
    "tool",
    {
        "name": "add",
        "description": "Add two integers",
        "inputSchema": {
            "type": "object",
            "properties": {"a": {"type": "integer"}, "b": {"type": "integer"}},
            "required": ["a", "b"],
        },
    },
    lambda name, arguments, cancellation: arguments["a"] + arguments["b"],
)
register(
    "resource",
    {"uri": "docs://guide", "name": "guide", "mimeType": "text/plain"},
    lambda name, arguments, cancellation: {
        "contents": [{"uri": arguments["uri"], "text": "Use MCP tools and resources safely."}]
    },
)
register(
    "prompt",
    {
        "name": "review",
        "description": "Review a topic",
        "arguments": [{"name": "topic", "required": True}],
    },
    lambda name, arguments, cancellation: {
        "messages": [{"role": "user", "content": {"type": "text", "text": f"Review {arguments['topic']}"}}]
    },
)

server.serve_stdio(McpServerServeStdioRequest(), handlers)  # reads JSON-RPC from stdin and writes responses to stdout
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```typescript
import { McpServer, ToolHandler } from "ish-harness";

const server = McpServer.create(
  client,
  { server_name: "example-mcp", server_version: "1.0.0" },
);
const handlers: Record<string, ToolHandler> = {};

function register(kind: string, descriptor: object, run: (args: any) => unknown): void {
  const registered = server.register({ kind, descriptor, has_handler: true });
  handlers[registered.handler!] = ToolHandler.blocking((_name, args) => run(args));
}

register(
  "tool",
  {
    name: "add",
    description: "Add two integers",
    inputSchema: {
      type: "object",
      properties: { a: { type: "integer" }, b: { type: "integer" } },
      required: ["a", "b"],
    },
  },
  (args) => Number(args.a) + Number(args.b),
);
register(
  "resource",
  { uri: "docs://guide", name: "guide", mimeType: "text/plain" },
  (args) => ({ contents: [{ uri: args.uri, text: "Use MCP tools and resources safely." }] }),
);
register(
  "prompt",
  {
    name: "review",
    description: "Review a topic",
    arguments: [{ name: "topic", required: true }],
  },
  (args) => ({ messages: [{ role: "user", content: { type: "text", text: `Review ${args.topic}` } }] }),
);

server.serveStdio({}, handlers); // reads JSON-RPC from stdin and writes responses to stdout
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```rust
use std::collections::BTreeMap;

use ish_harness::{McpServer, McpServerCreateRequest, McpServerRegisterRequest, McpServerServeStdioRequest, ToolHandler};
use serde_json::json;

let server = McpServer::create(
    &client,
    McpServerCreateRequest {
        server_name: Some("example-mcp".into()),
        server_version: Some("1.0.0".into()),
        ..Default::default()
    },
)?;
let mut handlers = BTreeMap::new();

let tool = server.register(McpServerRegisterRequest {
    kind: Some("tool".into()),
    descriptor: Some(json!({
        "name": "add",
        "description": "Add two integers",
        "inputSchema": {
            "type": "object",
            "properties": { "a": { "type": "integer" }, "b": { "type": "integer" } },
            "required": ["a", "b"],
        },
    })),
    has_handler: Some(true),
    ..Default::default()
})?;
handlers.insert(
    tool.handler.ok_or("no handler name")?,
    ToolHandler::blocking(|_name, arguments, _cancel| Ok(json!(arguments["a"].as_i64().unwrap_or(0) + arguments["b"].as_i64().unwrap_or(0)))),
);

let resource = server.register(McpServerRegisterRequest {
    kind: Some("resource".into()),
    descriptor: Some(json!({ "uri": "docs://guide", "name": "guide", "mimeType": "text/plain" })),
    has_handler: Some(true),
    ..Default::default()
})?;
handlers.insert(
    resource.handler.ok_or("no handler name")?,
    ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(json!({ "contents": [{ "uri": arguments["uri"], "text": "Use MCP tools and resources safely." }] }))
    }),
);

let prompt = server.register(McpServerRegisterRequest {
    kind: Some("prompt".into()),
    descriptor: Some(json!({
        "name": "review",
        "description": "Review a topic",
        "arguments": [{ "name": "topic", "required": true }],
    })),
    has_handler: Some(true),
    ..Default::default()
})?;
handlers.insert(
    prompt.handler.ok_or("no handler name")?,
    ToolHandler::blocking(|_name, arguments, _cancel| {
        let text = format!("Review {}", arguments["topic"].as_str().unwrap_or_default());
        Ok(json!({ "messages": [{ "role": "user", "content": { "type": "text", "text": text } }] }))
    }),
);

server.serve_stdio(McpServerServeStdioRequest::default(), handlers, None)?; // reads JSON-RPC from stdin and writes responses to stdout
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```go
server, err := ish.McpServer{}.Create(client, ish.McpServerCreateRequest{
	ServerName:    new("example-mcp"),
	ServerVersion: new("1.0.0"),
})
if err != nil {
	panic(err)
}
defer server.Close()

handlers := map[string]ish.ToolHandler{}
register := func(kind string, descriptor map[string]any, run func(arguments map[string]any) any) {
	registered, err := server.Register(ish.McpServerRegisterRequest{
		Kind:       &kind,
		Descriptor: descriptor,
		HasHandler: new(true),
	})
	if err != nil {
		panic(err)
	}
	handlers[*registered.Handler] = ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
		return run(arguments.(map[string]any)), nil
	})
}

register("tool", map[string]any{
	"name":        "add",
	"description": "Add two integers",
	"inputSchema": map[string]any{
		"type": "object",
		"properties": map[string]any{
			"a": map[string]any{"type": "integer"},
			"b": map[string]any{"type": "integer"},
		},
		"required": []string{"a", "b"},
	},
}, func(arguments map[string]any) any {
	a, _ := arguments["a"].(int64)
	b, _ := arguments["b"].(int64)
	return a + b
})
register("resource", map[string]any{"uri": "docs://guide", "name": "guide", "mimeType": "text/plain"},
	func(arguments map[string]any) any {
		return map[string]any{"contents": []any{map[string]any{"uri": arguments["uri"], "text": "Use MCP tools and resources safely."}}}
	})
register("prompt", map[string]any{
	"name":        "review",
	"description": "Review a topic",
	"arguments":   []any{map[string]any{"name": "topic", "required": true}},
}, func(arguments map[string]any) any {
	return map[string]any{"messages": []any{map[string]any{
		"role":    "user",
		"content": map[string]any{"type": "text", "text": fmt.Sprintf("Review %v", arguments["topic"])},
	}}}
})

// Reads JSON-RPC from stdin and writes responses to stdout.
if _, err := server.ServeStdio(ish.McpServerServeStdioRequest{}, handlers, nil); err != nil {
	panic(err)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```csharp
using System;
using System.Collections.Generic;
using System.Text.Json;
using Ish.Harness;

using var server = McpServer.Create(client, new McpServerCreateRequest { ServerName = "example-mcp", ServerVersion = "1.0.0" });
var handlers = new Dictionary<string, ToolHandler>();

void Register(string kind, object descriptor, Func<JsonElement, object> run)
{
    var registered = server.Register(new McpServerRegisterRequest
    {
        Kind = kind,
        Descriptor = JsonSerializer.SerializeToElement(descriptor),
        HasHandler = true,
    });
    handlers[registered.Handler!] = ToolHandler.Blocking(
        (name, arguments, cancellationToken) => JsonSerializer.SerializeToElement(run(arguments)));
}

Register(
    "tool",
    new
    {
        name = "add",
        description = "Add two integers",
        inputSchema = new
        {
            type = "object",
            properties = new { a = new { type = "integer" }, b = new { type = "integer" } },
            required = new[] { "a", "b" },
        },
    },
    arguments => arguments.GetProperty("a").GetInt64() + arguments.GetProperty("b").GetInt64());
Register(
    "resource",
    new { uri = "docs://guide", name = "guide", mimeType = "text/plain" },
    arguments => new
    {
        contents = new[] { new { uri = arguments.GetProperty("uri").GetString(), text = "Use MCP tools and resources safely." } },
    });
Register(
    "prompt",
    new
    {
        name = "review",
        description = "Review a topic",
        arguments = new[] { new { name = "topic", required = true } },
    },
    arguments => new
    {
        messages = new[]
        {
            new
            {
                role = "user",
                content = new { type = "text", text = $"Review {arguments.GetProperty("topic").GetString()}" },
            },
        },
    });

server.ServeStdio(new McpServerServeStdioRequest(), handlers); // reads JSON-RPC from stdin and writes responses to stdout
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: serve_stdio blocks reading JSON-RPC from standard input until the client closes it */}
```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.McpServer;
import io.github.ishharness.McpServerCreateRequest;
import io.github.ishharness.McpServerRegisterRequest;
import io.github.ishharness.McpServerServeStdioRequest;
import io.github.ishharness.ToolHandler;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

var mapper = new ObjectMapper();
try (var server = McpServer.create(client, new McpServerCreateRequest().withServerName("example-mcp").withServerVersion("1.0.0"))) {
  Map<String, ToolHandler> handlers = new HashMap<>();

  var tool = server.register(new McpServerRegisterRequest()
      .withKind("tool")
      .withHasHandler(true)
      .withDescriptor(mapper.valueToTree(Map.of(
          "name", "add",
          "description", "Add two integers",
          "inputSchema", Map.of(
              "type", "object",
              "properties", Map.of("a", Map.of("type", "integer"), "b", Map.of("type", "integer")),
              "required", List.of("a", "b"))))));
  handlers.put(tool.getHandler(), ToolHandler.blocking((name, arguments, cancel) ->
      mapper.valueToTree(arguments.path("a").asLong() + arguments.path("b").asLong())));

  var resource = server.register(new McpServerRegisterRequest()
      .withKind("resource")
      .withHasHandler(true)
      .withDescriptor(mapper.valueToTree(Map.of("uri", "docs://guide", "name", "guide", "mimeType", "text/plain"))));
  handlers.put(resource.getHandler(), ToolHandler.blocking((name, arguments, cancel) ->
      mapper.valueToTree(Map.of("contents", List.of(Map.of(
          "uri", arguments.path("uri").asText(),
          "text", "Use MCP tools and resources safely."))))));

  var prompt = server.register(new McpServerRegisterRequest()
      .withKind("prompt")
      .withHasHandler(true)
      .withDescriptor(mapper.valueToTree(Map.of(
          "name", "review",
          "description", "Review a topic",
          "arguments", List.of(Map.of("name", "topic", "required", true))))));
  handlers.put(prompt.getHandler(), ToolHandler.blocking((name, arguments, cancel) ->
      mapper.valueToTree(Map.of("messages", List.of(Map.of(
          "role", "user",
          "content", Map.of("type", "text", "text", "Review " + arguments.path("topic").asText())))))));

  server.serveStdio(new McpServerServeStdioRequest(), handlers, null); // reads JSON-RPC from stdin and writes responses to stdout
}
```

</TabItem>
</Tabs>

To answer requests from your own transport instead, call `handle` with one JSON-RPC request. This runs without a client process:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import McpServer, McpServerCreateRequest, McpServerHandleRequest, McpServerRegisterRequest, ToolHandler

server = McpServer.create(client, McpServerCreateRequest(server_name="example-mcp", server_version="1.0.0"))
registered = server.register(McpServerRegisterRequest(
    kind="tool",
    descriptor={
        "name": "add",
        "description": "Add two integers",
        "inputSchema": {
            "type": "object",
            "properties": {"a": {"type": "integer"}, "b": {"type": "integer"}},
            "required": ["a", "b"],
        },
    },
    has_handler=True,
))
assert registered.handler is not None
handlers = {registered.handler: ToolHandler.blocking(lambda name, arguments, cancellation: arguments["a"] + arguments["b"])}

request = {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "add", "arguments": {"a": 40, "b": 2}}}
response = server.handle(McpServerHandleRequest(request=request), handlers).response or {}
print(response["result"]["content"][0]["text"])
server.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { McpServer, ToolHandler } from "ish-harness";

const server = McpServer.create(
  client,
  { server_name: "example-mcp", server_version: "1.0.0" },
);
const registered = server.register({
  kind: "tool",
  descriptor: {
    name: "add",
    description: "Add two integers",
    inputSchema: {
      type: "object",
      properties: { a: { type: "integer" }, b: { type: "integer" } },
      required: ["a", "b"],
    },
  },
  has_handler: true,
});
const handlers = {
  [registered.handler!]: ToolHandler.blocking((_name, args) => {
    const { a, b } = args as { a: number; b: number };
    return a + b;
  }),
};

const request = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "add", arguments: { a: 40, b: 2 } } };
const response = server.handle({ request }, handlers).response as any;
console.log(response.result.content[0].text);
server.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;

use ish_harness::{McpServer, McpServerCreateRequest, McpServerHandleRequest, McpServerRegisterRequest, ToolHandler};
use serde_json::json;

let server = McpServer::create(
    &client,
    McpServerCreateRequest {
        server_name: Some("example-mcp".into()),
        server_version: Some("1.0.0".into()),
        ..Default::default()
    },
)?;
let registered = server.register(McpServerRegisterRequest {
    kind: Some("tool".into()),
    descriptor: Some(json!({
        "name": "add",
        "description": "Add two integers",
        "inputSchema": {
            "type": "object",
            "properties": { "a": { "type": "integer" }, "b": { "type": "integer" } },
            "required": ["a", "b"],
        },
    })),
    has_handler: Some(true),
    ..Default::default()
})?;
let add = ToolHandler::blocking(|_name, arguments, _cancel| {
    Ok(json!(arguments["a"].as_i64().unwrap_or(0) + arguments["b"].as_i64().unwrap_or(0)))
});
let handlers = BTreeMap::from([(registered.handler.ok_or("no handler name")?, add)]);

let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": { "name": "add", "arguments": { "a": 40, "b": 2 } } });
let response = server.handle(McpServerHandleRequest { request: Some(request), ..Default::default() }, handlers, None)?;
println!("{}", response.response.unwrap_or_default()["result"]["content"][0]["text"]);
server.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
server, err := ish.McpServer{}.Create(client, ish.McpServerCreateRequest{
	ServerName:    new("example-mcp"),
	ServerVersion: new("1.0.0"),
})
if err != nil {
	panic(err)
}
defer server.Close()

registered, err := server.Register(ish.McpServerRegisterRequest{
	Kind: new("tool"),
	Descriptor: map[string]any{
		"name":        "add",
		"description": "Add two integers",
		"inputSchema": map[string]any{
			"type": "object",
			"properties": map[string]any{
				"a": map[string]any{"type": "integer"},
				"b": map[string]any{"type": "integer"},
			},
			"required": []string{"a", "b"},
		},
	},
	HasHandler: new(true),
})
if err != nil {
	panic(err)
}
handlers := map[string]ish.ToolHandler{
	*registered.Handler: ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
		values := arguments.(map[string]any)
		a, _ := values["a"].(int64)
		b, _ := values["b"].(int64)
		return a + b, nil
	}),
}

response, err := server.Handle(ish.McpServerHandleRequest{
	Request: map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  "tools/call",
		"params":  map[string]any{"name": "add", "arguments": map[string]any{"a": 40, "b": 2}},
	},
}, handlers, nil)
if err != nil {
	panic(err)
}
result := response.Response.(map[string]any)["result"].(map[string]any)
fmt.Println(result["content"].([]any)[0].(map[string]any)["text"])
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Collections.Generic;
using System.Text.Json;
using Ish.Harness;

using var server = McpServer.Create(client, new McpServerCreateRequest { ServerName = "example-mcp", ServerVersion = "1.0.0" });
var registered = server.Register(new McpServerRegisterRequest
{
    Kind = "tool",
    Descriptor = JsonSerializer.SerializeToElement(new
    {
        name = "add",
        description = "Add two integers",
        inputSchema = new
        {
            type = "object",
            properties = new { a = new { type = "integer" }, b = new { type = "integer" } },
            required = new[] { "a", "b" },
        },
    }),
    HasHandler = true,
});
var handlers = new Dictionary<string, ToolHandler>
{
    [registered.Handler!] = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement(arguments.GetProperty("a").GetInt64() + arguments.GetProperty("b").GetInt64())),
};

var response = server.Handle(new McpServerHandleRequest
{
    Request = JsonSerializer.SerializeToElement(new
    {
        jsonrpc = "2.0",
        id = 1,
        method = "tools/call",
        @params = new { name = "add", arguments = new { a = 40, b = 2 } },
    }),
}, handlers).Response!.Value;
Console.WriteLine(response.GetProperty("result").GetProperty("content")[0].GetProperty("text").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.McpServer;
import io.github.ishharness.McpServerCreateRequest;
import io.github.ishharness.McpServerHandleRequest;
import io.github.ishharness.McpServerRegisterRequest;
import io.github.ishharness.ToolHandler;
import java.util.List;
import java.util.Map;

var mapper = new ObjectMapper();
try (var server = McpServer.create(client, new McpServerCreateRequest().withServerName("example-mcp").withServerVersion("1.0.0"))) {
  var registered = server.register(new McpServerRegisterRequest()
      .withKind("tool")
      .withHasHandler(true)
      .withDescriptor(mapper.valueToTree(Map.of(
          "name", "add",
          "description", "Add two integers",
          "inputSchema", Map.of(
              "type", "object",
              "properties", Map.of("a", Map.of("type", "integer"), "b", Map.of("type", "integer")),
              "required", List.of("a", "b"))))));
  var handlers = Map.of(registered.getHandler(), ToolHandler.blocking((name, arguments, cancel) ->
      mapper.valueToTree(arguments.path("a").asLong() + arguments.path("b").asLong())));

  var request = Map.of("jsonrpc", "2.0", "id", 1, "method", "tools/call",
      "params", Map.of("name", "add", "arguments", Map.of("a", 40, "b", 2)));
  var response = server.handle(new McpServerHandleRequest().withRequest(mapper.valueToTree(request)), handlers, null).getResponse();
  System.out.println(response.get("result").get("content").get(0).get("text").asText());
}
```

</TabItem>
</Tabs>
