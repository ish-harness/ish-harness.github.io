---
id: index
title: Protocol Stack
description: "Explore ISH integrations for agent tools, agent messaging, editor sessions, and user interfaces."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Protocol Stack

ISH supports agent-to-tool, agent-to-agent, editor, and frontend protocols through shared Rust operations in all six SDKs. Rust owns protocol validation, routing, session state, and message framing. The SDKs differ only in the [host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences) (async model, error wrappers, cleanup syntax, and so on).

## Protocol entry points by language

All six SDKs expose the same classes for MCP, A2A and the agent event queue, and the same `Agent` methods for ACP. A class you construct directly is built when you construct it, so a bad option fails there; required members come first and optional settings go in the constructor's options (`new Type(...)` in TypeScript, C# and Java, `Type(...)` in Python, `ish.NewType(...)` in Go and `Type::new(...)?` in Rust). Server-side classes take your tools as `Tool` values, whose names select them, and release their Rust state with `close()`:

| Protocol | Classes |
| :--- | :--- |
| MCP | `McpClient` (a stdio `command` or an HTTP `url`), `McpServer` (`server_name`, `server_version`); an agent also takes MCP servers as strings in `mcp_servers` |
| A2A | `A2aRouter` (`max_messages`, `max_bytes`), `RemoteAgent` (`url`) |
| ACP | `Agent.serve_acp()` runs the server on standard input and output; `Agent.start_session()` and `Agent.load_session()` return an `AgentSession` |
| Agent event queue (not the AG-UI wire format) | `AguiStream` for a queue of events, `AguiEvent` for one event |

The snippet builds one of each class and makes one call on it. `AcpServer` no longer exists: an editor talks to `agent.serve_acp()`, and an in-process app drives the same sessions through `AgentSession` (see [events and sessions](../../ui/events-and-sessions)).

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import A2aRouter, Agent, AguiStream, McpServer, Tool

echo = Tool("echo", "Echo the text back.", "text: string", lambda arguments, cancellation: arguments["text"])

router = A2aRouter()
print("A2aRouter", router.register_endpoint("echo"))
agent = Agent(model="openai:gpt-4o-mini", tools=[echo])
with agent.start_session() as session:
    print("AgentSession", session.id() is not None)
