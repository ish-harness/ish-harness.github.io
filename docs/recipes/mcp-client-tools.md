---
title: MCP Client & External Tools
description: "End-to-end recipe: connect to an external MCP server over stdio, discover its tools dynamically, and wire them into an Agent across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 3: MCP Client & External Tools

> **Step 3 of 10** — Connect external enterprise APIs and tool servers over MCP. Previous: [Step 2: Workspace Sandbox & File Tools](./mcp-sandbox).

Connect to any **Model Context Protocol (MCP)** server over `stdio` or HTTP, discover its tool schemas dynamically (the MCP `tools/list` request), and attach them to an agent run.

```mermaid
flowchart LR
    Agent["Agent (ish-core)"] -->|"Discover & Call Tools"| Bridge["McpTransportClient (Rust)"]
    Bridge -->|"JSON-RPC over stdio / HTTP"| Server["External MCP Server"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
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
            max_turns=4,
        )
        try:
            result = await agent.run("Add 40 and 2 using the MCP tool.")
            print(result.content)
        finally:
            agent.close()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import {
  Agent,
  IshClient,
  McpTransportClient,
  type JsonObject,
  type ToolDefinition,
} from "ish-harness";

async function main(): Promise<void> {
  const client = new IshClient();
  const mcp = McpTransportClient.stdio(client, ["python3", "mcp_server.py"]);
  const agent = new Agent();

  try {
    const bridgedTools: ToolDefinition[] = mcp.listTools().map((tool) => ({
      name: String(tool.name),
      description: String(tool.description ?? ""),
      parameters: (tool.inputSchema ?? { type: "object" }) as JsonObject,
      execute: async (args) => mcp.callTool(String(tool.name), args as JsonObject),
    }));

    const result = await agent.run("Add 40 and 2 using the MCP tool.", {
      name: "mcp_user",
      model: { provider: "openai_chat", name: "gpt-4o-mini" },
      instructions: "Use connected MCP tools when needed.",
      tools: bridgedTools,
      max_turns: 4,
    });
    console.log(result.content);
  } finally {
    agent.close();
    mcp.close();
    client.close();
  }
}

main().catch(console.error);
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
	"log"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	mcp, _, err := client.McpTransportStartStdioHandle(ish.McpTransportStartStdioRequest{
		Command: []string{"python3", "mcp_server.py"},
		Timeout: new(30.0),
	})
	if err != nil {
		log.Fatal(err)
	}
	defer mcp.Close()

	listed, err := mcp.Call(ish.McpTransportCallRequest{Action: ish.McpTransportCallRequestActionListTools})
	if err != nil {
		log.Fatal(err)
	}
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
				if err != nil {
					return nil, err
				}
				return res.Extra["text"], nil
			},
		})
	}

	res, err := ish.NewAgent(client).Run(context.Background(), ish.AgentRequest{
		Request: ish.AgentRunRequest{
			AgentName:    new("mcp_user"),
			Model:        &ish.AgentRunRequestModel{Provider: new(ish.AgentRunRequestModelProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Use connected MCP tools when needed."),
			UserPrompt:   new("Add 40 and 2 using the MCP tool."),
			MaxTurns:     new(int64(4)),
		},
		Tools: agentTools,
	})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(res.Content)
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
            var called = mcp.Call(new McpTransportCallRequest
            {
                Action = McpTransportCallRequestAction.CallTool,
                Params = new Dictionary<string, object?> { ["name"] = toolName, ["arguments"] = args },
            });
            return ValueTask.FromResult(called.Extra?["text"]);
        },
    });
}

var result = await client.RunAsync(new AgentRunRequest
{
    AgentName = "mcp_user",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Use connected MCP tools when needed.",
    UserPrompt = "Add 40 and 2 using the MCP tool.",
    Tools = agentTools,
    MaxTurns = 4,
});
Console.WriteLine(result.GetProperty("content").GetString());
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

public class McpClientToolsRecipe {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var client = IshClient.load();
         var mcp = client.ops().mcpTransportStartStdioHandle(McpTransportStartStdioRequest.builder()
             .command(List.of("python3", "mcp_server.py"))
             .timeout(30.0)
             .build());
         var request = new IshClient.AgentRequest(
                 "gpt-4o-mini",
                 "Use connected MCP tools when needed.",
                 "Add 40 and 2 using the MCP tool.")
             .provider("openai_chat")
             .maxTurns(4)) {
      var listed = mcp.call(McpTransportCallRequest.builder()
          .action(McpTransportCallRequestAction.LIST_TOOLS).build());

      for (JsonNode entry : mapper.<JsonNode>valueToTree(listed.extra().get("tools"))) {
        String name = entry.path("name").asText();
        String desc = entry.path("description").asText(name);
        JsonNode schema = entry.path("inputSchema");
        request.tool(name, desc, schema, (IshClient.ToolHandler) arguments -> mcp.call(
                McpTransportCallRequest.builder()
                    .action(McpTransportCallRequestAction.CALL_TOOL)
                    .params(Map.of("name", name, "arguments", arguments))
                    .build())
            .extra().get("text"));
      }

      JsonNode result = client.runAgent(request);
      System.out.println(result.path("content").asText());
    }
  }
}
```

</TabItem>
</Tabs>

---

## Related Docs

- [MCP Integration](../integrations/protocols/mcp)
- [Protocols Overview](../integrations/protocols)
- [MCP & Sandbox Tools](./mcp-sandbox)
- **Next step:** [Step 4: Guardrails & Policy Enforcement →](./guardrails-and-policy)
