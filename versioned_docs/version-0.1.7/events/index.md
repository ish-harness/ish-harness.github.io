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

Every SDK has the same three classes, created with `X.create(client, request)`
(`ish.X{}.Create(client, request)` in Go) from an open `IshClient` and released
with `close()`:

| Class | Create request | Purpose |
| --- | --- | --- |
| `EventBus` | `EventsCreateRequest` | Publish, subscribe, poll, inbox, history |
| `BoundedMailbox` | `EventsMailboxCreateRequest` | In-memory queue with size limits |
| `DurableMailbox` | `EventsDurableMailboxOpenRequest` | SQLite-backed queue with claim leases |

Every operation takes one typed request and returns one typed response.
`poll` and `inbox` are methods on `EventBus`; each method has an async twin
(`poll_async`, `pollAsync`, `PollAsync`).

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus, EventsCreateRequest, EventsPollRequest, EventsPublishRequest, EventsSubscribeRequest

bus = EventBus.create(client, EventsCreateRequest())
sub = bus.subscribe(EventsSubscribeRequest(pattern="build.*"))
bus.publish(EventsPublishRequest(topic="build.api", payload={"status": "complete"}, source="builder"))
page = bus.poll(EventsPollRequest(subscription=sub.subscription))
print(page.messages)
bus.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus } from "ish-harness";

const bus = EventBus.create(
  client,
  {},
);
const sub = bus.subscribe({ pattern: "build.*" });
bus.publish({ topic: "build.api", payload: { status: "complete" }, source: "builder" });
const page = bus.poll({ subscription: sub.subscription });
console.log(page.messages);
bus.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{EventBus, EventsCreateRequest, EventsPollRequest, EventsPublishRequest, EventsSubscribeRequest};
use serde_json::json;

let bus = EventBus::create(&client, EventsCreateRequest::default())?;
let sub = bus.subscribe(EventsSubscribeRequest {
    pattern: Some("build.*".into()),
    ..Default::default()
})?;
bus.publish(EventsPublishRequest {
    topic: Some("build.api".into()),
    payload: Some(json!({"status": "complete"})),
    source: Some("builder".into()),
    ..Default::default()
})?;
let page = bus.poll(EventsPollRequest {
    subscription: sub.subscription.clone(),
    ..Default::default()
}, None)?;
println!("{:?}", page.messages);
bus.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
bus, err := ish.EventBus{}.Create(client, ish.EventsCreateRequest{})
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
page, err := bus.Poll(ish.EventsPollRequest{Subscription: sub.Subscription}, nil)
if err != nil {
	panic(err)
}
fmt.Println(page.Messages) // JSON payload strings
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var bus = EventBus.Create(client, new EventsCreateRequest());
var sub = bus.Subscribe(new EventsSubscribeRequest { Pattern = "build.*" });
bus.Publish(new EventsPublishRequest
{
    Topic = "build.api",
    Payload = JsonSerializer.SerializeToElement(new { status = "complete" }),
    Source = "builder",
});

var page = bus.Poll(new EventsPollRequest { Subscription = sub.Subscription });
Console.WriteLine(string.Join(", ", page.Messages ?? []));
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

try (var bus = EventBus.create(client, new EventsCreateRequest())) {
  var sub = bus.subscribe(new EventsSubscribeRequest().withPattern("build.*"));
  bus.publish(new EventsPublishRequest()
      .withTopic("build.api")
      .withPayload(new ObjectMapper().createObjectNode().put("status", "complete"))
      .withSource("builder"));
  var page = bus.poll(new EventsPollRequest().withSubscription(sub.getSubscription()));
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
