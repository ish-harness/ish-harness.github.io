---
id: index
title: Protocol Stack
description: "Explore ISH integrations for agent tools, agent messaging, editor sessions, and user interfaces."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Protocol Stack

ISH supports agent-to-tool, agent-to-agent, editor, and frontend protocols through shared Rust operations and language-native adapters in all six SDKs. Rust owns protocol validation, routing, session state, and message framing. The SDKs differ only in the [host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences) (async model, error wrappers, cleanup syntax, and so on).

## Protocol entry points by language

All six SDKs expose the same classes for MCP, A2A, ACP, and AG-UI. Each one is made with `create(client, request)` from an open client (`ish.A2ARouter{}.Create(client, request)` and so on in Go), owns a Rust handle, and releases it with `close()`:

| Protocol | Classes |
| :--- | :--- |
| MCP | `McpClient` and `McpToolSet` (`McpTransportStartRequest`), `McpServer` (`McpServerCreateRequest`) |
| A2A | `A2ARouter` (`A2aCreateRequest`) |
| ACP | `ACPServer` (`AcpCreateRequest`) |
| AG-UI | `AGUIStream` (`AguiStreamCreateRequest`), and `client.agui_event_sse` for one event |

The snippet creates one of each server-side class, prints its handle, and releases it:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    A2ARouter,
    A2aCreateRequest,
    ACPServer,
    AcpCreateRequest,
    AGUIStream,
    AguiStreamCreateRequest,
    McpServer,
    McpServerCreateRequest,
)

router = A2ARouter.create(client, A2aCreateRequest())
acp = ACPServer.create(client, AcpCreateRequest())
agui = AGUIStream.create(client, AguiStreamCreateRequest())
mcp = McpServer.create(client, McpServerCreateRequest(server_name="example-mcp", server_version="1.0.0"))

for protocol in (router, acp, agui, mcp):
    print(type(protocol).__name__, protocol.handle_id())
    protocol.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { A2ARouter, ACPServer, AGUIStream, McpServer } from "ish-harness";

const router = A2ARouter.create(
  client,
  {},
);
const acp = ACPServer.create(
  client,
  {},
);
const agui = AGUIStream.create(
  client,
  {},
);
const mcp = McpServer.create(
  client,
  { server_name: "example-mcp", server_version: "1.0.0" },
);

