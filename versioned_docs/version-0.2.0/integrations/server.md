---
id: server
title: HTTP Server
description: "Run a host-native HTTP server for ISH agent sessions, approval responses, and streaming updates."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# HTTP Server

Every SDK includes a host-native agent HTTP server (`HttpServer`). Each one serves a single agent and exposes these routes:

| Route | Purpose |
| --- | --- |
| `GET /health` | Liveness check. |
| `POST /run` | Run the agent on `{"prompt": ...}`. |
| `GET` or `POST /stream` | Stream run events as SSE, or NDJSON when requested. |
| `GET /events` | Stream event-bus messages for a topic, when an `events` tool is served. |
| `GET` or `POST /v1/approvals/{id}`, `/resume/{id}` | Look up or resume a paused approval. |

Rust owns the socket. It binds the address, checks the bearer token and body limit, routes each request, frames responses and event streams, keeps connections alive, times requests out, and cancels the handler of a client that leaves. Your code supplies the handlers that run the agent as `Tool` values, plain functions named by the route they serve (`run`, and optionally `stream`, `events`, `approval_lookup`, `approval_resume`, and `on_approval_required`), so every SDK behaves the same way. `HttpServer` takes the list of tools as its one positional argument; the bind settings (`host`, `port`, `auth_token`, and the webhook settings below) are members of the `HttpServer` itself. The `run` tool receives the `prompt` and returns the agent result as JSON.

The optional control plane (`ish-server`, or `ControlPlaneServer` in-process) is a separate operational service, not this agent HTTP adapter. See [Control Plane Server](./control-plane.md).

The examples below need a configured model provider (here OpenAI) for `/run` to answer.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import json
import urllib.request

from ish import Agent, HttpServer, Tool

agent = Agent(name="api_agent", model="openai:gpt-4o-mini", instructions="Serve agent requests over HTTP.")


def run(arguments, cancellation):
    return {"content": agent.run(arguments["prompt"]).content}


server = HttpServer(
    [Tool("run", "Run the agent on a prompt.", "prompt: string", run)],
    host="127.0.0.1",
    port=0,
    auth_token="dev-token",
)
started = server.start()
print("HTTP server listening at", started.url)

call = urllib.request.Request(
    f"{started.url}/run",
    data=json.dumps({"prompt": "Check the build"}).encode(),
    headers={"Authorization": "Bearer dev-token", "Content-Type": "application/json"},
)
print(urllib.request.urlopen(call).read().decode())

server.stop()
server.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, HttpServer, Tool } from "ish-harness";

const agent = new Agent({ name: "api_agent", model: "openai:gpt-4o-mini", instructions: "Serve agent requests over HTTP." });
const run = (args: Record<string, unknown>) => ({ content: agent.run(String(args.prompt)).content });

const server = new HttpServer(
  [new Tool("run", "Run the agent on a prompt.", "prompt: string", run)],
  { host: "127.0.0.1", port: 0, auth_token: "dev-token" },
);
const started = server.start();
console.log("HTTP server listening at", started.url);

const reply = await fetch(`${started.url}/run`, {
  method: "POST",
  headers: { Authorization: "Bearer dev-token", "Content-Type": "application/json" },
  body: JSON.stringify({ prompt: "Check the build" }),
});
console.log(await reply.text());

server.stop();
server.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::io::{Read, Write};
use std::net::TcpStream;

use ish_harness::{Agent, Cancellation, HttpServer, Tool};
use serde_json::{json, Map, Value};

let agent = Agent::new().name("api_agent").model("openai:gpt-4o-mini").instructions("Serve agent requests over HTTP.");
let run = Tool::new("run", "Run the agent on a prompt.", "prompt: string", move |args: Map<String, Value>, _: Cancellation| {
    Ok(json!({ "content": agent.run(args["prompt"].as_str().unwrap_or_default())?.content }))
});

let server = HttpServer::new([&run]).host("127.0.0.1").port(0).auth_token("dev-token");
let started = server.start()?;
println!("HTTP server listening at {:?}", started.url);

let body = r#"{"prompt":"Check the build"}"#;
let mut stream = TcpStream::connect(("127.0.0.1", started.port.unwrap_or_default() as u16))?;
write!(
    stream,
    "POST /run HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer dev-token\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
    body.len(),
    body
)?;
let mut reply = String::new();
stream.read_to_string(&mut reply)?;
println!("{reply}");

server.stop()?;
server.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"fmt"
	"io"
	"net/http"
	"strings"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

agent := ish.Agent{Name: new("api_agent"), Model: "openai:gpt-4o-mini", Instructions: new("Serve agent requests over HTTP.")}
run := ish.Tool{Name: "run", Description: "Run the agent on a prompt.", Parameters: "prompt: string",
	Function: func(args map[string]any, _ *ish.Cancellation) (any, error) {
		result, err := agent.Run(fmt.Sprint(args["prompt"]))
		if err != nil {
			return nil, err
		}
		return map[string]any{"content": result.Content}, nil
	}}

