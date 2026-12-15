---
id: acp
title: Agent Client Protocol (ACP)
description: "Connect editors and IDE extensions to agent sessions through the Agent Client Protocol."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent Client Protocol (ACP)

ACP lets editors and IDE extensions start and control agent sessions with newline-delimited JSON-RPC over stdio.

## Handle ACP messages

`ACPServer` keeps Rust's ACP session state. Create one with `ACPServer.create(client, request)` and feed it one JSON-RPC message at a time. Rust parses the message, tracks the session status, and builds the response. For each `session/prompt` request it calls the host handler registered under the name `agent_prompt` with the arguments `{"prompt", "session_id"}`; the handler runs the prompt (here, an agent) and returns the answer text.

There are two ways to drive the server:

| Operation | Use it when |
| --- | --- |
| `serve_rpc(request, handlers)` | Rust runs the whole turn: it calls your `agent_prompt` handler and returns the finished response. |
| `handle_rpc(request)` and `complete_turn(request)` | You run the prompt yourself: `handle_rpc` answers `needs_agent_prompt` with the prompt, and `complete_turn` turns your answer into the JSON-RPC response. |

`session_status` reports the state of a session (`ready` while it can take a prompt).

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import json
from ish import (
    ProviderKind,
    ACPServer,
    AcpCreateRequest,
    AcpServeRpcRequest,
    AcpSessionStatusRequest,
    AgentHandlers,
    AgentRunRequest,
    ModelConfig,
    ToolHandler,
)

def run_prompt(name, arguments, cancellation):
    request = AgentRunRequest(
        model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
        user_prompt=arguments["prompt"],
    )
    return client.agent_run(request, AgentHandlers()).content

server = ACPServer.create(client, AcpCreateRequest())
handlers = {"agent_prompt": ToolHandler.blocking(run_prompt)}

def rpc(message):
    return server.serve_rpc(AcpServeRpcRequest(request=json.dumps(message)), handlers).response or {}

rpc({"jsonrpc": "2.0", "id": 1, "method": "initialize"})
created = rpc({"jsonrpc": "2.0", "id": 2, "method": "session/create"})
session_id = created["result"]["sessionId"]

prompted = rpc({
    "jsonrpc": "2.0",
    "id": 3,
    "method": "session/prompt",
    "params": {"sessionId": session_id, "prompt": "Check build status"},
})
print(prompted["result"]["response"])
print("Status:", server.session_status(AcpSessionStatusRequest(session_id=session_id)).status)
server.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { ACPServer, ToolHandler } from "ish-harness";

const server = ACPServer.create(
  client,
  {},
);
const runPrompt = ToolHandler.blocking((_name, args) =>
  client.agentRun(
    { model: { provider: "openai_chat", name: "gpt-4o-mini" }, user_prompt: (args as { prompt: string }).prompt },
    {},
  ).content,
);
const handlers = { agent_prompt: runPrompt };

function rpc(message: object): any {
  return server.serveRpc({ request: JSON.stringify(message) }, handlers).response;
}

rpc({ jsonrpc: "2.0", id: 1, method: "initialize" });
const created = rpc({ jsonrpc: "2.0", id: 2, method: "session/create" });
const sessionId: string = created.result.sessionId;

const prompted = rpc({
  jsonrpc: "2.0",
  id: 3,
  method: "session/prompt",
  params: { sessionId, prompt: "Check build status" },
});
console.log(prompted.result.response);
console.log("Status:", server.sessionStatus({ session_id: sessionId }).status);
server.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;

use ish_harness::{ACPServer, AcpCreateRequest, AcpServeRpcRequest, AcpSessionStatusRequest, AgentHandlers, AgentRunRequest, ModelConfig, ProviderKind, ToolHandler};
use serde_json::{json, Value};

let server = ACPServer::create(&client, AcpCreateRequest::default())?;
let agent_client = client.clone();
let run_prompt = ToolHandler::blocking(move |_name, arguments, _cancel| {
    let request = AgentRunRequest {
        model: Some(ModelConfig {
            provider: Some(ProviderKind::OPENAI_CHAT),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        user_prompt: arguments["prompt"].as_str().map(String::from),
        ..Default::default()
    };
    let response = agent_client.agent_run(request, AgentHandlers::default(), None)?;
    Ok(json!(response.content))
});

let rpc = |message: Value| -> Result<Value, Box<dyn std::error::Error>> {
    let handlers = BTreeMap::from([("agent_prompt".to_string(), run_prompt.clone())]);
    let request = AcpServeRpcRequest { request: Some(message.to_string()), ..Default::default() };
    Ok(server.serve_rpc(request, handlers, None)?.response.unwrap_or_default())
};

rpc(json!({ "jsonrpc": "2.0", "id": 1, "method": "initialize" }))?;
let created = rpc(json!({ "jsonrpc": "2.0", "id": 2, "method": "session/create" }))?;
let session_id = created["result"]["sessionId"].as_str().ok_or("no session id")?.to_string();

let prompted = rpc(json!({
    "jsonrpc": "2.0",
    "id": 3,
    "method": "session/prompt",
    "params": { "sessionId": session_id, "prompt": "Check build status" },
}))?;
println!("{}", prompted["result"]["response"]);

let status = server.session_status(AcpSessionStatusRequest {
    session_id: Some(session_id),
    ..Default::default()
})?;
println!("Status: {:?}", status.status);
server.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
server, err := ish.ACPServer{}.Create(client, ish.AcpCreateRequest{})
if err != nil {
	panic(err)
}
defer server.Close()

handlers := map[string]ish.ToolHandler{
	"agent_prompt": ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
		prompt := arguments.(map[string]any)["prompt"].(string)
		response, err := client.AgentRun(ish.AgentRunRequest{
			Model:      &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
			UserPrompt: &prompt,
		}, ish.AgentHandlers{}, cancellation)
		if err != nil {
			return nil, err
		}
		return response.Content, nil
	}),
}

