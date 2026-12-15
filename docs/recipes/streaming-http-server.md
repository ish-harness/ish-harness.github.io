---
title: HTTP Agent Service & Streaming
description: "End-to-end recipe: expose an ISH agent over HTTP with bearer-token auth, bind validation, and SSE streaming across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 10: HTTP Agent Service & Streaming

> **Step 10 of 10** — Finally, expose your hardened agent behind bearer-token auth, bind validation, and HTTP/SSE endpoints. Previous: [Step 9: Durable Workflow & Crash Replay](./durable-workflow).

Expose an agent over HTTP with **Rust-validated bind addresses, bearer-token auth, body-size limits, and SSE streaming** using `client.open_http_server(request, handlers)`, which every SDK has as a generated method of its client and which answers an `AgentHttpServer`.

:::note[How it runs]
Rust owns the socket, the bind validation, authentication, routing, body limits, and SSE framing. Your code only serves the handlers: `run` answers `POST /run`, and `stream` opens a producer for `GET /stream` that Rust drains with `stream_next` (one event per call, `{"events": [event], "done": false}`, then `done: true`) and releases with `stream_close`. Every call carries the HTTP request's `request_id`, which keys the open producer. The `stream_next` and `stream_close` handlers are named by the producer contract, not listed in the request's `handlers`.
:::

```mermaid
flowchart LR
    Client["HTTP / SSE Client"] -->|"POST /run or GET /stream + Bearer Token"| Server["AgentHttpServer"]
    Server -->|"Validate Bind, Auth & Route"| Policy["Rust HTTP Policy"]
    Server -->|"run / stream handlers"| Agent["Agent (ish-core)"]
```

---

## Complete Example (All 6 Languages)

Each program serves until the process is stopped. Call it with the token: `curl -H "Authorization: Bearer dev-token" -X POST localhost:8000/run -d '{"prompt":"hello"}'` for a run, and `curl -N -H "Authorization: Bearer dev-token" "localhost:8000/stream?prompt=hello"` for the event stream.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```python
import time

from ish import (
    AgentHandlers,
    AgentRunRequest,
    ClientOptions,
    HttpServerOpenRequest,
    HttpServerOptions,
    HttpServerStartRequest,
    HttpServerStopRequest,
    IshClient,
    ModelConfig,
    ToolHandler,
)

client = IshClient.open(ClientOptions())
handlers = AgentHandlers()


def agent_request(prompt):
    return AgentRunRequest(
        agent_name="api_agent",
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        system_prompt="Serve agent requests over HTTP clearly and concisely.",
        user_prompt=prompt,
    )


streams = {}


def run(name, arguments, cancellation):
    result = client.agent_run(agent_request(arguments["prompt"]), handlers)
    return {"content": result.content, "trace_id": result.trace_id}


def open_stream(name, arguments, cancellation):
    streams[arguments["request_id"]] = client.agent_stream(agent_request(arguments["prompt"]), handlers)


def next_event(name, arguments, cancellation):
    event = streams[arguments["request_id"]].next()  # each event becomes one SSE frame on GET /stream
    return {"events": [] if event is None else [event], "done": event is None}


def close_stream(name, arguments, cancellation):
    streams.pop(arguments["request_id"]).close()


# Rust validates the bind address, auth, routes, body limits and SSE framing.
server = client.open_http_server(
    HttpServerOpenRequest(
        handlers=["run", "stream"],
        options=HttpServerOptions(host="127.0.0.1", port=8000, auth_token="dev-token"),
    ),
    {
        "run": ToolHandler.blocking(run),
        "stream": ToolHandler.blocking(open_stream),
        "stream_next": ToolHandler.blocking(next_event),
        "stream_close": ToolHandler.blocking(close_stream),
    },
)
started = server.start(HttpServerStartRequest())
print("HTTP server listening at", started.url)
time.sleep(3600)  # serve until the process is stopped
server.stop(HttpServerStopRequest())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```typescript
import { type AgentStream, IshClient, ToolHandler } from "ish-harness";

const client = IshClient.open({});
const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };

function agentRequest(prompt: string) {
  return {
    agent_name: "api_agent",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    system_prompt: "Serve agent requests over HTTP clearly and concisely.",
    user_prompt: prompt,
  };
}

