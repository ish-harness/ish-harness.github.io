---
id: acp
title: Agent Client Protocol (ACP)
description: "Connect editors and IDE extensions to agent sessions through the Agent Client Protocol."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent Client Protocol (ACP)

ACP lets editors and IDE extensions start and control agent sessions with newline-delimited JSON-RPC over stdio.

## Handle ACP messages

`ACPServer` keeps Rust's shared ACP session state (`AcpSessionManager`) and calls your prompt runner for each `session/prompt` request. Rust parses the JSON-RPC message, tracks session status, and builds the response.

The prompt runner differs by language:

| SDK | Runner |
| --- | --- |
| Python | `(prompt, session_id) -> str`, sync or async. |
| TypeScript | `(prompt, sessionId) => string \| Promise<string>`. |
| Go | `func(ctx, prompt, sessionID string) (string, error)`. |
| C# | `(prompt, sessionId, cancellationToken) => string`; use `ACPServer.Async` for an async runner. |
| Java | `(prompt, sessionId) -> String`; use `ACPServer.Runner.async(...)` for an async runner. |

In Rust, `AcpSessionManager` handles initialization, session status, and prompt dispatch directly, and returns the prompt for your code to run.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
import json
from ish import ACPServer, Agent, AgentRequest

agent = Agent(request=AgentRequest(agent_name="ide_assistant", model="gpt-4o-mini"))

async def run_prompt(prompt: str, session_id: str) -> str:
    result = await agent.run_async(prompt)
    return result.content

async def main() -> None:
    server = ACPServer()
    server.set_runner(run_prompt)

    await server.handle_rpc_async(json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize"}))
    created = await server.handle_rpc_async(
        json.dumps({"jsonrpc": "2.0", "id": 2, "method": "session/create"})
    )
    session_id = created["result"]["sessionId"]

    prompted = await server.handle_rpc_async(
        json.dumps({
            "jsonrpc": "2.0",
            "id": 3,
            "method": "session/prompt",
            "params": {"sessionId": session_id, "prompt": "Check build status"},
        })
    )
    print(prompted["result"]["response"])
    print("Status:", server.session_status(session_id))
    server.close()

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { ACPServer, Agent, IshClient } from "ish-harness";

const client = new IshClient();
const agent = new Agent(client, {
  agent_name: "ide_assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
});
const server = new ACPServer(client);
server.setRunner(async (prompt) => {
  const result = await agent.runAsync(prompt);
  return result.content;
});

try {
  await server.handleRpcAsync(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }));
  const created = await server.handleRpcAsync(
    JSON.stringify({ jsonrpc: "2.0", id: 2, method: "session/create" }),
  );
  const sessionId = (created as { result: { sessionId: string } }).result.sessionId;

  const prompted = await server.handleRpcAsync(
    JSON.stringify({
      jsonrpc: "2.0",
      id: 3,
      method: "session/prompt",
      params: { sessionId, prompt: "Check build status" },
    }),
  );
  console.log(prompted, "Status:", server.sessionStatus(sessionId));
} finally {
  server.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::data_plane::protocols::AcpSessionManager;

fn main() {
    let manager = AcpSessionManager::new();

    let (_needs_prompt, init_resp, _sid, _prompt) =
        manager.handle_rpc(r#"{"jsonrpc":"2.0","id":1,"method":"initialize"}"#);
    println!("Init: {init_resp}");

    let (_needs_prompt, create_resp, session_id, _prompt) =
        manager.handle_rpc(r#"{"jsonrpc":"2.0","id":2,"method":"session/create"}"#);
    println!("Created: {create_resp}");

    if let Some(sid) = session_id {
        let prompt_req = format!(
            r#"{{"jsonrpc":"2.0","id":3,"method":"session/prompt","params":{{"sessionId":"{sid}","prompt":"Check build status"}}}}"#
        );
        let (needs_prompt, req_id, _sid, prompt_text) = manager.handle_rpc(&prompt_req);
        println!("Needs agent prompt={needs_prompt}, id={req_id}, prompt={prompt_text}");
        println!("Status: {:?}", manager.get_session_status(&sid));
    }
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
	client, err := ish.NewClient("")
	if err != nil { panic(err) }
	defer client.Close()

	server, err := ish.NewACPServer(client)
	if err != nil { panic(err) }
	defer server.Close()
	server.SetRunner(func(ctx context.Context, prompt, sessionID string) (string, error) {
		return "handled: " + prompt, nil
	})

	ctx := context.Background()
	if _, err := server.HandleRPC(ctx, `{"jsonrpc":"2.0","id":1,"method":"initialize"}`); err != nil { panic(err) }
	created, err := server.HandleRPC(ctx, `{"jsonrpc":"2.0","id":2,"method":"session/create"}`)
	if err != nil { panic(err) }
	sessionID := created["result"].(map[string]any)["sessionId"].(string)

	promptReq, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      3,
		"method":  "session/prompt",
		"params":  map[string]any{"sessionId": sessionID, "prompt": "Check build status"},
	})
	prompted, err := server.HandleRPC(ctx, string(promptReq))
	if err != nil { panic(err) }
	fmt.Println(prompted["result"].(map[string]any)["response"])

	status, err := server.SessionStatus(sessionID)
	if err != nil { panic(err) }
	fmt.Println("Status:", *status)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
using var server = new ACPServer(client);
server.SetRunner((prompt, sessionId, _) => $"handled: {prompt}");

server.HandleRPC("""{"jsonrpc":"2.0","id":1,"method":"initialize"}""");
var created = server.HandleRPC("""{"jsonrpc":"2.0","id":2,"method":"session/create"}""");
var sessionId = created!.Value.GetProperty("result").GetProperty("sessionId").GetString()!;

var promptReq = JsonSerializer.Serialize(new
{
    jsonrpc = "2.0",
    id = 3,
    method = "session/prompt",
    @params = new { sessionId, prompt = "Check build status" },
});
var prompted = server.HandleRPC(promptReq);
Console.WriteLine(prompted!.Value.GetProperty("result").GetProperty("response").GetString());
Console.WriteLine($"Status: {server.SessionStatus(sessionId)}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.ACPServer;
import io.github.ishharness.IshClient;
import java.util.Map;

public class AcpExample {
  public static void main(String[] args) {
    try (var ish = new IshClient();
        var server = new ACPServer(ish)) {
      server.setRunner((prompt, sessionId) -> "handled: " + prompt);
      server.handleRPC("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\"}");
      var created = server.handleRPC("{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"session/create\"}");
      var sessionId = (String) ((Map<?, ?>) created.get("result")).get("sessionId");

      var prompted =
          server.handleRPC(
              "{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"session/prompt\",\"params\":{\"sessionId\":\""
                  + sessionId
                  + "\",\"prompt\":\"Check build status\"}}");
      System.out.println(((Map<?, ?>) prompted.get("result")).get("response"));
      System.out.println("Status: " + server.sessionStatus(sessionId));
    }
  }
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).


