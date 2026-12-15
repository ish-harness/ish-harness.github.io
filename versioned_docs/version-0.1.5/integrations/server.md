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

Rust owns the socket. It binds the address, checks the bearer token and body limit, routes each request, frames responses and event streams, keeps connections alive, times requests out, and cancels the handler of a client that leaves. Your SDK supplies an adapter with the callbacks that run the agent (`run`, and optionally `stream`, `events`, approval lookup and resume, and an approval notification), so every SDK behaves the same way.

The optional control plane (`ish-server`, or `ControlPlaneServer` in-process) is a separate operational service, not this agent HTTP adapter. See [Control Plane Server](./control-plane.md).

The examples below need a configured model provider (here OpenAI) for `/run` to answer.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, AgentHttpServer, AgentRequest, HttpAgentAdapter, HttpServerOptions, IshClient

agent = Agent(
    request=AgentRequest(
        agent_name="api_agent",
        model="gpt-4o-mini",
        instructions="Serve agent requests over HTTP.",
    ),
)

async def main() -> None:
    server = AgentHttpServer(
        IshClient(),
        HttpAgentAdapter(run=agent.run_async, stream=agent.stream_async),
        HttpServerOptions(host="127.0.0.1", port=8000, auth_token="dev-token"),
    )
    print("HTTP server listening at", server.start()["url"])
    try:
        await asyncio.sleep(3600)  # serve until the process is stopped
    finally:
        await server.stop_async()

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, AgentHttpServer, IshClient } from "ish-harness";

const client = new IshClient();
const agent = new Agent(client, {
  agent_name: "api_agent",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Serve agent requests over HTTP.",
});

const server = new AgentHttpServer(
  client,
  {
    runAsync: async (prompt) => {
      const result = await agent.runAsync(prompt);
      return { content: result.content, trace_id: result.trace_id };
    },
  },
  { host: "127.0.0.1", port: 8000, authToken: "dev-token" },
);

const address = server.start();
console.log(`HTTP server listening on ${address.host}:${address.port}`);
```

`start()` returns the bound address; `stop()` closes the server and resolves when it has drained. `HttpServerPolicy` exposes the same Rust bind, request, and route checks if you write your own transport.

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
	client, err := ish.NewClient("")
	if err != nil { panic(err) }
	defer client.Close()

	request := func(prompt string) ish.AgentRequest {
		return ish.AgentRequest{
			Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Serve agent requests over HTTP."),
			UserPrompt:   new(prompt),
		}
	}

	server, err := ish.NewAgentHttpServer(client, ish.HTTPAgentAdapter{
		Run: func(ctx context.Context, prompt string) (any, error) { return client.Run(ctx, request(prompt)) },
		Stream: func(ctx context.Context, prompt string, write ish.HTTPStreamWriter) error {
			_, err := client.StreamTo(ctx, request(prompt), ish.EventFunc(func(event ish.StreamEvent) error { return write(event) }))
			return err
		},
	}, ish.HttpServerOptions{
		Host: new("127.0.0.1"), Port: new(int64(8000)), AuthToken: new("dev-token"),
		MaxBodyBytes: new(int64(1 << 20)), RequestTimeoutSeconds: new(15.0),
	})
	if err != nil { panic(err) }
	started, err := server.Start()
	if err != nil { panic(err) }
	defer server.Stop()

	fmt.Printf("HTTP server listening at %s\n", *started.Url)
	select {} // serve until the process is stopped
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

using var ish = new IshClient();
var model = new ModelProviders(ish).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" });

var adapter = new HttpAgentAdapter
{
    RunAsync = async (prompt, ct) =>
    {
        var result = await ish.RunAsync(new AgentRequest
        {
            Model = model,
            SystemPrompt = "Serve agent requests over HTTP.",
            UserPrompt = prompt,
        }, ct);
        return JsonNode.Parse(result.GetRawText());
    },
};

using var server = new AgentHttpServer(ish, adapter, new HttpServerOptions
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

public class ServerExample {
  public static void main(String[] args) throws Exception {
    try (var ish = new IshClient()) {
      var adapter =
          new HttpAgentAdapter(
              (prompt, cancellation) -> {
                {
                  var request = new IshClient.AgentRequest( "gpt-4o-mini", "Serve agent requests over HTTP.", prompt);
                  return ish.run(request);
                }
              },
              null, null, null, null, null, // stream, events, lookupApproval, resume, onApprovalRequired
              null, null, null, null, null, null); // the async forms of the six callbacks

      var options =
          HttpServerOptions.builder().host("127.0.0.1").port(8000L).authToken("dev-token").build();
      var server = new AgentHttpServer(ish, adapter, options);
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

## Deployment notes

- Non-loopback binds (`0.0.0.0` or external interfaces) require a bearer authentication token. `HttpServerPolicy` and `validate_http_server_bind` reject a non-loopback bind without one.
- With an auth token set, every route (including `/health`) requires `Authorization: Bearer <token>`.
- Put TLS termination and rate limiting at a reverse proxy or API gateway.
- Set bounded request-body sizes and timeouts. Rust normalizes the request-read timeout for every SDK adapter: 15 seconds by default, with a 100 ms minimum.
- Approval-webhook delivery defaults to 5 seconds; Rust clamps finite webhook timeouts to 100 ms–30 seconds.
- Host transports enforce request-read deadlines; transport-specific behavior after a timeout can differ.
- In every SDK, `AgentHttpServer` is a handle over the Rust HTTP server: Rust binds the socket, authenticates, routes, frames responses, and times requests out. The C# `AgentHttpServer` is in the base `Ish.Harness` package and needs no ASP.NET Core.
- Validate `auth_token` handling before public exposure.

## Approval webhooks

All five SDK HTTP servers support an optional approval webhook URL and public base URL (Python `webhook_url` and `public_base_url`, TypeScript `webhookUrl` and `publicBaseUrl`). Rust builds the canonical approval notification and delivers it with a bounded timeout and concurrency.

A `202 approval_required` response includes `resume_url`. Rust builds it from the configured public base URL and the approval snapshot identifier, so the approval can be resumed through the server API.

