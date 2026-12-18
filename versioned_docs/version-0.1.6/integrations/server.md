---
id: server
title: HTTP Server
description: "Run a host-native HTTP server for ISH agent sessions, approval responses, and streaming updates."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# HTTP Server

Every SDK includes a host-native agent HTTP server (`AgentHttpServer`). Each one serves a single agent and exposes these routes:

| Route | Purpose |
| --- | --- |
| `GET /health` | Liveness check. |
| `POST /run` | Run the agent on `{"prompt": ...}`. |
| `GET` or `POST /stream` | Stream run events as SSE, or NDJSON when requested. |
| `GET /events` | Stream event-bus messages for a topic, when an `events` handler is served. |
| `GET` or `POST /v1/approvals/{id}`, `/resume/{id}` | Look up or resume a paused approval. |

Rust owns the socket. It binds the address, checks the bearer token and body limit, routes each request, frames responses and event streams, keeps connections alive, times requests out, and cancels the handler of a client that leaves. Your code supplies the handlers that run the agent as `ToolHandler` values keyed by name (`run`, and optionally `stream`, `events`, `approval_lookup`, `approval_resume`, and `on_approval_required`), so every SDK behaves the same way. `client.open_http_server(request, handlers)` takes them, and `HttpServerOpenRequest.handlers` lists the names you serve (`run` is required). The `run` handler receives the `prompt` and returns the agent result as JSON.

The optional control plane (`ish-server`, or `ControlPlaneServer` in-process) is a separate operational service, not this agent HTTP adapter. See [Control Plane Server](./control-plane.md).

The examples below need a configured model provider (here OpenAI) for `/run` to answer.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import json
import urllib.request

from ish import AgentHandlers, AgentRunRequest, HttpServerOpenRequest, HttpServerOptions, HttpServerStartRequest
from ish import HttpServerStopRequest, ModelConfig, ToolHandler


def run(name, arguments, cancellation):
    request = AgentRunRequest(
        agent_name="api_agent",
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        system_prompt="Serve agent requests over HTTP.",
        user_prompt=arguments["prompt"],
    )
    return {"content": client.agent_run(request, AgentHandlers()).content}


server = client.open_http_server(
    HttpServerOpenRequest(handlers=["run"], options=HttpServerOptions(host="127.0.0.1", port=0, auth_token="dev-token")),
    {"run": ToolHandler.blocking(run)},
)
started = server.start(HttpServerStartRequest())
print("HTTP server listening at", started.url)

call = urllib.request.Request(
    f"{started.url}/run",
    data=json.dumps({"prompt": "Check the build"}).encode(),
    headers={"Authorization": "Bearer dev-token", "Content-Type": "application/json"},
)
print(urllib.request.urlopen(call).read().decode())

server.stop(HttpServerStopRequest())
server.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { ToolHandler } from "ish-harness";

const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };
const run = ToolHandler.blocking((_name, args) => {
  const response = client.agentRun({
    agent_name: "api_agent",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    system_prompt: "Serve agent requests over HTTP.",
    user_prompt: (args as { prompt: string }).prompt,
  }, handlers);
  return { content: response.content };
});

const server = client.openHttpServer(
  { handlers: ["run"], options: { host: "127.0.0.1", port: 0, auth_token: "dev-token" } },
  { run },
);
const started = server.start({});
console.log("HTTP server listening at", started.url);

const reply = await fetch(`${started.url}/run`, {
  method: "POST",
  headers: { Authorization: "Bearer dev-token", "Content-Type": "application/json" },
  body: JSON.stringify({ prompt: "Check the build" }),
});
console.log(await reply.text());

server.stop({});
server.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;
use std::io::{Read, Write};
use std::net::TcpStream;

use ish_harness::{AgentHandlers, AgentRunRequest, HttpServerOpenRequest, HttpServerOptions, HttpServerStartRequest};
use ish_harness::{HttpServerStopRequest, ModelConfig, ToolHandler};
use serde_json::json;

