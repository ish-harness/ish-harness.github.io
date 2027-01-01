---
id: a2a
title: Agent-to-Agent Messaging
description: "Connect agents with A2A messages and correlated request and response identifiers."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent-to-Agent (A2A) Messaging

A2A lets agents exchange correlated JSON messages. Rust owns the message log, routing, and size limits; your SDK passes the tools that answer messages.

- `A2aRouter` takes `max_messages` and `max_bytes` as options, which bound the history the router keeps.
- A message has a `sender`, a `recipient`, an `action` (`query`, `delegate`, `handoff`, `response`, or `event`), a JSON `payload`, and a `correlation_id` that links a request to its response. Rust fills in its `message_id` and `timestamp`.
- Sending a message to a registered endpoint runs its tool and returns the tool's result. An unknown recipient or a full history comes back as the response status.

To run a whole agent that lives behind an A2A endpoint on another host, use `RemoteAgent` with its `url` and call `run(prompt)`, as you would on a local `Agent`.

## Register a handler and send a message

Create an `A2aRouter`, register a named peer endpoint with `register_endpoint(name)`, and send a message to it. `send` takes the message, written as a literal, and the tools that answer it: the recipient of the message selects the `Tool` with the same name, and the tool function receives the message. `history` returns the messages the router kept, optionally filtered by `correlation_id`. Close the router with `close()` when you are done.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import A2aRouter, Tool
from ish.types import A2aMessageInput

def review(arguments, cancellation):
    return {"status": "approved", "pr": arguments["payload"]["pr"]}

reviewer = Tool("reviewer", "Review a pull request.", "payload: object", review)
router = A2aRouter(max_messages=100, max_bytes=1024 * 1024)
router.register_endpoint("reviewer")

message: A2aMessageInput = {
    "sender": "planner",
    "recipient": "reviewer",
    "action": "delegate",
    "payload": {"pr": 42},
    "correlation_id": "corr-pr-42",
}
response = router.send(message, [reviewer])
print("Response:", response.status, response.result)

history = router.history(correlation_id="corr-pr-42")
print("History count:", len(history))
router.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { A2aRouter, Tool } from "ish-harness";

const review = (args: Record<string, unknown>) => ({
  status: "approved",
  pr: (args.payload as { pr: number }).pr,
});

const reviewer = new Tool("reviewer", "Review a pull request.", "payload: object", review);
const router = new A2aRouter({ max_messages: 100, max_bytes: 1024 * 1024 });
router.registerEndpoint("reviewer");

const response = router.send(
  { sender: "planner", recipient: "reviewer", action: "delegate", payload: { pr: 42 }, correlation_id: "corr-pr-42" },
  [reviewer],
);
console.log("Response:", response.status, response.result);

const history = router.history({ correlation_id: "corr-pr-42" });
console.log("History count:", history.length);
router.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{A2aHistoryRequest, A2aMessageInput};
use ish_harness::{A2aRouter, A2aRouterOptions, Cancellation, Tool};
use serde_json::{json, Map, Value};

fn review(args: Map<String, Value>, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({ "status": "approved", "pr": args["payload"]["pr"] }))
}

fn main() -> Result<(), Error> {
    let reviewer = Tool::new("reviewer", "Review a pull request.", "payload: object", review);
    let router = A2aRouter::new(A2aRouterOptions::new().max_messages(100).max_bytes(1024 * 1024))?;
    router.register_endpoint("reviewer")?;

    let message = A2aMessageInput::new()
        .sender("planner")
        .recipient("reviewer")
        .action("delegate")
        .payload(json!({ "pr": 42 }))
        .correlation_id("corr-pr-42");
    let response = router.send(message, [&reviewer])?;
    println!("Response: {:?} {:?}", response.status, response.result);

    let history = router.history_with(A2aHistoryRequest::new().correlation_id("corr-pr-42"))?;
    println!("History count: {}", history.len());
    router.close()?;
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func review(args map[string]any, _ *ish.Cancellation) (any, error) {
	payload := args["payload"].(map[string]any)
	return map[string]any{"status": "approved", "pr": payload["pr"]}, nil
}

func main() {
	reviewer := ish.Tool{Name: "reviewer", Description: "Review a pull request.", Parameters: "payload: object", Function: review}
	router := must(ish.NewA2aRouter(ish.A2aRouterOptions{MaxMessages: new(100), MaxBytes: new(1024 * 1024)}))
	defer router.Close()
	must(router.RegisterEndpoint("reviewer"))

	response := must(router.Send(types.A2aMessageInput{
		Sender:        "planner",
		Recipient:     "reviewer",
		Action:        new("delegate"),
		Payload:       map[string]any{"pr": 42},
		CorrelationID: new("corr-pr-42"),
	}, []ish.Tool{reviewer}))
	fmt.Println("Response:", response.Status, response.Result)

	history := must(router.HistoryWith(types.A2aHistoryRequest{CorrelationID: new("corr-pr-42")}))
	fmt.Println("History count:", len(history))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object Review(JsonObject args, Cancellation c) => new { status = "approved", pr = (int)args["payload"]!["pr"]! };

var reviewer = new Tool("reviewer", "Review a pull request.", "payload: object", Review);
using var router = new A2aRouter(maxMessages: 100, maxBytes: 1024 * 1024);
router.RegisterEndpoint("reviewer");

var response = router.Send(new()
{
    Sender = "planner",
    Recipient = "reviewer",
    Action = "delegate",
    Payload = new { pr = 42 },
    CorrelationId = "corr-pr-42",
}, [reviewer]);
Console.WriteLine($"Response: {response.Status} {response.Result}");

var history = router.History(correlationId: "corr-pr-42");
Console.WriteLine($"History count: {history.Count}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;
import java.util.Map;

public final class A2aExample {
    public static void main(String[] argv) throws Exception {
        var reviewer = new Tool("reviewer", "Review a pull request.", "payload: object",
            (args, c) -> Map.of("status", "approved", "pr", args.get("payload").get("pr").asInt()));
        try (var router = new A2aRouter(new A2aRouterOptions().withMaxMessages(100).withMaxBytes(1024 * 1024))) {
            router.registerEndpoint("reviewer");

            var message = new A2aMessageInput().withSender("planner").withRecipient("reviewer").withAction("delegate")
                .withPayload(Map.of("pr", 42)).withCorrelationId("corr-pr-42");
            var response = router.send(message, List.of(reviewer));
            System.out.println("Response: " + response.getStatus() + " " + response.getResult());

            var history = router.history(new A2aHistoryRequest().withCorrelationId("corr-pr-42"));
            System.out.println("History count: " + history.size());
        }
    }
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).
