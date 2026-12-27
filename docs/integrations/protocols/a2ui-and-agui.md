---
title: Agent event queue
description: "Queue agent events and format them as Server-Sent Events with AguiEvent and AguiStream."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent event queue

`AguiEvent` and `AguiStream` are a generic queue of agent events, such as status updates, tokens, and tool calls, with Server-Sent Events (SSE) formatting. The event names and frames are ish's own: this is **not** the AG-UI wire format, so a client that expects the AG-UI protocol cannot read them directly. Rust owns event validation, timestamps, queue state, receive results, and SSE formatting.

Every SDK exposes two classes:

| Piece | Python | TypeScript | Rust | Go | C# | Java |
| --- | --- | --- | --- | --- | --- | --- |
| Format one event | `AguiEvent(...).sse()` | `new AguiEvent({...}).sse()` | `AguiEvent::new()...sse()` | `ish.AguiEvent{...}.Sse()` | `new AguiEvent {...}.Sse()` | `new AguiEvent()...sse()` |
| Queue events in FIFO order | `AguiStream` | `AguiStream` | `AguiStream` | `ish.AguiStream` | `AguiStream` | `AguiStream` |

Neither class opens a network connection. Your application sends the returned SSE frame through its own transport.

## Event types and stream states

Supported event names are `thought`, `token`, `tool_call`, `tool_result`, `todos_updated`, `subagent_event`, `approval_required`, `widget`, `status`, and `done`. Python, TypeScript, Go, and C# can write the event type as its name (`"status"`); Java and Rust write the constant (`AguiEventType.STATUS`, `AguiEventType::STATUS`).

A receive returns one of three states:

- `status: "event"` with the event and its `sse` frame.
- `status: "empty"` when the queue is empty.
- `status: "closed"` after the stream has been finished and drained.

Finishing a stream (`end` in Python, TypeScript, Rust, and Java; `End` in Go and C#) prevents new events but keeps queued ones. Closing the stream object (`close()`; `Close()` in Go and C#, where `Dispose()` does the same) releases its Rust state and discards any unread events.

## Format and queue events

An `AguiEvent` is a value built from its `event_type`, its `data`, and an optional `timestamp`; `sse()` formats it as one SSE frame. `AguiStream()` makes the queue, `emit(event_type)` appends an event (its `data` and `timestamp` are options), `end` finishes it, and `receive` takes the next item (its `timeout_ms` option defaults to 0, which does not wait).

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import AguiEvent, AguiStream

event = AguiEvent(event_type="status", data={"step": "planning"})
print(event.sse().sse)

stream = AguiStream()
stream.emit("status", data={"step": "planning"})
stream.emit("done", data={"ok": True})
stream.end()  # finish: queued events can still be read
while (item := stream.receive()).status == "event":
    print(item.sse)
stream.close()  # release the stream and discard anything unread
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { AguiEvent, AguiStream } from "ish-harness";

const event = new AguiEvent({ event_type: "status", data: { step: "planning" } });
console.log(event.sse().sse);

const stream = new AguiStream();
stream.emit("status", { data: { step: "planning" } });
stream.emit("done", { data: { ok: true } });
stream.end(); // finish; queued events remain available
for (let item = stream.receive(); item.status === "event"; item = stream.receive()) {
  console.log(item.sse);
}
stream.close(); // release the stream and discard anything unread
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{AguiEventType, AguiReceiveStatus, AguiStreamEmitRequest};
use ish_harness::{AguiEvent, AguiStream};
use serde_json::json;

fn main() -> Result<(), Error> {
    let event = AguiEvent::new().event_type(AguiEventType::STATUS).data(json!({ "step": "planning" }));
    println!("{}", event.sse()?.sse.unwrap_or_default());

    let stream = AguiStream::new()?;
    stream.emit_with(AguiEventType::STATUS, AguiStreamEmitRequest::new().data(json!({ "step": "planning" })))?;
    stream.emit_with(AguiEventType::DONE, AguiStreamEmitRequest::new().data(json!({ "ok": true })))?;
    stream.end()?; // finish; queued events remain available
    loop {
        let item = stream.receive()?;
        if item.status != AguiReceiveStatus::EVENT {
            break;
        }
        println!("{}", item.sse.unwrap_or_default());
    }
    stream.close()?; // release the stream and discard anything unread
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
	event := ish.AguiEvent{EventType: new(types.AguiEventTypeStatus), Data: map[string]any{"step": "planning"}}
	fmt.Print(must(event.Sse()).Sse)

	stream := must(ish.NewAguiStream())
	defer stream.Close() // release the stream and discard anything unread

	must(stream.EmitWith("status", types.AguiStreamEmitRequest{Data: map[string]any{"step": "planning"}}))
	must(stream.EmitWith("done", types.AguiStreamEmitRequest{Data: map[string]any{"ok": true}}))
	// Finish the stream: queued events can still be read.
	must(stream.End())
	for {
		item := must(stream.Receive())
		if item.Status != "event" {
			break
		}
		fmt.Print(item.Sse)
	}
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var sse = new AguiEvent { EventType = "status", Data = new { step = "planning" } }.Sse();
Console.Write(sse.Sse);

using var stream = new AguiStream(); // Dispose discards anything unread
stream.Emit("status", data: new { step = "planning" });
stream.Emit("done", data: new { ok = true });
stream.End(); // finish; queued events remain available
for (var item = stream.Receive(); item.Status == AguiReceiveStatus.Event; item = stream.Receive())
{
    Console.Write(item.Sse);
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

public final class AguiExample {
    public static void main(String[] argv) throws Exception {
        var event = new AguiEvent().withEventType(AguiEventType.STATUS).withData(Map.of("step", "planning"));
        System.out.print(event.sse().getSse());

        try (var stream = new AguiStream()) { // close() discards anything unread
            stream.emit(AguiEventType.STATUS, new AguiStreamEmitRequest().withData(Map.of("step", "planning")));
            stream.emit(AguiEventType.DONE, new AguiStreamEmitRequest().withData(Map.of("ok", true)));
            stream.end(); // finish; queued events remain available
            for (var item = stream.receive(); AguiReceiveStatus.EVENT.equals(item.getStatus()); item = stream.receive()) {
                System.out.print(item.getSse());
            }
        }
    }
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).
