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

`AcpServer` keeps Rust's ACP session state. Build one with `AcpServer()` and feed it one JSON-RPC message at a time with `serve_rpc(request, tools)`. Rust parses the message, tracks the session status, and builds the response. For each `session/prompt` request it calls the `Tool` named `agent_prompt` with the arguments `{"prompt", "session_id"}`; the tool function runs the prompt (here, an agent) and returns the answer text, and `serve_rpc` returns the finished JSON-RPC response.

`session_status(session_id)` reports the state of a session (`ready` while it can take a prompt).

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import json

from ish import AcpServer, Agent, Tool

assistant = Agent(model="openai:gpt-4o-mini")

def run_prompt(arguments, cancellation):
    return assistant.run(arguments["prompt"]).content

agent_prompt = Tool("agent_prompt", "Answer an ACP prompt.", "prompt: string, session_id: string", run_prompt)
server = AcpServer()

def rpc(message):
    return server.serve_rpc(json.dumps(message), [agent_prompt])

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
print("Status:", server.session_status(session_id))
server.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { AcpServer, Agent, Tool } from "ish-harness";

const assistant = new Agent({ model: "openai:gpt-4o-mini" });
const runPrompt = (args: Record<string, unknown>) => assistant.run(String(args.prompt)).content;

const agentPrompt = new Tool("agent_prompt", "Answer an ACP prompt.", "prompt: string, session_id: string", runPrompt);
const server = new AcpServer();

function rpc(message: object): any {
  return server.serveRpc(JSON.stringify(message), [agentPrompt]);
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
console.log("Status:", server.sessionStatus(sessionId));
server.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{AcpServer, Agent, Cancellation, Tool};
use serde_json::{json, Map, Value};

fn main() -> Result<(), Error> {
    let assistant = Agent::new().model("openai:gpt-4o-mini");
    let agent_prompt = Tool::new(
        "agent_prompt",
        "Answer an ACP prompt.",
        "prompt: string, session_id: string",
        move |args: Map<String, Value>, _: Cancellation| -> Result<String, Error> {
            Ok(assistant.run(args["prompt"].as_str().unwrap_or_default())?.content)
        },
    );
    let server = AcpServer::new();
    let rpc = |message: Value| server.serve_rpc(message.to_string(), [&agent_prompt]);

    rpc(json!({ "jsonrpc": "2.0", "id": 1, "method": "initialize" }))?;
    let created = rpc(json!({ "jsonrpc": "2.0", "id": 2, "method": "session/create" }))?;
    let session_id = created["result"]["sessionId"].as_str().unwrap_or_default().to_string();

    let prompted = rpc(json!({
        "jsonrpc": "2.0",
        "id": 3,
        "method": "session/prompt",
        "params": { "sessionId": session_id, "prompt": "Check build status" },
    }))?;
    println!("{}", prompted["result"]["response"]);
    println!("Status: {:?}", server.session_status(&session_id)?);
    server.close()?;
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"encoding/json"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	assistant := ish.Agent{Model: "openai:gpt-4o-mini"}
	agentPrompt := ish.Tool{
		Name:        "agent_prompt",
		Description: "Answer an ACP prompt.",
		Parameters:  "prompt: string, session_id: string",
		Function: func(args map[string]any, _ *ish.Cancellation) (any, error) {
			result, err := assistant.Run(fmt.Sprint(args["prompt"]))
			if err != nil {
				return nil, err
			}
			return result.Content, nil
		},
	}
	server := &ish.AcpServer{}
	defer server.Close()

	rpc := func(message map[string]any) map[string]any {
		encoded := must(json.Marshal(message))
		return must(server.ServeRpc(string(encoded), []ish.Tool{agentPrompt})).(map[string]any)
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

	if status := must(server.SessionStatus(sessionID)); status != nil {
		fmt.Println("Status:", *status)
	}
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var assistant = new Agent { Model = "openai:gpt-4o-mini" };
var agentPrompt = new Tool("agent_prompt", "Answer an ACP prompt.", "prompt: string, session_id: string",
    (args, c) => assistant.Run((string)args["prompt"]!).Content);
using var server = new AcpServer();

JsonElement Rpc(object message) =>
    JsonSerializer.SerializeToElement(server.ServeRpc(JsonSerializer.Serialize(message), [agentPrompt]));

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
Console.WriteLine($"Status: {server.SessionStatus(sessionId)}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.util.List;

public final class AcpExample {
    public static void main(String[] argv) throws Exception {
        var mapper = new ObjectMapper();
        var assistant = new Agent().withModel("openai:gpt-4o-mini");
        var agentPrompt = new Tool("agent_prompt", "Answer an ACP prompt.", "prompt: string, session_id: string",
            (args, c) -> assistant.run(args.get("prompt").asText()).getContent());
        try (var server = new AcpServer()) {
            var tools = List.of(agentPrompt);
            server.serveRpc("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\"}", tools);
            JsonNode created = mapper.valueToTree(
                server.serveRpc("{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"session/create\"}", tools));
            var sessionId = created.path("result").path("sessionId").asText();

            var prompt = mapper.createObjectNode()
                .put("jsonrpc", "2.0").put("id", 3).put("method", "session/prompt");
            prompt.putObject("params").put("sessionId", sessionId).put("prompt", "Check build status");
            JsonNode prompted = mapper.valueToTree(server.serveRpc(prompt.toString(), tools));
            System.out.println(prompted.path("result").path("response").asText());
            System.out.println("Status: " + server.sessionStatus(sessionId));
        }
    }
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).
