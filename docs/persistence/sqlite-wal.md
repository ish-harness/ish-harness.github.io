---
title: SQLite WAL
description: "Persist ISH traces, messages, and workflow records in a local SQLite database."
sidebar_position: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# SQLite database storage

`PersistenceStore` stores records in the SQLite database file you
configure. SQLite uses a write-ahead log (WAL), a recovery file that helps it
restore committed changes after an interruption. The database stores traces,
conversation history, workflow progress, approvals, and namespaced context and
memory entries.

`ContextStore` and `MemoryStore` are in memory by default; pass a SQLite-backed
store and a namespace to keep their entries after the process exits. The
optional standalone `ish-server` binary also accepts a database path through
`--db`.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import PersistenceCreateRequest, PersistenceFlushRequest, PersistenceSpanLogRequest, PersistenceStore
from ish import PersistenceTraceFinishRequest, PersistenceTraceStartRequest

store = PersistenceStore.create(client, PersistenceCreateRequest(
    path="./traces.db",
    mode="DiskSync",
    capacity=1024,
    overflow_policy="Block",
))

store.start_trace(PersistenceTraceStartRequest(trace_id="tr_example", agent_name="planner", input_prompt="Audit repo"))
store.log_span(PersistenceSpanLogRequest(
    span_id="sp_01",
    trace_id="tr_example",
    name="list_files",
    entity_type="tool",
    output={"count": 4},
    duration_ms=12.4,
))
store.finish_trace(PersistenceTraceFinishRequest(trace_id="tr_example", status="completed"))
store.flush(PersistenceFlushRequest())
store.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { PersistenceStore } from "ish-harness";

const store = PersistenceStore.create(
  client,
  { path: "./traces.db", mode: "DiskSync", capacity: 1024, overflow_policy: "Block" },
);

store.startTrace({ trace_id: "tr_example", agent_name: "planner", input_prompt: "Audit repo" });
store.logSpan({
  span_id: "sp_01",
  trace_id: "tr_example",
  name: "list_files",
  entity_type: "tool",
  output: { count: 4 },
  duration_ms: 12.4,
});
store.finishTrace({ trace_id: "tr_example", status: "completed" });
store.flush({});
store.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{PersistenceCreateRequest, PersistenceFlushRequest, PersistenceSpanLogRequest, PersistenceStore};
use ish_harness::{PersistenceTraceFinishRequest, PersistenceTraceStartRequest};
use serde_json::json;

let store = PersistenceStore::create(&client, PersistenceCreateRequest {
    path: Some("./traces.db".into()),
    mode: Some("DiskSync".into()),
    capacity: Some(1024),
    overflow_policy: Some("Block".into()),
    ..Default::default()
})?;

store.start_trace(PersistenceTraceStartRequest {
    trace_id: Some("tr_example".into()),
    agent_name: Some("planner".into()),
    input_prompt: Some("Audit repo".into()),
    ..Default::default()
})?;
store.log_span(PersistenceSpanLogRequest {
    span_id: Some("sp_01".into()),
    trace_id: Some("tr_example".into()),
    name: Some("list_files".into()),
    entity_type: Some("tool".into()),
    output: Some(json!({"count": 4})),
    duration_ms: Some(12.4.into()),
    ..Default::default()
})?;
store.finish_trace(PersistenceTraceFinishRequest {
    trace_id: Some("tr_example".into()),
    status: Some("completed".into()),
    ..Default::default()
})?;
store.flush(PersistenceFlushRequest::default())?;
store.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.CreatePersistenceStore(client, ish.PersistenceCreateRequest{
	Path:           new("./traces.db"),
	Mode:           new(ish.PersistenceCreateRequestModeDiskSync),
	Capacity:       new(int64(1024)),
	OverflowPolicy: new(ish.PersistenceCreateRequestOverflowPolicyBlock),
})
if err != nil {
	panic(err)
}
defer store.Close()