print("AguiStream", AguiStream().emit("status"))
mcp = McpServer(server_name="example-mcp", server_version="1.0.0")
print("McpServer", mcp.handle({"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, [echo]))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { A2aRouter, Agent, AguiStream, McpServer, Tool } from "ish-harness";

const echo = new Tool("echo", "Echo the text back.", "text: string", (args: Record<string, unknown>) => String(args.text));

const router = new A2aRouter();
console.log("A2aRouter", router.registerEndpoint("echo"));
const agent = new Agent({ model: "openai:gpt-4o-mini", tools: [echo] });
const session = agent.startSession();
console.log("AgentSession", session.id() !== undefined);
session.close();
console.log("AguiStream", new AguiStream().emit("status"));
const mcp = new McpServer({ server_name: "example-mcp", server_version: "1.0.0" });
console.log("McpServer", mcp.handle({ jsonrpc: "2.0", id: 1, method: "tools/list" }, [echo]));
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::AguiEventType;
use ish_harness::{A2aRouter, A2aRouterOptions, Agent, AguiStream, Cancellation, McpServer, McpServerOptions, Tool};
use serde_json::{json, Map, Value};

fn main() -> Result<(), Error> {
    let echo = Tool::new("echo", "Echo the text back.", "text: string", |args: Map<String, Value>, _: Cancellation| {
        Ok(args["text"].clone())
    });

    let router = A2aRouter::new(A2aRouterOptions::new())?;
    println!("A2aRouter {:?}", router.register_endpoint("echo")?);
    let agent = Agent::new().model("openai:gpt-4o-mini").tools([&echo]);
    let session = agent.start_session()?;
    println!("AgentSession {}", !session.id()?.is_empty());
    session.close()?;
    println!("AguiStream {:?}", AguiStream::new()?.emit(AguiEventType::STATUS)?);
    let mcp = McpServer::new(McpServerOptions::new().server_name("example-mcp").server_version("1.0.0"))?;
    println!("McpServer {:?}", mcp.handle(json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/list" }), [&echo])?);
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

func echoText(args map[string]any, _ *ish.Cancellation) (any, error) { return args["text"], nil }

func main() {
	echo := ish.Tool{Name: "echo", Description: "Echo the text back.", Parameters: "text: string", Function: echoText}

	router := must(ish.NewA2aRouter(ish.A2aRouterOptions{}))
	defer router.Close()
	fmt.Println("A2aRouter", must(router.RegisterEndpoint("echo")))
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Tools: []ish.Tool{echo}}
	session := must(agent.StartSession())
	defer session.Close()
	fmt.Println("AgentSession", must(session.ID()) != "")
	agui := must(ish.NewAguiStream())
	defer agui.Close()
	fmt.Println("AguiStream", must(agui.Emit("status")))
	mcp := must(ish.NewMcpServer(ish.McpServerOptions{ServerName: "example-mcp", ServerVersion: "1.0.0"}))
	defer mcp.Close()
	fmt.Println("McpServer", must(mcp.Handle(map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, []ish.Tool{echo})))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object EchoText(JsonObject args, Cancellation c) => (string)args["text"]!;

var echo = new Tool("echo", "Echo the text back.", "text: string", EchoText);

using var router = new A2aRouter();
Console.WriteLine($"A2aRouter {router.RegisterEndpoint("echo")}");
var agent = new Agent { Model = "openai:gpt-4o-mini", Tools = [echo] };
using var session = agent.StartSession();
Console.WriteLine($"AgentSession {session.Id() != null}");
using var agui = new AguiStream();
Console.WriteLine($"AguiStream {agui.Emit("status")}");
using var mcp = new McpServer(serverName: "example-mcp", serverVersion: "1.0.0");
Console.WriteLine($"McpServer {mcp.Handle(new { jsonrpc = "2.0", id = 1, method = "tools/list" }, [echo])}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;
import java.util.Map;

public final class Protocols {
    public static void main(String[] argv) throws Exception {
        var echo = new Tool("echo", "Echo the text back.", "text: string", (args, c) -> args.get("text").asText());
        var agent = new Agent().withModel("openai:gpt-4o-mini").withTools(List.of(echo));

        try (var router = new A2aRouter(new A2aRouterOptions());
             var session = agent.startSession();
             var agui = new AguiStream();
             var mcp = new McpServer(new McpServerOptions().withServerName("example-mcp").withServerVersion("1.0.0"))) {
            System.out.println("A2aRouter " + router.registerEndpoint("echo"));
            System.out.println("AgentSession " + (session.id() != null));
            System.out.println("AguiStream " + agui.emit(AguiEventType.STATUS));
            System.out.println("McpServer " + mcp.handle(Map.of("jsonrpc", "2.0", "id", 1, "method", "tools/list"), List.of(echo)));
        }
    }
}
```

  </TabItem>
</Tabs>

```mermaid
flowchart TB
    Editor["IDE / Editor"] <-->|"ACP (JSON-RPC stdio)"| Agent["Agent Runtime"]
    Agent <-->|"MCP (Tools, Resources, Prompts)"| Tools["External Tool Servers"]
    Agent <-->|"A2A (Correlated Messaging)"| Peers["Peer Agents"]
    Agent -->|"ish events (SSE)"| Frontend["Web UI / Client"]
```

## Protocol Comparison Matrix

| Protocol | Primary Transport | Direction | Typical Use Case |
| :--- | :--- | :--- | :--- |
| **[MCP](./mcp)** | `stdio`, Streamable HTTP | Agent to/from Tool Server | Discovering tools, reading resources, retrieving prompts |
| **[A2A](./a2a)** | In-process router / message log | Agent to/from Peer Agent | Correlated message passing and delegation |
| **[ACP](./acp)** | `stdio` JSON-RPC | IDE to/from agent host | Driving agent sessions from editors |
| **[Agent event queue](./a2ui-and-agui)** | Server-Sent Events (SSE) | Agent to Frontend UI | Streaming structured status, token, and tool events |

## Selecting a Protocol

- Use **MCP** to expose tools, resources, and prompts cleanly to agents—or consume third-party MCP servers.
- Use **A2A** for structured, size-bounded message routing with correlation IDs between local or coordinated peer agents.
- Use **ACP** when integrating an agent loop with an IDE or editor extension.
- Use the **agent event queue** to push live steps, thoughts, tokens, or tool calls to a web interface of your own. It is not the AG-UI wire format.

## Detailed Protocol Guides

- [Model Context Protocol (MCP)](./mcp)
- [Agent-to-Agent Messaging (A2A)](./a2a)
- [Agent Client Protocol (ACP)](./acp)
- [Agent event queue](./a2ui-and-agui)
