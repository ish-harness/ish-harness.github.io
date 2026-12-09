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

A stdio server starts with a cleared environment that keeps only `PATH`, temporary-directory, locale, `TERM`, and .NET runtime variables. Pass the variables your server needs, such as an API key, through `env`: the Python `MCPClient` argument, the TypeScript `McpTransportClient.stdio` option, the Rust `start_stdio` argument, or the Go, C#, and Java stdio start request.

In Python and TypeScript, the transport client has `list_tools`/`listTools` and `call_tool`/`callTool` helpers. In Go, C#, and Java, the transport is a handle whose `Call` method takes an action (`list_tools`, `call_tool`, `list_resources`, `read_resource`, `list_prompts`, `get_prompt`, or `request`) and returns Rust's result fields, such as `tools` or `text`.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, OpenAICompatibleModel
from ish.integrations.protocols import load_mcp_tools

async def main() -> None:
    async with await load_mcp_tools(command=["python3", "mcp_server.py"]) as tools:
        agent = Agent(
            name="mcp_user",
            model=OpenAICompatibleModel(model="gpt-4o-mini"),
            instructions="Use connected MCP tools when needed.",
            tools=list(tools),
        )
        result = await agent.run("Add 40 and 2 using the MCP tool.")
        print(result.content)

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, McpTransportClient, type JsonObject } from "ish-harness";

const client = new IshClient();
const mcp = McpTransportClient.stdio(client, ["python3", "mcp_server.py"]);

