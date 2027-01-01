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
- Use a **durable mailbox** (a `Mailbox` with a `path`) when queued messages
  must survive a process restart.

Unlike [Context](../context), messaging delivers events instead of
exposing shared named values that agents can query or update. For example,
update a shared deployment record in `Context`, then publish an event
telling the reviewer agent to re-check it.

Every SDK has the same two classes. Each is built from its members like any
other ISH object, with no setup call, and released with `close()`:

| Class | Built as | Purpose |
| --- | --- | --- |
| `EventBus` | `EventBus()` | Publish, subscribe, poll, inbox, history |
| `Mailbox` | `Mailbox()` | In-memory queue with size limits |
| `Mailbox` | `Mailbox(path="./mailbox.db")` | SQLite-backed queue with claim leases |

Required values are positional (`publish(topic, payload)`,
`subscribe(pattern)`, `poll(subscription)`), optional ones are named
arguments, and each call returns its result directly. `poll` and `inbox` are
methods on `EventBus`.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
subscription = bus.subscribe("build.*")
bus.publish("build.api", {"status": "complete"}, source="builder")
page = bus.poll(subscription)
print(page.messages)
bus.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus } from "ish-harness";

const bus = new EventBus();
const subscription = bus.subscribe("build.*")!;
bus.publish("build.api", { status: "complete" }, { source: "builder" });
const page = bus.poll(subscription);
console.log(page.messages);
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
    let subscription = bus.subscribe("build.*")?;
    bus.publish_with("build.api", json!({"status": "complete"}), EventsPublishRequest::new().source("builder"))?;
    let page = bus.poll(&subscription)?;
    println!("{:?}", page.messages);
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
	must(bus.PublishWith("build.api", map[string]any{"status": "complete"}, types.EventsPublishRequest{Source: new("builder")}))
	page := must(bus.Poll(subscription))
	fmt.Println(page.Messages) // JSON payload strings
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var bus = new EventBus();
var subscription = bus.Subscribe("build.*")!;
bus.Publish("build.api", new { status = "complete" }, source: "builder");
var page = bus.Poll(subscription);
Console.WriteLine(string.Join(", ", page.Messages));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

try (var bus = new EventBus(new EventBusOptions())) {
  var subscription = bus.subscribe("build.*");
  bus.publish("build.api", Map.of("status", "complete"), new EventsPublishRequest().withSource("builder"));
  var page = bus.poll(subscription);
  System.out.println(page.getMessages());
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
    Publisher --> Mailbox["Mailbox (in-memory or durable)"]
    Mailbox --> Consumer["Consumer claims and acknowledges"]
```

## Choose an event or mailbox

| Need | Choose | Delivery and recovery | Best for |
| --- | --- | --- | --- |
| Notify listeners in one process | Event bus | In-memory; subscribers can miss events while disconnected | Live updates and coordination |
| Queue work with a size limit | `Mailbox()` | Applies the configured overflow policy | Backpressure in a running service |
| Resume queued messages after restart | `Mailbox(path=...)` | Persists messages and claim state in SQLite | Durable background work |

An event communicates that something happened or asks another agent to act.
It is not a shared key-value document: use `Context` for state that agents
need to read and update. Event bus subscriptions and inboxes are process-local;
the durable mailbox persists queued messages and claim state across restarts.

To let an agent publish events and read its inbox itself, pass the bus to the
agent as its `event_bus` member (`Agent(event_bus=bus)`); Rust adds the event
tools and prompt to the run.

See [Messaging Details](./event-bus) for publishing, subscriptions, agent inboxes, bounded queues, and durable delivery.