if err := store.StartTrace(ish.PersistenceTraceStartRequest{
	TraceId: new("tr_example"), AgentName: new("planner"), InputPrompt: new("Audit repo"),
}); err != nil {
	panic(err)
}
if err := store.LogSpan(ish.PersistenceSpanLogRequest{
	SpanId:     new("sp_01"),
	TraceId:    new("tr_example"),
	Name:       new("list_files"),
	EntityType: new("tool"),
	Output:     map[string]any{"count": 4},
	DurationMs: new(12.4),
}); err != nil {
	panic(err)
}
if err := store.FinishTrace(ish.PersistenceTraceFinishRequest{TraceId: new("tr_example"), Status: new("completed")}); err != nil {
	panic(err)
}
if _, err := store.Flush(ish.PersistenceFlushRequest{}); err != nil {
	panic(err)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var store = PersistenceStore.Create(client, new PersistenceCreateRequest
{
    Path = "./traces.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
    Capacity = 1024,
    OverflowPolicy = PersistenceCreateRequestOverflowPolicy.Block,
});

store.StartTrace(new PersistenceTraceStartRequest { TraceId = "tr_example", AgentName = "planner", InputPrompt = "Audit repo" });
store.LogSpan(new PersistenceSpanLogRequest
{
    SpanId = "sp_01",
    TraceId = "tr_example",
    Name = "list_files",
    EntityType = "tool",
    Output = JsonSerializer.SerializeToElement(new { count = 4 }),
    DurationMs = 12.4,
});
store.FinishTrace(new PersistenceTraceFinishRequest { TraceId = "tr_example", Status = "completed" });
store.Flush(new PersistenceFlushRequest());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.PersistenceCreateRequestOverflowPolicy;
import io.github.ishharness.PersistenceFlushRequest;
import io.github.ishharness.PersistenceSpanLogRequest;
import io.github.ishharness.PersistenceStore;
import io.github.ishharness.PersistenceTraceFinishRequest;
import io.github.ishharness.PersistenceTraceStartRequest;

try (var store = PersistenceStore.create(client, new PersistenceCreateRequest()
    .withPath("./traces.db")
    .withMode(PersistenceCreateRequestMode.DISK_SYNC)
    .withCapacity(1024L)
    .withOverflowPolicy(PersistenceCreateRequestOverflowPolicy.BLOCK))) {
  store.startTrace(new PersistenceTraceStartRequest()
      .withTraceId("tr_example").withAgentName("planner").withInputPrompt("Audit repo"));
  store.logSpan(new PersistenceSpanLogRequest()
      .withSpanId("sp_01")
      .withTraceId("tr_example")
      .withName("list_files")
      .withEntityType("tool")
      .withOutput(new ObjectMapper().createObjectNode().put("count", 4))
      .withDurationMs(12.4));
  store.finishTrace(new PersistenceTraceFinishRequest().withTraceId("tr_example").withStatus("completed"));
  store.flush(new PersistenceFlushRequest());
}
```

  </TabItem>
</Tabs>

## Choose a write mode

Without a `path` (or with `":memory:"`), `PersistenceCreateRequest` selects the
`Memory` mode. With a filesystem path the default mode is `DiskSync`, the ring
capacity is `1024`, and the overflow policy is `Reject`. An explicit `Tiered` or
`DiskSync` mode requires a file path: Rust refuses the request otherwise.

```mermaid
flowchart TD
    Write["Write arrives"] --> Mode{"Write mode?"}
    Mode -->|"Memory"| Immediate["Commit to in-memory SQLite"]
    Mode -->|"DiskSync"| Commit["Save before returning"]
    Mode -->|"Tiered"| Buffer["Add write to bounded buffer"]
    Buffer -->|"Flush or read barrier"| Commit
    Buffer -->|"Buffer is full"| Policy{"Overflow policy"}
    Policy -->|"Reject"| Error["Return a full-buffer error"]
    Policy -->|"Force flush"| Commit
    Policy -->|"Block"| Wait["Wait for buffer space"]
```

### Write mode semantics

| Mode | When a write returns | Tradeoff |
| --- | --- | --- |
| `Memory` | After the in-memory write | Fast; data is lost when the process exits |
| `DiskSync` | After SQLite commits the write to its WAL | The transaction is committed before return; the default `synchronous=NORMAL` setting can lose recent commits after an operating-system or power failure |
| `Tiered` | After the write enters a bounded buffer | Groups writes for throughput; a flush commits buffered writes using the configured SQLite sync setting |

## SQLite settings

SQLite uses write-ahead logging. The trace store uses `synchronous=NORMAL` and
a 5000 ms busy timeout by default to balance throughput with recovery from
application crashes; a host or power failure can lose recent commits. Set
`sqlite_synchronous` (`OFF`, `NORMAL`, `FULL`, or `EXTRA`) and
`sqlite_busy_timeout_ms` in `PersistenceCreateRequest` to change them. Durable
mailboxes and the async job store use `synchronous=FULL` for each commit by
default, which asks SQLite to sync the WAL before reporting commit success;
`EventsDurableMailboxOpenRequest` accepts the same `sqlite_synchronous` member:

| Store | Contains | Commit behavior |
| --- | --- | --- |
| Trace store | Traces, sessions, workflow state, and checkpoints | Recovery log with `synchronous=NORMAL` |
| Durable mailbox | Messages and delivery claims | WAL mode with `synchronous=FULL` |
| Async job store | Background job state | WAL mode with `synchronous=FULL` |

## Why durable writes are not dropped

Buffered durable writes are never silently discarded. `OverflowPolicy` controls
what happens when the buffer is full: reject the write, flush before accepting
it, or wait for space. Best-effort event queues have their own explicit drop
policies; these policies do not apply to durable trace or workflow records.

| Policy | Behavior when full | Suitable for |
| --- | --- | --- |
| `Reject` | Return an error for the new write | Callers that can retry or report backpressure |
| `ForceFlush` | Commit buffered writes before accepting the new write | Callers that prefer to wait for durability |
| `Block` | Wait until buffer space is available | Background writers that can pause |
| Event drop policy | Drop the configured oldest or newest best-effort event | Non-durable telemetry only |

## Wait for durable writes

In `Tiered` mode, reads flush earlier writes first, so the same store returns
the latest value. Use `await_durable_ack` (`awaitDurableAck`, `AwaitDurableAck`)
with a `PersistenceAwaitDurableAckRequest` (`seq`, `timeout_ms`) when a caller
must know that a buffered write reached SQLite before continuing.

## Inspect the database

With the optional standalone `ish-server` binary installed:

```bash
ish-server logs --db ./data/traces.db --limit 10
ish-server inspect tr_example --db ./data/traces.db
```

SQLite's Write-Ahead Logging mode can allow readers to proceed while a writer
commits changes. SQLite still serializes writes, and behavior depends on
transaction duration, filesystem characteristics, and connection use. There is
no fixed commit latency or zero-contention guarantee.

## Persistence diagnostics

ISH keeps a limited set of recent storage timing samples. A successful write
records its duration; adding a write to a buffer does not count as a completed
commit. The percentile methods summarize those storage samples. They do not
measure model latency or total agent run time.

`PersistenceStore` exposes `diagnostics`, `clear_diagnostics`,
`set_diagnostic_capacity`, `record_diagnostic`, and `get_commit_latency_percentiles`
in Python and Rust (`diagnostics`, `clearDiagnostics`, ... in TypeScript and Java;
`Diagnostics`, `ClearDiagnostics`, ... in Go and C#). They take a
`PersistenceTelemetryRequest` and use the same persistence behavior in every
language. Host code can also add a diagnostic message through `record_diagnostic`.

## Configure a database path

For the optional `ish-server` CLI, pass `--db` to the command:

```bash
ish-server logs --db ./data/traces.db
```

## Attach persistence to an agent

Pass the store's handle to agent runs with the `persistence_handle` member of
`AgentRunRequest`:

| SDK | Setting |
| --- | --- |
| Python | `AgentRunRequest(persistence_handle=store.handle_id())` |
| TypeScript | `persistence_handle: store.handleId()` |
| Rust | `persistence_handle: Some(store.handle_id()?.to_string())` |
| Go | `AgentRunRequest.PersistenceHandle: &handle` with `handle, err := store.HandleID()` (a `*string`) |
| C# | `PersistenceHandle = store.HandleId()` |
| Java | `.withPersistenceHandle(store.handleId())` |

Call `flush` or `await_durable_ack` directly when custom tooling requires an
explicit commit barrier before handing off work across processes.
