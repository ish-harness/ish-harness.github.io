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
| `GET` or `POST /stream` | Stream run events as SSE, or NDJSON when requested. Another method is answered 405 with `Allow: GET, POST`. |
| `GET /events` | Stream event-bus messages for a topic, when an `events` tool is served. |
| `GET` or `POST /v1/approvals/{id}`, `/resume/{id}` | Look up or resume a paused approval. |

Rust owns the socket. It binds the address, checks the bearer token and body limit, routes each request, frames responses and event streams, keeps connections alive, times requests out, and cancels the handler of a client that leaves. Your code supplies the handlers that run the agent as `Tool` values, plain functions named by the route they serve (`run`, and optionally `stream`, `events`, `approval_lookup`, `approval_resume`, and `on_approval_required`), so every SDK behaves the same way. `HttpServer` takes the list of tools as its one positional argument; the bind settings (`host`, `port`, `auth_token`, and the webhook settings below) are its options: keyword arguments in Python, an options object in TypeScript, named arguments in C#, and an `HttpServerOptionsInit` value in Go, Rust, and Java. The constructor creates the server handle and raises the Rust error if it cannot; `start` binds the socket. The `run` tool receives the `prompt` and returns the agent result as JSON.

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

use ish_harness::{Agent, Cancellation, HttpServer, HttpServerOptionsInit, Tool};
use serde_json::{json, Map, Value};

let agent = Agent::new().name("api_agent").model("openai:gpt-4o-mini").instructions("Serve agent requests over HTTP.");
let run = Tool::new("run", "Run the agent on a prompt.", "prompt: string", move |args: Map<String, Value>, _: Cancellation| {
    Ok(json!({ "content": agent.run(args["prompt"].as_str().unwrap_or_default())?.content }))
});

let server = HttpServer::new([&run], HttpServerOptionsInit::new().host("127.0.0.1").port(0).auth_token("dev-token"))?;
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

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

agent := ish.Agent{Name: new("api_agent"), Model: "openai:gpt-4o-mini", Instructions: new("Serve agent requests over HTTP.")}
run := ish.Tool{Name: "run", Description: "Run the agent on a prompt.", Parameters: "prompt: string",
	Function: func(args map[string]any, _ *ish.Cancellation) (any, error) {
		result, err := agent.Run(fmt.Sprint(args["prompt"]))
		if err != nil {
			return nil, err
		}
		return map[string]any{"content": result.Content}, nil
	}}

server := must(ish.NewHttpServer([]ish.Tool{run}, ish.HttpServerOptionsInit{
	Host:      "127.0.0.1",
	Port:      new(0),
	AuthToken: new("dev-token"),
}))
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

try (var server = new HttpServer(List.of(run), new HttpServerOptionsInit()
    .withHost("127.0.0.1").withPort(0L).withAuthToken("dev-token"))) {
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

## Serve the session API with `Agent.serve_http`

`HttpServer` serves handler tools that you write. To serve an agent's own session API over HTTP instead, call `Agent.serve_http` (`serveHttp` in TypeScript and Java, `ServeHttp` in Go and C#). Rust binds the socket and serves `POST /api/sessions` and the routes under `/api/sessions/{id}` (prompt, events, config, permissions, mode, jobs), the same operations an `AgentSession` offers in process. The call returns an `AgentHttpServer`: `address()` returns the bound `host`, `port`, and `url`, and `close()` stops the server (it is idempotent). The options are `host` (default `127.0.0.1`), `port` (`0`, the default, picks a free port), `auth_token`, limits for requests, connections and sessions, and three opt-ins for what a client may choose; [HTTP routes](../ui/http-routes-and-errors#options-of-serve_http) lists them with their defaults. Binding beyond loopback needs an `auth_token`, and with one set every route needs `Authorization: Bearer <token>`.

The block starts the server on a free port, creates a session once without the token and once with it, and closes the server. It prints `without token: 401` and `with token: 200`.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import urllib.error
import urllib.request

from ish import Agent

agent = Agent(name="session_agent", model="openai:gpt-4o-mini")
server = agent.serve_http(host="127.0.0.1", port=0, auth_token="dev-token")
address = server.address()


def create_session(token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    call = urllib.request.Request(f"{address.url}/api/sessions", data=b"{}", headers=headers)
    try:
        return urllib.request.urlopen(call).status
    except urllib.error.HTTPError as error:
        return error.code


print("without token:", create_session())
print("with token:", create_session("dev-token"))
server.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ name: "session_agent", model: "openai:gpt-4o-mini" });
const server = agent.serveHttp({ host: "127.0.0.1", port: 0, auth_token: "dev-token" });
const address = server.address();