const streams = new Map<string, AgentStream>();
type Call = { request_id: string; prompt: string };

// Rust validates the bind address, auth, routes, body limits and SSE framing.
const server = client.openHttpServer(
  {
    handlers: ["run", "stream"],
    options: { host: "127.0.0.1", port: 8000, auth_token: "dev-token" },
  },
  {
    run: ToolHandler.blocking((_name, args) => {
      const result = client.agentRun(agentRequest((args as Call).prompt), handlers);
      return { content: result.content, trace_id: result.trace_id };
    }),
    stream: ToolHandler.blocking((_name, args) => {
      const call = args as Call;
      streams.set(call.request_id, client.agentStream(agentRequest(call.prompt), handlers));
      return null;
    }),
    // Each event becomes one SSE frame on GET /stream.
    stream_next: ToolHandler.blocking((_name, args) => {
      const event = streams.get((args as Call).request_id)?.next();
      return { events: event === undefined ? [] : [event], done: event === undefined };
    }),
    stream_close: ToolHandler.blocking((_name, args) => {
      streams.get((args as Call).request_id)?.close();
      streams.delete((args as Call).request_id);
      return null;
    }),
  },
);
const started = server.start({});
console.log("HTTP server listening at", started.url);
await new Promise(() => {}); // serve until the process is stopped
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```rust
use std::collections::{BTreeMap, HashMap};
use std::sync::{Arc, Mutex};

use ish_harness::{
    AgentHandlers, AgentRunRequest, AgentStream, ClientOptions, HttpServerOpenRequest,
    HttpServerOpenRequestHandlersItem, HttpServerOptions, HttpServerStartRequest, IshClient, ModelConfig,
    ModelConfigProvider, ToolHandler,
};
use serde_json::json;

fn agent_request(prompt: &str) -> AgentRunRequest {
    AgentRunRequest {
        agent_name: Some("api_agent".into()),
        model: Some(ModelConfig {
            provider: Some(ModelConfigProvider::OPENAI_CHAT),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        system_prompt: Some("Serve agent requests over HTTP clearly and concisely.".into()),
        user_prompt: Some(prompt.into()),
        ..Default::default()
    }
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = IshClient::open(ClientOptions::default())?;
    let streams: Arc<Mutex<HashMap<String, AgentStream>>> = Arc::new(Mutex::new(HashMap::new()));

    let run_client = client.clone();
    let run = ToolHandler::blocking(move |_name, arguments, _cancel| {
        let prompt = arguments["prompt"].as_str().unwrap_or_default();
        let result = run_client.agent_run(agent_request(prompt), AgentHandlers::default(), None)?;
        Ok(json!({ "content": result.content, "trace_id": result.trace_id }))
    });

    let (open_client, open_streams) = (client.clone(), streams.clone());
    let open_stream = ToolHandler::blocking(move |_name, arguments, _cancel| {
        let prompt = arguments["prompt"].as_str().unwrap_or_default();
        let stream = open_client.agent_stream(agent_request(prompt), AgentHandlers::default(), None)?;
        let request_id = arguments["request_id"].as_str().unwrap_or_default().to_string();
        open_streams.lock().unwrap().insert(request_id, stream);
        Ok(json!(null))
    });

    // Each event becomes one SSE frame on GET /stream.
    let next_streams = streams.clone();
    let next_event = ToolHandler::blocking(move |_name, arguments, _cancel| {
        let request_id = arguments["request_id"].as_str().unwrap_or_default();
        let event = match next_streams.lock().unwrap().get(request_id) {
            Some(stream) => stream.next()?,
            None => None,
        };
        Ok(json!({ "events": event.iter().collect::<Vec<_>>(), "done": event.is_none() }))
    });

    let close_streams = streams.clone();
    let close_stream = ToolHandler::blocking(move |_name, arguments, _cancel| {
        let request_id = arguments["request_id"].as_str().unwrap_or_default();
        if let Some(stream) = close_streams.lock().unwrap().remove(request_id) {
            stream.close()?;
        }
        Ok(json!(null))
    });

    // Rust validates the bind address, auth, routes, body limits and SSE framing.
    let server = client.open_http_server(
        HttpServerOpenRequest {
            handlers: Some(vec![HttpServerOpenRequestHandlersItem::RUN, HttpServerOpenRequestHandlersItem::STREAM]),
            options: Some(HttpServerOptions {
                host: Some("127.0.0.1".into()),
                port: Some(8000),
                auth_token: Some("dev-token".into()),
                ..Default::default()
            }),
        },
        BTreeMap::from([
            ("run".to_string(), run),
            ("stream".to_string(), open_stream),
            ("stream_next".to_string(), next_event),
            ("stream_close".to_string(), close_stream),
        ]),
    )?;
    let started = server.start(HttpServerStartRequest::default())?;
    println!("HTTP server listening at {}", started.url.unwrap_or_default());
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
	"context"
	"fmt"
	"sync"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	client, err := ish.OpenIshClient(ish.ClientOptions{})
	check(err)
	defer client.Close()

	agentRequest := func(prompt string) ish.AgentRunRequest {
		return ish.AgentRunRequest{
			AgentName:    new("api_agent"),
			Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Serve agent requests over HTTP clearly and concisely."),
			UserPrompt:   &prompt,
		}
	}

	var mu sync.Mutex
	streams := map[string]*ish.AgentStream{}
	lookup := func(arguments any) (map[string]any, *ish.AgentStream) {
		call := arguments.(map[string]any)
		mu.Lock()
		defer mu.Unlock()
		return call, streams[call["request_id"].(string)]
	}

	handlers := map[string]ish.ToolHandler{
		"run": ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
			result, err := client.AgentRun(ctx, agentRequest(arguments.(map[string]any)["prompt"].(string)), ish.AgentHandlers{})
			if err != nil {
				return nil, err
			}
			return map[string]any{"content": result.Content, "trace_id": result.TraceId}, nil
		}),
		"stream": ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
			call := arguments.(map[string]any)
			stream, err := client.AgentStream(ctx, agentRequest(call["prompt"].(string)), ish.AgentHandlers{})
			if err != nil {
				return nil, err
			}
			mu.Lock()
			streams[call["request_id"].(string)] = stream
			mu.Unlock()
			return nil, nil
		}),
		// Each event becomes one SSE frame on GET /stream.
		"stream_next": ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
			_, stream := lookup(arguments)
			event, err := stream.Next()
			if err != nil {
				return nil, err
			}
			if event == nil {
				return map[string]any{"events": []any{}, "done": true}, nil
			}
			return map[string]any{"events": []any{event}, "done": false}, nil
		}),
		"stream_close": ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
			call, stream := lookup(arguments)
			mu.Lock()
			delete(streams, call["request_id"].(string))
			mu.Unlock()
			return nil, stream.Close()
		}),
	}

	// Rust validates the bind address, auth, routes, body limits and SSE framing.
	server, err := client.OpenHttpServer(ish.HttpServerOpenRequest{
		Handlers: []ish.HttpServerOpenRequestHandlersItem{"run", "stream"},
		Options: &ish.HttpServerOptions{
			Host:      new("127.0.0.1"),
			Port:      new(int64(8000)),
			AuthToken: new("dev-token"),
		},
	}, handlers)
	check(err)
	defer server.Close()

	started, err := server.Start(ish.HttpServerStartRequest{})
	check(err)
	fmt.Println("HTTP server listening at", *started.Url)
	select {} // serve until the process is stopped
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```csharp
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading;
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());