for (const protocol of [router, acp, agui, mcp]) {
  console.log(protocol.constructor.name, protocol.handleId());
  protocol.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{A2ARouter, A2aCreateRequest, ACPServer, AcpCreateRequest, AGUIStream, AguiStreamCreateRequest, McpServer, McpServerCreateRequest};

let router = A2ARouter::create(&client, A2aCreateRequest::default())?;
let acp = ACPServer::create(&client, AcpCreateRequest::default())?;
let agui = AGUIStream::create(&client, AguiStreamCreateRequest::default())?;
let mcp = McpServer::create(
    &client,
    McpServerCreateRequest {
        server_name: Some("example-mcp".into()),
        server_version: Some("1.0.0".into()),
        ..Default::default()
    },
)?;

println!("A2ARouter {}", router.handle_id()?);
println!("ACPServer {}", acp.handle_id()?);
println!("AGUIStream {}", agui.handle_id()?);
println!("McpServer {}", mcp.handle_id()?);
router.close()?;
acp.close()?;
agui.close()?;
mcp.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
router, err := ish.A2ARouter{}.Create(client, ish.A2aCreateRequest{})
if err != nil {
	panic(err)
}
defer router.Close()
acp, err := ish.ACPServer{}.Create(client, ish.AcpCreateRequest{})
if err != nil {
	panic(err)
}
defer acp.Close()
agui, err := ish.AGUIStream{}.Create(client, ish.AguiStreamCreateRequest{})
if err != nil {
	panic(err)
}
defer agui.Close()
mcp, err := ish.McpServer{}.Create(client, ish.McpServerCreateRequest{
	ServerName:    new("example-mcp"),
	ServerVersion: new("1.0.0"),
})
if err != nil {
	panic(err)
}
defer mcp.Close()

routerID, _ := router.HandleID()
acpID, _ := acp.HandleID()
aguiID, _ := agui.HandleID()
mcpID, _ := mcp.HandleID()
fmt.Println("A2ARouter", routerID)
fmt.Println("ACPServer", acpID)
fmt.Println("AGUIStream", aguiID)
fmt.Println("McpServer", mcpID)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var router = A2ARouter.Create(client, new A2aCreateRequest());
using var acp = ACPServer.Create(client, new AcpCreateRequest());
using var agui = AGUIStream.Create(client, new AguiStreamCreateRequest());
using var mcp = McpServer.Create(client, new McpServerCreateRequest { ServerName = "example-mcp", ServerVersion = "1.0.0" });

Console.WriteLine($"A2ARouter {router.HandleId()}");
Console.WriteLine($"ACPServer {acp.HandleId()}");
Console.WriteLine($"AGUIStream {agui.HandleId()}");
Console.WriteLine($"McpServer {mcp.HandleId()}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.A2ARouter;
import io.github.ishharness.A2aCreateRequest;
import io.github.ishharness.ACPServer;
import io.github.ishharness.AcpCreateRequest;
import io.github.ishharness.AGUIStream;
import io.github.ishharness.AguiStreamCreateRequest;
import io.github.ishharness.McpServer;
import io.github.ishharness.McpServerCreateRequest;

try (var router = A2ARouter.create(client, new A2aCreateRequest());
    var acp = ACPServer.create(client, new AcpCreateRequest());
    var agui = AGUIStream.create(client, new AguiStreamCreateRequest());
    var mcp = McpServer.create(client, new McpServerCreateRequest().withServerName("example-mcp").withServerVersion("1.0.0"))) {
  System.out.println("A2ARouter " + router.handleId());
  System.out.println("ACPServer " + acp.handleId());
  System.out.println("AGUIStream " + agui.handleId());
  System.out.println("McpServer " + mcp.handleId());
}
```

</TabItem>
</Tabs>

```mermaid
flowchart TB
    Editor["IDE / Editor"] <-->|"ACP (JSON-RPC stdio)"| Agent["Agent Runtime"]
    Agent <-->|"MCP (Tools, Resources, Prompts)"| Tools["External Tool Servers"]
    Agent <-->|"A2A (Correlated Messaging)"| Peers["Peer Agents"]
    Agent -->|"AG-UI (SSE Stream)"| Frontend["Web UI / Client"]
```

## Protocol Comparison Matrix

| Protocol | Primary Transport | Direction | Typical Use Case |
| :--- | :--- | :--- | :--- |
| **[MCP](./mcp)** | `stdio`, HTTP / SSE | Agent to/from Tool Server | Discovering tools, reading resources, retrieving prompts |
| **[A2A](./a2a)** | In-process router / message log | Agent to/from Peer Agent | Correlated message passing and delegation |
| **[ACP](./acp)** | `stdio` JSON-RPC | IDE to/from agent host | Driving agent sessions from editors |
| **[AG-UI](./a2ui-and-agui)** | Server-Sent Events (SSE) | Agent to Frontend UI | Streaming structured status, token, and tool events |

## Selecting a Protocol

- Use **MCP** to expose tools, resources, and prompts cleanly to agents—or consume third-party MCP servers.
- Use **A2A** for structured, size-bounded message routing with correlation IDs between local or coordinated peer agents.
- Use **ACP** when integrating an agent loop with an IDE or editor extension.
- Use **AG-UI** when pushing live execution steps, thoughts, tokens, or tool calls to a reactive web interface.

## Detailed Protocol Guides

- [Model Context Protocol (MCP)](./mcp)
- [Agent-to-Agent Messaging (A2A)](./a2a)
- [Agent Client Protocol (ACP)](./acp)
- [AG-UI Events](./a2ui-and-agui)
