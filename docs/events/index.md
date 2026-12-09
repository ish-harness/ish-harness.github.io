---
id: index
title: Events
description: "Learn how agents and applications exchange events and targeted messages through ISH."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Messaging

Messaging is a delivery channel agents can use to exchange context:

- Use the **event bus** to notify live subscribers or send an agent an inbox
  message.
- Use a **mailbox** when work needs queueing.
- Use **SQLite-backed delivery** when queued messages must survive a process
  restart.

Unlike [ContextStore](../context), messaging delivers events instead of
exposing shared named values that agents can query or update. For example,
update a shared deployment record in `ContextStore`, then publish an event
telling the reviewer agent to re-check it.

The names differ by SDK:

| SDK | Event bus | Bounded mailbox | Durable mailbox |
| --- | --- | --- | --- |
| Python, TypeScript | `EventBus` | `BoundedMailbox` | `DurableMailbox` |
| Rust | `EventBus` | `BoundedMailbox` | `SqliteMailbox` |
| Go, C# | `EventsCreateHandle` | `EventsMailboxCreateHandle` | `EventsDurableMailboxOpenHandle` |
| Java | `ops().eventsCreateHandle` | `ops().eventsMailboxCreateHandle` | `ops().eventsDurableMailboxOpenHandle` |

In Go, C#, and Java, polling a subscription is a client operation
(`EventsPoll` / `eventsPoll`), not a method on the events handle.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
sub = bus.subscribe("build.*")
bus.publish_sync("build.api", {"status": "complete"}, source="builder")
page = bus.poll(sub)
print(page["messages"])
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus, IshClient } from "ish-harness";

const client = new IshClient();
const bus = new EventBus(client);

const sub = bus.subscribe("build.*");
bus.publish("build.api", { status: "complete" }, "builder");
const page = bus.poll(sub);
console.log(page.messages);

bus.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::EventBus;

let bus = EventBus::new();
let mut rx = bus.subscribe("build.*");
bus.publish_event("build.api", "builder", r#"{"status":"complete"}"#);

if let Ok(msg) = rx.try_recv() {
    println!("Received: {msg}");
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	bus, _, err := client.EventsCreateHandle(ish.EventsCreateRequest{})
	if err != nil {
		panic(err)
	}
	defer bus.Close()

	sub, err := bus.Subscribe(ish.EventsSubscribeRequest{Pattern: new("build.*")})
	if err != nil {
		panic(err)
	}
	if _, err := bus.Publish(ish.EventsPublishRequest{
		Topic:   new("build.api"),
		Payload: map[string]any{"status": "complete"},
		Source:  new("builder"),
	}); err != nil {
		panic(err)
	}
	page, err := client.EventsPoll(ish.EventsPollRequest{Subscription: sub.Subscription})
	if err != nil {
		panic(err)
	}
	fmt.Println(page.Messages) // JSON payload strings
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var bus = ish.EventsCreateHandle(new EventsCreateRequest());

var sub = bus.Subscribe(new EventsSubscribeRequest { Pattern = "build.*" });
bus.Publish(new EventsPublishRequest
{
    Topic = "build.api",
    Payload = new { status = "complete" },
    Source = "builder",
});

var page = ish.EventsPoll(new EventsPollRequest { Subscription = sub.Subscription });
Console.WriteLine(string.Join(", ", page.Messages));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.EventsPollRequest;
import io.github.ishharness.EventsPublishRequest;
import io.github.ishharness.EventsSubscribeRequest;
import io.github.ishharness.IshClient;
import java.util.Map;

try (var ish = IshClient.load();
     var bus = ish.ops().eventsCreateHandle()) {
  var sub = bus.subscribe(EventsSubscribeRequest.builder().pattern("build.*").build());
  bus.publish(EventsPublishRequest.builder()
      .topic("build.api")
      .payload(Map.of("status", "complete"))
      .source("builder")
      .build());
  var page = ish.ops().eventsPoll(EventsPollRequest.builder().subscription(sub.subscription()).build());
  System.out.println(page.messages());
}
```

  </TabItem>
</Tabs>

## How event delivery works

```mermaid
flowchart LR
    Publisher["Publisher"] --> Bus["EventBus"]
    Bus --> Subscribers["Matching subscribers"]
    Bus --> Inbox["Event history and recipient inbox"]
    Publisher --> Mailbox["Bounded or durable mailbox"]
    Mailbox --> Consumer["Consumer claims and acknowledges"]
```

## Choose an event or mailbox

| Need | Choose | Delivery and recovery | Best for |
| --- | --- | --- | --- |
| Notify listeners in one process | Event bus | In-memory; subscribers can miss events while disconnected | Live updates and coordination |
| Queue work with a size limit | Bounded mailbox | Applies the configured overflow policy | Backpressure in a running service |
| Resume queued messages after restart | Durable (SQLite) mailbox | Persists messages and claim state in SQLite | Durable background work |

An event communicates that something happened or asks another agent to act.
It is not a shared key-value document: use `ContextStore` for state that agents
need to read and update. Event bus subscriptions and inboxes are process-local;
the durable mailbox persists queued messages and claim state across restarts.

See [Messaging Details](./event-bus) for publishing, subscriptions, agent inboxes, bounded queues, and durable delivery.
