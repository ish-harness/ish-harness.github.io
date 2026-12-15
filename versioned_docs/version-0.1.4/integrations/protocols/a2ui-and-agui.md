---
title: AG-UI Events
description: "Format and stream AG-UI events from ISH applications."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# AG-UI events

AG-UI streams structured agent events, such as status updates, tokens, and tool calls, to a frontend as Server-Sent Events (SSE). Rust owns event validation, timestamps, queue state, receive results, and SSE formatting.

Every SDK exposes two pieces:

| Piece | Python | TypeScript | Go | C# | Java |
| --- | --- | --- | --- | --- | --- |
| Format one event | `AGUIEvent(...).to_sse()` | `new AGUIEvent(client, ...).toSse()` | `ish.NewAGUIEvent(client, ...).ToSse()` | `new AGUIEvent(ish, ...).ToSse()` | `new AGUIEvent(ish, ...).toSse()` |
| Queue events in FIFO order | `AGUIStream` | `AGUIStream` | `ish.AGUIStream` | `AGUIStream` | `AGUIStream` |

The lower-level `agui.event.sse` and `agui.stream.create` operations remain available through the Go, C#, and Java client methods (`AguiEventSse`, `AguiStreamCreateHandle`).

Neither piece opens a network connection. Your application sends the returned SSE frame through its own transport.

## Event types and stream states

Supported event names are `thought`, `token`, `tool_call`, `tool_result`, `todos_updated`, `subagent_event`, `approval_required`, `widget`, `status`, and `done`.

A receive returns one of three states:

- `status: "event"` with the event and its `sse` frame.
- `status: "empty"` when the queue is empty.
- `status: "closed"` after the stream has been finished and drained.

Finishing a stream (`close_stream()` in Python, `closeStream()` in TypeScript and Java, `CloseStream()` in Go and C#) prevents new events but keeps queued ones. Closing the stream object (`close()` in Python, TypeScript, Go, and Java; `Dispose()` in C#) releases the handle and discards any unread events.

## Format and queue events

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import AGUIEvent, AGUIStream

event = AGUIEvent("status", data={"step": "planning"})
print(event.to_sse())

with AGUIStream() as stream:  # leaving the block releases the handle and discards anything unread
    stream.emit("status", data={"step": "planning"})
    stream.emit("done", data={"ok": True})
    stream.close_stream()  # finish: queued events can still be read
    while (item := stream.receive())["status"] == "event":
        print(item["sse"])
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { AGUIEvent, AGUIStream, IshClient } from "ish-harness";

const client = new IshClient();
const event = new AGUIEvent(client, "status", { step: "planning" });
console.log(event.toSse());

const stream = new AGUIStream(client);
stream.emit({ eventType: "status", data: { step: "planning" } });
stream.emit({ eventType: "done", data: { ok: true } });
stream.closeStream(); // finish; queued events remain available
for (let item = stream.receive(); item.status === "event"; item = stream.receive()) {
  console.log(item.sse);
}
stream.close(); // release the handle and discard anything unread
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

Rust exposes the same behavior through `ish_invoke_json` and the `agui.event.*` and `agui.stream.*` operations. There is no separate Rust `AGUIStream` wrapper type.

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

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.NewClient("")
	if err != nil { panic(err) }
	defer client.Close()

	event, err := ish.NewAGUIEvent(client, ish.AguiEventValidateRequestEventTypeStatus,
		map[string]any{"step": "planning"}, new(float64(time.Now().UnixMilli())/1000)).ToSse(ish.AguiEventSseRequest{})
	if err != nil { panic(err) }
	fmt.Print(*event)

	stream, err := ish.NewAGUIStream(client)
	if err != nil { panic(err) }
	defer stream.Close() // release the handle and discard anything unread

	if _, err := stream.Emit(ish.AguiStreamEmitRequest{
		EventType: ish.AguiStreamEmitRequestEventTypeDone,
		Data:      map[string]any{"ok": true},
	}); err != nil { panic(err) }
	// Finish the stream: queued events can still be read.
	if _, err := stream.CloseStream(); err != nil { panic(err) }
	for {
		item, err := stream.Receive(ish.AguiStreamReceiveRequest{TimeoutMs: new(int64(0))})
		if err != nil { panic(err) }
		if item.Status != ish.AguiStreamReceiveResponseStatusEvent || item.Sse == nil { break }
		fmt.Print(*item.Sse)
	}
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var client = new IshClient();
var sse = new AGUIEvent(client, AguiEventValidateRequestEventType.Status, new { step = "planning" }, null).ToSse(new AguiEventSseRequest());
Console.Write(sse);

using var stream = new AGUIStream(client); // Dispose discards anything unread
stream.Emit(new AguiStreamEmitRequest { EventType = AguiStreamEmitRequestEventType.Done, Data = new { ok = true } });
stream.CloseStream(); // finish; queued events remain available
for (var item = stream.Receive(); item.Status == AguiStreamReceiveResponseStatus.Event; item = stream.Receive())
    Console.Write(item.Sse);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.AGUIEvent;
import io.github.ishharness.AGUIStream;
import io.github.ishharness.AguiEventValidateRequestEventType;
import io.github.ishharness.AguiStreamEmitRequest;
import io.github.ishharness.AguiStreamEmitRequestEventType;
import io.github.ishharness.AguiStreamReceiveResponseStatus;
import io.github.ishharness.IshClient;
import java.util.Map;

public class AguiExample {
  public static void main(String[] args) {
    try (var ish = new IshClient()) {
      var event =
          new AGUIEvent(ish, AguiEventValidateRequestEventType.STATUS, Map.of("step", "planning"), null);
      System.out.print(event.toSse());

      try (var stream = new AGUIStream(ish)) { // close() discards anything unread
        stream.emit(
            AguiStreamEmitRequest.builder()
                .eventType(AguiStreamEmitRequestEventType.DONE)
                .data(Map.of("ok", true))
                .build());
        stream.closeStream(); // finish; queued events remain available
        for (var item = stream.receive();
            item.status() == AguiStreamReceiveResponseStatus.EVENT;
            item = stream.receive()) {
          System.out.print(item.sse());
        }
      }
    }
  }
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).
