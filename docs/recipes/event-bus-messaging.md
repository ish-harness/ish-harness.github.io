---
title: EventBus Pub/Sub & Agent Messaging
description: "End-to-end recipe: publish and subscribe to topic-routed events across agents using EventBus across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 8: EventBus Pub/Sub & Agent Messaging

> **Step 8 of 10** — Decouple agents and background workers with wildcard topic pub/sub. Previous: [Step 7: Multi-Agent Team with Blackboard](./multi-agent-blackboard).

Use **`EventBus`** to coordinate decoupled agents and background tasks with wildcard topic routing (`build.*`, `inbox.<agent>`), bounded subscriber queues, and missed-event reporting.

```mermaid
flowchart LR
    Pub["Builder / Coordinator"] -->|"publish('build.api', payload)"| Bus["EventBus (Rust)"]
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
    subscription = bus.subscribe("build.*")

    bus.publish_sync("build.api", {"status": "complete", "artifact": "api-v2"}, source="builder")
    bus.publish_sync("build.web", {"status": "complete", "artifact": "web-v2"}, source="builder")

    page = bus.poll(subscription)
    print("Received events:", page)


main()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus, IshClient } from "ish-harness";

const client = new IshClient();
const bus = new EventBus(client);

try {
  const subscription = bus.subscribe("build.*");
  bus.publish("build.api", { status: "complete", artifact: "api-v2" }, "builder");
  bus.publish("build.web", { status: "complete", artifact: "web-v2" }, "builder");

  const page = bus.poll(subscription);
  console.log("Received events:", page);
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

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	bus, err := ish.NewEventBus(client, nil, 0)
	if err != nil {
		log.Fatal(err)
	}
	defer bus.Close()

	subscription, err := bus.Subscribe(ish.StringPtr("build.*"))
	if err != nil {
		log.Fatal(err)
	}

	_, _ = bus.Publish("build.api", map[string]any{"status": "complete", "artifact": "api-v2"}, ish.StringPtr("builder"))
	_, _ = bus.Publish("build.web", map[string]any{"status": "complete", "artifact": "web-v2"}, ish.StringPtr("builder"))

	page, err := bus.Poll(subscription, nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Received events:", page)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
using var bus = new EventBus(client);

var subscription = bus.Subscribe("build.*");
using var apiPayload = JsonDocument.Parse("""{"status":"complete","artifact":"api-v2"}""");
using var webPayload = JsonDocument.Parse("""{"status":"complete","artifact":"web-v2"}""");

bus.Publish("build.api", apiPayload.RootElement, source: "builder");
bus.Publish("build.web", webPayload.RootElement, source: "builder");

var page = bus.Poll(subscription);
Console.WriteLine($"Received events: {page}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.EventBus;
import io.github.ishharness.IshClient;
import java.nio.file.Path;

public class EventBusMessagingRecipe {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
         var bus = new EventBus(client)) {
      String subscription = bus.subscribe("build.*");
      var apiPayload = mapper.createObjectNode().put("status", "complete").put("artifact", "api-v2");
      var webPayload = mapper.createObjectNode().put("status", "complete").put("artifact", "web-v2");

      bus.publish("build.api", apiPayload, "builder");
      bus.publish("build.web", webPayload, "builder");

      var page = bus.poll(subscription);
      System.out.println("Received events: " + page);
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