try {
  const bridgedTools = mcp.listTools().map((tool) => ({
    name: String(tool.name),
    description: String(tool.description ?? ""),
    parameters: (tool.inputSchema ?? { type: "object" }) as JsonObject,
    execute: (args: unknown) => mcp.callTool(String(tool.name), args as JsonObject),
  }));

  const result = await new Agent().run("Add 40 and 2 using the MCP tool.", {
    name: "mcp_user",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Use connected MCP tools when needed.",
    tools: bridgedTools,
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
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil { panic(err) }
	defer client.Close()

	mcp, _, err := client.McpTransportStartStdioHandle(ish.McpTransportStartStdioRequest{
		Command: []string{"python3", "mcp_server.py"},
		Timeout: new(30.0),
	})
	if err != nil { panic(err) }
	defer mcp.Close()

	listed, err := mcp.Call(ish.McpTransportCallRequest{Action: ish.McpTransportCallRequestActionListTools})
	if err != nil { panic(err) }
	catalog, _ := listed.Extra["tools"].([]any)

	var agentTools []ish.AgentTool
	for _, entry := range catalog {
		item, _ := entry.(map[string]any)
		name, _ := item["name"].(string)
		desc, _ := item["description"].(string)
		schema, _ := item["inputSchema"].(map[string]any)
		agentTools = append(agentTools, ish.AgentTool{
			Descriptor: ish.AgentRunRequestToolsItem{Name: name, Description: &desc, Parameters: schema},
			Execute: func(ctx context.Context, args map[string]any) (any, error) {
				res, err := mcp.Call(ish.McpTransportCallRequest{
					Action: ish.McpTransportCallRequestActionCallTool,
					Params: map[string]any{"name": name, "arguments": args},
				})
				if err != nil { return nil, err }
				return res.Extra["text"], nil
			},
		})
	}

	res, err := ish.NewAgent(client).Run(context.Background(), ish.AgentRequest{
		Request: ish.AgentRunRequest{
			Model:        &ish.AgentRunRequestModel{Provider: new(ish.AgentRunRequestModelProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Use connected MCP tools when needed."),
			UserPrompt:   new("Add 40 and 2 using the MCP tool."),
			MaxTurns:     new(int64(4)),
		},
		Tools: agentTools,
	})
	if err != nil { panic(err) }
	fmt.Println(res.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Ish.Harness;

using var client = new IshClient();
using var mcp = client.McpTransportStartStdioHandle(new McpTransportStartStdioRequest
{
    Command = ["python3", "mcp_server.py"],
    Timeout = 30,
});

var listed = mcp.Call(new McpTransportCallRequest { Action = McpTransportCallRequestAction.ListTools });
var catalog = JsonSerializer.SerializeToElement(listed.Extra!["tools"]);
var agentTools = new List<AgentTool>();
foreach (var entry in catalog.EnumerateArray())
{
    var toolName = entry.GetProperty("name").GetString()!;
    agentTools.Add(new AgentTool
    {
        Name = toolName,
        Description = entry.TryGetProperty("description", out var d) ? d.GetString() : toolName,
        Parameters = entry.GetProperty("inputSchema").Clone(),
        Execute = (args, _) =>
        {
            var result = mcp.Call(new McpTransportCallRequest
            {
                Action = McpTransportCallRequestAction.CallTool,
                Params = new Dictionary<string, object?> { ["name"] = toolName, ["arguments"] = args },
            });
            return ValueTask.FromResult(result.Extra?["text"]);
        },
    });
}

var run = client.Run(new AgentRunRequest
{
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Use connected MCP tools when needed.",
    UserPrompt = "Add 40 and 2 using the MCP tool.",
    Tools = agentTools,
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
import io.github.ishharness.McpTransportCallRequest;
import io.github.ishharness.McpTransportCallRequestAction;
import io.github.ishharness.McpTransportStartStdioRequest;
import java.util.List;
import java.util.Map;

public class McpClientExample {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var ish = IshClient.load();
        var mcp =
            ish.ops()
                .mcpTransportStartStdioHandle(
                    McpTransportStartStdioRequest.builder()
                        .command(List.of("python3", "mcp_server.py"))
                        .timeout(30.0)
                        .build())) {
      var request =
          new IshClient.AgentRequest(
                  "gpt-4o-mini",
                  "Use connected MCP tools when needed.",
                  "Add 40 and 2 using the MCP tool.")
              .provider("openai_chat")
              .maxTurns(4);

      var listed =
          mcp.call(McpTransportCallRequest.builder().action(McpTransportCallRequestAction.LIST_TOOLS).build());
      for (JsonNode entry : mapper.valueToTree(listed.extra().get("tools"))) {
        String name = entry.path("name").asText();
        String desc = entry.path("description").asText(name);
        JsonNode schema = entry.path("inputSchema");
        request.tool(
            name,
            desc,
            schema,
            (IshClient.ToolHandler)
                arguments ->
                    mcp.call(
                            McpTransportCallRequest.builder()
                                .action(McpTransportCallRequestAction.CALL_TOOL)
                                .params(Map.of("name", name, "arguments", arguments))
                                .build())
                        .extra()
                        .get("text"));
      }

      JsonNode result = ish.runAgent(request);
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
import asyncio
from ish.integrations.protocols import RemoteMCPClient

async def main() -> None:
    async with RemoteMCPClient(
        url="https://mcp.example.com/mcp",
        headers={"Authorization": "Bearer token"},
    ) as client:
        resources = await client.list_resources()
        doc = await client.read_resource(resources[0]["uri"])
        prompts = await client.list_prompts()
        rendered = await client.get_prompt(prompts[0]["name"], {"topic": "sandboxes"})
        print(doc, rendered)

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, McpTransportClient } from "ish-harness";

const client = new IshClient();
const mcp = McpTransportClient.http(client, "https://mcp.example.com/mcp", {
  headers: { Authorization: "Bearer token" },
});

try {
  const resources = mcp.listResources();
  const doc = mcp.readResource(String(resources[0].uri));
  const prompts = mcp.listPrompts();
  const rendered = mcp.getPrompt(String(prompts[0].name), { topic: "sandboxes" });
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

	mcp, _, err := client.McpTransportStartHttpHandle(ish.McpTransportStartHttpRequest{
		Url:     "https://mcp.example.com/mcp",
		Headers: map[string]string{"Authorization": "Bearer token"},
		Timeout: new(30.0),
	})
	if err != nil { panic(err) }
	defer mcp.Close()

	resources, err := mcp.Call(ish.McpTransportCallRequest{Action: ish.McpTransportCallRequestActionListResources})
	if err != nil { panic(err) }
	first := resources.Extra["resources"].([]any)[0].(map[string]any)
	doc, err := mcp.Call(ish.McpTransportCallRequest{
		Action: ish.McpTransportCallRequestActionReadResource,
		Params: map[string]any{"uri": first["uri"]},
	})
	if err != nil { panic(err) }

	prompts, err := mcp.Call(ish.McpTransportCallRequest{Action: ish.McpTransportCallRequestActionListPrompts})
	if err != nil { panic(err) }
	prompt := prompts.Extra["prompts"].([]any)[0].(map[string]any)
	rendered, err := mcp.Call(ish.McpTransportCallRequest{
		Action: ish.McpTransportCallRequestActionGetPrompt,
		Params: map[string]any{"name": prompt["name"], "arguments": map[string]any{"topic": "sandboxes"}},
	})
	if err != nil { panic(err) }
	fmt.Println(doc.Extra["resource"], rendered.Extra["prompt"])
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
using var mcp = client.McpTransportStartHttpHandle(new McpTransportStartHttpRequest
{
    Url = "https://mcp.example.com/mcp",
    Headers = new Dictionary<string, string> { ["Authorization"] = "Bearer token" },
    Timeout = 30,
});

var resources = JsonSerializer.SerializeToElement(
    mcp.Call(new McpTransportCallRequest { Action = McpTransportCallRequestAction.ListResources }).Extra!["resources"]);
var doc = mcp.Call(new McpTransportCallRequest
{
    Action = McpTransportCallRequestAction.ReadResource,
    Params = new Dictionary<string, object?> { ["uri"] = resources[0].GetProperty("uri").GetString() },
});

var prompts = JsonSerializer.SerializeToElement(
    mcp.Call(new McpTransportCallRequest { Action = McpTransportCallRequestAction.ListPrompts }).Extra!["prompts"]);
var rendered = mcp.Call(new McpTransportCallRequest
{
    Action = McpTransportCallRequestAction.GetPrompt,
    Params = new Dictionary<string, object?>
    {
        ["name"] = prompts[0].GetProperty("name").GetString(),
        ["arguments"] = new Dictionary<string, string> { ["topic"] = "sandboxes" },
    },
});
Console.WriteLine($"{doc.Extra?["resource"]}\n{rendered.Extra?["prompt"]}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;
import io.github.ishharness.McpTransportCallRequest;
import io.github.ishharness.McpTransportCallRequestAction;
import io.github.ishharness.McpTransportStartHttpRequest;
import java.util.Map;

public class McpResourcesAndPromptsExample {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var ish = IshClient.load();
        var mcp =
            ish.ops()
                .mcpTransportStartHttpHandle(
                    McpTransportStartHttpRequest.builder()
                        .url("https://mcp.example.com/mcp")
                        .headers(Map.of("Authorization", "Bearer token"))
                        .timeout(30.0)
                        .build())) {
      JsonNode resources =
          mapper.valueToTree(
              mcp.call(
                      McpTransportCallRequest.builder()
                          .action(McpTransportCallRequestAction.LIST_RESOURCES)
                          .build())
                  .extra()
                  .get("resources"));
      var doc =
          mcp.call(
              McpTransportCallRequest.builder()
                  .action(McpTransportCallRequestAction.READ_RESOURCE)
                  .params(Map.of("uri", resources.get(0).path("uri").asText()))
                  .build());

      JsonNode prompts =
          mapper.valueToTree(
              mcp.call(
                      McpTransportCallRequest.builder()
                          .action(McpTransportCallRequestAction.LIST_PROMPTS)
                          .build())
                  .extra()
                  .get("prompts"));
      var rendered =
          mcp.call(
              McpTransportCallRequest.builder()
                  .action(McpTransportCallRequestAction.GET_PROMPT)
                  .params(
                      Map.of(
                          "name", prompts.get(0).path("name").asText(),
                          "arguments", Map.of("topic", "sandboxes")))
                  .build());
      System.out.println(doc.extra().get("resource") + "\n" + rendered.extra().get("prompt"));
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
| Python | `serve_stdio()` or `await run_stdio()` | `await handle_request(request)` |
| TypeScript | `runStdio()` | `handleRequest(request)` |
| Go | `ServeStdio(ctx, in, out)` | `HandleRequest(ctx, request)` |
| C# | `ServeStdio()` / `ServeStdioAsync(...)` | `HandleRequest(request)` |
| Java | `serveStdio(in, out)` | `handleRequest(request)` |

In Go, C#, and Java, you register each tool, resource, and prompt with a descriptor map and a handler. The handler receives Rust's action, with tool and prompt arguments under `arguments`. Go decodes JSON numbers in those arguments as `json.Number`; convert them with `Int64()` or `Float64()`.

The Rust example calls the dispatch functions directly.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import tool
from ish.integrations.protocols import (
    MCPPromptDefinition,
    MCPResourceDefinition,
    MCPServer,
)

@tool
def add(a: int, b: int) -> int:
    """Add two integers."""
    return a + b

server = MCPServer(
    tools=[add],
    resources=[
        MCPResourceDefinition(
            uri="docs://guide",
            name="guide",
            description="Project guide",
            mimeType="text/plain",
            read=lambda _uri: "Use MCP tools and resources safely.",
        )
    ],
    prompts=[
        MCPPromptDefinition(
            name="review",
            description="Review a topic",
            arguments=[{"name": "topic", "required": True}],
            handler=lambda topic: {
                "messages": [{"role": "user", "content": {"type": "text", "text": f"Review {topic}"}}]
            },
        )
    ],
)

if __name__ == "__main__":
    server.serve_stdio()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, McpServer } from "ish-harness";

const client = new IshClient();
const server = new McpServer(client, {
  name: "example-mcp",
  version: "1.0.0",
  tools: [
    {
      name: "add",
      description: "Add two integers",
      inputSchema: {
        type: "object",
        properties: { a: { type: "integer" }, b: { type: "integer" } },
        required: ["a", "b"],
      },
      handler: ({ a, b }) => Number(a) + Number(b),
    },
  ],
  resources: [
    {
      uri: "docs://guide",
      name: "guide",
      read: (uri) => ({ contents: [{ uri, text: "Use MCP tools and resources safely." }] }),
    },
  ],
  prompts: [
    {
      name: "review",
      description: "Review a topic",
      arguments: [{ name: "topic", required: true }],
      handler: ({ topic }) => ({
        messages: [{ role: "user", content: { type: "text", text: `Review ${topic}` } }],
      }),
    },
  ],
});

await server.runStdio();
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

	// Tool handlers receive Rust's action map; arguments are under "arguments"
	// and JSON numbers arrive as json.Number.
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
	}, func(ctx context.Context, action map[string]any) (any, error) {
		args, _ := action["arguments"].(map[string]any)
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
	}, func(ctx context.Context, action map[string]any) (any, error) {
		args, _ := action["arguments"].(map[string]any)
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

// Handlers receive Rust's action; tool and prompt arguments are under "arguments".
server.AddTool(
    new Dictionary<string, object?>
    {
        ["name"] = "add",
        ["description"] = "Add two integers",
        ["inputSchema"] = JsonDocument.Parse(
            """{"type":"object","properties":{"a":{"type":"integer"},"b":{"type":"integer"}},"required":["a","b"]}""").RootElement,
    },
    (action, _) =>
    {
        var args = action.GetProperty("arguments");
        return args.GetProperty("a").GetInt32() + args.GetProperty("b").GetInt32();
    });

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
    (action, _) => new
    {
        messages = new[]
        {
            new
            {
                role = "user",
                content = new { type = "text", text = $"Review {action.GetProperty("arguments").GetProperty("topic").GetString()}" },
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

      // Handlers receive Rust's action; tool and prompt arguments are under "arguments".
      server.addTool(
          Map.of(
              "name", "add",
              "description", "Add two integers",
              "inputSchema",
                  Map.of(
                      "type", "object",
                      "properties", Map.of("a", Map.of("type", "integer"), "b", Map.of("type", "integer")),
                      "required", List.of("a", "b"))),
          action -> {
            var arguments = (Map<?, ?>) action.get("arguments");
            return ((Number) arguments.get("a")).longValue() + ((Number) arguments.get("b")).longValue();
          });

      server.addResource(
          Map.of("uri", "docs://guide", "name", "guide", "mimeType", "text/plain"),
          action -> Map.of("contents", List.of(Map.of("uri", "docs://guide", "text", "Use MCP safely."))));

      server.addPrompt(
          Map.of(
              "name", "review",
              "description", "Review a topic",
              "arguments", List.of(Map.of("name", "topic", "required", true))),
          action -> {
            var arguments = (Map<?, ?>) action.get("arguments");
            return Map.of(
                "messages",
                List.of(
                    Map.of(
                        "role", "user",
                        "content", Map.of("type", "text", "text", "Review " + arguments.get("topic")))));
          });

      server.serveStdio(System.in, System.out); // JSON-RPC over stdin/stdout
    }
  }
}
```

</TabItem>
</Tabs>
