---
title: EventBus Pub/Sub & Agent Messaging
description: "End-to-end recipe: publish and subscribe to topic-routed events across agents using EventBus across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 8: EventBus Pub/Sub & Agent Messaging

> **Step 8 of 10** — Decouple agents and background workers with wildcard topic pub/sub. Previous: [Step 7: Multi-Agent Team with Blackboard](./multi-agent-blackboard).

Use the Rust event bus to coordinate decoupled agents and background tasks with wildcard topic routing (`build.*`, `inbox.<agent>`), bounded subscriber queues, and missed-event reporting.

Every SDK wraps it in an `EventBus` class (`ish.NewEventBus` in Go) that owns the Rust handle, subscribes to a topic pattern, publishes, and polls a subscription.

```mermaid
flowchart LR
    Pub["Builder / Coordinator"] -->|"publish('build.api', payload)"| Bus["Event bus (Rust)"]
    Bus -->|"Topic Match: build.*"| Sub1["QA Agent Subscriber"]
    Bus -->|"Topic Match: build.*"| Sub2["Deployer Subscriber"]
    Sub1 -->|"poll(subscription)"| Inbox["Receive Events"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import EventBus


def main() -> None:
    bus = EventBus()
    subscription = bus.subscribe(pattern="build.*")

    bus.publish("build.api", payload={"status": "complete", "artifact": "api-v2"}, source="builder")
    bus.publish("build.web", payload={"status": "complete", "artifact": "web-v2"}, source="builder")

    page = bus.poll(subscription)
    print("Received events:", page["messages"])
    bus.close()


main()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus, IshClient } from "ish-harness";

const client = new IshClient();
const bus = new EventBus(client);

try {
  const subscription = bus.subscribe({ pattern: "build.*" });
  bus.publish({ topic: "build.api", payload: { status: "complete", artifact: "api-v2" }, source: "builder" });
  bus.publish({ topic: "build.web", payload: { status: "complete", artifact: "web-v2" }, source: "builder" });

  const page = bus.poll({ subscription });
  console.log("Received events:", page.messages);
} finally {
  bus.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::EventBus;

fn main() {
    let bus = EventBus::new();
    let mut rx = bus.subscribe("build.*");

    bus.publish_event(
        "build.api",
        "builder",
        r#"{"status":"complete","artifact":"api-v2"}"#,
    );
    bus.publish_event(
        "build.web",
        "builder",
        r#"{"status":"complete","artifact":"web-v2"}"#,
    );

    while let Ok(payload) = rx.try_recv() {
        println!("Received event: {payload}");
    }
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"
	"log"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	bus, err := ish.NewEventBus(client, ish.EventsCreateRequest{})
	if err != nil {
		log.Fatal(err)
	}
	defer bus.Close()

	subscription, err := bus.Subscribe(ish.EventsSubscribeRequest{Pattern: new("build.*")})
	if err != nil {
		log.Fatal(err)
	}

	_, _ = bus.Publish(ish.EventsPublishRequest{
		Topic:   new("build.api"),
		Payload: map[string]any{"status": "complete", "artifact": "api-v2"},
		Source:  new("builder"),
	})
	_, _ = bus.Publish(ish.EventsPublishRequest{
		Topic:   new("build.web"),
		Payload: map[string]any{"status": "complete", "artifact": "web-v2"},
		Source:  new("builder"),
	})

	page, err := bus.Poll(ish.EventsPollRequest{Subscription: subscription})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Received events:", page.Messages) // JSON payload strings
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var client = new IshClient();
using var bus = new EventBus(client, new EventsCreateRequest());

var subscription = bus.Subscribe(new EventsSubscribeRequest { Pattern = "build.*" });

bus.Publish(new EventsPublishRequest
{
    Topic = "build.api",
    Payload = new { status = "complete", artifact = "api-v2" },
    Source = "builder",
});
bus.Publish(new EventsPublishRequest
{
    Topic = "build.web",
    Payload = new { status = "complete", artifact = "web-v2" },
    Source = "builder",
});

var page = bus.Poll(new EventsPollRequest { Subscription = subscription });
Console.WriteLine($"Received events: {string.Join(", ", page.Messages)}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.EventBus;
import io.github.ishharness.EventsCreateRequest;
import io.github.ishharness.EventsPollRequest;
import io.github.ishharness.EventsPublishRequest;
import io.github.ishharness.EventsSubscribeRequest;
import io.github.ishharness.IshClient;

public class EventBusMessagingRecipe {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var client = IshClient.load();
         var bus = new EventBus(client.ops(), EventsCreateRequest.builder().build())) {
      String subscription = bus.subscribe(EventsSubscribeRequest.builder().pattern("build.*").build());

      bus.publish(EventsPublishRequest.builder()
          .topic("build.api")
          .payload(mapper.createObjectNode().put("status", "complete").put("artifact", "api-v2"))
          .source("builder")
          .build());
      bus.publish(EventsPublishRequest.builder()
          .topic("build.web")
          .payload(mapper.createObjectNode().put("status", "complete").put("artifact", "web-v2"))
          .source("builder")
          .build());

      var page = bus.poll(EventsPollRequest.builder().subscription(subscription).build());
      System.out.println("Received events: " + page.messages());
    }
  }
}
```

</TabItem>
</Tabs>

---

## Related Docs

- [EventBus Reference](../events/event-bus)
- [Messaging Overview](../events)
- [API Reference: Events](../api-reference/events)
- **Next step:** [Step 9: Durable Workflow & Crash Replay →](./durable-workflow)
