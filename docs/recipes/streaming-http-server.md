---
title: HTTP Agent Service & Streaming
description: "End-to-end recipe: expose an ISH agent over HTTP with bearer-token auth, bind validation, and SSE streaming across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 10: HTTP Agent Service & Streaming

> **Step 10 of 10** — Finally, expose your hardened agent behind bearer-token auth, bind validation, and HTTP/SSE endpoints. Previous: [Step 9: Durable Workflow & Crash Replay](./durable-workflow).

Expose an agent over HTTP with **Rust-validated bind addresses, bearer-token auth, body-size limits, and SSE streaming** using `HttpServer`, a value built from the plain-function tools that serve its routes and the bind settings (`host`, `port`, `auth_token`, and so on).

:::note[How it runs]
Rust owns the socket, the bind validation, authentication, routing, body limits, and SSE framing. Your code only serves the tools: `run` answers `POST /run`, and `stream` opens a producer for `GET /stream` that Rust drains with `stream_next` (one event per call, `{"events": [event], "done": false}`, then `done: true`) and releases with `stream_close`. Every call carries the HTTP request's `request_id`, which keys the open producer. The `stream_next` and `stream_close` tools are named by the producer contract: Rust finds them by name.
:::

```mermaid
flowchart LR
    Client["HTTP / SSE Client"] -->|"POST /run or GET /stream + Bearer Token"| Server["HttpServer"]
    Server -->|"Validate Bind, Auth & Route"| Policy["Rust HTTP Policy"]
    Server -->|"run / stream tools"| Agent["Agent (ish-core)"]
```

---

## Complete Example (All 6 Languages)

