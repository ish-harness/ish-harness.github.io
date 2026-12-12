---
id: event-bus
title: EventBus
description: "Use the ISH event bus to publish events, send agent messages, and check an inbox."
sidebar_position: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# EventBus

Messaging is part of ISH's context and coordination layer: it lets agents
exchange events and targeted messages. It differs from shared working state:

- The event bus delivers notifications inside a running application.
- `ContextStore` holds named values agents can read or update.
- The durable (SQLite) mailbox queues messages that must survive a process
  restart.

A notification can point an agent to shared context, but the context record
remains in `ContextStore` and is not copied or synchronized by the event
system. Every SDK calls the bus `EventBus`. See
[Messaging](./index.md) for the names in each SDK.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
subscription = bus.subscribe(pattern="build.*")
bus.publish("build.api", payload={"status": "complete"}, source="builder")
page = bus.poll(subscription)
print(page)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus, IshClient } from "ish-harness";

const client = new IshClient();
const bus = new EventBus(client);

const subscription = bus.subscribe({ pattern: "build.*" });
bus.publish({ topic: "build.api", payload: { status: "complete" }, source: "builder" });
const page = bus.poll({ subscription });
console.log(page);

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

while let Ok(payload) = rx.try_recv() {
    println!("Event: {payload}");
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

subscription, err := bus.Subscribe(ish.EventsSubscribeRequest{Pattern: new("build.*")})
if err != nil {
	panic(err)
}

_, err = bus.Publish(ish.EventsPublishRequest{
	Topic:   new("build.api"),
	Payload: map[string]any{"status": "complete"},
	Source:  new("builder"),
})
if err != nil {
	panic(err)
}
page, err := bus.Poll(ish.EventsPollRequest{Subscription: subscription})
if err != nil {
	panic(err)
}
fmt.Println(page.Messages)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var bus = new EventBus(ish);

var subscription = bus.Subscribe(new EventsSubscribeRequest { Pattern = "build.*" });
bus.Publish(new EventsPublishRequest
{
    Topic = "build.api",
    Payload = new { status = "complete" },
    Source = "builder",
});

var page = bus.Poll(new EventsPollRequest { Subscription = subscription });
Console.WriteLine(string.Join(", ", page.Messages));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.EventBus;
import io.github.ishharness.EventsPollRequest;
import io.github.ishharness.EventsPublishRequest;
import io.github.ishharness.EventsSubscribeRequest;
import io.github.ishharness.IshClient;
import java.util.Map;

try (var ish = IshClient.load();
     var bus = new EventBus(ish.ops())) {
  var subscription = bus.subscribe(EventsSubscribeRequest.builder().pattern("build.*").build());
  bus.publish(EventsPublishRequest.builder()
      .topic("build.api")
      .payload(Map.of("status", "complete"))
      .source("builder")
      .build());
  var page = bus.poll(EventsPollRequest.builder().subscription(subscription).build());
  System.out.println(page.messages());
}
```

  </TabItem>
</Tabs>

## Event delivery

```mermaid
flowchart LR
    Publisher["Publish event"] --> Bus["EventBus routes by topic"]
    Bus --> Subscribers["Matching subscribers receive it"]
    Bus --> History["Event history and recipient inbox"]
    History --> Poll["Consumer polls unread messages"]
    Mailbox["Durable mailbox"] --> Claim["Claim with a lease"]
    Claim --> Ack["Acknowledge the claimed message"]
```

## Routing

### Topic matching

- A subscription matches events using the configured topic grammar. A subscriber receives an event once even if multiple patterns match.
- Subscriptions are local to the process. Reconnecting clients can read retained history or their unread inbox when those features are enabled.
- **Selectable `TopicGrammar`**:
  - `Fnmatch` (default): Uses `permissions::fnmatch_simple` supporting glob `*` and `?` across the full topic string.
  - `Mqtt`: Splits topic and pattern on `.` segments (`mqtt_match`), treating `+` or `*` as a single-segment wildcard and `#` or `**` as a trailing multi-segment wildcard (`#` / `**` only match at the final segment of the pattern).

Each subscriber has a bounded in-memory queue. If it falls behind, the poll result reports missed events in `lagged` so the consumer can catch up or reload state.

### Event IDs, unread cursors

- Events include an identifier, topic, source, JSON payload, and timestamp. If no source is supplied, the runtime labels it `system`.
- Messages sent to an agent inbox can be read as unread messages or filtered by timestamp. Reading unread messages advances that recipient's inbox cursor.

## Targeted inbox messages

Publishing to `inbox.<recipient>` makes the message retrievable from that
process's inbox for the recipient: `inbox` in Python, TypeScript, and Java, `poll_inbox` in Rust, and `Inbox` in Go and C#. This is not restart-safe; use the
durable mailbox when queued delivery must survive a process exit.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
bus.publish("inbox.worker", payload={"task": "lint"}, source="coordinator")
unread = bus.inbox("worker", unread_only=True)
print([(event.topic, event.payload) for event in unread])
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus, IshClient } from "ish-harness";

