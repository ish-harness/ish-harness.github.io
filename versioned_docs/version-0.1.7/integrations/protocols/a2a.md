---
id: a2a
title: Agent-to-Agent Messaging
description: "Connect agents with A2A messages and correlated request and response identifiers."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent-to-Agent (A2A) Messaging

A2A lets agents exchange correlated JSON messages. Rust owns the message log, routing, and size limits; your SDK registers the endpoint handlers that answer messages.

- `A2aCreateRequest` sets `max_messages` and `max_bytes`, which bound the history the router keeps.
- A message has a `sender`, a `recipient`, an `action` (`query`, `delegate`, `handoff`, `response`, or `event`), a JSON `payload`, and a `correlation_id` that links a request to its response.
- Sending a message to a registered endpoint runs its handler and returns the handler's result. An unknown recipient or a full history comes back as the response status.

## Register a handler and send a message

Create an `A2ARouter` with `A2ARouter.create(client, request)`, register a named peer endpoint with `has_handler` set, and send a message to it. `send` takes the message and one handler per endpoint name; the recipient of the message selects the handler. `create_message` builds the message with its `message_id` and `timestamp`, and `send` takes that message. `history` returns the messages the router kept, optionally filtered by `correlation_id`. Close the router with `close()` when you are done.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    A2aCreateRequest,
    A2aEndpointRegisterRequest,
    A2aHistoryRequest,
    A2aMessageCreateRequest,
    A2aMessageSendRequest,
    A2ARouter,
    ToolHandler,
)

def review(name, message, cancellation):
    return {"status": "approved", "pr": message["payload"]["pr"]}

router = A2ARouter.create(client, A2aCreateRequest(max_messages=100, max_bytes=1024 * 1024))
router.register_endpoint(A2aEndpointRegisterRequest(name="reviewer", has_handler=True))

message = router.create_message(A2aMessageCreateRequest(
    sender="planner",
    recipient="reviewer",
    action="delegate",
    payload={"pr": 42},
    correlation_id="corr-pr-42",
)).message
response = router.send(A2aMessageSendRequest(message=message), {"reviewer": ToolHandler.blocking(review)})
print("Response:", response.status, response.result)

history = router.history(A2aHistoryRequest(correlation_id="corr-pr-42"))
print("History count:", len(history.messages or []))
router.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { A2ARouter, ToolHandler } from "ish-harness";

const router = A2ARouter.create(
  client,
  { max_messages: 100, max_bytes: 1024 * 1024 },
);
router.registerEndpoint({ name: "reviewer", has_handler: true });

const review = ToolHandler.blocking((_name, message) => ({
  status: "approved",
  pr: (message as { payload: { pr: number } }).payload.pr,
}));
const { message } = router.createMessage({
  sender: "planner",
  recipient: "reviewer",
  action: "delegate",
  payload: { pr: 42 },
  correlation_id: "corr-pr-42",
});
const response = router.send({ message }, { reviewer: review });
console.log("Response:", response.status, response.result);

const history = router.history({ correlation_id: "corr-pr-42" });
console.log("History count:", history.messages?.length ?? 0);
router.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;

use ish_harness::{A2ARouter, A2aCreateRequest, A2aEndpointRegisterRequest, A2aHistoryRequest, A2aMessageCreateRequest, A2aMessageSendRequest, ToolHandler};
use serde_json::json;

let router = A2ARouter::create(
    &client,
    A2aCreateRequest { max_messages: Some(100), max_bytes: Some(1024 * 1024) },
)?;
router.register_endpoint(A2aEndpointRegisterRequest {
    name: Some("reviewer".into()),
    has_handler: Some(true),
    ..Default::default()
})?;

let message = router
    .create_message(A2aMessageCreateRequest {
        sender: Some("planner".into()),
        recipient: Some("reviewer".into()),
        action: Some("delegate".into()),
        payload: Some(json!({ "pr": 42 })),
        correlation_id: Some("corr-pr-42".into()),
        ..Default::default()
    })?
    .message;
let review = ToolHandler::blocking(|_name, message, _cancel| {
    Ok(json!({ "status": "approved", "pr": message["payload"]["pr"] }))
});
let handlers = BTreeMap::from([("reviewer".to_string(), review)]);
let response = router.send(
    A2aMessageSendRequest { message, ..Default::default() },
    handlers,
    None,
)?;
println!("Response: {:?} {:?}", response.status, response.result);

