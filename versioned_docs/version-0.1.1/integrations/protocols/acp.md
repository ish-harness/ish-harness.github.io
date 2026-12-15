---
id: acp
title: Agent Client Protocol (ACP)
description: "Connect editors and IDE extensions to agent sessions through the Agent Client Protocol."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent Client Protocol (ACP)

ACP lets editors and IDE extensions start and control agent sessions over newline-delimited JSON-RPC over stdio.


<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
import json
from ish import Agent
from ish.integrations.protocols import ACPServer

async def main() -> None:
    agent = Agent(name="ide_assistant", model="gpt-4o-mini")
    server = ACPServer(agent_runner=agent)

    await server.handle_message(json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize"}))
    created = await server.handle_message(
        json.dumps({"jsonrpc": "2.0", "id": 2, "method": "session/create"})
    )
    session_id = created["result"]["sessionId"]

    prompted = await server.handle_message(
        json.dumps({
            "jsonrpc": "2.0",
            "id": 3,
            "method": "session/prompt",
            "params": {"sessionId": session_id, "prompt": "Check build status"},
        })
    )
    print(prompted["result"]["response"])
    print("Status:", server.session_status(session_id))

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { ACPServer, Agent, IshClient } from "ish-harness";

const client = new IshClient();
const agent = new Agent({
  name: "ide_assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
});
const server = new ACPServer(client, async (prompt) => (await agent.run(prompt)).content);

try {
  await server.handleMessage(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }));
  const created = await server.handleMessage(
    JSON.stringify({ jsonrpc: "2.0", id: 2, method: "session/create" }),
  );
  const sessionId = (created as { result: { sessionId: string } }).result.sessionId;

  const prompted = await server.handleMessage(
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

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		panic(err)
	}
	defer client.Close()

	server, err := ish.NewAcpServer(client, func(ctx context.Context, prompt string) (string, error) {
		return "handled: " + prompt, nil
	})
	if err != nil {
		panic(err)
	}
	defer server.Close()

	ctx := context.Background()
	_, _ = server.HandleMessage(ctx, `{"jsonrpc":"2.0","id":1,"method":"initialize"}`)
	created, err := server.HandleMessage(ctx, `{"jsonrpc":"2.0","id":2,"method":"session/create"}`)
	if err != nil {
		panic(err)
	}
	sessionID := created["result"].(map[string]any)["sessionId"].(string)

	promptReq, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      3,
		"method":  "session/prompt",
		"params":  map[string]any{"sessionId": sessionID, "prompt": "Check build status"},
	})
	prompted, err := server.HandleMessage(ctx, string(promptReq))
	if err != nil {
		panic(err)
	}
	fmt.Println(prompted["result"], server.SessionStatus(sessionID))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Text.Json;
using System.Threading.Tasks;
using Ish.Harness;

using var client = new IshClient();
using var server = new ACPServer(client, prompt => Task.FromResult($"handled: {prompt}"));

await server.HandleMessageAsync("""{"jsonrpc":"2.0","id":1,"method":"initialize"}""");
var created = await server.HandleMessageAsync("""{"jsonrpc":"2.0","id":2,"method":"session/create"}""");
var sessionId = created.GetProperty("result").GetProperty("sessionId").GetString()!;

var promptReq = JsonSerializer.Serialize(new
{
    jsonrpc = "2.0",
    id = 3,
    method = "session/prompt",
    @params = new { sessionId, prompt = "Check build status" }
});
var prompted = await server.HandleMessageAsync(promptReq);
Console.WriteLine(prompted.GetProperty("result").GetProperty("response").GetString());
Console.WriteLine($"Status: {server.SessionStatus(sessionId)}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import io.github.ishharness.AgentProtocols;
import io.github.ishharness.IshClient;
import java.nio.file.Path;
import java.util.concurrent.CompletableFuture;

public class AcpExample {
  public static void main(String[] args) {
    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
        var server =
            new AgentProtocols.ACPServer(
                client, prompt -> CompletableFuture.completedFuture("handled: " + prompt))) {
      server
          .handleMessage("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\"}")
          .toCompletableFuture()
          .join();
      JsonNode created =
          server
              .handleMessage("{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"session/create\"}")
              .toCompletableFuture()
              .join();
      String sessionId = created.path("result").path("sessionId").asText();

      JsonNode prompted =
          server
              .handleMessage(
                  "{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"session/prompt\",\"params\":{\"sessionId\":\""
                      + sessionId
                      + "\",\"prompt\":\"Check build status\"}}")
              .toCompletableFuture()
              .join();
      System.out.println(prompted.path("result").path("response").asText());
      System.out.println("Status: " + server.sessionStatus(sessionId));
    }
  }
}
```

</TabItem>
</Tabs>

## Handle ACP messages programmatically

In Python, TypeScript, Go, C#, and Java, `ACPServer` wraps Rust's shared ACP session state (`AcpSessionManager`) around your agent prompt callback. In Rust, `AcpSessionManager` manages JSON-RPC session initialization, status tracking, and prompt dispatch directly:


