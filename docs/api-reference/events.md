---
id: events
title: Event Signaling Reference
description: "Reference for ISH event publishing, agent messaging, inbox polling, and delivery behavior."
slug: /api-reference/events
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Event API

`EventBus` provides process-local publish/subscribe routing with `fnmatch` or
optional MQTT wildcards (`+`, `#`), cursor-tracked polling (`poll`), targeted
agent inboxes (`inbox.<recipient>`), and host subscriber callbacks across all
six SDKs. Event payloads must be finite JSON values.


<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import EventBus

bus = EventBus()
subscription = bus.subscribe("infra.*")
bus.publish_sync("infra.database.failover", {"primary_node": "db-02", "status": "active"})
page = bus.poll(subscription)
print(page["messages"])
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { EventBus, IshClient } from "ish-harness";

const client = new IshClient();
const bus = new EventBus(client);

const subscription = bus.subscribe("infra.*");
bus.publish("infra.database.failover", { primary_node: "db-02", status: "active" });
const page = bus.poll(subscription);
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
bus, err := ish.NewEventBus(client, nil, 0)
if err != nil {
	panic(err)
}
defer bus.Close()

subscription, err := bus.Subscribe(ish.StringPtr("infra.*"))
if err != nil {
	panic(err)
}

_, err = bus.Publish(
	"infra.database.failover",
	map[string]any{"primary_node": "db-02", "status": "active"},
	nil,
)
page, err := bus.Poll(subscription, nil)
fmt.Println(page)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
using var bus = new EventBus(client);

var subscription = bus.Subscribe("infra.*");
using var payload = JsonDocument.Parse("""{"primary_node":"db-02","status":"active"}""");
bus.Publish("infra.database.failover", payload.RootElement, source: "monitor");

var page = bus.Poll(subscription);
Console.WriteLine(page);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.EventBus;

try (var bus = new EventBus(client)) {
  String subscription = bus.subscribe("infra.*");
  var payload = new ObjectMapper()
      .createObjectNode()
      .put("primary_node", "db-02")
      .put("status", "active");
  bus.publish("infra.database.failover", payload, "monitor");
  var page = bus.poll(subscription);
  System.out.println(page);
}
```

  </TabItem>
</Tabs>

## Subscribe, publish, poll



## Operations, payload shape

An event bus delivers notifications to live subscribers and keeps a pollable
in-process history. A mailbox is a queue for a target agent. The in-memory
`BoundedMailbox` applies a size limit but does not survive process exit;
`DurableMailbox` stores queued messages in SQLite so they can be recovered after
a restart.

| Operation | Python | TypeScript / C# / Java / Go | Rust (`ish_harness::EventBus`) |
| --- | --- | --- | --- |
| Create bus | `EventBus()` | `new EventBus(client)` / `NewEventBus` | `EventBus::new()` |
| Subscribe | `subscribe(topic, handler?)` | `subscribe(pattern)` / `Subscribe` | `subscribe(pattern)` |
| Publish | `publish` / `publish_sync` | `publish(topic, payload, source)` / `Publish` | `publish_event(topic, source, payload)` |
| Poll cursor | `poll(subscription, limit?)` | `poll(subscription, limit)` / `Poll` | Receive via `rx.recv()` / `try_recv()` |
| Targeted inbox | `send_to` / `poll_inbox` | `publish("inbox.<agent>", ...)` + `inbox` | `publish_event("inbox.<agent>", ...)` + `poll_inbox` |

Each delivered event carries `event_id`, `topic`, `source`, `payload`, and
`timestamp`. See [EventBus](../events/event-bus) for host callbacks and
`BoundedMailbox` / `DurableMailbox` queue durability.

## EventBus agent tools

Use `events.agent_tools` to obtain the shared `publish_event`, `send_message`, and `check_inbox` schemas, then mount them in an agent request. `events.tool_action` handles the common actions and inbox response text in Rust across SDKs.

