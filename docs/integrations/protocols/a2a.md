---
id: a2a
title: Agent-to-Agent Messaging
description: "Connect agents with A2A messages and correlated request and response identifiers."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent-to-Agent (A2A) Messaging

A2A lets agents exchange correlated JSON messages. Rust owns the message log, routing, and size limits; your SDK registers the endpoint handlers that answer messages.

- Configure `max_messages` and `max_bytes` to bound the history the router keeps.
- A message has a `sender`, a `recipient`, an `action` (`query`, `delegate`, `handoff`, `response`, or `event`), a JSON `payload`, and a `correlation_id` that links a request to its response.
- Sending a message to a registered endpoint runs its handler and returns the handler's result. An unknown recipient or a full history comes back as the response status.

## Register a handler and send a message

Register a named peer endpoint on `A2ARouter`, then create and send a message to it. The Rust example uses `A2AMessageLog` directly to create and record correlated messages; the SDK routers add host endpoint handlers on top of it.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish.integrations.protocols import A2AMessage, A2ARouter

async def main() -> None:
    router = A2ARouter(max_messages=100, max_bytes=1024 * 1024)

    async def handle_review(message: A2AMessage) -> dict:
        return {"status": "approved", "pr": message.payload["pr"]}

    router.register_endpoint("reviewer", handle_review)
    response = await router.request("planner", "reviewer", "delegate", {"pr": 42})
    print("Response:", response)
    print("History count:", len(router.get_history()))

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { A2ARouter, IshClient } from "ish-harness";

const client = new IshClient();
const router = new A2ARouter(client, { maxMessages: 100, maxBytes: 1024 * 1024 });

try {
  router.registerEndpoint("reviewer", async (message) => ({
    status: "approved",
    pr: (message.payload as { pr: number }).pr,
  }));

  const message = router.createMessage("planner", "reviewer", "delegate", { pr: 42 });
  const response = await router.send(message);
  console.log("Response:", response);
  console.log("History count:", router.history().length);
} finally {
  router.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::data_plane::protocols::A2AMessageLog;
use serde_json::json;

fn main() {
    let log = A2AMessageLog::with_limits(100, 1024 * 1024);

    let msg = log.create_message(
        "planner",
        "reviewer",
        "delegate",
        json!({ "pr": 42 }),
        Some("corr-pr-42"),
    );
    assert!(log.try_append(msg));

    let history = log.history(Some("corr-pr-42"));
    println!("Recorded {} A2A message(s): {:?}", history.len(), history);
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
	client, err := ish.Open("")
	if err != nil { panic(err) }
	defer client.Close()

	router, err := ish.NewA2ARouter(client, ish.A2aCreateRequest{
		MaxMessages: new(int64(100)),
		MaxBytes:    new(int64(1024 * 1024)),
	})
	if err != nil { panic(err) }
	defer router.Close()

	err = router.RegisterEndpoint("reviewer", func(ctx context.Context, msg map[string]any) (any, error) {
		payload, _ := msg["payload"].(map[string]any)
		return map[string]any{"status": "approved", "pr": payload["pr"]}, nil
	})
	if err != nil { panic(err) }

	message, err := router.CreateMessage(ish.A2aMessageCreateRequest{
		Sender:    new("planner"),
		Recipient: new("reviewer"),
		Action:    new("delegate"),
		Payload:   map[string]any{"pr": 42},
	})
	if err != nil { panic(err) }
	response, err := router.Send(context.Background(), message)
	if err != nil { panic(err) }

	history, err := router.History(ish.A2aHistoryRequest{})
	if err != nil { panic(err) }
	fmt.Println("Response:", response.Status, response.Result)
	fmt.Println("History count:", len(history.Messages))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var client = new IshClient();
using var router = new A2ARouter(client, maxMessages: 100, maxBytes: 1024 * 1024);

router.RegisterEndpoint("reviewer", (msg, _) =>
{
    var pr = msg.GetProperty("payload").GetProperty("pr").GetInt32();
    return new { status = "approved", pr };
});

var response = router.Request("planner", "reviewer", "delegate", new { pr = 42 });
Console.WriteLine($"Response: {response.Status} {response.Result}");
Console.WriteLine($"History count: {router.History().Count}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.A2ARouter;
import io.github.ishharness.A2aCreateRequest;
import io.github.ishharness.A2aMessageCreateRequest;
import io.github.ishharness.IshClient;
import java.util.Map;

public class A2aExample {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var ish = IshClient.load();
        var router =
            new A2ARouter(
                ish.ops(), A2aCreateRequest.builder().maxMessages(100L).maxBytes(1024L * 1024).build())) {
      router.registerEndpoint(
          "reviewer",
          message -> {
            var payload = (Map<?, ?>) message.get("payload");
            return Map.of("status", "approved", "pr", payload.get("pr"));
          });

      var created =
          router.createMessage(
              A2aMessageCreateRequest.builder()
                  .sender("planner")
                  .recipient("reviewer")
                  .action("delegate")
                  .payload(Map.of("pr", 42))
                  .build());
      Map<String, Object> message =
          mapper.convertValue(created.message(), new TypeReference<Map<String, Object>>() {});
      var response = router.send(message);
      System.out.println("Response: " + response.status() + " " + response.result());
      System.out.println("History count: " + router.history().messages().size());
    }
  }
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).


