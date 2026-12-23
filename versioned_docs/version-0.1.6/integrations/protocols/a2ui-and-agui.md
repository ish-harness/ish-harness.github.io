---
title: AG-UI Events
description: "Format and stream AG-UI events from ISH applications."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# AG-UI events

AG-UI streams structured agent events, such as status updates, tokens, and tool calls, to a frontend as Server-Sent Events (SSE). Rust owns event validation, timestamps, queue state, receive results, and SSE formatting.

Every SDK exposes two pieces:

| Piece | Python | TypeScript | Rust | Go | C# | Java |
| --- | --- | --- | --- | --- | --- | --- |
| Format one event | `client.agui_event_sse(request)` | `client.aguiEventSse(request)` | `client.agui_event_sse(request)` | `client.AguiEventSse(request)` | `client.AguiEventSse(request)` | `client.aguiEventSse(request)` |
| Queue events in FIFO order | `AGUIStream` | `AGUIStream` | `AGUIStream` | `ish.AGUIStream` | `AGUIStream` | `AGUIStream` |

Neither piece opens a network connection. Your application sends the returned SSE frame through its own transport.

## Event types and stream states

Supported event names are `thought`, `token`, `tool_call`, `tool_result`, `todos_updated`, `subagent_event`, `approval_required`, `widget`, `status`, and `done`.

A receive returns one of three states:

- `status: "event"` with the event and its `sse` frame.
- `status: "empty"` when the queue is empty.
- `status: "closed"` after the stream has been finished and drained.

Finishing a stream (`close_stream` in Python and Rust, `closeStream` in TypeScript and Java, `CloseStream` in Go and C#) prevents new events but keeps queued ones. Closing the stream object (`close()`; `Dispose()` in C#) releases the handle and discards any unread events.

## Format and queue events

Both pieces are plain requests: `AguiEventSseRequest` carries the `event_type`, the `data`, and an optional `timestamp`; `AguiStreamEmitRequest` carries the same members. `AGUIStream.create(client, request)` makes the queue, `emit` appends an event, `close_stream` finishes it, and `receive` takes the next item (`timeout_ms` of 0 does not wait).

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    AGUIStream,
    AguiEventSseRequest,
    AguiStreamCloseRequest,
    AguiStreamCreateRequest,
    AguiStreamEmitRequest,
    AguiStreamReceiveRequest,
)

event = client.agui_event_sse(AguiEventSseRequest(event_type="status", data={"step": "planning"}))
print(event.sse)

with AGUIStream.create(client, AguiStreamCreateRequest()) as stream:  # leaving the block releases the handle and discards anything unread
    stream.emit(AguiStreamEmitRequest(event_type="status", data={"step": "planning"}))
    stream.emit(AguiStreamEmitRequest(event_type="done", data={"ok": True}))
    stream.close_stream(AguiStreamCloseRequest())  # finish: queued events can still be read
    while (item := stream.receive(AguiStreamReceiveRequest(timeout_ms=0))).status == "event":
        print(item.sse)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { AGUIStream } from "ish-harness";

const event = client.aguiEventSse({ event_type: "status", data: { step: "planning" } });
console.log(event.sse);

const stream = AGUIStream.create(
  client,
  {},
);
stream.emit({ event_type: "status", data: { step: "planning" } });
stream.emit({ event_type: "done", data: { ok: true } });
stream.closeStream({}); // finish; queued events remain available
for (let item = stream.receive({ timeout_ms: 0 }); item.status === "event"; item = stream.receive({ timeout_ms: 0 })) {
  console.log(item.sse);
}
stream.close(); // release the handle and discard anything unread
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AGUIStream, AguiEventSseRequest, AguiEventSseRequestEventType, AguiStreamCloseRequest, AguiStreamCreateRequest, AguiStreamEmitRequest, AguiStreamEmitRequestEventType, AguiStreamReceiveRequest, AguiStreamReceiveResponseStatus};
use serde_json::json;

let event = client.agui_event_sse(AguiEventSseRequest {
    event_type: Some(AguiEventSseRequestEventType::STATUS),
    data: Some(json!({ "step": "planning" })),
    ..Default::default()
})?;
println!("{}", event.sse.unwrap_or_default());

