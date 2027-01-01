---
title: EventBus Pub/Sub & Agent Messaging
description: "End-to-end recipe: publish and subscribe to topic-routed events across agents using EventBus across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 8: EventBus Pub/Sub & Agent Messaging

> **Step 8 of 10** — Decouple agents and background workers with wildcard topic pub/sub. Previous: [Step 7: Multi-Agent Team with Blackboard](./multi-agent-blackboard).

Use the Rust event bus to coordinate decoupled agents and background tasks with wildcard topic routing (`build.*`, `inbox.<agent>`), bounded subscriber queues, and missed-event reporting.

Every SDK has the same `EventBus` class (`ish.NewEventBus(ish.EventBusOptions{})` in Go, `EventBus::new(EventBusOptions::new())?` in Rust). The constructor creates the bus, so there is no setup call; it owns the Rust handle, subscribes to a topic pattern, publishes, and polls a subscription.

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
    subscription = bus.subscribe("build.*")

    bus.publish("build.api", {"status": "complete", "artifact": "api-v2"}, source="builder")
    bus.publish("build.web", {"status": "complete", "artifact": "web-v2"}, source="builder")

    page = bus.poll(subscription)
    print("Received events:", page.messages)
    bus.close()


main()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus } from "ish-harness";

const bus = new EventBus();

try {
  const subscription = bus.subscribe("build.*")!;
  bus.publish("build.api", { status: "complete", artifact: "api-v2" }, { source: "builder" });
  bus.publish("build.web", { status: "complete", artifact: "web-v2" }, { source: "builder" });

  const page = bus.poll(subscription);
  console.log("Received events:", page.messages);
} finally {
  bus.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::EventsPublishRequest;
use ish_harness::{EventBus, EventBusOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let bus = EventBus::new(EventBusOptions::new())?;
    let subscription = bus.subscribe("build.*")?;

    for (topic, artifact) in [("build.api", "api-v2"), ("build.web", "web-v2")] {
        bus.publish_with(
            topic,
            json!({"status": "complete", "artifact": artifact}),
            EventsPublishRequest::new().source("builder"),
        )?;
    }

    let page = bus.poll(&subscription)?;
    println!("Received events: {:?}", page.messages);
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

func main() {
	bus := must(ish.NewEventBus(ish.EventBusOptions{}))
	defer bus.Close()

	subscription := must(bus.Subscribe("build.*"))

	for _, build := range [][2]string{{"build.api", "api-v2"}, {"build.web", "web-v2"}} {
		must(bus.PublishWith(build[0], map[string]any{"status": "complete", "artifact": build[1]},
			types.EventsPublishRequest{Source: new("builder")}))
	}

	page := must(bus.Poll(subscription))
	fmt.Println("Received events:", page.Messages) // JSON payload strings
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var bus = new EventBus();

var subscription = bus.Subscribe("build.*")!;

bus.Publish("build.api", new { status = "complete", artifact = "api-v2" }, source: "builder");
bus.Publish("build.web", new { status = "complete", artifact = "web-v2" }, source: "builder");

var page = bus.Poll(subscription);
Console.WriteLine($"Received events: {string.Join(", ", page.Messages)}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

try (var bus = new EventBus(new EventBusOptions())) {
  String subscription = bus.subscribe("build.*");

  bus.publish("build.api", Map.of("status", "complete", "artifact", "api-v2"),
      new EventsPublishRequest().withSource("builder"));
  bus.publish("build.web", Map.of("status", "complete", "artifact", "web-v2"),
      new EventsPublishRequest().withSource("builder"));

  var page = bus.poll(subscription);
  System.out.println("Received events: " + page.getMessages());
}
```

</TabItem>
</Tabs>

To let an agent take part in the same exchange, give it the bus as its
`event_bus` member (`Agent(model="openai:gpt-4o-mini", event_bus=bus)`): Rust
adds the publish, message, and inbox tools to the run.

---

## Related Docs

- [EventBus Reference](../events/event-bus)
- [Messaging Overview](../events)
- [API Reference: Events](../api-reference/events)
- **Next step:** [Step 9: Durable Workflow & Crash Replay →](./durable-workflow)
