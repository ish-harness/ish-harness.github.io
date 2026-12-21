---
title: MCP Client & External Tools
description: "End-to-end recipe: connect to an external MCP server over stdio, discover its tools dynamically, and wire them into an Agent across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 3: MCP Client & External Tools

> **Step 3 of 10** — Connect external enterprise APIs and tool servers over MCP. Previous: [Step 2: Workspace Sandbox & File Tools](./mcp-sandbox).

Connect to any **Model Context Protocol (MCP)** server over `stdio` or HTTP, discover its tool schemas dynamically (the MCP `tools/list` request), and give them to an agent.

```mermaid
flowchart LR
    Agent["Agent (ish-core)"] -->|"Discover & Call Tools"| Bridge["McpClient (Rust)"]
    Bridge -->|"JSON-RPC over stdio / HTTP"| Server["External MCP Server"]
```

---

## Complete Example (All 6 Languages)

`McpClient` starts the transport, here with a 30-second `timeout` option, and `tools()` lists the server's tools (the MCP `tools/list` request). Pass the client to the agent in `mcp_clients`: Rust adds the server's tools to the agent and calls the MCP server itself when the agent uses one of them, so no host callback is involved. A server that needs no options can go in `mcp_servers` as a plain command or URL string instead. The program starts `mcp_server.py`, the server from the [MCP page](../integrations/protocols/mcp#serve-tools).

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```python
from ish import Agent, McpClient

mcp = McpClient(command="python3 mcp_server.py", timeout=30)
print("Discovered:", mcp.tools())

agent = Agent(
    name="mcp_user",
    model="openai:gpt-4o-mini",
    instructions="Use connected MCP tools when needed.",
    mcp_clients=[mcp],  # Rust calls the MCP server itself
    max_turns=4,
)
print(agent.run("Add 40 and 2 using the MCP tool.").content)

mcp.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```typescript
import { Agent, McpClient } from "ish-harness";

const mcp = new McpClient({ command: "python3 mcp_server.py", timeout: 30 });
console.log("Discovered:", mcp.tools());

const agent = new Agent({
  name: "mcp_user",
  model: "openai:gpt-4o-mini",
  instructions: "Use connected MCP tools when needed.",
  mcp_clients: [mcp], // Rust calls the MCP server itself
  max_turns: 4,
});
console.log(agent.run("Add 40 and 2 using the MCP tool.").content);

mcp.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, McpClient, McpClientOptions};

fn main() -> Result<(), Error> {
    let mcp = McpClient::new(McpClientOptions::new().command("python3 mcp_server.py").timeout(30.0))?;
    println!("Discovered: {:?}", mcp.tools()?);

    let agent = Agent::new()
        .name("mcp_user")
        .model("openai:gpt-4o-mini")
        .instructions("Use connected MCP tools when needed.")
        .mcp_clients([&mcp]) // Rust calls the MCP server itself
        .max_turns(4);
    println!("{}", agent.run("Add 40 and 2 using the MCP tool.")?.content);

    mcp.close()?;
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
	mcp := must(ish.NewMcpClient(ish.McpClientOptions{Command: new("python3 mcp_server.py"), Timeout: new(30.0)}))
	defer mcp.Close()
	fmt.Println("Discovered:", must(mcp.Tools()))

	agent := ish.Agent{
		Name:         new("mcp_user"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Use connected MCP tools when needed."),
		McpClients:   []*ish.McpClient{mcp}, // Rust calls the MCP server itself
		MaxTurns:     new(4),
	}
	fmt.Println(must(agent.Run("Add 40 and 2 using the MCP tool.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: starts the mcp_server.py MCP server process, which is a separate program */}
```csharp
using System.Text.Json;
using Ish.Harness;

using var mcp = new McpClient(command: "python3 mcp_server.py", timeout: 30);
Console.WriteLine("Discovered: " + JsonSerializer.Serialize(mcp.Tools()));

var agent = new Agent
{
    Name = "mcp_user",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use connected MCP tools when needed.",
    McpClients = [mcp], // Rust calls the MCP server itself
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

public final class McpClientTools {
    public static void main(String[] argv) throws Exception {
        try (var mcp = new McpClient(new McpClientOptions().withCommand("python3 mcp_server.py").withTimeout(30.0))) {
            System.out.println("Discovered: " + mcp.tools());

            var agent = new Agent()
                .withName("mcp_user")
                .withModel("openai:gpt-4o-mini")
                .withInstructions("Use connected MCP tools when needed.")
                .withMcpClients(List.of(mcp)) // Rust calls the MCP server itself
                .withMaxTurns(4);
            System.out.println(agent.run("Add 40 and 2 using the MCP tool.").getContent());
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