Each program serves until the process is stopped. A `/run` that takes longer than 15 seconds fails with 500; set `handler_timeout_ms` for longer runs (see [time limits](../integrations/server#connections-and-time-limits)). Call it with the token: `curl -H "Authorization: Bearer dev-token" -H "Content-Type: application/json" -X POST localhost:8000/run -d '{"prompt":"hello"}'` for a run (a body must be sent as `application/json`), and `curl -N -H "Authorization: Bearer dev-token" "localhost:8000/stream?prompt=hello"` for the event stream.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```python
import time

from ish import Agent, HttpServer, Tool

agent = Agent(
    name="api_agent",
    model="openai:gpt-4o-mini",
    instructions="Serve agent requests over HTTP clearly and concisely.",
)
streams = {}


def run(arguments, cancellation):
    result = agent.run(arguments["prompt"])
    return {"content": result.content, "trace_id": result.trace_id}


def open_stream(arguments, cancellation):
    streams[arguments["request_id"]] = agent.stream(arguments["prompt"])


def next_event(arguments, cancellation):
    event = streams[arguments["request_id"]].next()  # each event becomes one SSE frame on GET /stream
    return {"events": [] if event is None else [event], "done": event is None}


def close_stream(arguments, cancellation):
    streams.pop(arguments["request_id"]).close()


tools = [
    Tool("run", "Answer POST /run.", "prompt: string, request_id: string", run),
    Tool("stream", "Open the producer for GET /stream.", "prompt: string, request_id: string", open_stream),
    Tool("stream_next", "Next event of an open stream.", "request_id: string", next_event),
    Tool("stream_close", "Release an open stream.", "request_id: string", close_stream),
]

# Rust validates the bind address, auth, routes, body limits and SSE framing.
server = HttpServer(
    tools,
    host="127.0.0.1",
    port=8000,
    auth_token="dev-token",
)
started = server.start()
print("HTTP server listening at", started.url)
time.sleep(3600)  # serve until the process is stopped
server.stop()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```typescript
import { Agent, AgentStream, HttpServer, Tool } from "ish-harness";

const agent = new Agent({
  name: "api_agent",
  model: "openai:gpt-4o-mini",
  instructions: "Serve agent requests over HTTP clearly and concisely.",
});
const streams = new Map<string, AgentStream>();
type Call = Record<string, unknown>;

const tools = [
  new Tool("run", "Answer POST /run.", "prompt: string, request_id: string", (args: Call) => {
    const result = agent.run(String(args.prompt));
    return { content: result.content, trace_id: result.trace_id };
  }),
  new Tool("stream", "Open the producer for GET /stream.", "prompt: string, request_id: string", (args: Call) => {
    streams.set(String(args.request_id), agent.stream(String(args.prompt)));
    return null;
  }),
  // Each event becomes one SSE frame on GET /stream.
  new Tool("stream_next", "Next event of an open stream.", "request_id: string", (args: Call) => {
    const event = streams.get(String(args.request_id))?.next();
    return { events: event == null ? [] : [event], done: event == null };
  }),
  new Tool("stream_close", "Release an open stream.", "request_id: string", (args: Call) => {
    streams.get(String(args.request_id))?.close();
    streams.delete(String(args.request_id));
    return null;
  }),
];

// Rust validates the bind address, auth, routes, body limits and SSE framing.
const server = new HttpServer(tools, { host: "127.0.0.1", port: 8000, auth_token: "dev-token" });
const started = server.start();
console.log("HTTP server listening at", started.url);
await new Promise(() => {}); // serve until the process is stopped
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```rust
use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use ish_harness::errors::Error;
use ish_harness::{Agent, AgentStream, Cancellation, HttpServer, HttpServerOptionsInit, Tool};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

fn agent() -> Agent {
    Agent::new()
        .name("api_agent")
        .model("openai:gpt-4o-mini")
        .instructions("Serve agent requests over HTTP clearly and concisely.")
}

fn arg(args: &Args, key: &str) -> String {
    args[key].as_str().unwrap_or_default().to_string()
}

fn main() -> Result<(), Error> {
    let streams: Arc<Mutex<HashMap<String, AgentStream>>> = Arc::default();

    let run = Tool::new("run", "Answer POST /run.", "prompt: string, request_id: string", |args: Args, _: Cancellation| {
        let result = agent().run(arg(&args, "prompt"))?;
        Ok(json!({"content": result.content, "trace_id": result.trace_id}))
    });

    let open_streams = streams.clone();
    let open_stream = Tool::new("stream", "Open the producer for GET /stream.", "prompt: string, request_id: string",
        move |args: Args, _: Cancellation| {
            let stream = agent().stream(arg(&args, "prompt"))?;
            open_streams.lock().unwrap().insert(arg(&args, "request_id"), stream);
            Ok(Value::Null)
        });

    // Each event becomes one SSE frame on GET /stream.
    let next_streams = streams.clone();
    let next_event = Tool::new("stream_next", "Next event of an open stream.", "request_id: string",
        move |args: Args, _: Cancellation| {
            let event = match next_streams.lock().unwrap().get(&arg(&args, "request_id")) {
                Some(stream) => stream.next()?,
                None => None,
            };
            Ok(json!({"events": event.iter().collect::<Vec<_>>(), "done": event.is_none()}))
        });

    let close_streams = streams.clone();
    let close_stream = Tool::new("stream_close", "Release an open stream.", "request_id: string",
        move |args: Args, _: Cancellation| {
            if let Some(stream) = close_streams.lock().unwrap().remove(&arg(&args, "request_id")) {
                stream.close()?;
            }
            Ok(Value::Null)
        });

    // Rust validates the bind address, auth, routes, body limits and SSE framing.
    let server = HttpServer::new([&run, &open_stream, &next_event, &close_stream], HttpServerOptionsInit::new()
        .host("127.0.0.1")
        .port(8000)
        .auth_token("dev-token"))?;
    let started = server.start()?;
    println!("HTTP server listening at {:?}", started.url);
    loop {
        std::thread::park(); // serve until the process is stopped
    }
}
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```go
package main

import (
	"fmt"
	"sync"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	agent := ish.Agent{
		Name:         new("api_agent"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Serve agent requests over HTTP clearly and concisely."),
	}

	var mu sync.Mutex
	streams := map[string]*ish.AgentStream{}

	run := ish.Tool{Name: "run", Description: "Answer POST /run.", Parameters: "prompt: string, request_id: string",
		Function: func(args map[string]any, _ *ish.Cancellation) (any, error) {
			result, err := agent.Run(fmt.Sprint(args["prompt"]))
			if err != nil {
				return nil, err
			}
			return map[string]any{"content": result.Content, "trace_id": result.TraceID}, nil
		}}
	openStream := ish.Tool{Name: "stream", Description: "Open the producer for GET /stream.", Parameters: "prompt: string, request_id: string",
		Function: func(args map[string]any, _ *ish.Cancellation) (any, error) {
			stream, err := agent.Stream(fmt.Sprint(args["prompt"]))
			if err != nil {
				return nil, err
			}
			mu.Lock()
			streams[fmt.Sprint(args["request_id"])] = stream
			mu.Unlock()
			return nil, nil
		}}
	// Each event becomes one SSE frame on GET /stream.
	nextEvent := ish.Tool{Name: "stream_next", Description: "Next event of an open stream.", Parameters: "request_id: string",
		Function: func(args map[string]any, _ *ish.Cancellation) (any, error) {
			mu.Lock()
			stream := streams[fmt.Sprint(args["request_id"])]
			mu.Unlock()
			event, err := stream.Next()
			if err != nil {
				return nil, err
			}
			if event == nil {
				return map[string]any{"events": []any{}, "done": true}, nil
			}
			return map[string]any{"events": []any{event}, "done": false}, nil
		}}
	closeStream := ish.Tool{Name: "stream_close", Description: "Release an open stream.", Parameters: "request_id: string",
		Function: func(args map[string]any, _ *ish.Cancellation) (any, error) {
			mu.Lock()
			stream := streams[fmt.Sprint(args["request_id"])]
			delete(streams, fmt.Sprint(args["request_id"]))
			mu.Unlock()
			if stream == nil {
				return nil, nil
			}
			return nil, stream.Close()
		}}

	// Rust validates the bind address, auth, routes, body limits and SSE framing.
	server := must(ish.NewHttpServer([]ish.Tool{run, openStream, nextEvent, closeStream}, ish.HttpServerOptionsInit{
		Host:      "127.0.0.1",
		Port:      new(8000),
		AuthToken: "dev-token",
	}))
	defer server.Close()

	started := must(server.Start())
	fmt.Println("HTTP server listening at", *started.URL)
	select {} // serve until the process is stopped
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```csharp
using System.Collections.Concurrent;
using Ish.Harness;

var agent = new Agent
{
    Name = "api_agent",
    Model = "openai:gpt-4o-mini",
    Instructions = "Serve agent requests over HTTP clearly and concisely.",
};
var streams = new ConcurrentDictionary<string, AgentStream>();

var run = new Tool("run", "Answer POST /run.", "prompt: string, request_id: string", (args, c) =>
{
    var result = agent.Run((string)args["prompt"]!);
    return new { content = result.Content, trace_id = result.TraceId };
});
var openStream = new Tool("stream", "Open the producer for GET /stream.", "prompt: string, request_id: string", (args, c) =>
{
    streams[(string)args["request_id"]!] = agent.Stream((string)args["prompt"]!);
    return null!;
});
// Each event becomes one SSE frame on GET /stream.
var nextEvent = new Tool("stream_next", "Next event of an open stream.", "request_id: string", (args, c) =>
{
    var next = streams[(string)args["request_id"]!].Next();
    return new { events = next is null ? new StreamEvent[0] : new[] { next }, done = next is null };
});
var closeStream = new Tool("stream_close", "Release an open stream.", "request_id: string", (args, c) =>
{
    if (streams.TryRemove((string)args["request_id"]!, out var stream))
    {
        stream.Close();
    }
    return null!;
});

// Rust validates the bind address, auth, routes, body limits and SSE framing.
using var server = new HttpServer([run, openStream, nextEvent, closeStream], host: "127.0.0.1", port: 8000, authToken: "dev-token");
var started = server.Start();
Console.WriteLine($"HTTP server listening at {started.Url}");
Thread.Sleep(Timeout.Infinite); // serve until the process is stopped
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

var agent = new Agent()
    .withName("api_agent")
    .withModel("openai:gpt-4o-mini")
    .withInstructions("Serve agent requests over HTTP clearly and concisely.");
var streams = new ConcurrentHashMap<String, AgentStream>();

var run = new Tool("run", "Answer POST /run.", "prompt: string, request_id: string", (args, c) -> {
  var result = agent.run(args.get("prompt").asText());
  var reply = new HashMap<String, Object>();
  reply.put("content", result.getContent());
  reply.put("trace_id", result.getTraceId());
  return reply;
});
var openStream = new Tool("stream", "Open the producer for GET /stream.", "prompt: string, request_id: string", (args, c) -> {
  streams.put(args.get("request_id").asText(), agent.stream(args.get("prompt").asText()));
  return null;
});
// Each event becomes one SSE frame on GET /stream.
var nextEvent = new Tool("stream_next", "Next event of an open stream.", "request_id: string", (args, c) -> {
  var next = streams.get(args.get("request_id").asText()).next();
  return Map.of("events", next.isPresent() ? List.of(next.get()) : List.of(), "done", next.isEmpty());
});
var closeStream = new Tool("stream_close", "Release an open stream.", "request_id: string", (args, c) -> {
  var stream = streams.remove(args.get("request_id").asText());
  if (stream != null) {
    stream.close();
  }
  return null;
});

// Rust validates the bind address, auth, routes, body limits and SSE framing.
var server = new HttpServer(List.of(run, openStream, nextEvent, closeStream), new HttpServerOptionsInit()
    .withHost("127.0.0.1")
    .withPort(8000L)
    .withAuthToken("dev-token"));
var started = server.start();
System.out.println("HTTP server listening at " + started.getUrl());
Thread.currentThread().join(); // serve until the process is stopped
```

</TabItem>
</Tabs>

---

## Related Docs

- [HTTP Server](../integrations/server)
- [Control Plane (Optional)](../integrations/control-plane)
- [AG-UI & A2UI Streaming](../integrations/protocols/a2ui-and-agui)
- **Back to overview:** [Cookbook Overview](./)