const client = new IshClient();
const bus = new EventBus(client);

bus.publish({ topic: "inbox.worker", payload: { task: "lint" }, source: "coordinator" });
const unread = bus.inbox({ agent: "worker", unreadOnly: true });
console.log(unread);

bus.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::EventBus;

let bus = EventBus::new();
bus.publish_event("inbox.worker", "coordinator", r#"{"task":"lint"}"#);
let unread = bus.poll_inbox("worker", true);
println!("Unread inbox messages: {}", unread.len());
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
_, err := bus.Publish(ish.EventsPublishRequest{
	Topic:   new("inbox.worker"),
	Payload: map[string]any{"task": "lint"},
	Source:  new("coordinator"),
})
if err != nil {
	panic(err)
}

unread, err := bus.Inbox(ish.EventsInboxRequest{Agent: new("worker"), UnreadOnly: new(true)})
if err != nil {
	panic(err)
}
fmt.Println(unread.Events)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
bus.Publish(new EventsPublishRequest
{
    Topic = "inbox.worker",
    Payload = new { task = "lint" },
    Source = "coordinator",
});

var unread = bus.Inbox(new EventsInboxRequest { Agent = "worker", UnreadOnly = true });
foreach (var message in unread.Events)
{
    Console.WriteLine($"{message.Topic}: {message.Payload}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
bus.publish(EventsPublishRequest.builder()
    .topic("inbox.worker")
    .payload(Map.of("task", "lint"))
    .source("coordinator")
    .build());

var unread = bus.inbox(EventsInboxRequest.builder().agent("worker").unreadOnly(true).build());
System.out.println(unread.events());
```

  </TabItem>
</Tabs>

## Wait for events

The SDKs deliver subscriptions by polling, not through callbacks. Every SDK
can pass a wait time (`wait_ms` / `WaitMs` / `waitMs`) so the poll blocks until
a matching event arrives or the time runs out. Use `poll_async` (`pollAsync`,
`PollAsync`) from asynchronous code. In Rust, a subscription is a channel receiver.
Unsubscribe when you no longer need the subscription.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
subscription = bus.subscribe(pattern="build.*")
bus.publish("build.ui", payload={"ok": True}, source="ci")
# Wait up to one second for matching events.
page = bus.poll(subscription, wait_ms=1000)
for raw in page["messages"]:
    print("Event:", raw)
bus.unsubscribe(subscription)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus, IshClient } from "ish-harness";

const client = new IshClient();
const bus = new EventBus(client);

const sub = bus.subscribe({ pattern: "build.*" });
bus.publish({ topic: "build.ui", payload: { ok: true }, source: "ci" });
const page = bus.poll({ subscription: sub }) as { messages: unknown[] };
for (const raw of page.messages) {
  console.log("Event:", raw);
}
bus.unsubscribe({ subscription: sub });

bus.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::EventBus;

let bus = EventBus::new();
let (mut rx, subscriber_id) = bus.subscribe_with_id("build.*");
bus.publish("build.ui", r#"{"ok":true}"#);

if let Ok(payload) = rx.try_recv() {
    println!("Delivered: {payload}");
}
bus.unsubscribe(subscriber_id);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
sub, err := bus.Subscribe(ish.EventsSubscribeRequest{Pattern: new("build.*")})
if err != nil {
	panic(err)
}
defer bus.Unsubscribe(ish.EventsUnsubscribeRequest{Subscription: sub})

_, err = bus.Publish(ish.EventsPublishRequest{Topic: new("build.ui"), Payload: map[string]any{"ok": true}, Source: new("ci")})
if err != nil {
	panic(err)
}
// Wait up to one second for matching events.
page, err := bus.Poll(ish.EventsPollRequest{Subscription: sub, WaitMs: new(int64(1000))})
if err != nil {
	panic(err)
}
for _, raw := range page.Messages {
	fmt.Println("Event:", raw)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
var sub = bus.Subscribe(new EventsSubscribeRequest { Pattern = "build.*" });
bus.Publish(new EventsPublishRequest { Topic = "build.ui", Payload = new { ok = true }, Source = "ci" });

// Wait up to one second for matching events.
var page = bus.Poll(new EventsPollRequest { Subscription = sub, WaitMs = 1000 });
foreach (var raw in page.Messages)
{
    Console.WriteLine($"Event: {raw}");
}
bus.Unsubscribe(new EventsUnsubscribeRequest { Subscription = sub });
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
var sub = bus.subscribe(EventsSubscribeRequest.builder().pattern("build.*").build());
bus.publish(EventsPublishRequest.builder().topic("build.ui").payload(Map.of("ok", true)).source("ci").build());

// Wait up to one second for matching events.
var page = bus.poll(EventsPollRequest.builder()
    .subscription(sub)
    .waitMs(1000L)
    .build());
for (String raw : page.messages()) {
  System.out.println("Event: " + raw);
}
bus.unsubscribe(EventsUnsubscribeRequest.builder().subscription(sub).build());
```

  </TabItem>
</Tabs>

## Bounded mailbox behavior

Use a bounded mailbox when producers need explicit queue and payload limits or must coordinate backpressure across tenants:

| `FlowControlQuota` Field | Default Value | Enforcement Scope |
| :--- | :--- | :--- |
| `max_queue_messages` | `1000` | Maximum queued entries inside one mailbox instance |
| `max_queue_bytes` | `10 * 1024 * 1024` (`10 MiB`) | Maximum sum of payload sizes inside one mailbox instance |
| `max_message_bytes` | `1024 * 1024` (`1 MiB`) | Per-message payload byte cap (returns `BackpressureError::MessageTooLarge`) |
| `max_tenant_backlog_bytes` | `50 * 1024 * 1024` (`50 MiB`) | Aggregate backlog across all mailboxes sharing a `tenant_id` via `TenantQuotaLease` |

Unlike generic drop-oldest queues, `BoundedMailbox` differentiates overflow behavior by **`MessageClass`**:

| `MessageClass` | Telemetry Tag (`static_telemetry_tags`) | Overflow Behavior (`EventOverflowPolicy`) |
| :--- | :--- | :--- |
| **`BestEffortTelemetry`** | `"telemetry"` | On `DropOldest`: pops oldest message and calls `record_delivery_gap`. On `DropNewest`: assigns monotonic sequence, calls `record_delivery_gap`, and returns `Ok(seq)`. On `Reject` / `Block`: returns `BackpressureError::QueueFull`. Adjacent drops on the same topic coalesce into one `DeliveryGapEvent` (`first_missing_sequence`, `last_missing_sequence`, `gap_count`). |
| **`OrdinaryNotifications`** | `"notification"` | **Never silently dropped.** Any queue or byte overflow returns `BackpressureError::QueueFull`. |
| **`WorkflowStateTransitions`** | `"workflow"` | **Never silently dropped.** Any queue or byte overflow returns `BackpressureError::WorkflowTransitionRejected`. |
| **`DurableMailboxMessages`** | `"mailbox"` | **Rejected upfront** on in-memory `BoundedMailbox` (before assigning a sequence) with `BackpressureError::DurablePersistenceRequired`. Route these through `SqliteMailbox` (`DurableMailbox`). |

## Durable mailbox leases

`SqliteMailbox` stores messages and delivery claims in SQLite. A worker claims a message for a limited period and acknowledges it after processing:

- Message enqueue validates configured size and backlog limits before accepting a message.
- If a worker stops responding, its lease expires and another worker can claim the message.
- An expired worker cannot acknowledge a message after another worker has claimed it.

## Agent tools

`EventBus.agent_tools(agent_name=...)` (`agentTools({ agentName })`,
`AgentTools`) returns tools for publishing events and sending inbox messages,
plus an inbox-checking tool when an agent name is provided.

Event payloads in every SDK must be finite JSON values. Event bus delivery is
process-local, not a durable delivery guarantee.
