---
title: HTTP Agent Service & Streaming
description: "End-to-end recipe: expose an ISH agent over HTTP with bearer-token auth, bind validation, and SSE streaming across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 10: HTTP Agent Service & Streaming

> **Step 10 of 10** — Finally, expose your hardened agent behind bearer-token auth, bind validation, and HTTP/SSE endpoints. Previous: [Step 9: Durable Workflow & Crash Replay](./durable-workflow).

Expose an agent over HTTP with **Rust-validated bind addresses, bearer-token auth, body-size limits, and SSE streaming** using each SDK's HTTP server adapter: `HTTPServer` in Python, `AgentHttpServer` in TypeScript, Go, C# and Java, and the optional `ish-server` crate (built on hyper) in Rust.

:::note[Packaging]
In C#, `AgentHttpServer` ships in the separate `Ish.Harness.AspNetCore` package. The Rust `spawn_studio_server` refuses to start unless the `ISH_ADMIN_API_KEY` environment variable is set.
:::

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
import { Agent, AgentHttpServer, IshClient, type JsonValue } from "ish-harness";

async function main(): Promise<void> {
  const client = new IshClient();
  const agent = new Agent();
  const options = {
    name: "api_agent",
    model: { provider: "openai_chat" as const, name: "gpt-4o-mini" },
    instructions: "Serve agent requests over HTTP clearly and concisely.",
  };

  // Rust validates the bind address, auth, routes, body limits and SSE framing.
  const server = new AgentHttpServer(
    client,
    {
      name: "api_agent",
      run: (prompt, signal) => agent.run(prompt, options, signal),
      // Each StreamEvent becomes one SSE frame on POST /stream.
      stream: async function* (prompt, signal) {
        for await (const event of agent.stream(prompt, options, signal)) {
          yield { ...event } as JsonValue;
        }
      },
    },
    { host: "127.0.0.1", port: 8000, authToken: "dev-token" },
  );

  const { host, port } = await server.start();
  console.log(`HTTP server listening on http://${host}:${port}`);
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::data_plane::protocols::{plan_http_route, validate_http_server_bind};
use ish_server::spawn_studio_server;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Validate bind and route policies in Rust before starting a custom server.
    validate_http_server_bind("127.0.0.1", true)?;
    let route = plan_http_route("POST", "/run", br#"{"prompt":"hello"}"#, "application/json")?;
    println!("Planned route: {route}");

    // Or spawn the optional ish-server control plane (hyper-based HTTP/SSE).
    // ISH_ADMIN_API_KEY must be set to a strong secret first.
    let handle = spawn_studio_server("127.0.0.1", 8080, "./data/traces/traces.db", ".")?;
    println!("HTTP server listening on http://127.0.0.1:{}", handle.port);
    loop {
        std::thread::park(); // serve until the process is stopped
    }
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

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	agent := ish.NewAgent(client)
	request := func(prompt string) ish.AgentRequest {
		return ish.AgentRequest{Request: ish.AgentRunRequest{
			AgentName:    new("api_agent"),
			Model:        &ish.AgentRunRequestModel{Provider: new(ish.AgentRunRequestModelProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Serve agent requests over HTTP clearly and concisely."),
			UserPrompt:   new(prompt),
		}}
	}

	server, err := ish.NewAgentHttpServer(client, ish.HTTPAgentAdapter{
		Run: func(ctx context.Context, prompt string) (any, error) {
			return agent.Run(ctx, request(prompt))
		},
		Stream: func(ctx context.Context, prompt string, write ish.HTTPStreamWriter) error {
			_, err := agent.Stream(ctx, request(prompt), func(event map[string]any) { _ = write(event) })
			return err
		},
	}, ish.AgentHttpServerOptions{
		Host:                  "127.0.0.1",
		Port:                  8000,
		AuthToken:             new("dev-token"),
		MaxBodyBytes:          new(int64(1 << 20)),
		RequestTimeoutSeconds: new(15.0),
	})
	if err != nil {
		log.Fatal(err)
	}
	addr, err := server.Start() // returns the bound address
	if err != nil {
		log.Fatal(err)
	}
	defer server.Close(context.Background())

	fmt.Printf("HTTP server listening at http://%s\n", addr)
	select {} // serve until the process is stopped
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Text.Json.Nodes;
using Ish.Harness; // AgentHttpServer ships in the optional Ish.Harness.AspNetCore package

using var client = new IshClient();

var adapter = new HttpAgentAdapter
{
    Name = "api_agent",
    RunAsync = async (prompt, ct) =>
    {
        var result = await client.RunAsync(new AgentRunRequest
        {
            AgentName = "api_agent",
            Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
            SystemPrompt = "Serve agent requests over HTTP clearly and concisely.",
            UserPrompt = prompt,
        }, ct);
        return JsonNode.Parse(result.GetRawText());
    },
};

await using var server = new AgentHttpServer(client, adapter, "127.0.0.1", 8000, authToken: "dev-token");
Uri address = await server.StartAsync();
Console.WriteLine($"HTTP server listening on {address}");
await Task.Delay(Timeout.Infinite); // serve until the process is stopped
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHttpServer;
import io.github.ishharness.HttpAgentAdapter;
import io.github.ishharness.IshClient;

public class StreamingHttpServerRecipe {
  public static void main(String[] args) throws Exception {
    try (var client = IshClient.load()) {
      var adapter = new HttpAgentAdapter("api_agent", prompt -> {
        try (var request = new IshClient.AgentRequest(
                "gpt-4o-mini",
                "Serve agent requests over HTTP clearly and concisely.",
                prompt)
            .provider("openai_chat")) {
          return client.runAgent(request);
        }
      });

      try (var server = new AgentHttpServer(client, adapter, "127.0.0.1", 8000, "dev-token",
          1_048_576, null)) {
        server.start();
        System.out.println("HTTP server listening on port " + server.port());
        Thread.currentThread().join(); // serve until the process is stopped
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