AgentRunRequest AgentRequest(string prompt) => new()
{
    AgentName = "api_agent",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Serve agent requests over HTTP clearly and concisely.",
    UserPrompt = prompt,
};

var streams = new ConcurrentDictionary<string, AgentStream>();
var handlers = new Dictionary<string, ToolHandler>
{
    ["run"] = ToolHandler.Blocking((name, arguments, cancellationToken) =>
    {
        var result = client.AgentRun(AgentRequest(arguments.GetProperty("prompt").GetString()!), new AgentHandlers());
        return JsonSerializer.SerializeToElement(new { content = result.Content, trace_id = result.TraceId });
    }),
    ["stream"] = ToolHandler.Blocking((name, arguments, cancellationToken) =>
    {
        streams[arguments.GetProperty("request_id").GetString()!] =
            client.AgentStream(AgentRequest(arguments.GetProperty("prompt").GetString()!), new AgentHandlers());
        return JsonSerializer.SerializeToElement<object?>(null);
    }),
    // Each event becomes one SSE frame on GET /stream.
    ["stream_next"] = ToolHandler.Blocking((name, arguments, cancellationToken) =>
    {
        var next = streams[arguments.GetProperty("request_id").GetString()!].Next();
        return JsonSerializer.SerializeToElement(new { events = next is null ? [] : new[] { next }, done = next is null });
    }),
    ["stream_close"] = ToolHandler.Blocking((name, arguments, cancellationToken) =>
    {
        if (streams.TryRemove(arguments.GetProperty("request_id").GetString()!, out var stream))
        {
            stream.Close();
        }
        return JsonSerializer.SerializeToElement<object?>(null);
    }),
};

