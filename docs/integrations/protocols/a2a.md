---
id: a2a
title: Agent-to-Agent Messaging
description: "Connect agents with A2A messages and correlated request and response identifiers."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent-to-Agent (A2A) Messaging

A2A lets agents exchange correlated JSON messages. Configure message and byte limits to bound queued work.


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
    response = await router.request("planner", "reviewer", "review_pr", {"pr": 42})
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

  const response = await router.request("planner", "reviewer", "review_pr", { pr: 42 });
  console.log("Response:", response);
  console.log("History:", router.history());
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
        "review_pr",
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

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		panic(err)
	}
	defer client.Close()

	maxMsgs := 100
	router, err := ish.NewA2ARouter(client, &maxMsgs, nil)
	if err != nil {
		panic(err)
	}
	defer router.Close()

	_ = router.RegisterEndpoint("reviewer", func(ctx context.Context, msg map[string]any) (any, error) {
		payload, _ := msg["payload"].(map[string]any)
		return map[string]any{"status": "approved", "pr": payload["pr"]}, nil
	})

	response, err := router.Request(context.Background(), "planner", "reviewer", "review_pr", map[string]any{"pr": 42})
	if err != nil {
		panic(err)
	}
	history, _ := router.History("", nil)
	fmt.Println("Response:", response, "History:", len(history))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Threading.Tasks;
using Ish.Harness;

using var client = new IshClient();
using var router = new A2ARouter(client, maxMessages: 100, maxBytes: 1024 * 1024);

router.RegisterEndpoint("reviewer", msg =>
{
    var pr = msg.GetProperty("payload").GetProperty("pr").GetInt32();
    return ValueTask.FromResult<object?>(new { status = "approved", pr });
});

var response = await router.RequestAsync("planner", "reviewer", "review_pr", new { pr = 42 });
Console.WriteLine($"Response: {response}");
Console.WriteLine($"History count: {router.History().Count}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AgentProtocols;
import io.github.ishharness.IshClient;
import java.nio.file.Path;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

public class A2aExample {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
        var router = new AgentProtocols.A2ARouter(client, 100)) {
      router.registerEndpoint(
          "reviewer",
          msg -> {
            int pr = msg.path("payload").path("pr").asInt();
            return CompletableFuture.completedFuture(
                mapper.createObjectNode().put("status", "approved").put("pr", pr));
          });

      JsonNode response =
          router.request("planner", "reviewer", "review_pr", Map.of("pr", 42)).join();
      System.out.println("Response: " + response);
      System.out.println("History count: " + router.history(null, null).size());
    }
  }
}
```

</TabItem>
</Tabs>

## Register a message handler

Register named peer endpoints on `A2ARouter` (or `A2AMessageLog` in Rust) and dispatch correlated requests:


