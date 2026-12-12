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
    Agent["Agent (ish-core)"] -->|"Discover & Call Tools"| Bridge["McpClient (Rust)"]
    Bridge -->|"JSON-RPC over stdio / HTTP"| Server["External MCP Server"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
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
            max_turns=4,
        )
        try:
            result = await agent.run_async("Add 40 and 2 using the MCP tool.")
            print(result.content)
        finally:
            agent.close()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, McpClient } from "ish-harness";

async function main(): Promise<void> {
  const client = new IshClient();
  const mcp = new McpClient(client, { command: ["python3", "mcp_server.py"] });
  const agent = new Agent();

  try {
    const result = await agent.runAsync("Add 40 and 2 using the MCP tool.", {
      name: "mcp_user",
      model: { provider: "openai_chat", name: "gpt-4o-mini" },
      instructions: "Use connected MCP tools when needed.",
      tools: mcp.agentTools(), // Rust calls the MCP server itself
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
	"encoding/json"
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

	mcp, err := ish.NewMcpClient(client, ish.McpTransportStartRequest{
		Command: []string{"python3", "mcp_server.py"},
		Timeout: new(30.0),
	})
	if err != nil {
		log.Fatal(err)
	}
	defer mcp.Close()

	// The server's tools as agent tool descriptors: Rust calls the MCP server itself.
	descriptors, err := mcp.AgentTools()
	if err != nil {
		log.Fatal(err)
	}
	raw, _ := json.Marshal(descriptors)
	var tools []ish.AgentRunRequestToolsItem
	if err := json.Unmarshal(raw, &tools); err != nil {
		log.Fatal(err)
	}

	result, err := client.Run(context.Background(), ish.AgentRequest{Request: ish.AgentRunRequest{
		AgentName:    new("mcp_user"),
		Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new("Use connected MCP tools when needed."),
		UserPrompt:   new("Add 40 and 2 using the MCP tool."),
		Tools:        tools,
		MaxTurns:     new(int64(4)),
	}})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(result.Content)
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

var result = client.Run(new AgentRunRequest
{
    AgentName = "mcp_user",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Use connected MCP tools when needed.",
    UserPrompt = "Add 40 and 2 using the MCP tool.",
    Tools = AgentTool.FromDescriptors(mcp.AgentTools()), // Rust calls the MCP server itself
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
import io.github.ishharness.McpClient;
import io.github.ishharness.McpTransportStartRequest;
import java.util.List;

public class McpClientToolsRecipe {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var client = IshClient.load();
         var mcp = new McpClient(client.ops(), McpTransportStartRequest.builder()
             .command(List.of("python3", "mcp_server.py"))
             .timeout(30.0)
             .build());
         var request = new IshClient.AgentRequest(
                 "gpt-4o-mini",
                 "Use connected MCP tools when needed.",
                 "Add 40 and 2 using the MCP tool.")
             .agentName("mcp_user")
             .provider("openai_chat")
             .maxTurns(4)) {
      // The server's tools as agent tool descriptors: Rust calls the MCP server itself.
      for (var tool : mcp.agentTools()) {
        request.operationTool((JsonNode) mapper.valueToTree(tool));
      }
      JsonNode result = client.run(request);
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