let agent_client = client.clone();
let run = ToolHandler::blocking(move |_name, arguments, _cancel| {
    let request = AgentRunRequest {
        agent_name: Some("api_agent".into()),
        model: Some(ModelConfig { provider: Some("openai_chat".into()), name: Some("gpt-4o-mini".into()), ..Default::default() }),
        system_prompt: Some("Serve agent requests over HTTP.".into()),
        user_prompt: arguments["prompt"].as_str().map(String::from),
        ..Default::default()
    };
    let response = agent_client.agent_run(request, AgentHandlers::default(), None)?;
    Ok(json!({ "content": response.content }))
});

let server = client.open_http_server(
    HttpServerOpenRequest {
        handlers: Some(vec!["run".into()]),
        options: Some(HttpServerOptions {
            host: Some("127.0.0.1".into()),
            port: Some(0),
            auth_token: Some("dev-token".into()),
            ..Default::default()
        }),
    },
    BTreeMap::from([("run".to_string(), run)]),
)?;
let started = server.start(HttpServerStartRequest::default())?;
println!("HTTP server listening at {:?}", started.url);

let body = r#"{"prompt":"Check the build"}"#;
let mut stream = TcpStream::connect(("127.0.0.1", started.port.ok_or("no port")? as u16))?;
write!(
    stream,
    "POST /run HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer dev-token\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
    body.len(),
    body
)?;
let mut reply = String::new();
stream.read_to_string(&mut reply)?;
println!("{reply}");

server.stop(HttpServerStopRequest::default())?;
server.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"context"
	"fmt"
	"io"
	"net/http"
	"strings"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

run := ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
	prompt, _ := arguments.(map[string]any)["prompt"].(string)
	response, err := client.AgentRun(ctx, ish.AgentRunRequest{
		AgentName:    new("api_agent"),
		Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new("Serve agent requests over HTTP."),
		UserPrompt:   &prompt,
	}, ish.AgentHandlers{})
	if err != nil {
		return nil, err
	}
	return map[string]any{"content": response.Content}, nil
})

server, err := client.OpenHttpServer(ish.HttpServerOpenRequest{
	Handlers: []ish.HttpServerOpenRequestHandlersItem{ish.HttpServerOpenRequestHandlersItemRun},
	Options:  &ish.HttpServerOptions{Host: new("127.0.0.1"), Port: new(int64(0)), AuthToken: new("dev-token")},
}, map[string]ish.ToolHandler{"run": run})
if err != nil {
	panic(err)
}
defer server.Close()
started, err := server.Start(ish.HttpServerStartRequest{})
if err != nil {
	panic(err)
}
fmt.Println("HTTP server listening at", *started.Url)

call, err := http.NewRequest("POST", *started.Url+"/run", strings.NewReader(`{"prompt":"Check the build"}`))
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

