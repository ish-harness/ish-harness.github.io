---
title: AG-UI Events
description: "Format and stream AG-UI events from ISH applications."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# AG-UI events

ISH provides `AGUIEvent` for validating and formatting one event, and
`AGUIStream` for holding events in a shared FIFO queue. Rust owns event
validation, timestamps, queue state, receive results, and Server-Sent Event
(SSE) formatting. SDK classes forward calls and manage the queue handle. They do
not open a network connection; your application sends the returned SSE frame
through its transport.

Supported event names are `thought`, `token`, `tool_call`, `tool_result`,
`todos_updated`, `subagent_event`, `approval_required`, `widget`, `status`, and
`done`. A receive returns `status: "event"` with the event and its `sse` frame,
`status: "empty"` if the queue is empty, or `status: "closed"` after the queue
has been finished and drained. Finishing prevents new events but preserves
queued ones; disposing the handle discards any unread events.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import AGUIEvent, AGUIStream

event = AGUIEvent(event_type="status", data={"step": "planning"})
print(event.to_sse())

stream = AGUIStream()
try:
    stream.emit("status", {"step": "planning"})
    stream.emit("done", {"ok": True})
    stream.close()  # finish: queued events can still be read
    while (item := stream.receive())["status"] == "event":
        print(item["sse"])
finally:
    stream.dispose()  # release handle and discard anything unread
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { AGUIEvent, AGUIStream, IshClient } from "ish-harness";

const client = new IshClient();
const event = new AGUIEvent(client, "status", { step: "planning" });
console.log(event.toSse());

const stream = new AGUIStream(client);
stream.emit("status", { step: "planning" });
stream.emit("done", { ok: true });
stream.close(); // finish; queued events remain available
for (let item = stream.receive(); item.status === "event"; item = stream.receive()) {
  console.log(item.sse);
}
stream.dispose();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

Rust exposes the same Rust-owned behavior through `ish_invoke_json` and the
`agui.stream.*` operations; it does not provide a separate ergonomic Rust
`AGUIStream` wrapper type. Python, TypeScript, Go, C#, and Java expose thin
`AGUIStream` handles over those operations.

```rust
use ish_harness::ish_invoke_json;
use serde_json::{json, Value};

fn call(operation: &str, payload: Value) -> Result<Value, Box<dyn std::error::Error>> {
    let envelope: Value = serde_json::from_str(&ish_invoke_json(operation, &payload.to_string()))?;
    if envelope["ok"] != true {
        return Err(envelope["error"].as_str().unwrap_or("AG-UI call failed").into());
    }
    Ok(envelope["data"].clone())
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let handle = call("agui.stream.create", json!({}))?["handle"]
        .as_str().unwrap().to_owned();
    let target = json!({"handle": handle});
    call("agui.stream.emit", json!({"handle": handle, "event_type": "status", "data": {"step": "planning"}}))?;
    call("agui.stream.close", target.clone())?;
    loop {
        let item = call("agui.stream.receive", target.clone())?;
        match item["status"].as_str() {
            Some("event") => println!("{}", item["sse"].as_str().unwrap_or_default()),
            _ => break,
        }
    }
    call("handle.close", target)?;
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"
	"time"

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil { panic(err) }
	defer client.Close()

	event, err := ish.FormatAGUISSE(client, "status", map[string]any{"step": "planning"}, float64(time.Now().UnixMilli())/1000)
	if err != nil { panic(err) }
	fmt.Print(event)

	stream, err := ish.NewAGUIStream(client)
	if err != nil { panic(err) }
	defer stream.Close()
	if _, err := stream.Emit("done", map[string]any{"ok": true}, nil); err != nil { panic(err) }
	if err := stream.Finish(); err != nil { panic(err) }
	item, err := stream.Receive(0)
	if err != nil { panic(err) }
	if item["status"] == "event" { fmt.Print(item["sse"]) }
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
using var eventData = JsonDocument.Parse("{\"step\":\"planning\"}");
var eventRecord = new AGUIEvent(client, "status", eventData.RootElement);
Console.WriteLine(eventRecord.ToSse());

using var stream = new AGUIStream(client);
using var doneData = JsonDocument.Parse("{\"ok\":true}");
stream.Emit("done", doneData.RootElement);
stream.Close(); // finish; queued events remain available
for (var item = stream.Receive(); item.GetProperty("status").GetString() == "event"; item = stream.Receive())
    Console.WriteLine(item.GetProperty("sse").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import io.github.ishharness.AGUIEvent;
import io.github.ishharness.AGUIStream;
import io.github.ishharness.IshClient;
import java.nio.file.Path;

try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")))) {
  var event = new AGUIEvent(client, "status",
      JsonNodeFactory.instance.objectNode().put("step", "planning"));
  System.out.println(event.toSse());

  try (var stream = new AGUIStream(client)) {
    stream.emit("done", JsonNodeFactory.instance.objectNode().put("ok", true));
    stream.finish();
    var item = stream.receive();
    if (item.path("status").asText().equals("event"))
      System.out.println(item.path("sse").asText());
  }
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).
