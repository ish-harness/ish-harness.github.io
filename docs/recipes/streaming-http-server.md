---
title: HTTP Agent Service & Streaming
description: "End-to-end recipe: expose an ISH agent over HTTP with bearer-token auth, bind validation, and SSE streaming across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 10: HTTP Agent Service & Streaming

> **Step 10 of 10** — Finally, expose your hardened agent behind bearer-token auth, bind validation, and HTTP/SSE endpoints. Previous: [Step 9: Durable Workflow & Crash Replay](./durable-workflow).

Expose an agent over HTTP with **Rust-validated bind addresses, bearer-token auth, body-size limits, and SSE streaming** using each SDK's HTTP server adapter: `AgentHttpServer` in Python, TypeScript, Go, C#, and Java, and the optional `ish-server` crate (built on hyper) in Rust.

:::note[How it runs]
In every SDK, `AgentHttpServer` is a handle over the Rust HTTP server, which owns the socket. The Rust `spawn_studio_server` refuses to start unless the `ISH_ADMIN_API_KEY` environment variable is set.
:::

```mermaid
flowchart LR
    Client["HTTP / SSE Client"] -->|"POST /run or /stream + Bearer Token"| Server["AgentHttpServer"]
    Server -->|"Validate Bind, Auth & Route"| Policy["Rust HTTP Policy"]
    Server -->|"Run / Stream"| Agent["Agent (ish-core)"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, AgentHttpServer, AgentRequest, HttpAgentAdapter, HttpServerOptions, IshClient


async def main() -> None:
    agent = Agent(
        request=AgentRequest(
            agent_name="api_agent",
            model="gpt-4o-mini",
            instructions="Serve agent requests over HTTP clearly and concisely.",
        ),
    )
    # Rust validates the bind address, auth, routes, body limits and SSE framing.
    server = AgentHttpServer(
        IshClient(),
        # Each stream event becomes one SSE frame on POST /stream.
        HttpAgentAdapter(run=agent.run_async, stream=agent.stream_async),
        HttpServerOptions(host="127.0.0.1", port=8000, auth_token="dev-token"),
    )
    try:
        print("HTTP server listening at", server.start()["url"])
        await asyncio.sleep(3600)  # serve until the process is stopped
    finally:
        await server.stop_async()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, AgentHttpServer, IshClient, type JsonValue } from "ish-harness";

async function main(): Promise<void> {
  const client = new IshClient();
  const options = {
    agent_name: "api_agent",
    model: { provider: "openai_chat" as const, name: "gpt-4o-mini" },
    instructions: "Serve agent requests over HTTP clearly and concisely.",
  };
  const agent = new Agent(client, options);

  // Rust validates the bind address, auth, routes, body limits and SSE framing.
  const server = new AgentHttpServer(
    client,
    {
      runAsync: (prompt, signal) => agent.runAsync(prompt, signal),
      // Each StreamEvent becomes one SSE frame on POST /stream.
      streamAsync: async function* (prompt, signal) {
        for await (const event of agent.streamAsync(prompt, signal)) {
          yield { ...event } as JsonValue;
        }
      },
    },
    { host: "127.0.0.1", port: 8000, authToken: "dev-token" },
  );

  const { host, port } = server.start();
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
	client, err := ish.NewClient("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	request := func(prompt string) ish.AgentRequest {
		return ish.AgentRequest{
			AgentName:    new("api_agent"),
			Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Serve agent requests over HTTP clearly and concisely."),
			UserPrompt:   new(prompt),
		}
	}

	server, err := ish.NewAgentHttpServer(client, ish.HTTPAgentAdapter{
		Run: func(ctx context.Context, prompt string) (any, error) {
			return client.Run(ctx, request(prompt))
		},
		Stream: func(ctx context.Context, prompt string, write ish.HTTPStreamWriter) error {
			_, err := client.StreamTo(ctx, request(prompt), ish.EventFunc(func(event ish.StreamEvent) error { return write(event) }))
			return err
		},
	}, ish.HttpServerOptions{
		Host:                  new("127.0.0.1"),
		Port:                  new(int64(8000)),
		AuthToken:             new("dev-token"),
		MaxBodyBytes:          new(int64(1 << 20)),
		RequestTimeoutSeconds: new(15.0),
	})
	if err != nil {
		log.Fatal(err)
	}
	started, err := server.Start()
	if err != nil {
		log.Fatal(err)
	}
	defer server.Stop()

	fmt.Printf("HTTP server listening at %s\n", *started.Url)
	select {} // serve until the process is stopped
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Text.Json.Nodes;
using Ish.Harness;

using var client = new IshClient();

var adapter = new HttpAgentAdapter
{
    RunAsync = async (prompt, ct) =>
    {
        var result = await client.RunAsync(new AgentRequest
        {
            AgentName = "api_agent",
            Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
            SystemPrompt = "Serve agent requests over HTTP clearly and concisely.",
            UserPrompt = prompt,
        }, ct);
        return JsonNode.Parse(result.GetRawText());
    },
};

using var server = new AgentHttpServer(client, adapter, new HttpServerOptions
{
    Host = "127.0.0.1",
    Port = 8000,
    AuthToken = "dev-token",
});
var started = server.Start();
Console.WriteLine($"HTTP server listening at {started.Url}");
await Task.Delay(Timeout.Infinite); // serve until the process is stopped
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHttpServer;
import io.github.ishharness.HttpAgentAdapter;
import io.github.ishharness.HttpServerOptions;
import io.github.ishharness.IshClient;

public class StreamingHttpServerRecipe {
  public static void main(String[] args) throws Exception {
    try (var client = new IshClient()) {
      var adapter = new HttpAgentAdapter(
          (prompt, cancellation) -> {
            {
              var request = new IshClient.AgentRequest( "gpt-4o-mini", "Serve agent requests over HTTP clearly and concisely.", prompt);
              return client.run(request);
            }
          },
          null, null, null, null, null, // stream, events, lookupApproval, resume, onApprovalRequired
          null, null, null, null, null, null); // the async forms of the six callbacks

      var options = HttpServerOptions.builder()
          .host("127.0.0.1").port(8000L).authToken("dev-token").maxBodyBytes(1_048_576L).build();
      var server = new AgentHttpServer(client, adapter, options);
      try {
        var started = server.start();
        System.out.println("HTTP server listening at " + started.url());
        Thread.currentThread().join(); // serve until the process is stopped
      } finally {
        server.stop();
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