// Rust validates the bind address, auth, routes, body limits and SSE framing.
using var server = client.OpenHttpServer(new HttpServerOpenRequest
{
    Handlers = [new HttpServerOpenRequestHandlersItem("run"), new HttpServerOpenRequestHandlersItem("stream")],
    Options = new HttpServerOptions { Host = "127.0.0.1", Port = 8000, AuthToken = "dev-token" },
}, handlers);
var started = server.Start(new HttpServerStartRequest());
Console.WriteLine($"HTTP server listening at {started.Url}");
Thread.Sleep(Timeout.Infinite); // serve until the process is stopped
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: a long-running server that never returns until the process is stopped */}
```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.NullNode;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.AgentStream;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.HttpServerOpenRequest;
import io.github.ishharness.HttpServerOpenRequestHandlersItem;
import io.github.ishharness.HttpServerOptions;
import io.github.ishharness.HttpServerStartRequest;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.ToolHandler;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

var mapper = new ObjectMapper();
try (var client = IshClient.open(new ClientOptions())) {
  var streams = new ConcurrentHashMap<String, AgentStream>();
  java.util.function.Function<String, AgentRunRequest> agentRequest = prompt -> new AgentRunRequest()
      .withAgentName("api_agent")
      .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withSystemPrompt("Serve agent requests over HTTP clearly and concisely.")
      .withUserPrompt(prompt);

  var handlers = Map.of(
      "run", ToolHandler.blocking((name, arguments, cancel) -> {
        var result = client.agentRun(agentRequest.apply(arguments.path("prompt").asText()), new AgentHandlers(), null);
        return mapper.valueToTree(Map.of("content", result.content(), "trace_id", result.traceId()));
      }),
      "stream", ToolHandler.blocking((name, arguments, cancel) -> {
        streams.put(arguments.path("request_id").asText(),
            client.agentStream(agentRequest.apply(arguments.path("prompt").asText()), new AgentHandlers(), null));
        return NullNode.getInstance();
      }),
      // Each event becomes one SSE frame on GET /stream.
      "stream_next", ToolHandler.blocking((name, arguments, cancel) -> {
        var next = streams.get(arguments.path("request_id").asText()).next();
        return mapper.valueToTree(Map.of("events", next.isPresent() ? List.of(next.get()) : List.of(), "done", next.isEmpty()));
      }),
      "stream_close", ToolHandler.blocking((name, arguments, cancel) -> {
        var stream = streams.remove(arguments.path("request_id").asText());
        if (stream != null) {
          stream.close();
        }
        return NullNode.getInstance();
      }));

  // Rust validates the bind address, auth, routes, body limits and SSE framing.
  var request = new HttpServerOpenRequest()
      .withHandlers(List.of(new HttpServerOpenRequestHandlersItem("run"), new HttpServerOpenRequestHandlersItem("stream")))
      .withOptions(new HttpServerOptions().withHost("127.0.0.1").withPort(8000L).withAuthToken("dev-token"));
  try (var server = client.openHttpServer(request, handlers)) {
    var started = server.start(new HttpServerStartRequest());
    System.out.println("HTTP server listening at " + started.url().orElse(""));
    Thread.currentThread().join(); // serve until the process is stopped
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