server := &ish.HttpServer{
	Tools:     []ish.Tool{run},
	Host:      "127.0.0.1",
	Port:      new(0),
	AuthToken: "dev-token",
}
defer server.Close()
started, err := server.Start()
if err != nil {
	panic(err)
}
fmt.Println("HTTP server listening at", *started.URL)

call, err := http.NewRequest("POST", *started.URL+"/run", strings.NewReader(`{"prompt":"Check the build"}`))
if err != nil {
	panic(err)
}
call.Header.Set("Authorization", "Bearer dev-token")
call.Header.Set("Content-Type", "application/json")
reply, err := http.DefaultClient.Do(call)
if err != nil {
	panic(err)
}
defer reply.Body.Close()
body, err := io.ReadAll(reply.Body)
if err != nil {
	panic(err)
}
fmt.Println(string(body))

if _, err := server.Stop(); err != nil {
	panic(err)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text;
using Ish.Harness;

var agent = new Agent { Name = "api_agent", Model = "openai:gpt-4o-mini", Instructions = "Serve agent requests over HTTP." };
var run = new Tool("run", "Run the agent on a prompt.", "prompt: string",
    (args, c) => new { content = agent.Run((string)args["prompt"]!).Content });

using var server = new HttpServer([run], host: "127.0.0.1", port: 0, authToken: "dev-token");
var started = server.Start();
Console.WriteLine($"HTTP server listening at {started.Url}");

using var http = new HttpClient();
http.DefaultRequestHeaders.Add("Authorization", "Bearer dev-token");
var reply = await http.PostAsync($"{started.Url}/run", new StringContent("""{"prompt":"Check the build"}""", Encoding.UTF8, "application/json"));
Console.WriteLine(await reply.Content.ReadAsStringAsync());

server.Stop();
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;

var agent = new Agent().withName("api_agent").withModel("openai:gpt-4o-mini").withInstructions("Serve agent requests over HTTP.");
var run = new Tool("run", "Run the agent on a prompt.", "prompt: string",
    (args, c) -> Map.of("content", agent.run(args.get("prompt").asText()).getContent()));

try (var server = new HttpServer(List.of(run))
    .withHost("127.0.0.1").withPort(0L).withAuthToken("dev-token")) {
  var started = server.start();
  System.out.println("HTTP server listening at " + started.getUrl());

  var call = HttpRequest.newBuilder(URI.create(started.getUrl() + "/run"))
      .header("Authorization", "Bearer dev-token")
      .header("Content-Type", "application/json")
      .POST(HttpRequest.BodyPublishers.ofString("{\"prompt\":\"Check the build\"}"))
      .build();
  System.out.println(HttpClient.newHttpClient().send(call, HttpResponse.BodyHandlers.ofString()).body());

  server.stop();
}
```

</TabItem>
</Tabs>

`port: 0` binds a free port; `start` returns the bound address (`url`, `host`, `port`), and `stop` closes the server and reports whether it drained. `address()` returns the bound address at any time after `start`. Close the server with `close()` when you are done. The block starts the server, calls `/run` once with the bearer token, and stops it; a real service starts it and waits until the process is stopped.

## Bind, request, and route checks

`HttpServer` applies the shared Rust bind, request, and route checks to every connection: it validates the bind address against the auth token, checks the bearer token and the body size of each request, and routes the request to the tool that serves it. The same rules frame responses, event streams, and approval webhooks in every SDK. These checks are part of the server, not separate public calls.

## Deployment notes

- Non-loopback binds (`0.0.0.0` or external interfaces) require a bearer authentication token. `HttpServer` rejects a non-loopback bind without one.
- With an auth token set, every route (including `/health`) requires `Authorization: Bearer <token>`.
- Put TLS termination and rate limiting at a reverse proxy or API gateway.
- Set bounded request-body sizes and timeouts. Rust normalizes the request-read timeout for every SDK: 15 seconds by default, with a 100 ms minimum.
- Approval-webhook delivery defaults to 5 seconds; Rust clamps finite webhook timeouts to 100 ms–30 seconds.
- Host transports enforce request-read deadlines; transport-specific behavior after a timeout can differ.
- In every SDK, `HttpServer` is a handle over the Rust HTTP server: Rust binds the socket, authenticates, routes, frames responses, and times requests out. The C# `HttpServer` is in the base `Ish.Harness` package and needs no ASP.NET Core.
- Validate `auth_token` handling before public exposure.

## Approval webhooks

Every SDK's HTTP server supports an optional approval webhook URL and public base URL: the `webhook_url` and `public_base_url` members of the server (`WebhookUrl` and `PublicBaseUrl` in Go and C#, `withWebhookUrl` and `withPublicBaseUrl` in Java). Rust builds the canonical approval notification and delivers it with a bounded timeout and concurrency.

A `202 approval_required` response includes `resume_url`. Rust builds it from the configured public base URL and the approval snapshot identifier, so the approval can be resumed through the server API.
