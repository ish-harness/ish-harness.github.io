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
generated `EventBus` class, created with `EventBus.create(client, request)`
(`ish.EventBus{}.Create(client, request)` in Go) from an open `IshClient`. It owns
the Rust handle and releases it on `close()` / `Close()` / `Dispose()`.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus, EventsCreateRequest, EventsHistoryRequest, EventsPollRequest
from ish import EventsPublishRequest, EventsSubscribeRequest

bus = EventBus.create(client, EventsCreateRequest())
subscription = bus.subscribe(EventsSubscribeRequest(pattern="infra.*"))
bus.publish(EventsPublishRequest(
    topic="infra.database.failover",
    payload={"primary_node": "db-02", "status": "active"},
    source="monitor",
))
page = bus.poll(EventsPollRequest(subscription=subscription.subscription))
print(page.messages)
for event in bus.history(EventsHistoryRequest()).events or []:
    print(event.event_id, event.topic, event.source, event.timestamp)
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
const { subscription } = bus.subscribe({ pattern: "infra.*" });
bus.publish({
  topic: "infra.database.failover",
  payload: { primary_node: "db-02", status: "active" },
  source: "monitor",
});
const page = bus.poll({ subscription });
console.log(page.messages);
for (const event of bus.history({}).events ?? []) {
  console.log(event.event_id, event.topic, event.source, event.timestamp);
}
bus.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{EventBus, EventsCreateRequest, EventsHistoryRequest, EventsPollRequest};
use ish_harness::{EventsPublishRequest, EventsSubscribeRequest};
use serde_json::json;

let bus = EventBus::create(&client, EventsCreateRequest::default())?;
let subscription = bus.subscribe(EventsSubscribeRequest {
    pattern: Some("infra.*".into()),
    ..Default::default()
})?;
bus.publish(EventsPublishRequest {
    topic: Some("infra.database.failover".into()),
    payload: Some(json!({"primary_node": "db-02", "status": "active"})),
    source: Some("monitor".into()),
    ..Default::default()
})?;
let page = bus.poll(EventsPollRequest {
    subscription: subscription.subscription.clone(),
    ..Default::default()
}, None)?;
println!("{:?}", page.messages);
for event in bus.history(EventsHistoryRequest::default())?.events.unwrap_or_default() {
    println!("{:?} {:?} {:?} {:?}", event.event_id, event.topic, event.source, event.timestamp);
}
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
page, err := bus.Poll(ish.EventsPollRequest{Subscription: subscription.Subscription}, nil)
if err != nil {
	panic(err)
}
fmt.Println(page.Messages) // JSON-encoded payloads
history, err := bus.History(ish.EventsHistoryRequest{})
if err != nil {
	panic(err)
}
for _, event := range history.Events {
	fmt.Println(*event.EventId, *event.Topic, *event.Source, *event.Timestamp)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var bus = EventBus.Create(client, new EventsCreateRequest());
var subscription = bus.Subscribe(new EventsSubscribeRequest { Pattern = "infra.*" });
bus.Publish(new EventsPublishRequest
{
    Topic = "infra.database.failover",
    Payload = JsonSerializer.SerializeToElement(new { primary_node = "db-02", status = "active" }),
    Source = "monitor",
});

var page = bus.Poll(new EventsPollRequest { Subscription = subscription.Subscription });
foreach (var message in page.Messages ?? [])
    Console.WriteLine(message);
foreach (var item in bus.History(new EventsHistoryRequest()).Events ?? [])
    Console.WriteLine($"{item.EventId} {item.Topic} {item.Source} {item.Timestamp}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.EventBus;
import io.github.ishharness.EventsCreateRequest;
import io.github.ishharness.EventsHistoryRequest;
import io.github.ishharness.EventsPollRequest;
import io.github.ishharness.EventsPublishRequest;
import io.github.ishharness.EventsSubscribeRequest;

try (var bus = EventBus.create(client, new EventsCreateRequest())) {
  var subscription = bus.subscribe(new EventsSubscribeRequest().withPattern("infra.*"));
  bus.publish(new EventsPublishRequest()
      .withTopic("infra.database.failover")
      .withPayload(new ObjectMapper().createObjectNode().put("primary_node", "db-02").put("status", "active"))
      .withSource("monitor"));
  var page = bus.poll(new EventsPollRequest().withSubscription(subscription.getSubscription()));
  System.out.println(page.getMessages());
  for (var event : bus.history(new EventsHistoryRequest()).getEvents()) {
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

A mailbox is a queue for a target agent. The in-memory `BoundedMailbox` applies
a size limit but does not survive process exit. `DurableMailbox` stores queued
messages in SQLite so they can be recovered after a restart.

Every operation is one method on `EventBus` that takes one request and returns
one response. The names follow each SDK's casing:

| Operation | Request | Python / Rust | TypeScript / Java | Go / C# |
| --- | --- | --- | --- | --- |
| Create bus | `EventsCreateRequest` | `EventBus.create(client, request)` (Rust: `EventBus::create(&client, request)`) | `EventBus.create(client, request)` | `ish.EventBus{}.Create(client, request)` (Go) / `EventBus.Create(client, request)` (C#) |
| Subscribe | `EventsSubscribeRequest` | `subscribe` | `subscribe` | `Subscribe` |
| Publish | `EventsPublishRequest` | `publish` | `publish` | `Publish` |
| Poll cursor | `EventsPollRequest` (`limit`, `wait_ms`) | `poll`, `poll_async` | `poll`, `pollAsync` | `Poll`, `PollAsync` |
| Targeted inbox | `EventsInboxRequest` | publish to `inbox.<agent>`, then `inbox` | publish to `inbox.<agent>`, then `inbox` | publish to `inbox.<agent>`, then `Inbox` |
| Unsubscribe | `EventsUnsubscribeRequest` | `unsubscribe` | `unsubscribe` | `Unsubscribe` |
| History | `EventsHistoryRequest` | `history` | `history` | `History` |

The bus history holds the full delivered events with `event_id`, `topic`,
`source`, `payload`, and `timestamp`. See [EventBus](../events/event-bus) for
mailbox durability with `BoundedMailbox` / `DurableMailbox`.

## EventBus agent tools

Use `agent_tools` (`agentTools`, `AgentTools`) to obtain the shared
`publish_event`, `send_message`, and `check_inbox` schemas, then mount them in an
agent request. The `events.tool_action` operation (`run_tool`, `runTool`, `RunTool`) handles the common
actions and inbox response text in Rust across SDKs.
