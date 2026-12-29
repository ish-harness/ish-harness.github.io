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
- `Context` holds named values agents can read or update.
- The durable mailbox (a `Mailbox` with a `path`) queues messages that must
  survive a process restart.

A notification can point an agent to shared context, but the context record
remains in `Context` and is not copied or synchronized by the event
system. Every SDK calls the bus `EventBus`; it is built with `EventBus()`
(`must(ish.NewEventBus(ish.EventBusOptions{}))` in Go, `EventBus::new(EventBusOptions::new())?`
in Rust, `new EventBus(new EventBusOptions())` in Java), takes its options as
named arguments, and is released with `close()`. See [Messaging](./index.md)
for the classes in each SDK.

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
	fmt.Println(page.Messages)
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
- Subscriptions are local to the process. Reconnecting consumers can read retained history or their unread inbox when those features are enabled.
- **Selectable `TopicGrammar`**:
  - `fnmatch` (default): glob patterns where `*` and `?` match across the full topic string.
  - `mqtt`: splits topic and pattern on `.` segments, treating `+` or `*` as a single-segment wildcard and `#` or `**` as a trailing multi-segment wildcard (`#` / `**` only match at the final segment of the pattern). Select it with the `grammar` member of `EventBus` (`EventBus(grammar="mqtt")`); `topic_grammar` (`topicGrammar`, `TopicGrammar`) reports the grammar in use, and `matches_topic(topic, pattern)` tests one topic against one pattern.

Each subscriber has a bounded in-memory queue (the `subscription_buffer` member of `EventBus`). If it falls behind, the poll result reports missed events in `lagged` so the consumer can catch up or reload state.

### Event IDs, unread cursors

- Events include an identifier, topic, source, JSON payload, and timestamp. If no source is supplied, the runtime labels it `system`.
- Messages sent to an agent inbox can be read as unread messages or filtered by timestamp. Reading unread messages advances that recipient's inbox cursor.

## Targeted inbox messages

Publishing to `inbox.<recipient>` makes the message retrievable from that
process's inbox for the recipient with `inbox(agent)` (`Inbox` in Go and C#) in
every SDK. It returns the matching events as a list. This is not restart-safe;
use the durable mailbox when queued delivery must survive a process exit.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
bus.publish("inbox.worker", {"task": "lint"}, source="coordinator")
unread = bus.inbox("worker", unread_only=True)
print([(event.topic, event.payload) for event in unread])
bus.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus } from "ish-harness";

