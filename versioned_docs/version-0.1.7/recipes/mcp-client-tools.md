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

`McpClient.create(client, request)` starts the transport and `agent_tools` discovers the server's tools. Rust calls the MCP server itself when the agent uses one of them, so no host callback is involved. The program starts `mcp_server.py`, the server from the [MCP page](../integrations/protocols/mcp#serve-tools-resources-and-prompts).

Every SDK passes the discovered descriptors straight into the agent request: they are `ToolDescriptor` values, the type `AgentRunRequest.tools` takes.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```python
from ish import (
    ProviderKind,
    AgentHandlers,
    AgentRunRequest,
    ClientOptions,
    IshClient,
    McpClient,
    McpTransportAgentToolsRequest,
    McpTransportStartRequest,
    ModelConfig,
)

client = IshClient.open(ClientOptions())
mcp = McpClient.create(client, McpTransportStartRequest(command=["python3", "mcp_server.py"], timeout=30))

tools = mcp.agent_tools(McpTransportAgentToolsRequest()).tools or []  # Rust calls the MCP server itself
print("Discovered:", [tool.name for tool in tools])

request = AgentRunRequest(
    agent_name="mcp_user",
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    system_prompt="Use connected MCP tools when needed.",
    user_prompt="Add 40 and 2 using the MCP tool.",
    tools=tools,
    max_turns=4,
)
print(client.agent_run(request, AgentHandlers()).content)

mcp.close()
client.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```typescript
import { IshClient, McpClient } from "ish-harness";

const client = IshClient.open({});
const mcp = McpClient.create(
  client,
  { command: ["python3", "mcp_server.py"], timeout: 30 },
);

const tools = mcp.agentTools({}).tools ?? []; // Rust calls the MCP server itself
console.log("Discovered:", tools.map((tool) => tool.name));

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

mcp.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```rust
use ish_harness::{
    AgentHandlers, AgentRunRequest, ClientOptions, IshClient, McpClient, McpTransportAgentToolsRequest,
    McpTransportStartRequest, ModelConfig, ProviderKind,
};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = IshClient::open(ClientOptions::default())?;
    let mcp = McpClient::create(
        &client,
        McpTransportStartRequest {
            command: Some(vec!["python3".into(), "mcp_server.py".into()]),
            timeout: Some(30.0),
            ..Default::default()
        },
    )?;

    // Rust calls the MCP server itself.
    let tools = mcp.agent_tools(McpTransportAgentToolsRequest::default(), None)?.tools.unwrap_or_default();
    let names: Vec<&str> = tools.iter().filter_map(|tool| tool.name.as_deref()).collect();
    println!("Discovered: {names:?}");

    let request = AgentRunRequest {
        agent_name: Some("mcp_user".into()),
        model: Some(ModelConfig {
            provider: Some(ProviderKind::OPENAI_CHAT),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        system_prompt: Some("Use connected MCP tools when needed.".into()),
        user_prompt: Some("Add 40 and 2 using the MCP tool.".into()),
        tools: Some(tools),
        max_turns: Some(4),
        ..Default::default()
    };
    let response = client.agent_run(request, AgentHandlers::default(), None)?;
    println!("{}", response.content.unwrap_or_default());

    mcp.close()?;
    client.close()?;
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

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	client, err := ish.NewIshClient(ish.ClientOptions{})
	check(err)
	defer client.Close()

	mcp, err := ish.McpClient{}.Create(client, ish.McpTransportStartRequest{
		Command: []string{"python3", "mcp_server.py"},
		Timeout: new(30.0),
	})
	check(err)
	defer mcp.Close()

	// Rust calls the MCP server itself.
	listed, err := mcp.AgentTools(ish.McpTransportAgentToolsRequest{}, nil)
	check(err)
	tools := listed.Tools
	for _, tool := range tools {
		fmt.Println("Discovered:", *tool.Name)
	}

	response, err := client.AgentRun(ish.AgentRunRequest{
		AgentName:    new("mcp_user"),
		Model:        &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new("Use connected MCP tools when needed."),
		UserPrompt:   new("Add 40 and 2 using the MCP tool."),
		Tools:        tools,
		MaxTurns:     new(int64(4)),
	}, ish.AgentHandlers{}, nil)
	check(err)
	fmt.Println(*response.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```csharp
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());
using var mcp = McpClient.Create(client, new McpTransportStartRequest
{
    Command = ["python3", "mcp_server.py"],
    Timeout = 30,
});

// Rust calls the MCP server itself.
var tools = mcp.AgentTools(new McpTransportAgentToolsRequest()).Tools ?? [];
Console.WriteLine("Discovered: " + string.Join(", ", tools.Select(tool => tool.Name)));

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
import io.github.ishharness.ClientOptions;
import io.github.ishharness.IshClient;
import io.github.ishharness.McpClient;
import io.github.ishharness.McpTransportAgentToolsRequest;
import io.github.ishharness.McpTransportStartRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;
import io.github.ishharness.ToolDescriptor;
import java.util.List;
import java.util.Objects;

try (var client = IshClient.open(new ClientOptions());
    var mcp = McpClient.create(client, new McpTransportStartRequest()
        .withCommand(List.of("python3", "mcp_server.py"))
        .withTimeout(30.0))) {
  // Rust calls the MCP server itself.
  List<ToolDescriptor> tools = Objects.requireNonNullElse(
      mcp.agentTools(new McpTransportAgentToolsRequest()).getTools(), List.of());
  tools.forEach(tool -> System.out.println("Discovered: " + tool.getName()));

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

---

## Related Docs

- [MCP Integration](../integrations/protocols/mcp)
- [Protocols Overview](../integrations/protocols)
- [MCP & Sandbox Tools](./mcp-sandbox)
- **Next step:** [Step 4: Guardrails & Policy Enforcement →](./guardrails-and-policy)
