---
id: mcp
title: Model Context Protocol (MCP)
description: "Connect agents to external tools, resources, and prompts through the Model Context Protocol."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Model Context Protocol (MCP)

MCP is a standard way to connect agents to external tools, resources, and prompts over `stdio` or streamable HTTP. Rust keeps JSON-RPC framing, protocol version negotiation, tool normalization, and structured schema validation. Every SDK adds language-native transport clients and server adapters.

## Load MCP tools into an agent

Connect to a local stdio or remote HTTP MCP server, discover its tool catalog, and wire those tools into an agent run. The examples start `mcp_server.py` from the [server section](#serve-tools-resources-and-prompts) below.

A stdio server starts with a cleared environment that keeps only `PATH`, temporary-directory, locale, `TERM`, and .NET runtime variables. Pass the variables your server needs, such as an API key, through `env`: the `env` argument of the Python `McpClient` and `McpToolSet`, the `env` option of the TypeScript constructors, the Rust `start_stdio` argument, or the `Env` field of the Go, C#, and Java start request.

Every SDK has an `McpClient` over a stdio (`command`) or HTTP (`url`) transport. It has `list_tools`, `call_tool`, `list_resources`, `read_resource`, `list_prompts`, `get_prompt`, `request`, and `notify` methods (`listTools`, `callTool`, and so on in TypeScript, Go, C#, and Java), and `agent_tools()` returns the server's tools as agent tool descriptors that Rust calls itself, with no host callback. Keep the client open for the whole run. Python also has `McpToolSet`, which starts the transport and lists the same tools through `tools()`.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, McpToolSet

async def main() -> None:
    with McpToolSet(command=["python3", "mcp_server.py"]) as tool_set:
        agent = Agent(
            name="mcp_user",
            model="gpt-4o-mini",
            instructions="Use connected MCP tools when needed.",
            tools=tool_set.tools(),  # Rust calls the MCP server itself
        )
        result = await agent.run_async("Add 40 and 2 using the MCP tool.")
        print(result.content)

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, McpClient } from "ish-harness";

const client = new IshClient();
const mcp = new McpClient(client, { command: ["python3", "mcp_server.py"] });

try {
  const result = await new Agent().runAsync("Add 40 and 2 using the MCP tool.", {
    name: "mcp_user",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Use connected MCP tools when needed.",
    tools: mcp.agentTools(), // Rust calls the MCP server itself
    max_turns: 4,
  });
  console.log(result.content);
} finally {
  mcp.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::caps::mcp::transports::NativeMcpClient;
use serde_json::json;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mcp = NativeMcpClient::start_stdio(
        vec!["python3".into(), "mcp_server.py".into()],
        None,
        None,
        30.0,
    )
    .await?;

    let tools = mcp.list_tools().await?;
    println!("Discovered {} MCP tool(s)", tools.len());

    let output = mcp.call_tool("add", &json!({ "a": 40, "b": 2 })).await?;
    println!("Tool output: {output}");
    mcp.close().await;
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil { panic(err) }
	defer client.Close()

	mcp, err := ish.NewMcpClient(client, ish.McpTransportStartRequest{
		Command: []string{"python3", "mcp_server.py"},
		Timeout: new(30.0),
	})
	if err != nil { panic(err) }
	defer mcp.Close()

	// The server's tools as agent tool descriptors: Rust calls the MCP server itself.
	descriptors, err := mcp.AgentTools()
	if err != nil { panic(err) }
	raw, _ := json.Marshal(descriptors)
	var tools []ish.AgentRunRequestToolsItem
	if err := json.Unmarshal(raw, &tools); err != nil { panic(err) }

	res, err := client.Run(context.Background(), ish.AgentRequest{Request: ish.AgentRunRequest{
		Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new("Use connected MCP tools when needed."),
		UserPrompt:   new("Add 40 and 2 using the MCP tool."),
		Tools:        tools,
		MaxTurns:     new(int64(4)),
	}})
	if err != nil { panic(err) }
	fmt.Println(res.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var client = new IshClient();
using var mcp = new McpClient(client, new McpTransportStartRequest
{
    Command = ["python3", "mcp_server.py"],
    Timeout = 30,
});

var run = client.Run(new AgentRunRequest
{
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Use connected MCP tools when needed.",
    UserPrompt = "Add 40 and 2 using the MCP tool.",
    Tools = AgentTool.FromDescriptors(mcp.AgentTools()), // Rust calls the MCP server itself
    MaxTurns = 4,
});
Console.WriteLine(run.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;
import io.github.ishharness.McpClient;
import io.github.ishharness.McpTransportStartRequest;
import java.util.List;

public class McpClientExample {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var ish = IshClient.load();
        var mcp =
            new McpClient(
                ish.ops(),
                McpTransportStartRequest.builder()
                    .command(List.of("python3", "mcp_server.py"))
                    .timeout(30.0)
                    .build());
        var request =
            new IshClient.AgentRequest(
                    "gpt-4o-mini",
                    "Use connected MCP tools when needed.",
                    "Add 40 and 2 using the MCP tool.")
                .provider("openai_chat")
                .maxTurns(4)) {
      // The server's tools as agent tool descriptors: Rust calls the MCP server itself.
      for (var tool : mcp.agentTools()) {
        request.operationTool((JsonNode) mapper.valueToTree(tool));
      }
      JsonNode result = ish.run(request);
      System.out.println(result.path("content").asText());
    }
  }
}
```

</TabItem>
</Tabs>



## Read resources and retrieve prompts

Inspect and fetch server-hosted resources and reusable prompt templates over stdio or remote HTTP transports:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import McpClient

with McpClient(
    url="https://mcp.example.com/mcp",
    headers={"Authorization": "Bearer token"},
) as client:
    resources = client.list_resources()
    doc = client.read_resource(resources[0]["uri"])
    prompts = client.list_prompts()
    rendered = client.get_prompt(prompts[0]["name"], arguments={"topic": "sandboxes"})
    print(doc, rendered)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, McpClient } from "ish-harness";

const client = new IshClient();
const mcp = new McpClient(client, {
  url: "https://mcp.example.com/mcp",
  headers: { Authorization: "Bearer token" },
});

try {
  const resources = mcp.listResources();
  const doc = mcp.readResource({ uri: String(resources[0].uri) });
  const prompts = mcp.listPrompts();
  const rendered = mcp.getPrompt({ name: String(prompts[0].name), arguments: { topic: "sandboxes" } });
  console.log(doc, rendered);
} finally {
  mcp.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::collections::HashMap;
use ish_harness::caps::mcp::transports::NativeMcpClient;
use serde_json::json;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut headers = HashMap::new();
    headers.insert("Authorization".to_string(), "Bearer token".to_string());

    let mcp = NativeMcpClient::start_http(
        "https://mcp.example.com/mcp".to_string(),
        Some(headers),
        30.0,
    )
    .await?;

    let resources = mcp.list_resources().await?;
    if let Some(uri) = resources.first().and_then(|r| r.get("uri")).and_then(|u| u.as_str()) {
        let doc = mcp.read_resource(uri).await?;
        println!("Resource: {doc}");
    }

    let prompts = mcp.list_prompts().await?;
    if let Some(name) = prompts.first().and_then(|p| p.get("name")).and_then(|n| n.as_str()) {
        let rendered = mcp.get_prompt(name, Some(&json!({ "topic": "sandboxes" }))).await?;
        println!("Prompt: {rendered}");
    }
    mcp.close().await;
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
	client, err := ish.Open("")
	if err != nil { panic(err) }
	defer client.Close()

	mcp, err := ish.NewMcpClient(client, ish.McpTransportStartRequest{
		Url:     new("https://mcp.example.com/mcp"),
		Headers: map[string]string{"Authorization": "Bearer token"},
		Timeout: new(30.0),
	})
	if err != nil { panic(err) }
	defer mcp.Close()

	resources, err := mcp.ListResources()
	if err != nil { panic(err) }
	doc, err := mcp.ReadResource(ish.McpTransportReadResourceRequest{Uri: resources[0]["uri"].(string)})
	if err != nil { panic(err) }

	prompts, err := mcp.ListPrompts()
	if err != nil { panic(err) }
	rendered, err := mcp.GetPrompt(ish.McpTransportGetPromptRequest{
		Name:      prompts[0]["name"].(string),
		Arguments: map[string]string{"topic": "sandboxes"},
	})
	if err != nil { panic(err) }
	fmt.Println(doc, rendered)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Collections.Generic;
using Ish.Harness;

using var client = new IshClient();
using var mcp = new McpClient(client, new McpTransportStartRequest
{
    Url = "https://mcp.example.com/mcp",
    Headers = new Dictionary<string, string> { ["Authorization"] = "Bearer token" },
    Timeout = 30,
});

var resources = mcp.ListResources();
var doc = mcp.ReadResource(new McpTransportReadResourceRequest { Uri = (string)resources[0]["uri"]! });

var prompts = mcp.ListPrompts();
var rendered = mcp.GetPrompt(new McpTransportGetPromptRequest
{
    Name = (string)prompts[0]["name"]!,
    Arguments = new Dictionary<string, string> { ["topic"] = "sandboxes" },
});
Console.WriteLine($"{doc}\n{rendered}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.McpClient;
import io.github.ishharness.McpTransportGetPromptRequest;
import io.github.ishharness.McpTransportReadResourceRequest;
import io.github.ishharness.McpTransportStartRequest;
import java.util.Map;

public class McpResourcesAndPromptsExample {
  public static void main(String[] args) {
    try (var ish = IshClient.load();
        var mcp =
            new McpClient(
                ish.ops(),
                McpTransportStartRequest.builder()
                    .url("https://mcp.example.com/mcp")
                    .headers(Map.of("Authorization", "Bearer token"))
                    .timeout(30.0)
                    .build())) {
      var resources = mcp.listResources();
      var doc =
          mcp.readResource(
              McpTransportReadResourceRequest.builder().uri((String) resources.get(0).get("uri")).build());

      var prompts = mcp.listPrompts();
      var rendered =
          mcp.getPrompt(
              McpTransportGetPromptRequest.builder()
                  .name((String) prompts.get(0).get("name"))
                  .arguments(Map.of("topic", "sandboxes"))
                  .build());
      System.out.println(doc + "\n" + rendered);
    }
  }
}
```

</TabItem>
</Tabs>

## Serve tools, resources, and prompts

Expose custom tools, read-only resources, and prompt definitions over stdio, or embed request handling in your own server. Rust dispatches each JSON-RPC request and builds the response; your handlers only return results.

| SDK | Serve over stdio | Handle one request |
| --- | --- | --- |
| Python | `serve_stdio()` or `await serve_stdio_async()` | `handle_request(request)` or `await handle_request_async(request)` |
| TypeScript | `serveStdio()` or `await serveStdioAsync()` | `handleRequest(request)` or `await handleRequestAsync(request)` |
| Go | `ServeStdio(ctx, in, out)` | `HandleRequest(ctx, request)` |
| C# | `ServeStdio()` / `ServeStdioAsync(...)` | `HandleRequest(request)` |
| Java | `serveStdio(in, out)` | `handleRequest(request)` |

Every SDK registers each tool, resource, template, and prompt with a descriptor map and a handler (`add_tool`, `addTool`, `AddTool`, and so on). A tool, template, or prompt handler receives the call's arguments object; a resource handler receives `{"uri"}`. Go decodes JSON numbers in those arguments as `json.Number`; convert them with `Int64()` or `Float64()`.

The Rust example calls the dispatch functions directly.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import McpServer

server = McpServer("example-mcp", "1.0.0")

# A tool, template, or prompt handler receives the call's arguments; a resource handler receives {"uri"}.
server.add_tool(
    {
        "name": "add",
        "description": "Add two integers",
        "inputSchema": {
            "type": "object",
            "properties": {"a": {"type": "integer"}, "b": {"type": "integer"}},
            "required": ["a", "b"],
        },
    },
    lambda arguments: arguments["a"] + arguments["b"],
)

server.add_resource(
    {"uri": "docs://guide", "name": "guide", "mimeType": "text/plain"},
    lambda action: "Use MCP tools and resources safely.",
)

server.add_prompt(
    {
        "name": "review",
        "description": "Review a topic",
        "arguments": [{"name": "topic", "required": True}],
    },
    lambda arguments: {
        "messages": [{"role": "user", "content": {"type": "text", "text": f"Review {arguments['topic']}"}}]
    },
)

if __name__ == "__main__":
    server.serve_stdio()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, McpServer } from "ish-harness";

const client = new IshClient();
const server = new McpServer(client, "example-mcp", "1.0.0");

// A tool, template, or prompt handler receives the call's arguments; a resource handler receives { uri }.
server.addTool(
  {
    name: "add",
    description: "Add two integers",
    inputSchema: {
      type: "object",
      properties: { a: { type: "integer" }, b: { type: "integer" } },
      required: ["a", "b"],
    },
  },
  (args: any) => Number(args.a) + Number(args.b),
);

server.addResource({ uri: "docs://guide", name: "guide", mimeType: "text/plain" }, (action: any) => ({
  contents: [{ uri: action.uri, text: "Use MCP tools and resources safely." }],
}));

server.addPrompt(
  {
    name: "review",
    description: "Review a topic",
    arguments: [{ name: "topic", required: true }],
  },
  (args: any) => ({
    messages: [{ role: "user", content: { type: "text", text: `Review ${args.topic}` } }],
  }),
);

server.serveStdio(); // reads JSON-RPC from stdin and writes responses to stdout
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::mcp::{complete_tool_call, server_dispatch};
use serde_json::json;

fn main() {
    let tools = vec![json!({
        "name": "add",
        "description": "Add two integers",
        "inputSchema": {
            "type": "object",
            "properties": { "a": { "type": "integer" }, "b": { "type": "integer" } },
            "required": ["a", "b"]
        }
    })];
    let resources = vec![json!({ "uri": "docs://guide", "name": "guide", "mimeType": "text/plain" })];
    let prompts = vec![json!({ "name": "review", "description": "Review a topic" })];

    let list_req = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/list" });
    let list_resp = server_dispatch(&list_req, "example-mcp", "1.0.0", &tools, &resources, &prompts, None);
    println!("tools/list response: {list_resp}");

    let call_resp = complete_tool_call(json!(2), "42", false, true, "example-mcp", "1.0.0");
    println!("tools/call result: {call_resp}");
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil { panic(err) }
	defer client.Close()

	mcp := ish.NewMcpServer(client, "example-mcp", "1.0.0")

	// A tool, template, or prompt handler receives the call's arguments;
	// a resource handler receives {"uri"}. JSON numbers arrive as json.Number.
	err = mcp.AddTool(map[string]any{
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
	}, func(ctx context.Context, args map[string]any) (any, error) {
		a, err := args["a"].(json.Number).Int64()
		if err != nil { return nil, err }
		b, err := args["b"].(json.Number).Int64()
		if err != nil { return nil, err }
		return a + b, nil
	})
	if err != nil { panic(err) }

	err = mcp.AddResource(map[string]any{"uri": "docs://guide", "name": "guide", "mimeType": "text/plain"},
		func(ctx context.Context, action map[string]any) (any, error) {
			return map[string]any{"contents": []map[string]any{{"uri": "docs://guide", "text": "Use MCP safely."}}}, nil
		})
	if err != nil { panic(err) }

	err = mcp.AddPrompt(map[string]any{
		"name":        "review",
		"description": "Review a topic",
		"arguments":   []map[string]any{{"name": "topic", "required": true}},
	}, func(ctx context.Context, args map[string]any) (any, error) {
		return map[string]any{"messages": []map[string]any{
			{"role": "user", "content": map[string]any{"type": "text", "text": fmt.Sprintf("Review %v", args["topic"])}},
		}}, nil
	})
	if err != nil { panic(err) }

	resp, err := mcp.HandleRequest(context.Background(), map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  "tools/call",
		"params":  map[string]any{"name": "add", "arguments": map[string]any{"a": 40, "b": 2}},
	})
	if err != nil { panic(err) }
	fmt.Println(resp)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Collections.Generic;
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
var server = new McpServer(client, "example-mcp", "1.0.0");

// A tool or prompt handler receives the call's arguments; a resource handler receives {"uri"}.
server.AddTool(
    new Dictionary<string, object?>
    {
        ["name"] = "add",
        ["description"] = "Add two integers",
        ["inputSchema"] = JsonDocument.Parse(
            """{"type":"object","properties":{"a":{"type":"integer"},"b":{"type":"integer"}},"required":["a","b"]}""").RootElement,
    },
    (args, _) => args.GetProperty("a").GetInt32() + args.GetProperty("b").GetInt32());

server.AddResource(
    new Dictionary<string, object?> { ["uri"] = "docs://guide", ["name"] = "guide", ["mimeType"] = "text/plain" },
    (action, _) => new { contents = new[] { new { uri = "docs://guide", text = "Use MCP safely." } } });

server.AddPrompt(
    new Dictionary<string, object?>
    {
        ["name"] = "review",
        ["description"] = "Review a topic",
        ["arguments"] = new[] { new { name = "topic", required = true } },
    },
    (args, _) => new
    {
        messages = new[]
        {
            new
            {
                role = "user",
                content = new { type = "text", text = $"Review {args.GetProperty("topic").GetString()}" },
            },
        },
    });

server.ServeStdio(); // reads JSON-RPC from stdin and writes responses to stdout
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.McpServer;
import java.util.List;
import java.util.Map;

public class McpServerExample {
  public static void main(String[] args) throws Exception {
    try (var ish = IshClient.load()) {
      var server = new McpServer(ish.ops(), "example-mcp", "1.0.0");

      // A tool or prompt handler receives the call's arguments; a resource handler receives {"uri"}.
      server.addTool(
          Map.of(
              "name", "add",
              "description", "Add two integers",
              "inputSchema",
                  Map.of(
                      "type", "object",
                      "properties", Map.of("a", Map.of("type", "integer"), "b", Map.of("type", "integer")),
                      "required", List.of("a", "b"))),
          arguments -> ((Number) arguments.get("a")).longValue() + ((Number) arguments.get("b")).longValue());

      server.addResource(
          Map.of("uri", "docs://guide", "name", "guide", "mimeType", "text/plain"),
          action -> Map.of("contents", List.of(Map.of("uri", "docs://guide", "text", "Use MCP safely."))));

      server.addPrompt(
          Map.of(
              "name", "review",
              "description", "Review a topic",
              "arguments", List.of(Map.of("name", "topic", "required", true))),
          arguments ->
              Map.of(
                  "messages",
                  List.of(
                      Map.of(
                          "role", "user",
                          "content", Map.of("type", "text", "text", "Review " + arguments.get("topic"))))));

      server.serveStdio(System.in, System.out); // JSON-RPC over stdin/stdout
    }
  }
}
```

</TabItem>
</Tabs>
