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
  created with the `mqtt` grammar;
- cursor-tracked polling of a subscription;
- targeted agent inboxes (`inbox.<recipient>`).

Event payloads must be finite JSON values. Every SDK wraps the bus in a
generated `EventBus` class (`ish.NewEventBus` in Go). It owns the Rust handle
and releases it on `close()` / `Close()` / `Dispose()`.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
subscription = bus.subscribe(pattern="infra.*")
bus.publish(
    "infra.database.failover",
    payload={"primary_node": "db-02", "status": "active"},
    source="monitor",
)
page = bus.poll(subscription)
print(page["messages"])
bus.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus, IshClient } from "ish-harness";

const client = new IshClient();
const bus = new EventBus(client);

const subscription = bus.subscribe({ pattern: "infra.*" });
bus.publish({
  topic: "infra.database.failover",
  payload: { primary_node: "db-02", status: "active" },
  source: "monitor",
});
const page = bus.poll({ subscription });
console.log(page.messages);

bus.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::EventBus;

let bus = EventBus::new();
let mut rx = bus.subscribe("infra.*");
bus.publish_event(
    "infra.database.failover",
    "monitor",
    r#"{"primary_node":"db-02","status":"active"}"#,
);

if let Ok(event_json) = rx.try_recv() {
    println!("{event_json}");
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
bus, err := ish.NewEventBus(client, ish.EventsCreateRequest{})
if err != nil {
	panic(err)
}
defer bus.Close()

subscription, err := bus.Subscribe(ish.EventsSubscribeRequest{Pattern: new("infra.*")})
if err != nil {
	panic(err)
}

_, err = bus.Publish(ish.EventsPublishRequest{
	Topic:   new("infra.database.failover"),
	Payload: map[string]any{"primary_node": "db-02", "status": "active"},
	Source:  new("monitor"),
})
if err != nil {
	panic(err)
}
page, err := bus.Poll(ish.EventsPollRequest{Subscription: subscription})
if err != nil {
	panic(err)
}
fmt.Println(page.Messages) // JSON-encoded payloads
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var bus = new EventBus(ish, new EventsCreateRequest());

var subscription = bus.Subscribe(new EventsSubscribeRequest { Pattern = "infra.*" });
bus.Publish(new EventsPublishRequest
{
    Topic = "infra.database.failover",
    Payload = new { primary_node = "db-02", status = "active" },
    Source = "monitor",
});

var page = bus.Poll(new EventsPollRequest { Subscription = subscription });
foreach (var message in page.Messages)
    Console.WriteLine(message);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.EventBus;
import io.github.ishharness.EventsCreateRequest;
import io.github.ishharness.EventsPollRequest;
import io.github.ishharness.EventsPublishRequest;
import io.github.ishharness.EventsSubscribeRequest;
import java.util.Map;

try (var bus = new EventBus(client.ops(), EventsCreateRequest.builder().build())) {
  var subscription = bus.subscribe(EventsSubscribeRequest.builder().pattern("infra.*").build());
  bus.publish(EventsPublishRequest.builder()
      .topic("infra.database.failover")
      .payload(Map.of("primary_node", "db-02", "status", "active"))
      .source("monitor")
      .build());
  var page = bus.poll(EventsPollRequest.builder().subscription(subscription).build());
  System.out.println(page.messages());
}
```

  </TabItem>
</Tabs>

## Operations and payload shape

An event bus delivers notifications to live subscribers and keeps a pollable
in-process history. A poll returns the subscription's pending payloads as JSON
strings (`messages`) and a `lagged` count of dropped messages.

A mailbox is a queue for a target agent. The in-memory `BoundedMailbox` applies
a size limit but does not survive process exit. `DurableMailbox` stores queued
messages in SQLite so they can be recovered after a restart.

| Operation | Python | TypeScript | Go / C# / Java | Rust (`ish_harness::EventBus`) |
| --- | --- | --- | --- | --- |
| Create bus | `EventBus()` | `new EventBus(client)` | `ish.NewEventBus(client, req)` / `new EventBus(ish, req)` / `new EventBus(ops, req)` | `EventBus::new()` |
| Subscribe | `subscribe(pattern=...)` | `subscribe({ pattern })` | `Subscribe(EventsSubscribeRequest)` | `subscribe(pattern)` |
| Publish | `publish(topic, payload=..., source=...)` | `publish({ topic, payload, source })` | `Publish(EventsPublishRequest)` | `publish_event(topic, source, payload)` |
| Poll cursor | `poll(subscription, limit=..., wait_ms=...)`, `poll_async(...)` | `poll({ subscription, limit })`, `pollAsync(...)` | `Poll(EventsPollRequest)` (`PollAsync`) | receive with `rx.recv()` / `try_recv()` |
| Targeted inbox | publish to `inbox.<agent>`, then `inbox(agent)` | publish to `inbox.<agent>`, then `inbox({ agent })` | publish to `inbox.<agent>`, then `Inbox(EventsInboxRequest)` | `publish_event("inbox.<agent>", ...)`, then `poll_inbox` |

Go, C#, and Java method names follow each language's casing (`Subscribe` in Go
and C#, `subscribe` in Java). The bus history (`history()` in Python, TypeScript,
and Rust, `History` / `history()` in Go, C#, and Java) holds the full delivered events with `event_id`, `topic`, `source`, `payload`, and
`timestamp`. See [EventBus](../events/event-bus) for mailbox durability with
`BoundedMailbox` / `DurableMailbox`.

## EventBus agent tools

Use `events.agent_tools` to obtain the shared `publish_event`, `send_message`,
and `check_inbox` schemas, then mount them in an agent request.
`events.tool_action` handles the common actions and inbox response text in Rust
across SDKs.