const bus = new EventBus();
bus.publish("inbox.worker", { task: "lint" }, { source: "coordinator" });
const unread = bus.inbox("worker", { unread_only: true });
console.log(unread.map((event) => [event.topic, event.payload]));
bus.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{EventsInboxRequest, EventsPublishRequest};
use ish_harness::{EventBus, EventBusOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let bus = EventBus::new(EventBusOptions::new())?;
    bus.publish_with("inbox.worker", json!({"task": "lint"}), EventsPublishRequest::new().source("coordinator"))?;
    for event in bus.inbox_with("worker", EventsInboxRequest::new().unread_only(true))? {
        println!("{:?}: {:?}", event.topic, event.payload);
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

	must(bus.PublishWith("inbox.worker", map[string]any{"task": "lint"}, types.EventsPublishRequest{Source: new("coordinator")}))
	for _, event := range must(bus.InboxWith("worker", types.EventsInboxRequest{UnreadOnly: new(true)})) {
		fmt.Println(*event.Topic, event.Payload)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var bus = new EventBus();
bus.Publish("inbox.worker", new { task = "lint" }, source: "coordinator");
foreach (var message in bus.Inbox("worker", unreadOnly: true))
{
    Console.WriteLine($"{message.Topic}: {message.Payload}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

try (var bus = new EventBus(new EventBusOptions())) {
  bus.publish("inbox.worker", Map.of("task", "lint"), new EventsPublishRequest().withSource("coordinator"));
  for (var message : bus.inbox("worker", new EventsInboxRequest().withUnreadOnly(true))) {
    System.out.println(message.getTopic() + ": " + message.getPayload());
  }
}
```

  </TabItem>
</Tabs>

### Limits

A bus keeps its last 10,000 events (at most 64 MiB of payloads) for `history` and the inboxes. A message an agent has not
read stays in its inbox until it is read. Messages that wait for their agent are limited: one inbox holds at most 1,000
waiting messages and 10 MiB of payloads, and all inboxes together at most 10,000 messages and 64 MiB. A publish over a
limit fails with `Queue capacity reached`, and nothing is kept or delivered; `publish_batch` publishes all of its events
or none. `publish_batch` refuses a member an event draft does not have (`event_id`, `source`, `timestamp`) with
`invalid_argument`. To publish an event read from the history again, pass its `topic` and its `payload` as
`payload_text`.

A message stops waiting when it is handed to its agent: `inbox` returns it, `poll` takes it from a subscription whose
pattern is exactly `inbox.<agent>`, or `callback_plan` is asked for that topic while a callback is registered for exactly
that pattern.

## Wait for events

The SDKs deliver subscriptions by polling, not through callbacks. Every SDK
can pass a wait time (`wait_ms`) as a named option of `poll` so the poll
blocks until a matching event arrives or the time runs out. Use `poll_async`
(`pollAsync`, `PollAsync`) from asynchronous code. Unsubscribe when you no
longer need the subscription.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
subscription = bus.subscribe("build.*")
bus.publish("build.ui", {"ok": True}, source="ci")
# Wait up to one second for matching events.
page = bus.poll(subscription, wait_ms=1000)
for raw in page.messages:
    print("Event:", raw)
bus.unsubscribe(subscription)
bus.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus } from "ish-harness";

const bus = new EventBus();
const subscription = bus.subscribe("build.*")!;
bus.publish("build.ui", { ok: true }, { source: "ci" });
// Wait up to one second for matching events.
const page = bus.poll(subscription, { wait_ms: 1000 });
for (const raw of page.messages) {
  console.log("Event:", raw);
}
bus.unsubscribe(subscription);
bus.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{EventsPollRequest, EventsPublishRequest};
use ish_harness::{EventBus, EventBusOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let bus = EventBus::new(EventBusOptions::new())?;
    let subscription = bus.subscribe("build.*")?;
    bus.publish_with("build.ui", json!({"ok": true}), EventsPublishRequest::new().source("ci"))?;
    // Wait up to one second for matching events.
    let page = bus.poll_with(&subscription, EventsPollRequest::new().wait_ms(1000))?;
    for raw in page.messages {
        println!("Event: {raw}");
    }
    bus.unsubscribe(&subscription)?;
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
	must(bus.PublishWith("build.ui", map[string]any{"ok": true}, types.EventsPublishRequest{Source: new("ci")}))
	// Wait up to one second for matching events.
	page := must(bus.PollWith(subscription, types.EventsPollRequest{WaitMs: 1000}))
	for _, raw := range page.Messages {
		fmt.Println("Event:", raw)
	}
	must(bus.Unsubscribe(subscription))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var bus = new EventBus();
var subscription = bus.Subscribe("build.*")!;
bus.Publish("build.ui", new { ok = true }, source: "ci");

// Wait up to one second for matching events.
var page = bus.Poll(subscription, waitMs: 1000);
foreach (var raw in page.Messages)
{
    Console.WriteLine($"Event: {raw}");
}
bus.Unsubscribe(subscription);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

try (var bus = new EventBus(new EventBusOptions())) {
  var subscription = bus.subscribe("build.*");
  bus.publish("build.ui", Map.of("ok", true), new EventsPublishRequest().withSource("ci"));

  // Wait up to one second for matching events.
  var page = bus.poll(subscription, new EventsPollRequest().withWaitMs(1000));
  for (String raw : page.getMessages()) {
    System.out.println("Event: " + raw);
  }
  bus.unsubscribe(subscription);
}
```

  </TabItem>
</Tabs>

## Bounded mailbox behavior

Use a mailbox when producers need explicit queue and payload limits or must coordinate backpressure across tenants. Build it with `Mailbox(...)`; every limit below is a member of the mailbox, set as a named argument (an object literal member in TypeScript, a struct field in Go, an initializer in C#, a `with` setter in Java, a chained setter in Rust).

| Mailbox member | Default value | Enforcement scope |
| :--- | :--- | :--- |
| `max_queue_messages` | `1000` | Maximum queued entries inside one mailbox instance |
| `max_queue_bytes` | `10 * 1024 * 1024` (`10 MiB`) | Maximum sum of payload sizes inside one mailbox instance |
| `max_message_bytes` | `1024 * 1024` (`1 MiB`) | Per-message payload byte cap; a larger `send` fails with a message-size error |
| `max_tenant_backlog_bytes` | `50 * 1024 * 1024` (`50 MiB`) | Aggregate backlog across all mailboxes sharing a `tenant_id` |

`overflow_policy` is `DropOldest` (the default), `DropNewest`, `Reject`, or `Block`; as strings, `drop_oldest`, `drop_newest`, `reject`, or `block`. It applies only to an in-memory mailbox and is refused together with a `path`: a mailbox with a `path` keeps every message, and a `send` to a full one fails with a queue-full error. `drop_oldest` drops as many messages as the new one needs, and a message larger than the limit is refused.

Unlike generic drop-oldest queues, `Mailbox` differentiates overflow behavior by **`MessageClass`**, which each `send` carries as its `message_class` option (as strings, `best_effort_telemetry`, the default, `ordinary_notifications`, `workflow_state_transitions` and `durable_mailbox_messages`):

| `MessageClass` | Telemetry tag | Overflow behavior |
| :--- | :--- | :--- |
| **`BestEffortTelemetry`** | `"telemetry"` | On `DropOldest`: pops the oldest message and records a delivery gap. On `DropNewest`: assigns a monotonic sequence, records a delivery gap, and returns the sequence. On `Reject` / `Block`: the `send` fails with a queue-full error. Adjacent drops on the same topic coalesce into one gap (`first_missing_sequence`, `last_missing_sequence`, `gap_count`), which `drain_delivery_gaps` returns. |
| **`OrdinaryNotifications`** | `"notification"` | **Never silently dropped.** Any queue or byte overflow fails the `send` with a queue-full error. |
| **`WorkflowStateTransitions`** | `"workflow"` | **Never silently dropped.** Any queue or byte overflow fails the `send` with a workflow-transition-rejected error. |
| **`DurableMailboxMessages`** | `"mailbox"` | **Rejected upfront** by an in-memory `Mailbox` (one without a `path`), before a sequence is assigned, with a durable-persistence-required error. Send these through a `Mailbox` built with a `path`, which takes no other class; leave `message_class` unset there. |

`send(topic, payload)` returns the message sequence number, `pop()` returns
the next message or nothing when the queue is empty, and `stats()` reports the
queue length, byte usage, quota, and overflow policy.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Mailbox

mailbox = Mailbox(max_queue_messages=100, overflow_policy="reject")
mailbox.send("build.api", {"step": "lint"}, message_class="ordinary_notifications")
message = mailbox.pop()
if message is not None:
    print(message.topic, message.payload)
mailbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Mailbox } from "ish-harness";

const mailbox = new Mailbox({ max_queue_messages: 100, overflow_policy: "reject" });
mailbox.send("build.api", { step: "lint" }, { message_class: "ordinary_notifications" });
const message = mailbox.pop();
console.log(message?.topic, message?.payload);
mailbox.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{EventsMailboxSendRequest, MessageClass, OverflowPolicy};
use ish_harness::{Mailbox, MailboxOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let mailbox = Mailbox::new(MailboxOptions::new().max_queue_messages(100).overflow_policy(OverflowPolicy::REJECT))?;
    mailbox.send_with(
        "build.api",
        json!({"step": "lint"}),
        EventsMailboxSendRequest::new().message_class(MessageClass::ORDINARY_NOTIFICATIONS),
    )?;
    if let Some(message) = mailbox.pop()? {
        println!("{} {}", message.topic, message.payload);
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
	mailbox := must(ish.NewMailbox(ish.MailboxOptions{MaxQueueMessages: new(100), OverflowPolicy: new(types.OverflowPolicyReject)}))
	defer mailbox.Close()

	must(mailbox.SendWith("build.api", map[string]any{"step": "lint"},
		types.EventsMailboxSendRequest{MessageClass: new(types.MessageClassOrdinaryNotifications)}))
	if message := must(mailbox.Pop()); message != nil {
		fmt.Println(message.Topic, message.Payload)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var mailbox = new Mailbox(maxQueueMessages: 100, overflowPolicy: "reject");
mailbox.Send("build.api", new { step = "lint" }, messageClass: "ordinary_notifications");
var message = mailbox.Pop();
Console.WriteLine($"{message?.Topic} {message?.Payload}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

try (var mailbox = new Mailbox(new MailboxOptions().withMaxQueueMessages(100).withOverflowPolicy(OverflowPolicy.REJECT))) {
  mailbox.send("build.api", Map.of("step", "lint"),
      new EventsMailboxSendRequest().withMessageClass(MessageClass.ORDINARY_NOTIFICATIONS));
  var message = mailbox.pop();
  if (message != null) {
    System.out.println(message.getTopic() + " " + message.getPayload());
  }
}
```

  </TabItem>
</Tabs>

## Durable mailbox leases

A `Mailbox` built with a `path` stores messages and delivery claims in SQLite. A worker claims a message for a limited period (the `lease_seconds` option of `claim`) and acknowledges it with `ack(seq, lease_token)` after processing:

- The `path` follows the [rules for a database file](../persistence/sqlite-wal#choose-the-database-file).
- All `Mailbox` values of one process on the same file share one byte count, so `max_queue_bytes` bounds the file and not each value.
- Message enqueue validates configured size and backlog limits before accepting a message.
- If a worker stops responding, its lease expires and another worker can claim the message.
- An expired worker cannot acknowledge a message after another worker has claimed it.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Mailbox

mailbox = Mailbox(path="./mailbox.db")
mailbox.send("job.lint", {"repo": "api"})

claim = mailbox.claim(lease_seconds=30.0)
if claim is not None:
    print(claim.message.topic, claim.message.payload)
    mailbox.ack(claim.message.seq, claim.lease_token)
mailbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Mailbox } from "ish-harness";

const mailbox = new Mailbox({ path: "./mailbox.db" });
mailbox.send("job.lint", { repo: "api" });

const claim = mailbox.claim({ lease_seconds: 30 });
if (claim) {
  console.log(claim.message.topic, claim.message.payload);
  mailbox.ack(claim.message.seq, claim.lease_token);
}
mailbox.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::EventsDurableMailboxClaimRequest;
use ish_harness::{Mailbox, MailboxOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let mailbox = Mailbox::new(MailboxOptions::new().path("./mailbox.db"))?;
    mailbox.send("job.lint", json!({"repo": "api"}))?;

    if let Some(claim) = mailbox.claim_with(EventsDurableMailboxClaimRequest::new().lease_seconds(30.0))? {
        println!("{} {}", claim.message.topic, claim.message.payload);
        mailbox.ack(claim.message.seq, &claim.lease_token)?;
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
	mailbox := must(ish.NewMailbox(ish.MailboxOptions{Path: new("./mailbox.db")}))
	defer mailbox.Close()

	must(mailbox.Send("job.lint", map[string]any{"repo": "api"}))

	if claim := must(mailbox.ClaimWith(types.EventsDurableMailboxClaimRequest{LeaseSeconds: new(30.0)})); claim != nil {
		fmt.Println(claim.Message.Topic, claim.Message.Payload)
		must(mailbox.Ack(claim.Message.Seq, claim.LeaseToken))
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var mailbox = new Mailbox(path: "./mailbox.db");
mailbox.Send("job.lint", new { repo = "api" });

var claim = mailbox.Claim(leaseSeconds: 30);
if (claim is not null)
{
    Console.WriteLine($"{claim.Message.Topic} {claim.Message.Payload}");
    mailbox.Ack(claim.Message.Seq, claim.LeaseToken);
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

try (var mailbox = new Mailbox(new MailboxOptions().withPath("./mailbox.db"))) {
  mailbox.send("job.lint", Map.of("repo", "api"));

  var claim = mailbox.claim(new EventsDurableMailboxClaimRequest().withLeaseSeconds(30.0));
  if (claim != null) {
    System.out.println(claim.getMessage().getTopic() + " " + claim.getMessage().getPayload());
    mailbox.ack(claim.getMessage().getSeq(), claim.getLeaseToken());
  }
}
```

  </TabItem>
</Tabs>

## Agent tools

Pass the bus to an agent as its `event_bus` member (`Agent(event_bus=bus)`,
`EventBus: bus` in Go, `.event_bus(&bus)` in Rust). Rust then adds the tools
for publishing events and sending inbox messages (plus an inbox-checking tool
when the agent has a `name`) and the matching prompt block. The agent uses
the bus but never closes it; your application does.

Event payloads in every SDK must be finite JSON values. Event bus delivery is
process-local, not a durable delivery guarantee.