let stream = AGUIStream::create(&client, AguiStreamCreateRequest::default())?;
stream.emit(AguiStreamEmitRequest {
    event_type: Some(AguiStreamEmitRequestEventType::STATUS),
    data: Some(json!({ "step": "planning" })),
    ..Default::default()
})?;
stream.emit(AguiStreamEmitRequest {
    event_type: Some(AguiStreamEmitRequestEventType::DONE),
    data: Some(json!({ "ok": true })),
    ..Default::default()
})?;
stream.close_stream(AguiStreamCloseRequest::default())?; // finish; queued events remain available
loop {
    let item = stream.receive(AguiStreamReceiveRequest { timeout_ms: Some(0), ..Default::default() })?;
    if item.status != AguiStreamReceiveResponseStatus::EVENT {
        break;
    }
    println!("{}", item.sse.unwrap_or_default());
}
stream.close()?; // release the handle and discard anything unread
```

</TabItem>
<TabItem value="go" label="Go">

```go
event, err := client.AguiEventSse(ish.AguiEventSseRequest{
	EventType: new(ish.AguiEventSseRequestEventTypeStatus),
	Data:      map[string]any{"step": "planning"},
})
if err != nil {
	panic(err)
}
fmt.Print(*event.Sse)

stream, err := ish.CreateAGUIStream(client, ish.AguiStreamCreateRequest{})
if err != nil {
	panic(err)
}
defer stream.Close() // release the handle and discard anything unread

if _, err := stream.Emit(ish.AguiStreamEmitRequest{
	EventType: new(ish.AguiStreamEmitRequestEventTypeStatus),
	Data:      map[string]any{"step": "planning"},
}); err != nil {
	panic(err)
}
if _, err := stream.Emit(ish.AguiStreamEmitRequest{
	EventType: new(ish.AguiStreamEmitRequestEventTypeDone),
	Data:      map[string]any{"ok": true},
}); err != nil {
	panic(err)
}
// Finish the stream: queued events can still be read.
if _, err := stream.CloseStream(ish.AguiStreamCloseRequest{}); err != nil {
	panic(err)
}
for {
	item, err := stream.Receive(ish.AguiStreamReceiveRequest{TimeoutMs: new(int64(0))})
	if err != nil {
		panic(err)
	}
	if item.Status != ish.AguiStreamReceiveResponseStatusEvent {
		break
	}
	fmt.Print(*item.Sse)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Text.Json;
using Ish.Harness;

var sse = client.AguiEventSse(new AguiEventSseRequest
{
    EventType = AguiEventSseRequestEventType.Status,
    Data = JsonSerializer.SerializeToElement(new { step = "planning" }),
});
Console.Write(sse.Sse);

using var stream = AGUIStream.Create(client, new AguiStreamCreateRequest()); // Dispose discards anything unread
stream.Emit(new AguiStreamEmitRequest
{
    EventType = AguiStreamEmitRequestEventType.Status,
    Data = JsonSerializer.SerializeToElement(new { step = "planning" }),
});
stream.Emit(new AguiStreamEmitRequest
{
    EventType = AguiStreamEmitRequestEventType.Done,
    Data = JsonSerializer.SerializeToElement(new { ok = true }),
});
stream.CloseStream(new AguiStreamCloseRequest()); // finish; queued events remain available
for (var item = stream.Receive(new AguiStreamReceiveRequest { TimeoutMs = 0 });
     item.Status == AguiStreamReceiveResponseStatus.Event;
     item = stream.Receive(new AguiStreamReceiveRequest { TimeoutMs = 0 }))
{
    Console.Write(item.Sse);
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AGUIStream;
import io.github.ishharness.AguiEventSseRequest;
import io.github.ishharness.AguiEventSseRequestEventType;
import io.github.ishharness.AguiStreamCloseRequest;
import io.github.ishharness.AguiStreamCreateRequest;
import io.github.ishharness.AguiStreamEmitRequest;
import io.github.ishharness.AguiStreamEmitRequestEventType;
import io.github.ishharness.AguiStreamReceiveRequest;
import io.github.ishharness.AguiStreamReceiveResponseStatus;
import java.util.Map;

var mapper = new ObjectMapper();
var event = client.aguiEventSse(new AguiEventSseRequest()
    .withEventType(AguiEventSseRequestEventType.STATUS)
    .withData(mapper.valueToTree(Map.of("step", "planning"))));
System.out.print(event.sse().orElse(""));

try (var stream = AGUIStream.create(client, new AguiStreamCreateRequest())) { // close() discards anything unread
  stream.emit(new AguiStreamEmitRequest()
      .withEventType(AguiStreamEmitRequestEventType.STATUS)
      .withData(mapper.valueToTree(Map.of("step", "planning"))));
  stream.emit(new AguiStreamEmitRequest()
      .withEventType(AguiStreamEmitRequestEventType.DONE)
      .withData(mapper.valueToTree(Map.of("ok", true))));
  stream.closeStream(new AguiStreamCloseRequest()); // finish; queued events remain available
  for (var item = stream.receive(new AguiStreamReceiveRequest().withTimeoutMs(0L));
      item.status().equals(AguiStreamReceiveResponseStatus.EVENT);
      item = stream.receive(new AguiStreamReceiveRequest().withTimeoutMs(0L))) {
    System.out.print(item.sse().orElse(""));
  }
}
```

</TabItem>
</Tabs>

For more protocol integrations, see the [protocol overview](./).