if _, err := server.Stop(ish.HttpServerStopRequest{}); err != nil {
	panic(err)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text;
using System.Text.Json;
using Ish.Harness;

var run = ToolHandler.Blocking((name, arguments, cancellationToken) =>
{
    var response = client.AgentRun(new AgentRunRequest
    {
        AgentName = "api_agent",
        Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
        SystemPrompt = "Serve agent requests over HTTP.",
        UserPrompt = arguments.GetProperty("prompt").GetString(),
    }, new AgentHandlers());
    return JsonSerializer.SerializeToElement(new { content = response.Content });
});

using var server = client.OpenHttpServer(
    new HttpServerOpenRequest
    {
        Handlers = ["run"],
        Options = new HttpServerOptions { Host = "127.0.0.1", Port = 0, AuthToken = "dev-token" },
    },
    new Dictionary<string, ToolHandler> { ["run"] = run });
var started = server.Start(new HttpServerStartRequest());
Console.WriteLine($"HTTP server listening at {started.Url}");

using var http = new HttpClient();
http.DefaultRequestHeaders.Add("Authorization", "Bearer dev-token");
var reply = await http.PostAsync($"{started.Url}/run", new StringContent("""{"prompt":"Check the build"}""", Encoding.UTF8, "application/json"));
Console.WriteLine(await reply.Content.ReadAsStringAsync());

server.Stop(new HttpServerStopRequest());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;

var mapper = new ObjectMapper();
ToolHandler run = ToolHandler.blocking((name, arguments, cancel) -> {
  var request = new AgentRunRequest()
      .withAgentName("api_agent")
      .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withSystemPrompt("Serve agent requests over HTTP.")
      .withUserPrompt(arguments.get("prompt").asText());
  return mapper.valueToTree(Map.of("content", client.agentRun(request, new AgentHandlers(), null).content()));
});

try (var server = client.openHttpServer(
    new HttpServerOpenRequest()
        .withHandlers(List.of(HttpServerOpenRequestHandlersItem.RUN))
        .withOptions(new HttpServerOptions().withHost("127.0.0.1").withPort(0L).withAuthToken("dev-token")),
    Map.of("run", run))) {
  var started = server.start(new HttpServerStartRequest());
  System.out.println("HTTP server listening at " + started.url().orElse(""));

  var call = HttpRequest.newBuilder(URI.create(started.url().orElseThrow() + "/run"))
      .header("Authorization", "Bearer dev-token")
      .header("Content-Type", "application/json")
      .POST(HttpRequest.BodyPublishers.ofString("{\"prompt\":\"Check the build\"}"))
      .build();
  System.out.println(HttpClient.newHttpClient().send(call, HttpResponse.BodyHandlers.ofString()).body());

  server.stop(new HttpServerStopRequest());
}
```

</TabItem>
</Tabs>

`port: 0` binds a free port; `start` returns the bound address (`url`, `host`, `port`), and `stop` closes the server and reports whether it drained. Close the server handle with `close()` when you are done. The block starts the server, calls `/run` once with the bearer token, and stops it; a real service starts it and waits until the process is stopped.

## Bind, request, and route checks

If you write your own transport, the same Rust bind, request, and route checks are operations of the client: `server.validate_bind`, `server.validate_request`, and `server.route` (`client.server_validate_bind`, `client.server_validate_request`, `client.server_route`). `HttpServerPolicy` groups them with the response, stream, and webhook helpers.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import ServerRouteRequest, ServerValidateBindRequest, ServerValidateRequestRequest

bind = client.server_validate_bind(ServerValidateBindRequest(host="127.0.0.1", port=8000, has_auth_token=True))
print("Bind:", bind.host, bind.port)
check = client.server_validate_request(ServerValidateRequestRequest(
    authorization="Bearer dev-token",
    auth_token="dev-token",
    has_content_length=True,
    content_length=28,
    max_body_bytes=1 << 20,
))
print("Request allowed:", check.allowed, check.status)
route = client.server_route(ServerRouteRequest(
    method="POST",
    target="/run",
    body='{"prompt":"Check the build"}',
    accept="application/json",
))
print("Route:", route.action, route.prompt)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
const bind = client.serverValidateBind({ host: "127.0.0.1", port: 8000, has_auth_token: true });
console.log("Bind:", bind.host, bind.port);
const check = client.serverValidateRequest({
  authorization: "Bearer dev-token",
  auth_token: "dev-token",
  has_content_length: true,
  content_length: 28,
  max_body_bytes: 1 << 20,
});
console.log("Request allowed:", check.allowed, check.status);
const route = client.serverRoute({
  method: "POST",
  target: "/run",
  body: '{"prompt":"Check the build"}',
  accept: "application/json",
});
console.log("Route:", route.action, route.prompt);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{ServerRouteRequest, ServerValidateBindRequest, ServerValidateRequestRequest};

let bind = client.server_validate_bind(ServerValidateBindRequest {
    host: Some("127.0.0.1".into()),
    port: Some(8000),
    has_auth_token: Some(true),
    ..Default::default()
})?;
println!("Bind: {} {}", bind.host, bind.port);
let check = client.server_validate_request(ServerValidateRequestRequest {
    authorization: Some("Bearer dev-token".into()),
    auth_token: Some("dev-token".into()),
    has_content_length: Some(true),
    content_length: Some(28),
    max_body_bytes: Some(1 << 20),
    ..Default::default()
})?;
println!("Request allowed: {} {}", check.allowed, check.status);
let route = client.server_route(ServerRouteRequest {
    method: Some("POST".into()),
    target: Some("/run".into()),
    body: Some(r#"{"prompt":"Check the build"}"#.into()),
    accept: Some("application/json".into()),
    ..Default::default()
})?;
println!("Route: {:?} {:?}", route.action, route.prompt);
```

</TabItem>
<TabItem value="go" label="Go">

```go
bind, err := client.ServerValidateBind(ish.ServerValidateBindRequest{Host: new("127.0.0.1"), Port: new(int64(8000)), HasAuthToken: new(true)})
if err != nil {
	panic(err)
}
fmt.Println("Bind:", bind.Host, bind.Port)
check, err := client.ServerValidateRequest(ish.ServerValidateRequestRequest{
	Authorization:    new("Bearer dev-token"),
	AuthToken:        new("dev-token"),
	HasContentLength: new(true),
	ContentLength:    new(int64(28)),
	MaxBodyBytes:     new(int64(1 << 20)),
})
if err != nil {
	panic(err)
}
fmt.Println("Request allowed:", check.Allowed, check.Status)
route, err := client.ServerRoute(ish.ServerRouteRequest{
	Method: new("POST"),
	Target: new("/run"),
	Body:   new(`{"prompt":"Check the build"}`),
	Accept: new("application/json"),
})
if err != nil {
	panic(err)
}
fmt.Println("Route:", route.Action, *route.Prompt)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var bind = client.ServerValidateBind(new ServerValidateBindRequest { Host = "127.0.0.1", Port = 8000, HasAuthToken = true });
Console.WriteLine($"Bind: {bind.Host} {bind.Port}");
var check = client.ServerValidateRequest(new ServerValidateRequestRequest
{
    Authorization = "Bearer dev-token",
    AuthToken = "dev-token",
    HasContentLength = true,
    ContentLength = 28,
    MaxBodyBytes = 1 << 20,
});
Console.WriteLine($"Request allowed: {check.Allowed} {check.Status}");
var route = client.ServerRoute(new ServerRouteRequest
{
    Method = "POST",
    Target = "/run",
    Body = """{"prompt":"Check the build"}""",
    Accept = "application/json",
});
Console.WriteLine($"Route: {route.Action} {route.Prompt}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var bind = client.serverValidateBind(new ServerValidateBindRequest().withHost("127.0.0.1").withPort(8000L).withHasAuthToken(true));
System.out.println("Bind: " + bind.host() + " " + bind.port());
var check = client.serverValidateRequest(new ServerValidateRequestRequest()
    .withAuthorization("Bearer dev-token")
    .withAuthToken("dev-token")
    .withHasContentLength(true)
    .withContentLength(28L)
    .withMaxBodyBytes(1L << 20));
System.out.println("Request allowed: " + check.allowed() + " " + check.status());
var route = client.serverRoute(new ServerRouteRequest()
    .withMethod("POST")
    .withTarget("/run")
    .withBody("{\"prompt\":\"Check the build\"}")
    .withAccept("application/json"));
System.out.println("Route: " + route.action() + " " + route.prompt().orElse(""));
```

</TabItem>
</Tabs>

## Deployment notes

- Non-loopback binds (`0.0.0.0` or external interfaces) require a bearer authentication token. `client.open_http_server` and `server.validate_bind` (`client.server_validate_bind`) reject a non-loopback bind without one.
- With an auth token set, every route (including `/health`) requires `Authorization: Bearer <token>`.
- Put TLS termination and rate limiting at a reverse proxy or API gateway.
- Set bounded request-body sizes and timeouts. Rust normalizes the request-read timeout for every SDK: 15 seconds by default, with a 100 ms minimum.
- Approval-webhook delivery defaults to 5 seconds; Rust clamps finite webhook timeouts to 100 ms–30 seconds.
- Host transports enforce request-read deadlines; transport-specific behavior after a timeout can differ.
- In every SDK, `AgentHttpServer` is a handle over the Rust HTTP server: Rust binds the socket, authenticates, routes, frames responses, and times requests out. The C# `AgentHttpServer` is in the base `Ish.Harness` package and needs no ASP.NET Core.
- Validate `auth_token` handling before public exposure.

## Approval webhooks

Every SDK's HTTP server supports an optional approval webhook URL and public base URL: the `webhook_url` and `public_base_url` members of `HttpServerOptions` (`WebhookUrl` and `PublicBaseUrl` in Go and C#, `withWebhookUrl` and `withPublicBaseUrl` in Java). Rust builds the canonical approval notification and delivers it with a bounded timeout and concurrency.

A `202 approval_required` response includes `resume_url`. Rust builds it from the configured public base URL and the approval snapshot identifier, so the approval can be resumed through the server API.