rpc := func(message map[string]any) map[string]any {
	encoded, err := json.Marshal(message)
	if err != nil {
		panic(err)
	}
	served, err := server.ServeRpc(ish.AcpServeRpcRequest{Request: new(string(encoded))}, handlers, nil)
	if err != nil {
		panic(err)
	}
	return served.Response.(map[string]any)
}

rpc(map[string]any{"jsonrpc": "2.0", "id": 1, "method": "initialize"})
created := rpc(map[string]any{"jsonrpc": "2.0", "id": 2, "method": "session/create"})
sessionID := created["result"].(map[string]any)["sessionId"].(string)

prompted := rpc(map[string]any{
	"jsonrpc": "2.0",
	"id":      3,
	"method":  "session/prompt",
	"params":  map[string]any{"sessionId": sessionID, "prompt": "Check build status"},
})
fmt.Println(prompted["result"].(map[string]any)["response"])

status, err := server.SessionStatus(ish.AcpSessionStatusRequest{SessionId: &sessionID})
if err != nil {
	panic(err)
}
fmt.Println("Status:", *status.Status)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Collections.Generic;
using System.Text.Json;
using Ish.Harness;

using var server = ACPServer.Create(client, new AcpCreateRequest());
var handlers = new Dictionary<string, ToolHandler>
{
    ["agent_prompt"] = ToolHandler.Blocking((name, arguments, cancellationToken) =>
    {
        var response = client.AgentRun(new AgentRunRequest
        {
            Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
            UserPrompt = arguments.GetProperty("prompt").GetString(),
        }, new AgentHandlers());
        return JsonSerializer.SerializeToElement(response.Content);
    }),
};

JsonElement Rpc(object message) =>
    JsonSerializer.SerializeToElement(
        server.ServeRpc(new AcpServeRpcRequest { Request = JsonSerializer.Serialize(message) }, handlers).Response);

Rpc(new { jsonrpc = "2.0", id = 1, method = "initialize" });
var created = Rpc(new { jsonrpc = "2.0", id = 2, method = "session/create" });
var sessionId = created.GetProperty("result").GetProperty("sessionId").GetString()!;

var prompted = Rpc(new
{
    jsonrpc = "2.0",
    id = 3,
    method = "session/prompt",
    @params = new { sessionId, prompt = "Check build status" },
});
Console.WriteLine(prompted.GetProperty("result").GetProperty("response").GetString());
Console.WriteLine($"Status: {server.SessionStatus(new AcpSessionStatusRequest { SessionId = sessionId }).Status}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.ACPServer;
import io.github.ishharness.AcpCreateRequest;
import io.github.ishharness.AcpServeRpcRequest;
import io.github.ishharness.AcpSessionStatusRequest;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;
import io.github.ishharness.ToolHandler;
import java.util.Map;

var mapper = new ObjectMapper();
try (var server = ACPServer.create(client, new AcpCreateRequest())) {
  var runPrompt = ToolHandler.blocking((name, arguments, cancel) -> {
    var request = new AgentRunRequest()
        .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
        .withUserPrompt(arguments.path("prompt").asText());
    return mapper.valueToTree(client.agentRun(request, new AgentHandlers(), null).getContent());
  });
  var handlers = Map.of("agent_prompt", runPrompt);

  server.serveRpc(new AcpServeRpcRequest().withRequest("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\"}"), handlers, null);
  JsonNode created = mapper.valueToTree(
      server.serveRpc(new AcpServeRpcRequest().withRequest("{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"session/create\"}"), handlers, null).getResponse());
  var sessionId = created.path("result").path("sessionId").asText();

  var prompt = mapper.createObjectNode()
      .put("jsonrpc", "2.0").put("id", 3).put("method", "session/prompt");
  prompt.putObject("params").put("sessionId", sessionId).put("prompt", "Check build status");
  JsonNode prompted = mapper.valueToTree(
      server.serveRpc(new AcpServeRpcRequest().withRequest(prompt.toString()), handlers, null).getResponse());
  System.out.println(prompted.path("result").path("response").asText());
  System.out.println("Status: " + server.sessionStatus(new AcpSessionStatusRequest().withSessionId(sessionId)).getStatus());
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).
