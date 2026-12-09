---
id: index
title: Protocol Stack
description: "Explore ISH integrations for agent tools, agent messaging, editor sessions, and user interfaces."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Protocol Stack

ISH supports agent-to-tool, agent-to-agent, editor, and frontend protocols through shared Rust operations and language-native adapters in all six SDKs. Rust owns protocol validation, routing, session state, and message framing. Callback integration and transport APIs follow each host language.

## Protocol entry points by language

All six SDKs expose entry points for MCP, A2A, ACP, and AG-UI:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish.integrations.protocols import (
    A2ARouter,
    ACPServer,
    AGUIEvent,
    AGUIStream,
    MCPClient,
    MCPServer,
    RemoteMCPClient,
    load_mcp_tools,
)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import {
  A2ARouter,
  ACPServer,
  AGUIEvent,
  AGUIStream,
  McpProtocol,
  McpServer,
  McpTransportClient,
} from "ish-harness";
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::caps::mcp::transports::NativeMcpClient;
use ish_harness::data_plane::protocols::{A2AMessageLog, AcpSessionManager};
use ish_harness::ish_invoke_json; // supports agui.event.* and agui.stream.* operations
```

</TabItem>
<TabItem value="go" label="Go">

```go
import "github.com/ish-harness/ish-harness/sdks/go/ish"

// MCP:   client.McpTransportStartStdioHandle, client.McpTransportStartHttpHandle,
//        ish.NewMcpServer, and the client.McpClient* operations
// A2A:   ish.NewA2ARouter
// ACP:   ish.NewACPServer
// AG-UI: client.AguiEventValidate, client.AguiEventSse, client.AguiStreamCreateHandle
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

// MCP:   client.McpTransportStartStdioHandle, client.McpTransportStartHttpHandle,
//        McpServer, and the client.McpClient* operations
// A2A:   A2ARouter
// ACP:   ACPServer
// AG-UI: client.AguiEventValidate, client.AguiEventSse, client.AguiStreamCreateHandle
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.A2ARouter;
import io.github.ishharness.ACPServer;
import io.github.ishharness.McpServer;

// MCP transports: ish.ops().mcpTransportStartStdioHandle / mcpTransportStartHttpHandle,
//                 and the ish.ops().mcpClient* operations
// AG-UI:          ish.ops().aguiEventValidate / aguiEventSse / aguiStreamCreateHandle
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
