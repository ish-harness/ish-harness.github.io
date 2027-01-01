---
id: events
title: Event Signaling Reference
description: "Reference for ISH event publishing, agent messaging, inbox polling, and delivery behavior."
slug: /api-reference/events
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Event API

The event bus provides process-local publish/subscribe routing in every SDK:

- `fnmatch` topic patterns, or MQTT wildcards (`+`, `#`) when the bus is
  built with the `mqtt` grammar;
- cursor-tracked polling of a subscription;
- targeted agent inboxes (`inbox.<recipient>`).

Event payloads must be finite JSON values. Every SDK has the same generated
`EventBus` class, built by its constructor, which creates the Rust handle and can fail:
`EventBus()` (`ish.NewEventBus(ish.EventBusOptions{})` in Go,
`EventBus::new(EventBusOptions::new())?` in Rust). It owns the Rust handle and releases it on
`close()` / `Close()` / `Dispose()`.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
subscription = bus.subscribe("infra.*")
bus.publish("infra.database.failover", {"primary_node": "db-02", "status": "active"}, source="monitor")
page = bus.poll(subscription)
print(page.messages)
for event in bus.history():
    print(event.event_id, event.topic, event.source, event.timestamp)
bus.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus } from "ish-harness";

const bus = new EventBus();
const subscription = bus.subscribe("infra.*")!;
bus.publish("infra.database.failover", { primary_node: "db-02", status: "active" }, { source: "monitor" });
const page = bus.poll(subscription);
console.log(page.messages);
for (const event of bus.history()) {
  console.log(event.event_id, event.topic, event.source, event.timestamp);
}
bus.close();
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
    let subscription = bus.subscribe("infra.*")?;
    bus.publish_with(
        "infra.database.failover",
        json!({"primary_node": "db-02", "status": "active"}),
        EventsPublishRequest::new().source("monitor"),
    )?;
    let page = bus.poll(&subscription)?;
    println!("{:?}", page.messages);
    for event in bus.history()? {
        println!("{:?} {:?} {:?} {:?}", event.event_id, event.topic, event.source, event.timestamp);
    }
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

	subscription := must(bus.Subscribe("infra.*"))
	must(bus.PublishWith("infra.database.failover", map[string]any{"primary_node": "db-02", "status": "active"},
		types.EventsPublishRequest{Source: new("monitor")}))
	page := must(bus.Poll(subscription))
	fmt.Println(page.Messages) // JSON-encoded payloads
	for _, event := range must(bus.History()) {
		fmt.Println(*event.EventID, *event.Topic, *event.Source, *event.Timestamp)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var bus = new EventBus();
var subscription = bus.Subscribe("infra.*")!;
bus.Publish("infra.database.failover", new { primary_node = "db-02", status = "active" }, source: "monitor");

var page = bus.Poll(subscription);
foreach (var message in page.Messages)
    Console.WriteLine(message);
foreach (var item in bus.History())
    Console.WriteLine($"{item.EventId} {item.Topic} {item.Source} {item.Timestamp}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

try (var bus = new EventBus(new EventBusOptions())) {
  var subscription = bus.subscribe("infra.*");
  bus.publish("infra.database.failover", Map.of("primary_node", "db-02", "status", "active"),
      new EventsPublishRequest().withSource("monitor"));
  var page = bus.poll(subscription);
  System.out.println(page.getMessages());
  for (var event : bus.history()) {
    System.out.println(event.getEventId() + " " + event.getTopic() + " " + event.getSource() + " " + event.getTimestamp());
  }
}
```

  </TabItem>
</Tabs>

## Operations and payload shape

An event bus delivers notifications to live subscribers and keeps a pollable
in-process history. A poll returns the subscription's pending payloads as JSON
strings (`messages`) and a `lagged` count of dropped messages.

A mailbox is a queue for a target agent. A `Mailbox` built without a `path`
applies a size limit but does not survive process exit. A `Mailbox` built with
a `path` stores queued messages in SQLite so they can be recovered after a
restart.

Every operation is one method on `EventBus`. Required values are positional,
optional ones are named arguments (an object literal in TypeScript, the `With`
form in Go, a request built with `with` setters in Java, the `_with` form in
Rust), and the method returns its result directly. The names follow each SDK's
casing:

| Operation | Python / Rust | TypeScript / Java | Go / C# | Returns |
| --- | --- | --- | --- | --- |
| Build bus | `EventBus(...)` (Rust: `EventBus::new(EventBusOptions::new()...)?`) | `new EventBus(...)` (Java: `new EventBus(new EventBusOptions()...)`) | `ish.NewEventBus(ish.EventBusOptions{...})` (Go) / `new EventBus(...)` (C#) | the bus |
| Subscribe | `subscribe(pattern)` | `subscribe(pattern)` | `Subscribe(pattern)` | the subscription id |
| Publish | `publish(topic, payload, source=...)` | `publish(topic, payload, ...)` | `Publish(topic, payload, ...)` | delivery count and the event |
| Poll cursor | `poll(subscription, limit=..., wait_ms=...)`, `poll_async` | `poll`, `pollAsync` | `Poll`, `PollAsync` | `messages` and `lagged` |
| Targeted inbox | publish to `inbox.<agent>`, then `inbox(agent, unread_only=...)` | publish to `inbox.<agent>`, then `inbox` | publish to `inbox.<agent>`, then `Inbox` | a list of events |
| Unsubscribe | `unsubscribe(subscription)` | `unsubscribe` | `Unsubscribe` | whether it was removed |
| History | `history()` | `history` | `History` | a list of events |
| Clear history | `clear_history()` | `clearHistory` | `ClearHistory` | nothing |

The bus history holds the full delivered events with `event_id`, `topic`,
`source`, `payload`, and `timestamp`. See [EventBus](../events/event-bus) for
mailbox durability with `Mailbox`.

## EventBus agent tools

Pass the bus to an agent as its `event_bus` member (`Agent(event_bus=bus)`).
Rust adds the shared `publish_event`, `send_message`, and `check_inbox` tools
and runs their actions, including the inbox response text, the same way in
every SDK.
