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
system. Every SDK calls the bus `EventBus`; it is created with
`EventBus.create(client, request)` (`ish.EventBus{}.Create(client, request)` in Go)
and released with `close()`. See [Messaging](./index.md) for the classes in each
SDK.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus, EventsCreateRequest, EventsPollRequest, EventsPublishRequest, EventsSubscribeRequest

bus = EventBus.create(client, EventsCreateRequest())
subscription = bus.subscribe(EventsSubscribeRequest(pattern="build.*"))
bus.publish(EventsPublishRequest(topic="build.api", payload={"status": "complete"}, source="builder"))
page = bus.poll(EventsPollRequest(subscription=subscription.subscription))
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
const subscription = bus.subscribe({ pattern: "build.*" });
bus.publish({ topic: "build.api", payload: { status: "complete" }, source: "builder" });
const page = bus.poll({ subscription: subscription.subscription });
console.log(page.messages);
bus.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{EventBus, EventsCreateRequest, EventsPollRequest, EventsPublishRequest, EventsSubscribeRequest};
use serde_json::json;

let bus = EventBus::create(&client, EventsCreateRequest::default())?;
let subscription = bus.subscribe(EventsSubscribeRequest {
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
    subscription: subscription.subscription.clone(),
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
page, err := bus.Poll(ish.EventsPollRequest{Subscription: subscription.Subscription}, nil)
if err != nil {
	panic(err)
}
fmt.Println(page.Messages)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var bus = EventBus.Create(client, new EventsCreateRequest());
var subscription = bus.Subscribe(new EventsSubscribeRequest { Pattern = "build.*" });
bus.Publish(new EventsPublishRequest
{
    Topic = "build.api",
    Payload = JsonSerializer.SerializeToElement(new { status = "complete" }),
    Source = "builder",
});

var page = bus.Poll(new EventsPollRequest { Subscription = subscription.Subscription });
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
  var subscription = bus.subscribe(new EventsSubscribeRequest().withPattern("build.*"));
  bus.publish(new EventsPublishRequest()
      .withTopic("build.api")
      .withPayload(new ObjectMapper().createObjectNode().put("status", "complete"))
      .withSource("builder"));
  var page = bus.poll(new EventsPollRequest().withSubscription(subscription.getSubscription()));
  System.out.println(page.getMessages());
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
  - `fnmatch` (default): glob patterns where `*` and `?` match across the full topic string.
  - `mqtt`: splits topic and pattern on `.` segments, treating `+` or `*` as a single-segment wildcard and `#` or `**` as a trailing multi-segment wildcard (`#` / `**` only match at the final segment of the pattern). Select it with the `grammar` member of `EventsCreateRequest`; `topic_grammar` (`topicGrammar`, `TopicGrammar`, `getTopicGrammar`) reports the grammar in use.

Each subscriber has a bounded in-memory queue (`subscription_buffer` in `EventsCreateRequest`). If it falls behind, the poll result reports missed events in `lagged` so the consumer can catch up or reload state.

### Event IDs, unread cursors

- Events include an identifier, topic, source, JSON payload, and timestamp. If no source is supplied, the runtime labels it `system`.
- Messages sent to an agent inbox can be read as unread messages or filtered by timestamp. Reading unread messages advances that recipient's inbox cursor.

## Targeted inbox messages

Publishing to `inbox.<recipient>` makes the message retrievable from that
process's inbox for the recipient with `inbox` (`Inbox` in Go and C#) in every
SDK. This is not restart-safe; use the durable mailbox when queued delivery
must survive a process exit.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus, EventsCreateRequest, EventsInboxRequest, EventsPublishRequest

bus = EventBus.create(client, EventsCreateRequest())
bus.publish(EventsPublishRequest(topic="inbox.worker", payload={"task": "lint"}, source="coordinator"))
unread = bus.inbox(EventsInboxRequest(agent="worker", unread_only=True))
print([(event.topic, event.payload) for event in unread.events or []])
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
bus.publish({ topic: "inbox.worker", payload: { task: "lint" }, source: "coordinator" });
const unread = bus.inbox({ agent: "worker", unread_only: true });
console.log((unread.events ?? []).map((event) => [event.topic, event.payload]));
bus.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{EventBus, EventsCreateRequest, EventsInboxRequest, EventsPublishRequest};
use serde_json::json;

let bus = EventBus::create(&client, EventsCreateRequest::default())?;
bus.publish(EventsPublishRequest {
    topic: Some("inbox.worker".into()),
    payload: Some(json!({"task": "lint"})),
    source: Some("coordinator".into()),
    ..Default::default()
})?;
let unread = bus.inbox(EventsInboxRequest {
    agent: Some("worker".into()),
    unread_only: Some(true),
    ..Default::default()
})?;
for event in unread.events.unwrap_or_default() {
    println!("{:?}: {:?}", event.topic, event.payload);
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

_, err = bus.Publish(ish.EventsPublishRequest{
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
for _, event := range unread.Events {
	fmt.Println(*event.Topic, *event.Payload)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var bus = EventBus.Create(client, new EventsCreateRequest());
bus.Publish(new EventsPublishRequest
{
    Topic = "inbox.worker",
    Payload = JsonSerializer.SerializeToElement(new { task = "lint" }),
    Source = "coordinator",
});

var unread = bus.Inbox(new EventsInboxRequest { Agent = "worker", UnreadOnly = true });
foreach (var message in unread.Events ?? [])
{
    Console.WriteLine($"{message.Topic}: {message.Payload}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.EventBus;
import io.github.ishharness.EventsCreateRequest;
import io.github.ishharness.EventsInboxRequest;
import io.github.ishharness.EventsPublishRequest;

try (var bus = EventBus.create(client, new EventsCreateRequest())) {
  bus.publish(new EventsPublishRequest()
      .withTopic("inbox.worker")
      .withPayload(new ObjectMapper().createObjectNode().put("task", "lint"))
      .withSource("coordinator"));
  var unread = bus.inbox(new EventsInboxRequest().withAgent("worker").withUnreadOnly(true));
  for (var message : unread.getEvents()) {
    System.out.println(message.getTopic() + ": " + message.getPayload());
  }
}
```

  </TabItem>
</Tabs>

## Wait for events

The SDKs deliver subscriptions by polling, not through callbacks. Every SDK
can pass a wait time (`wait_ms`) in the poll request so the poll blocks until
a matching event arrives or the time runs out. Use `poll_async` (`pollAsync`,
`PollAsync`) from asynchronous code. Unsubscribe when you no longer need the
subscription.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus, EventsCreateRequest, EventsPollRequest, EventsPublishRequest
from ish import EventsSubscribeRequest, EventsUnsubscribeRequest

bus = EventBus.create(client, EventsCreateRequest())
subscription = bus.subscribe(EventsSubscribeRequest(pattern="build.*")).subscription
bus.publish(EventsPublishRequest(topic="build.ui", payload={"ok": True}, source="ci"))
# Wait up to one second for matching events.
page = bus.poll(EventsPollRequest(subscription=subscription, wait_ms=1000))
for raw in page.messages or []:
    print("Event:", raw)
bus.unsubscribe(EventsUnsubscribeRequest(subscription=subscription))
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
const subscription = bus.subscribe({ pattern: "build.*" }).subscription;
bus.publish({ topic: "build.ui", payload: { ok: true }, source: "ci" });
// Wait up to one second for matching events.
const page = bus.poll({ subscription, wait_ms: 1000 });
for (const raw of page.messages ?? []) {
  console.log("Event:", raw);
}
bus.unsubscribe({ subscription });
bus.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{EventBus, EventsCreateRequest, EventsPollRequest, EventsPublishRequest};
use ish_harness::{EventsSubscribeRequest, EventsUnsubscribeRequest};
use serde_json::json;

let bus = EventBus::create(&client, EventsCreateRequest::default())?;
let subscription = bus
    .subscribe(EventsSubscribeRequest {
        pattern: Some("build.*".into()),
        ..Default::default()
    })?
    .subscription;
bus.publish(EventsPublishRequest {
    topic: Some("build.ui".into()),
    payload: Some(json!({"ok": true})),
    source: Some("ci".into()),
    ..Default::default()
})?;
// Wait up to one second for matching events.
let page = bus.poll(EventsPollRequest {
    subscription: subscription.clone(),
    wait_ms: Some(1000),
    ..Default::default()
}, None)?;
for raw in page.messages.unwrap_or_default() {
    println!("Event: {raw}");
}
bus.unsubscribe(EventsUnsubscribeRequest {
    subscription,
    ..Default::default()
})?;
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
defer bus.Unsubscribe(ish.EventsUnsubscribeRequest{Subscription: sub.Subscription})

_, err = bus.Publish(ish.EventsPublishRequest{Topic: new("build.ui"), Payload: map[string]any{"ok": true}, Source: new("ci")})
if err != nil {
	panic(err)
}
// Wait up to one second for matching events.
page, err := bus.Poll(ish.EventsPollRequest{Subscription: sub.Subscription, WaitMs: new(int64(1000))}, nil)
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
using System.Text.Json;
using Ish.Harness;

using var bus = EventBus.Create(client, new EventsCreateRequest());
var sub = bus.Subscribe(new EventsSubscribeRequest { Pattern = "build.*" });
bus.Publish(new EventsPublishRequest
{
    Topic = "build.ui",
    Payload = JsonSerializer.SerializeToElement(new { ok = true }),
    Source = "ci",
});

// Wait up to one second for matching events.
var page = bus.Poll(new EventsPollRequest { Subscription = sub.Subscription, WaitMs = 1000 });
foreach (var raw in page.Messages ?? [])
{
    Console.WriteLine($"Event: {raw}");
}
bus.Unsubscribe(new EventsUnsubscribeRequest { Subscription = sub.Subscription });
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
import io.github.ishharness.EventsUnsubscribeRequest;

try (var bus = EventBus.create(client, new EventsCreateRequest())) {
  String sub = bus.subscribe(new EventsSubscribeRequest().withPattern("build.*")).getSubscription();
  bus.publish(new EventsPublishRequest()
      .withTopic("build.ui")
      .withPayload(new ObjectMapper().createObjectNode().put("ok", true))
      .withSource("ci"));

  // Wait up to one second for matching events.
  var page = bus.poll(new EventsPollRequest().withSubscription(sub).withWaitMs(1000L));
  for (String raw : page.getMessages()) {
    System.out.println("Event: " + raw);
  }
  bus.unsubscribe(new EventsUnsubscribeRequest().withSubscription(sub));
}
```

  </TabItem>
</Tabs>

## Bounded mailbox behavior

Use a bounded mailbox when producers need explicit queue and payload limits or must coordinate backpressure across tenants. Create it with `BoundedMailbox.create(client, EventsMailboxCreateRequest(...))`; every limit below is a member of that request.

| Request member | Default value | Enforcement scope |
| :--- | :--- | :--- |
| `max_queue_messages` | `1000` | Maximum queued entries inside one mailbox instance |
| `max_queue_bytes` | `10 * 1024 * 1024` (`10 MiB`) | Maximum sum of payload sizes inside one mailbox instance |
| `max_message_bytes` | `1024 * 1024` (`1 MiB`) | Per-message payload byte cap; a larger `send` fails with a message-size error |
| `max_tenant_backlog_bytes` | `50 * 1024 * 1024` (`50 MiB`) | Aggregate backlog across all mailboxes sharing a `tenant_id` |

`overflow_policy` is `DropOldest` (the default), `DropNewest`, `Reject`, or `Block`.

Unlike generic drop-oldest queues, `BoundedMailbox` differentiates overflow behavior by **`MessageClass`**, which each `send` request carries as `message_class`:

| `MessageClass` | Telemetry tag (`static_telemetry_tags`) | Overflow behavior |
| :--- | :--- | :--- |
| **`BestEffortTelemetry`** | `"telemetry"` | On `DropOldest`: pops the oldest message and records a delivery gap. On `DropNewest`: assigns a monotonic sequence, records a delivery gap, and returns the sequence. On `Reject` / `Block`: the `send` fails with a queue-full error. Adjacent drops on the same topic coalesce into one gap (`first_missing_sequence`, `last_missing_sequence`, `gap_count`), which `drain_delivery_gaps` returns. |
| **`OrdinaryNotifications`** | `"notification"` | **Never silently dropped.** Any queue or byte overflow fails the `send` with a queue-full error. |
| **`WorkflowStateTransitions`** | `"workflow"` | **Never silently dropped.** Any queue or byte overflow fails the `send` with a workflow-transition-rejected error. |
| **`DurableMailboxMessages`** | `"mailbox"` | **Rejected upfront** on the in-memory `BoundedMailbox` (before a sequence is assigned) with a durable-persistence-required error. Send these through `DurableMailbox`. |

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import BoundedMailbox, EventsMailboxCreateRequest, EventsMailboxPopRequest, EventsMailboxSendRequest
from ish import MessageClass, OverflowPolicy

mailbox = BoundedMailbox.create(client, EventsMailboxCreateRequest(max_queue_messages=100, overflow_policy=OverflowPolicy(OverflowPolicy.REJECT)))
mailbox.send(EventsMailboxSendRequest(topic="build.api", payload={"step": "lint"}, message_class=MessageClass(MessageClass.ORDINARY_NOTIFICATIONS)))
popped = mailbox.pop(EventsMailboxPopRequest())
if popped.message is not None:
    print(popped.message.topic, popped.message.payload)
mailbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { BoundedMailbox, MessageClass, OverflowPolicy } from "ish-harness";

const mailbox = BoundedMailbox.create(
  client,
  { max_queue_messages: 100, overflow_policy: OverflowPolicy.REJECT },
);
mailbox.send({ topic: "build.api", payload: { step: "lint" }, message_class: MessageClass.ORDINARY_NOTIFICATIONS });
const popped = mailbox.pop({});
console.log(popped.message?.topic, popped.message?.payload);
mailbox.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{BoundedMailbox, EventsMailboxCreateRequest, EventsMailboxPopRequest, EventsMailboxSendRequest};
use ish_harness::{MessageClass, OverflowPolicy};
use serde_json::json;

let mailbox = BoundedMailbox::create(&client, EventsMailboxCreateRequest {
    max_queue_messages: Some(100),
    overflow_policy: Some(OverflowPolicy::REJECT),
    ..Default::default()
})?;
mailbox.send(EventsMailboxSendRequest {
    topic: Some("build.api".into()),
    payload: Some(json!({"step": "lint"})),
    message_class: Some(MessageClass::ORDINARY_NOTIFICATIONS),
    ..Default::default()
})?;
let popped = mailbox.pop(EventsMailboxPopRequest::default())?;
if let Some(message) = popped.message {
    println!("{:?} {:?}", message.topic, message.payload);
}
mailbox.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
mailbox, err := ish.BoundedMailbox{}.Create(client, ish.EventsMailboxCreateRequest{
	MaxQueueMessages: new(int64(100)),
	OverflowPolicy:   new(ish.OverflowPolicyReject),
})
if err != nil {
	panic(err)
}
defer mailbox.Close()

_, err = mailbox.Send(ish.EventsMailboxSendRequest{
	Topic:        new("build.api"),
	Payload:      map[string]any{"step": "lint"},
	MessageClass: new(ish.MessageClassOrdinaryNotifications),
})
if err != nil {
	panic(err)
}
popped, err := mailbox.Pop(ish.EventsMailboxPopRequest{})
if err != nil {
	panic(err)
}
if popped.Message != nil {
	fmt.Println(*popped.Message.Topic, *popped.Message.Payload)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var mailbox = BoundedMailbox.Create(client, new EventsMailboxCreateRequest
{
    MaxQueueMessages = 100,
    OverflowPolicy = OverflowPolicy.Reject,
});
mailbox.Send(new EventsMailboxSendRequest
{
    Topic = "build.api",
    Payload = JsonSerializer.SerializeToElement(new { step = "lint" }),
    MessageClass = MessageClass.OrdinaryNotifications,
});
var popped = mailbox.Pop(new EventsMailboxPopRequest());
Console.WriteLine($"{popped.Message?.Topic} {popped.Message?.Payload}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.BoundedMailbox;
import io.github.ishharness.EventsMailboxCreateRequest;
import io.github.ishharness.OverflowPolicy;
import io.github.ishharness.EventsMailboxPopRequest;
import io.github.ishharness.EventsMailboxSendRequest;
import io.github.ishharness.MessageClass;

try (var mailbox = BoundedMailbox.create(client, new EventsMailboxCreateRequest()
    .withMaxQueueMessages(100L)
    .withOverflowPolicy(OverflowPolicy.REJECT))) {
  mailbox.send(new EventsMailboxSendRequest()
      .withTopic("build.api")
      .withPayload(new ObjectMapper().createObjectNode().put("step", "lint"))
      .withMessageClass(MessageClass.ORDINARY_NOTIFICATIONS));
  var popped = mailbox.pop(new EventsMailboxPopRequest());
  var message = popped.getMessage();
  if (message != null) {
    System.out.println(message.getTopic() + " " + message.getPayload());
  }
}
```

  </TabItem>
</Tabs>

## Durable mailbox leases

`DurableMailbox` stores messages and delivery claims in SQLite. A worker claims a message for a limited period (`lease_seconds`) and acknowledges it with the lease token after processing:

- Message enqueue validates configured size and backlog limits before accepting a message.
- If a worker stops responding, its lease expires and another worker can claim the message.
- An expired worker cannot acknowledge a message after another worker has claimed it.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import DurableMailbox, EventsDurableMailboxAckRequest, EventsDurableMailboxClaimRequest
from ish import EventsDurableMailboxOpenRequest, EventsDurableMailboxSendRequest

mailbox = DurableMailbox.create(client, EventsDurableMailboxOpenRequest(path="./mailbox.db"))
mailbox.send(EventsDurableMailboxSendRequest(topic="job.lint", payload={"repo": "api"}))

claimed = mailbox.claim(EventsDurableMailboxClaimRequest(lease_seconds=30.0))
claim = claimed.claim
if claim is not None and claim.message is not None:
    print(claim.message.topic, claim.message.payload)
    mailbox.ack(EventsDurableMailboxAckRequest(seq=claim.message.seq, lease_token=claim.lease_token))
mailbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DurableMailbox } from "ish-harness";

const mailbox = DurableMailbox.create(
  client,
  { path: "./mailbox.db" },
);
mailbox.send({ topic: "job.lint", payload: { repo: "api" } });

const claimed = mailbox.claim({ lease_seconds: 30 });
const claim = claimed.claim;
if (claim?.message) {
  console.log(claim.message.topic, claim.message.payload);
  mailbox.ack({ seq: claim.message.seq, lease_token: claim.lease_token });
}
mailbox.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{DurableMailbox, EventsDurableMailboxAckRequest, EventsDurableMailboxClaimRequest};
use ish_harness::{EventsDurableMailboxOpenRequest, EventsDurableMailboxSendRequest};
use serde_json::json;

let mailbox = DurableMailbox::create(&client, EventsDurableMailboxOpenRequest {
    path: Some("./mailbox.db".into()),
    ..Default::default()
})?;
mailbox.send(EventsDurableMailboxSendRequest {
    topic: Some("job.lint".into()),
    payload: Some(json!({"repo": "api"})),
    ..Default::default()
})?;

let claimed = mailbox.claim(EventsDurableMailboxClaimRequest {
    lease_seconds: Some(30.0),
    ..Default::default()
})?;
if let Some(claim) = claimed.claim {
    let message = claim.message.unwrap_or_default();
    println!("{:?} {:?}", message.topic, message.payload);
    mailbox.ack(EventsDurableMailboxAckRequest {
        seq: message.seq,
        lease_token: claim.lease_token,
        ..Default::default()
    })?;
}
mailbox.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
mailbox, err := ish.DurableMailbox{}.Create(client, ish.EventsDurableMailboxOpenRequest{Path: new("./mailbox.db")})
if err != nil {
	panic(err)
}
defer mailbox.Close()

if _, err := mailbox.Send(ish.EventsDurableMailboxSendRequest{
	Topic:   new("job.lint"),
	Payload: map[string]any{"repo": "api"},
}); err != nil {
	panic(err)
}

claimed, err := mailbox.Claim(ish.EventsDurableMailboxClaimRequest{LeaseSeconds: new(30.0)})
if err != nil {
	panic(err)
}
if claimed.Claim != nil {
	fmt.Println(*claimed.Claim.Message.Topic, *claimed.Claim.Message.Payload)
	if _, err := mailbox.Ack(ish.EventsDurableMailboxAckRequest{
		Seq:        claimed.Claim.Message.Seq,
		LeaseToken: claimed.Claim.LeaseToken,
	}); err != nil {
		panic(err)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var mailbox = DurableMailbox.Create(client, new EventsDurableMailboxOpenRequest { Path = "./mailbox.db" });
mailbox.Send(new EventsDurableMailboxSendRequest
{
    Topic = "job.lint",
    Payload = JsonSerializer.SerializeToElement(new { repo = "api" }),
});

var claimed = mailbox.Claim(new EventsDurableMailboxClaimRequest { LeaseSeconds = 30 });
if (claimed.Claim is { } claim)
{
    Console.WriteLine($"{claim.Message!.Topic} {claim.Message.Payload}");
    mailbox.Ack(new EventsDurableMailboxAckRequest { Seq = claim.Message.Seq, LeaseToken = claim.LeaseToken });
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.DurableMailbox;
import io.github.ishharness.EventsDurableMailboxAckRequest;
import io.github.ishharness.EventsDurableMailboxClaimRequest;
import io.github.ishharness.EventsDurableMailboxOpenRequest;
import io.github.ishharness.EventsDurableMailboxSendRequest;

try (var mailbox = DurableMailbox.create(client, new EventsDurableMailboxOpenRequest().withPath("./mailbox.db"))) {
  mailbox.send(new EventsDurableMailboxSendRequest()
      .withTopic("job.lint")
      .withPayload(new ObjectMapper().createObjectNode().put("repo", "api")));

  var claimed = mailbox.claim(new EventsDurableMailboxClaimRequest().withLeaseSeconds(30.0));
  var claim = claimed.getClaim();
  if (claim != null) {
    System.out.println(claim.getMessage().getTopic() + " " + claim.getMessage().getPayload());
    mailbox.ack(new EventsDurableMailboxAckRequest().withSeq(claim.getMessage().getSeq()).withLeaseToken(claim.getLeaseToken()));
  }
}
```

  </TabItem>
</Tabs>

## Agent tools

`EventBus.agent_tools(EventsAgentToolsRequest(agent_name=...))` (`agentTools`,
`AgentTools`) returns tools for publishing events and sending inbox messages,
plus an inbox-checking tool when an agent name is provided. Each tool names the
`events.tool_action` operation that handles it; `run_tool` runs one.

Event payloads in every SDK must be finite JSON values. Event bus delivery is
process-local, not a durable delivery guarantee.
