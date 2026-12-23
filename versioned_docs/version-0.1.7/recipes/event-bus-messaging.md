---
title: EventBus Pub/Sub & Agent Messaging
description: "End-to-end recipe: publish and subscribe to topic-routed events across agents using EventBus across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 8: EventBus Pub/Sub & Agent Messaging

> **Step 8 of 10** — Decouple agents and background workers with wildcard topic pub/sub. Previous: [Step 7: Multi-Agent Team with Blackboard](./multi-agent-blackboard).

Use the Rust event bus to coordinate decoupled agents and background tasks with wildcard topic routing (`build.*`, `inbox.<agent>`), bounded subscriber queues, and missed-event reporting.

Every SDK wraps it in an `EventBus` class (`ish.EventBus{}.Create` in Go) that owns the Rust handle, subscribes to a topic pattern, publishes, and polls a subscription.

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
from ish import ClientOptions, EventBus, EventsCreateRequest, EventsPollRequest, EventsPublishRequest
from ish import EventsSubscribeRequest, IshClient


def main() -> None:
    client = IshClient.open(ClientOptions())
    bus = EventBus.create(client, EventsCreateRequest())
    subscription = bus.subscribe(EventsSubscribeRequest(pattern="build.*")).subscription

    bus.publish(EventsPublishRequest(topic="build.api", payload={"status": "complete", "artifact": "api-v2"}, source="builder"))
    bus.publish(EventsPublishRequest(topic="build.web", payload={"status": "complete", "artifact": "web-v2"}, source="builder"))

    page = bus.poll(EventsPollRequest(subscription=subscription))
    print("Received events:", page.messages)
    bus.close()
    client.close()


main()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus, IshClient } from "ish-harness";

const client = IshClient.open({});
const bus = EventBus.create(client, {});

try {
  const subscription = bus.subscribe({ pattern: "build.*" }).subscription;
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
use ish_harness::{ClientOptions, EventBus, EventsCreateRequest, EventsPollRequest};
use ish_harness::{EventsPublishRequest, EventsSubscribeRequest, IshClient};
use serde_json::json;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = IshClient::open(ClientOptions::default())?;
    let bus = EventBus::create(&client, EventsCreateRequest::default())?;
    let subscription = bus
        .subscribe(EventsSubscribeRequest {
            pattern: Some("build.*".into()),
            ..Default::default()
        })?
        .subscription;

    for (topic, artifact) in [("build.api", "api-v2"), ("build.web", "web-v2")] {
        bus.publish(EventsPublishRequest {
            topic: Some(topic.into()),
            payload: Some(json!({"status": "complete", "artifact": artifact})),
            source: Some("builder".into()),
            ..Default::default()
        })?;
    }

    let page = bus.poll(
        EventsPollRequest {
            subscription,
            ..Default::default()
        },
        None,
    )?;
    println!("Received events: {:?}", page.messages);
    bus.close()?;
    client.close()?;
    Ok(())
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
	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	bus, err := ish.EventBus{}.Create(client, ish.EventsCreateRequest{})
	if err != nil {
		log.Fatal(err)
	}
	defer bus.Close()

	subscription, err := bus.Subscribe(ish.EventsSubscribeRequest{Pattern: new("build.*")})
	if err != nil {
		log.Fatal(err)
	}

	for topic, artifact := range map[string]string{"build.api": "api-v2", "build.web": "web-v2"} {
		_, err = bus.Publish(ish.EventsPublishRequest{
			Topic:   new(topic),
			Payload: map[string]any{"status": "complete", "artifact": artifact},
			Source:  new("builder"),
		})
		if err != nil {
			log.Fatal(err)
		}
	}

	page, err := bus.Poll(ish.EventsPollRequest{Subscription: subscription.Subscription}, nil)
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
using System.Text.Json;
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());
using var bus = EventBus.Create(client, new EventsCreateRequest());

var subscription = bus.Subscribe(new EventsSubscribeRequest { Pattern = "build.*" });

bus.Publish(new EventsPublishRequest
{
    Topic = "build.api",
    Payload = JsonSerializer.SerializeToElement(new { status = "complete", artifact = "api-v2" }),
    Source = "builder",
});
bus.Publish(new EventsPublishRequest
{
    Topic = "build.web",
    Payload = JsonSerializer.SerializeToElement(new { status = "complete", artifact = "web-v2" }),
    Source = "builder",
});

var page = bus.Poll(new EventsPollRequest { Subscription = subscription.Subscription });
Console.WriteLine($"Received events: {string.Join(", ", page.Messages ?? [])}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.EventBus;
import io.github.ishharness.EventsCreateRequest;
import io.github.ishharness.EventsPollRequest;
import io.github.ishharness.EventsPublishRequest;
import io.github.ishharness.EventsSubscribeRequest;
import io.github.ishharness.IshClient;

var mapper = new ObjectMapper();
try (var client = IshClient.open(new ClientOptions());
     var bus = EventBus.create(client, new EventsCreateRequest())) {
  String subscription = bus.subscribe(new EventsSubscribeRequest().withPattern("build.*")).getSubscription();

  bus.publish(new EventsPublishRequest()
      .withTopic("build.api")
      .withPayload(mapper.createObjectNode().put("status", "complete").put("artifact", "api-v2"))
      .withSource("builder"));
  bus.publish(new EventsPublishRequest()
      .withTopic("build.web")
      .withPayload(mapper.createObjectNode().put("status", "complete").put("artifact", "web-v2"))
      .withSource("builder"));

  var page = bus.poll(new EventsPollRequest().withSubscription(subscription));
  System.out.println("Received events: " + page.getMessages());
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