let history = router.history(A2aHistoryRequest {
    correlation_id: Some("corr-pr-42".into()),
    ..Default::default()
})?;
println!("History count: {}", history.messages.unwrap_or_default().len());
router.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
router, err := ish.A2ARouter{}.Create(client, ish.A2aCreateRequest{
	MaxMessages: new(int64(100)),
	MaxBytes:    new(int64(1024 * 1024)),
})
if err != nil {
	panic(err)
}
defer router.Close()

if _, err := router.RegisterEndpoint(ish.A2aEndpointRegisterRequest{
	Name:       new("reviewer"),
	HasHandler: new(true),
}); err != nil {
	panic(err)
}

handlers := map[string]ish.ToolHandler{
	"reviewer": ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
		payload := arguments.(map[string]any)["payload"].(map[string]any)
		return map[string]any{"status": "approved", "pr": payload["pr"]}, nil
	}),
}
created, err := router.CreateMessage(ish.A2aMessageCreateRequest{
	Sender:        new("planner"),
	Recipient:     new("reviewer"),
	Action:        new("delegate"),
	Payload:       map[string]any{"pr": 42},
	CorrelationId: new("corr-pr-42"),
})
if err != nil {
	panic(err)
}
response, err := router.Send(ish.A2aMessageSendRequest{Message: created.Message}, handlers, nil)
if err != nil {
	panic(err)
}
fmt.Println("Response:", *response.Status, response.Result)

history, err := router.History(ish.A2aHistoryRequest{CorrelationId: new("corr-pr-42")})
if err != nil {
	panic(err)
}
fmt.Println("History count:", len(history.Messages))
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Collections.Generic;
using System.Text.Json;
using Ish.Harness;

using var router = A2ARouter.Create(client, new A2aCreateRequest { MaxMessages = 100, MaxBytes = 1024 * 1024 });
router.RegisterEndpoint(new A2aEndpointRegisterRequest { Name = "reviewer", HasHandler = true });

var message = router.CreateMessage(new A2aMessageCreateRequest
{
    Sender = "planner",
    Recipient = "reviewer",
    Action = "delegate",
    Payload = JsonSerializer.SerializeToElement(new { pr = 42 }),
    CorrelationId = "corr-pr-42",
}).Message;
var handlers = new Dictionary<string, ToolHandler>
{
    ["reviewer"] = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement(new
        {
            status = "approved",
            pr = arguments.GetProperty("payload").GetProperty("pr").GetInt32(),
        })),
};
var response = router.Send(new A2aMessageSendRequest { Message = message }, handlers);
Console.WriteLine($"Response: {response.Status} {response.Result}");

var history = router.History(new A2aHistoryRequest { CorrelationId = "corr-pr-42" });
Console.WriteLine($"History count: {history.Messages?.Count}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.A2ARouter;
import io.github.ishharness.A2aCreateRequest;
import io.github.ishharness.A2aEndpointRegisterRequest;
import io.github.ishharness.A2aHistoryRequest;
import io.github.ishharness.A2aMessageCreateRequest;
import io.github.ishharness.A2aMessageSendRequest;
import io.github.ishharness.ToolHandler;
import java.util.Map;

var mapper = new ObjectMapper();
try (var router = A2ARouter.create(client, new A2aCreateRequest().withMaxMessages(100L).withMaxBytes(1024L * 1024))) {
  router.registerEndpoint(new A2aEndpointRegisterRequest().withName("reviewer").withHasHandler(true));

  var message = router.createMessage(new A2aMessageCreateRequest()
      .withSender("planner").withRecipient("reviewer").withAction("delegate")
      .withPayload(mapper.valueToTree(Map.of("pr", 42))).withCorrelationId("corr-pr-42")).getMessage();
  var review = ToolHandler.blocking((name, arguments, cancel) -> mapper.valueToTree(
      Map.of("status", "approved", "pr", arguments.path("payload").path("pr").asInt())));
  var response = router.send(new A2aMessageSendRequest().withMessage(message), Map.of("reviewer", review), null);
  System.out.println("Response: " + response.getStatus() + " " + response.getResult());

  var history = router.history(new A2aHistoryRequest().withCorrelationId("corr-pr-42"));
  System.out.println("History count: " + history.getMessages().size());
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).
