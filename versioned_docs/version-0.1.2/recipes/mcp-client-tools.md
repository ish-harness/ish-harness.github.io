---
title: MCP Client & External Tools
description: "End-to-end recipe: connect to an external MCP server over stdio, discover its tools dynamically, and wire them into an Agent across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 3: MCP Client & External Tools

> **Step 3 of 10** — Connect external enterprise APIs and tool servers over MCP. Previous: [Step 2: Workspace Sandbox & File Tools](./mcp-sandbox).

Connect to any **Model Context Protocol (MCP)** server over `stdio` or HTTP, discover its tool schemas dynamically via `listTools()`, and attach them to an `Agent` run.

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
import { Agent, IshClient, McpTransportClient } from "ish-harness";

async function main(): Promise<void> {
  const client = new IshClient();
  const mcp = McpTransportClient.stdio(client, ["python3", "mcp_server.py"]);

  try {
    const discovered = await mcp.listTools();
    const bridgedTools = discovered.map((tool) => ({
      name: String(tool.name),
      description: String(tool.description ?? ""),
      parameters: (tool.inputSchema ?? { type: "object" }) as Record<string, unknown>,
      execute: (args: Record<string, unknown>) =>
        mcp.callTool(String(tool.name), args),
    }));

    const agent = new Agent({
      name: "mcp_user",
      model: { provider: "openai_chat", name: "gpt-4o-mini" },
      instructions: "Use connected MCP tools when needed.",
      tools: bridgedTools,
      max_turns: 4,
    });
    try {
      const result = await agent.run("Add 40 and 2 using the MCP tool.");
      console.log(result.content);
    } finally {
      agent.close();
    }
  } finally {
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

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	mcp, err := ish.StartMcpStdioTransport(client, []string{"python3", "mcp_server.py"}, "", nil, 30.0)
	if err != nil {
		log.Fatal(err)
	}
	defer mcp.Close()

	catalog, err := mcp.ListTools()
	if err != nil {
		log.Fatal(err)
	}

	var agentTools []ish.AgentTool
	for _, item := range catalog {
		name, _ := item["name"].(string)
		desc, _ := item["description"].(string)
		schema, _ := item["inputSchema"].(map[string]any)
		toolName := name
		agentTools = append(agentTools, ish.AgentTool{
			Name:        toolName,
			Description: desc,
			Parameters:  schema,
			Execute: func(ctx context.Context, args map[string]any) (any, error) {
				return mcp.CallTool(toolName, args)
			},
		})
	}

	agent := ish.NewAgent(client, ish.AgentRunRequest{
		Model:    &ish.AgentModel{Provider: "openai_chat", Name: "gpt-4o-mini"},
		Tools:    agentTools,
		MaxTurns: ish.IntPtr(4),
	})
	res, err := agent.Run(context.Background(), "Add 40 and 2 using the MCP tool.")
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(res["content"])
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Collections.Generic;
using Ish.Harness;

using var client = new IshClient();
using var mcp = McpTransportClient.Stdio(client, ["python3", "mcp_server.py"]);

var catalog = mcp.ListTools();
var agentTools = new List<AgentTool>();
foreach (var entry in catalog)
{
    var toolName = entry.GetProperty("name").GetString()!;
    var desc = entry.TryGetProperty("description", out var d) ? d.GetString() : null;
    agentTools.Add(new AgentTool
    {
        Name = toolName,
        Description = desc ?? toolName,
        Parameters = entry.GetProperty("inputSchema").Clone(),
        Execute = (args, _) => mcp.CallTool(toolName, args)
    });
}

var result = client.Run(new AgentRunRequest
{
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Add 40 and 2 using the MCP tool.",
    Tools = agentTools,
    MaxTurns = 4
});
Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import io.github.ishharness.IshClient;
import io.github.ishharness.McpTransportClient;
import java.nio.file.Path;
import java.util.List;

public class McpClientToolsRecipe {
  public static void main(String[] args) {
    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
         var mcp = McpTransportClient.stdio(client, List.of("python3", "mcp_server.py"))) {
      var request = new IshClient.AgentRequest(
              "gpt-4o-mini",
              "Use connected MCP tools when needed.",
              "Add 40 and 2 using the MCP tool.")
          .provider("openai_chat")
          .maxTurns(4);

      for (JsonNode entry : mcp.listTools()) {
        String name = entry.path("name").asText();
        String desc = entry.path("description").asText(name);
        JsonNode schema = entry.path("inputSchema");
        request.tool(name, desc, schema, arguments -> mcp.callTool(name, arguments));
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