async function createSession(token?: string): Promise<number> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const reply = await fetch(`${address.url}/api/sessions`, { method: "POST", headers, body: "{}" });
  return reply.status;
}

console.log("without token:", await createSession());
console.log("with token:", await createSession("dev-token"));
server.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::io::{Read, Write};
use std::net::TcpStream;

use ish_harness::types::{SessionHttpServerOptions, SessionServeHttpRequest};
use ish_harness::Agent;

let agent = Agent::new().name("session_agent").model("openai:gpt-4o-mini");
let server = agent.serve_http_with(
    SessionServeHttpRequest::new().options(SessionHttpServerOptions::new().host("127.0.0.1").port(0).auth_token("dev-token")),
)?;
let address = server.address()?;

let create_session = |token: Option<&str>| -> std::io::Result<String> {
    let auth = token.map(|t| format!("Authorization: Bearer {t}\r\n")).unwrap_or_default();
    let mut stream = TcpStream::connect(("127.0.0.1", address.port as u16))?;
    write!(
        stream,
        "POST /api/sessions HTTP/1.1\r\nHost: 127.0.0.1\r\n{auth}Content-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{{}}"
    )?;
    let mut reply = String::new();
    stream.read_to_string(&mut reply)?;
    Ok(reply.split_whitespace().nth(1).unwrap_or_default().to_string())
};

println!("without token: {}", create_session(None)?);
println!("with token: {}", create_session(Some("dev-token"))?);
server.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"fmt"
	"net/http"
	"strings"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

agent := ish.Agent{Name: new("session_agent"), Model: "openai:gpt-4o-mini"}
server := must(agent.ServeHttpWith(types.SessionHttpServerOptions{Host: "127.0.0.1", Port: new(0), AuthToken: new("dev-token")}))
address := must(server.Address())

createSession := func(token string) int {
	call, err := http.NewRequest("POST", address.URL+"/api/sessions", strings.NewReader("{}"))
	if err != nil {
		panic(err)
	}
	call.Header.Set("Content-Type", "application/json")
	if token != "" {
		call.Header.Set("Authorization", "Bearer "+token)
	}
	reply, err := http.DefaultClient.Do(call)
	if err != nil {
		panic(err)
	}
	defer reply.Body.Close()
	return reply.StatusCode
}

