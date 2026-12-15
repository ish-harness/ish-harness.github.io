---
title: HTTP Agent Service & Streaming
description: "End-to-end recipe: expose an ISH agent over HTTP with bearer-token auth, bind validation, and SSE streaming across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 10: HTTP Agent Service & Streaming

> **Step 10 of 10** — Finally, expose your hardened agent behind bearer-token auth, bind validation, and HTTP/SSE endpoints. Previous: [Step 9: Durable Workflow & Crash Replay](./durable-workflow).

Expose an agent over HTTP with **Rust-validated bind addresses, bearer-token auth, body-size limits, and SSE streaming** using each SDK's native HTTP server adapter (`HTTPServer` / `AgentHttpServer` / `ish-server`).

```mermaid
flowchart LR
    Client["HTTP / SSE Client"] -->|"POST /run or /stream + Bearer Token"| Server["AgentHttpServer / HTTPServer"]
    Server -->|"Validate Bind, Auth & Route"| Policy["Rust HTTP Policy"]
    Server -->|"Run / Stream"| Agent["Agent (ish-core)"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, OpenAICompatibleModel
from ish.integrations.server import HTTPServer


async def main() -> None:
    agent = Agent(
        name="api_agent",
        model=OpenAICompatibleModel(model="gpt-4o-mini"),
        instructions="Serve agent requests over HTTP clearly and concisely.",
    )
    server = HTTPServer(
        agent=agent,
        host="127.0.0.1",
        port=8000,
        auth_token="dev-token",
    )
    try:
        print("HTTP server listening on http://127.0.0.1:8000")
        await server.serve_forever()
    finally:
        agent.close()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, AgentHttpServer, HttpServerPolicy, IshClient } from "ish-harness";

async function main(): Promise<void> {
  const client = new IshClient();
  const policy = new HttpServerPolicy(client);
  policy.validateBind("127.0.0.1", true);

  const agent = new Agent({
    name: "api_agent",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Serve agent requests over HTTP clearly and concisely.",
  });

  const server = new AgentHttpServer(
    client,
    {
      name: "api_agent",
      run: (prompt) => agent.run(prompt),
    },
    { host: "127.0.0.1", port: 8000, authToken: "dev-token" },
  );

  await server.listen();
  console.log("HTTP server listening on http://127.0.0.1:8000");
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::data_plane::protocols::{
    plan_http_route, validate_http_request, validate_http_server_bind,
};
use ish_server::spawn_studio_server;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Validate bind & route policies in Rust before starting a custom server:
    validate_http_server_bind("127.0.0.1", true)?;
    let _route = plan_http_route("POST", "/run");
    let _ = validate_http_request;

    // Or spawn the built-in Axum Control Plane HTTP/SSE server:
    let handle = spawn_studio_server("127.0.0.1", 8080, "./data/traces/traces.db", ".")?;
    println!("HTTP server listening on http://127.0.0.1:{}", handle.port());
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
	"time"

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

type adapter struct {
	agent *ish.Agent
}

func (a adapter) Run(ctx context.Context, prompt string) (any, error) {
	return a.agent.Run(ctx, prompt)
}

func (a adapter) Stream(ctx context.Context, prompt string, onEvent ish.StreamEventHandler) (map[string]any, error) {
	return a.agent.Stream(ctx, prompt, onEvent)
}

func main() {
	client, err := ish.NewClient()
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	agent := ish.NewAgent(client, ish.AgentRunRequest{
		Model:        &ish.AgentModel{Provider: "openai_chat", Name: "gpt-4o-mini"},
		SystemPrompt: ish.StringPtr("Serve agent requests over HTTP clearly and concisely."),
	})

	server, err := ish.NewAgentHttpServer(
		client,
		adapter{agent: agent},
		"127.0.0.1",
		8000,
		ish.StringPtr("dev-token"),
		1<<20,
		15*time.Second,
	)
	if err != nil {
		log.Fatal(err)
	}
	server.Start()
	defer server.Close()

	fmt.Printf("HTTP server listening at http://%s\n", server.Addr())
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Text.Json.Nodes;
using System.Threading.Tasks;
using Ish.Harness; // AgentHttpServer is in the optional Ish.Harness.AspNetCore package

using var client = new IshClient();

var adapter = new HttpAgentAdapter
{
    Name = "api_agent",
    RunAsync = (prompt, ct) =>
    {
        var result = client.Run(new AgentRunRequest
        {
            Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
            SystemPrompt = "Serve agent requests over HTTP clearly and concisely.",
            UserPrompt = prompt
        }, ct);
        return ValueTask.FromResult(JsonNode.Parse(result.GetRawText()));
    }
};

await using var server = new AgentHttpServer(
    client,
    adapter,
    host: "127.0.0.1",
    port: 8000,
    authToken: "dev-token");
await server.StartAsync();
Console.WriteLine("HTTP server listening on http://127.0.0.1:8000");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHttpServer;
import io.github.ishharness.HttpAgentAdapter;
import io.github.ishharness.IshClient;
import java.nio.file.Path;

public class StreamingHttpServerRecipe {
  public static void main(String[] args) throws Exception {
    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")))) {
      var adapter =
          new HttpAgentAdapter(
              "api_agent",
              prompt ->
                  client.runAgent(
                      new IshClient.AgentRequest(
                              "gpt-4o-mini",
                              "Serve agent requests over HTTP clearly and concisely.",
                              prompt)
                          .provider("openai_chat")));

      try (var server = new AgentHttpServer(client, adapter, "127.0.0.1", 8000, "dev-token")) {
        server.start();
        System.out.println("HTTP server listening on port " + server.port());
      }
    }
  }
}
```

</TabItem>
</Tabs>

---

## Related Docs

- [HTTP Server](../integrations/server)
- [Control Plane (Optional)](../integrations/control-plane)
- [AG-UI & A2UI Streaming](../integrations/protocols/a2ui-and-agui)
- **Back to overview:** [Cookbook Overview](./)
