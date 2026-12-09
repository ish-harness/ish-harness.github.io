---
id: server
title: HTTP Server
description: "Run a host-native HTTP server for ISH agent sessions, approval responses, and streaming updates."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# HTTP Server

Python, TypeScript, Go, C#, and Java include a host-native agent HTTP server. Each one serves a single agent and exposes these routes:

| Route | Purpose |
| --- | --- |
| `GET /health` | Liveness check. |
| `POST /run` | Run the agent on `{"prompt": ...}`. |
| `GET` or `POST /stream` | Stream run events as SSE, or NDJSON when requested. |
| `GET /events` | Stream event-bus messages for a topic, when the adapter supports it. |
| `GET` or `POST /v1/approvals/{id}`, `/resume/{id}` | Look up or resume a paused approval. |

The host language owns the socket. Rust validates the bind, checks the bearer token and body limit, routes each request, and plans the response, so every SDK behaves the same way.

Rust provides the shared bind, request, and route policy helpers instead of a packaged agent server. The optional control plane (`ish-server`, or `ControlPlaneServer` in-process) is a separate operational service, not this agent HTTP adapter. See [Control Plane Server](./control-plane.md).

The examples below need a configured model provider (here OpenAI) for `/run` to answer.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, OpenAICompatibleModel
from ish.integrations.server import HTTPServer

agent = Agent(
    name="api_agent",
    model=OpenAICompatibleModel(model="gpt-4o-mini"),
    instructions="Serve agent requests over HTTP.",
)

async def main() -> None:
    server = HTTPServer(agent=agent, host="127.0.0.1", port=8000, auth_token="dev-token")
    await server.serve_forever()

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, AgentHttpServer, IshClient } from "ish-harness";

const client = new IshClient();
const agent = new Agent();

const server = new AgentHttpServer(
  client,
  {
    name: "api_agent",
    run: async (prompt) => {
      const result = await agent.run(prompt, {
        name: "api_agent",
        model: { provider: "openai_chat", name: "gpt-4o-mini" },
        instructions: "Serve agent requests over HTTP.",
      });
      return { content: result.content, trace_id: result.trace_id };
    },
  },
  { host: "127.0.0.1", port: 8000, authToken: "dev-token" },
);

const address = await server.start();
console.log(`HTTP server listening on ${address.host}:${address.port}`);
```

`start()` resolves to the bound address; `stop()` closes the server. `HttpServerPolicy` exposes the same Rust bind, request, and route checks if you write your own transport.

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::data_plane::protocols::{
    plan_http_route, validate_http_request, validate_http_server_bind,
};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Shared bind, request, and route policy for a custom hyper (or other) server.
    validate_http_server_bind("127.0.0.1", true)?;
    validate_http_request("Bearer dev-token", Some("dev-token"), 28, 1 << 20)
        .map_err(|(status, message)| format!("{status} {message}"))?;
    let route = plan_http_route("POST", "/run", br#"{"prompt":"Check the build"}"#, "application/json")?;
    println!("{route}"); // {"action":"run","prompt":"Check the build"}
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

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil { panic(err) }
	defer client.Close()

	agent := ish.NewAgent(client)
	request := func(prompt string) ish.AgentRequest {
		return ish.AgentRequest{Request: ish.AgentRunRequest{
			Model:        &ish.AgentRunRequestModel{Provider: new(ish.AgentRunRequestModelProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Serve agent requests over HTTP."),
			UserPrompt:   new(prompt),
		}}
	}

	server, err := ish.NewAgentHttpServer(client, ish.HTTPAgentAdapter{
		Run: func(ctx context.Context, prompt string) (any, error) { return agent.Run(ctx, request(prompt)) },
		Stream: func(ctx context.Context, prompt string, write ish.HTTPStreamWriter) error {
			_, err := agent.Stream(ctx, request(prompt), func(event map[string]any) { _ = write(event) })
			return err
		},
	}, ish.AgentHttpServerOptions{
		Host: "127.0.0.1", Port: 8000, AuthToken: new("dev-token"),
		MaxBodyBytes: new(int64(1 << 20)), RequestTimeoutSeconds: new(15.0),
	})
	if err != nil { panic(err) }
	addr, err := server.Start() // returns the bound address
	if err != nil { panic(err) }
	defer server.Close(context.Background())

	fmt.Printf("HTTP server listening at http://%s\n", addr)
	select {} // serve until the process is stopped
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness; // AgentHttpServer comes from the Ish.Harness.AspNetCore package

using var ish = new IshClient();
var model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" };

var adapter = new HttpAgentAdapter
{
    Name = "api_agent",
    RunAsync = async (prompt, ct) =>
    {
        var result = await ish.RunAsync(new AgentRunRequest
        {
            Model = model,
            SystemPrompt = "Serve agent requests over HTTP.",
            UserPrompt = prompt,
        }, ct);
        return JsonNode.Parse(result.GetRawText());
    },
};

await using var server = new AgentHttpServer(ish, adapter, "127.0.0.1", 8000, authToken: "dev-token");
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

public class ServerExample {
  public static void main(String[] args) throws Exception {
    try (var ish = IshClient.load()) {
      var adapter =
          new HttpAgentAdapter(
              "api_agent",
              prompt -> {
                try (var request =
                    new IshClient.AgentRequest(
                            "gpt-4o-mini", "Serve agent requests over HTTP.", prompt)
                        .provider("openai_chat")) {
                  return ish.runAgent(request);
                }
              });

      // ops, adapter, host, port, auth token, max body bytes, executor (null: a built-in pool)
      try (var server =
          new AgentHttpServer(ish.ops(), adapter, "127.0.0.1", 8000, "dev-token", 1L << 20, null)) {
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

## Deployment notes

- Non-loopback binds (`0.0.0.0` or external interfaces) require a bearer authentication token. `HttpServerPolicy` and `validate_http_server_bind` reject a non-loopback bind without one.
- With an auth token set, every route (including `/health`) requires `Authorization: Bearer <token>`.
- Put TLS termination and rate limiting at a reverse proxy or API gateway.
- Set bounded request-body sizes and timeouts. Rust normalizes the request-read timeout for every SDK adapter: 15 seconds by default, with a 100 ms minimum.
- Approval-webhook delivery defaults to 5 seconds; Rust clamps finite webhook timeouts to 100 ms–30 seconds.
- Host transports enforce request-read deadlines; transport-specific behavior after a timeout can differ.
- In C#, `AgentHttpServer` lives in the optional `Ish.Harness.AspNetCore` package (`sdks/csharp/aspnet/Ish.Harness.AspNetCore.csproj`), which serves on Kestrel. The base `Ish.Harness` package does not need the ASP.NET Core shared framework.
- Validate `auth_token` handling before public exposure.

## Approval webhooks

All five SDK HTTP servers support an optional approval webhook URL and public base URL (Python `webhook_url` and `public_base_url`, TypeScript `webhookUrl` and `publicBaseUrl`). Rust builds the canonical approval notification and delivers it with a bounded timeout and concurrency.

A `202 approval_required` response includes `resume_url`. Rust builds it from the configured public base URL and the approval snapshot identifier, so the approval can be resumed through the server API.