fmt.Println("without token:", createSession(""))
fmt.Println("with token:", createSession("dev-token"))
if err := server.Close(); err != nil {
	panic(err)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text;
using Ish.Harness;

var agent = new Agent { Name = "session_agent", Model = "openai:gpt-4o-mini" };
using var server = agent.ServeHttp(host: "127.0.0.1", port: 0, authToken: "dev-token");
var address = server.Address();
using var http = new HttpClient();

async Task<int> CreateSession(string? token)
{
    var call = new HttpRequestMessage(HttpMethod.Post, $"{address.Url}/api/sessions")
    {
        Content = new StringContent("{}", Encoding.UTF8, "application/json"),
    };
    if (token != null) call.Headers.Add("Authorization", $"Bearer {token}");
    return (int)(await http.SendAsync(call)).StatusCode;
}

Console.WriteLine($"without token: {await CreateSession(null)}");
Console.WriteLine($"with token: {await CreateSession("dev-token")}");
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

var agent = new Agent().withName("session_agent").withModel("openai:gpt-4o-mini");
try (var server = agent.serveHttp(new SessionServeHttpRequest().withOptions(
    new SessionHttpServerOptions().withHost("127.0.0.1").withPort(0L).withAuthToken("dev-token")))) {
  var address = server.address();
  var client = HttpClient.newHttpClient();
  for (var token : new String[] {null, "dev-token"}) {
    var call = HttpRequest.newBuilder(URI.create(address.getUrl() + "/api/sessions"))
        .header("Content-Type", "application/json")
        .POST(HttpRequest.BodyPublishers.ofString("{}"));
    if (token != null) call.header("Authorization", "Bearer " + token);
    var status = client.send(call.build(), HttpResponse.BodyHandlers.ofString()).statusCode();
    System.out.println((token == null ? "without token: " : "with token: ") + status);
  }
}
```

</TabItem>
</Tabs>

## Bind, request, and route checks

`HttpServer` applies the shared Rust bind, request, and route checks to every connection: it validates the bind address against the auth token, checks the bearer token and the body size of each request, and routes the request to the tool that serves it. The same rules frame responses, event streams, and approval webhooks in every SDK. These checks are part of the server, not separate public calls.

The server also refuses requests that a web page open in the user's browser could send to it, so a page from another
site cannot run the agent on a local server:

- **Host:** when the server is bound to a loopback address, the `Host` header must name it as `localhost`, `127.0.0.1`
  (or another loopback address) or `[::1]`, with its port. A page that points its own DNS name at 127.0.0.1 sends its
  own name and is refused. A server bound to another address skips this check (it needs an auth token anyway).
- **Origin:** a request that carries `Origin` is accepted only when it names the same host name and port as the `Host`
  header. `http://localhost:4100` with `Host: 127.0.0.1:4100` is refused. An origin without a port means its scheme's
  default, 80 or 443. An `https://` origin is accepted only on a non-loopback bind, for a TLS proxy in front of the
  server. The server grants no cross-origin access, so a CORS preflight is refused and no `Access-Control-*` header is
  sent.
- **`Sec-Fetch-Site`:** `cross-site` and `same-site` are refused; `none` (a URL typed into the address bar) is accepted
  only on reads (`/health`, `/events` and an approval lookup); `same-origin` is accepted. Clients that are not browsers
  do not send the header.
- **Body type:** a request with a body must send `Content-Type: application/json` (parameters such as `charset` are
  allowed).

A refused request gets 403 (Host, Origin, `Sec-Fetch-Site`) or 415 (body type) with a JSON `error` message, and a
repeated `Host`, `Origin` or `Sec-Fetch-Site` header gets 400. A refusal sent before the whole request was read is
delivered before the connection closes, so the client sees the status instead of a reset. Every client therefore sends
JSON bodies with the header:

```sh
curl -H "Authorization: Bearer dev-token" -H "Content-Type: application/json" \
  -X POST http://127.0.0.1:8000/run -d '{"prompt":"Check the build"}'
```

### How requests are read

`HttpServer` and `serve_http` read HTTP requests by the same strict rules. Common HTTP clients already follow them; a
client you write by hand must too:

- The method is in uppercase, the version is HTTP/1.1 or HTTP/1.0, and the target has no control character and no
  fragment (`#...`); anything else is 400. When the target is an absolute URL, its host replaces the `Host` header.
- A request head may be up to 64 KiB; a larger one is 431.
- Lines end in CRLF. A line feed or carriage return on its own is 400, in the head and in a chunked body.
- A header name is a token, and a value has no control character but tab. Only spaces and tabs may surround a value.
- A chunk size is hexadecimal digits, with an optional `;extension`; the line may be up to 1 KiB.
- A request with both `Transfer-Encoding` and `Content-Length`, with two different `Content-Length` values, or with a
  `Transfer-Encoding` other than one `chunked`, is 400. So is an HTTP/1.0 request with `Transfer-Encoding`.
- `Expect: 100-continue` is answered `100 Continue` only after the token, the browser checks and the declared length have
  passed. Any other `Expect` is 417.
- A client that stops sending inside a head or a body and closes its side is answered 400. A client that closes only
  its sending side after a whole request is still answered. Its run is cancelled when the connection is reset or a write
  to it fails; to find that out, such a client now and then gets a `100 Continue` response, a comment line in an event
  stream or a space before the next NDJSON record.
- The head of a request is checked first, then the bearer token, and only then the rest: a malformed head is 400 or 431
  even without a token, and every other problem of a request without the token is 401.
- A `HEAD` request gets the response head only, with the `Content-Length` of the full response. No route of either
  server is served for `HEAD`: `HttpServer` answers 404 (405 on `/stream`), `serve_http` 405.

A stream is sent in chunks to an HTTP/1.1 client. An HTTP/1.0 client gets it without chunking, ended by the connection
closing. An NDJSON stream keeps an HTTP/1.1 connection open for the next request unless the client asks to close it.

### Connections and time limits

A server serves at most 256 connections at once by default. One more is answered 503 with
`{"code":"invalid_request","error":"the server is serving its maximum number of connections"}`. Event streams may hold
all but an eighth of them (224 of 256), so short requests always find room.

| Option of `HttpServer` | Default | Accepted | Limits |
| --- | --- | --- | --- |
| `max_connections` | 256 | 2 to 10,000 | Connections served at once. |
| `request_timeout_seconds` | 15 | up to 86,400; a smaller value than 0.1 becomes 0.1 | The time from a request's first byte to the end of its body (408 when it passes), the time a connection may stay idle between two requests, and the time a client may take to read a response. |
| `handler_timeout_ms` | not set | up to 86,400,000; `0` for no limit | How long your handler may take (504, `handler_timeout`; a stream that has started ends). When it is not set, `run`, `approval_lookup` and `approval_resume` may take as long as the request timeout, and one that takes longer fails with `context deadline exceeded` (500, or 404 for a lookup); a stream has no limit. |
| `keepalive_seconds` | 15 | up to 86,400; `0` for the default | Silence on `/events` before a keepalive comment is sent. |
| `max_body_bytes` | 1 MiB | any; `0` refuses every body | The size of a request body (413). |

A value above its maximum fails with `invalid_argument`.

A client must read a whole response within the request timeout. A client that reads too slowly is disconnected when it
passes, on every system. On an event stream the limit applies to each event, so a stream may stay open as long as its
client keeps reading.

## Deployment notes

- Non-loopback binds (`0.0.0.0` or external interfaces) require a bearer authentication token. `HttpServer` rejects a non-loopback bind without one.
- With an auth token set, every route (including `/health`) requires `Authorization: Bearer <token>`. The token must be non-empty visible ASCII without spaces, or the server does not start. A request with more than one `Authorization` header is answered 401.
- Put TLS termination and rate limiting at a reverse proxy or API gateway.
- Set bounded request-body sizes and timeouts. Rust normalizes the request-read timeout for every SDK: 15 seconds by default, with a 100 ms minimum. See [connections and time limits](#connections-and-time-limits).
- Approval-webhook delivery defaults to 5 seconds; Rust clamps finite webhook timeouts to 100 ms–30 seconds.
- In every SDK, `HttpServer` is a handle over the Rust HTTP server: Rust binds the socket, authenticates, routes, frames responses, and times requests out. The C# `HttpServer` is in the base `Ish.Harness` package and needs no ASP.NET Core.
- Validate `auth_token` handling before public exposure.

## Approval webhooks

Every SDK's HTTP server supports an optional approval webhook URL and public base URL: the `webhook_url` and `public_base_url` options of the server (`WebhookUrl` and `PublicBaseUrl` of `HttpServerOptionsInit` in Go, `withWebhookUrl` and `withPublicBaseUrl` of `HttpServerOptionsInit` in Java, `webhookUrl` and `publicBaseUrl` in C#). Rust builds the canonical approval notification and delivers it with a bounded timeout and concurrency.

A run that pauses for approval is answered 202 also when `on_approval_required` or the webhook fails; the failure is
written as a [warning](../interceptors/observability#warnings-on-stderr). The webhook is sent after the answer.

A `202 approval_required` response includes `resume_url`. Rust builds it from the configured public base URL and the approval snapshot identifier, so the approval can be resumed through the server API.
