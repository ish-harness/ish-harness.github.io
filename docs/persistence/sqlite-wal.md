---
title: SQLite WAL
description: "Persist ISH traces, messages, and workflow records in a local SQLite database."
sidebar_position: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# SQLite database storage

`SqliteWalLogger` (called `SQLiteLogger` in Python and `PersistenceStore` in
TypeScript, Go, C#, and Java) stores records in the SQLite database file you
configure. SQLite uses a write-ahead log (WAL), a recovery file that helps it
restore committed changes after an interruption. The database stores traces,
conversation history, workflow progress, approvals, and namespaced context and
memory entries.

`ContextStore` and `MemoryStore` are in memory by default; pass a SQLite-backed
store and a namespace to keep their entries after the process exits. The
optional standalone `ish-server` binary also accepts a database path through
`--db`.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio
from ish import SQLiteLogger


async def main() -> None:
    logger = SQLiteLogger(db_path="./data/traces.db")
    await logger.initialize()

    await logger.start_trace("tr_example", agent_name="planner", input_prompt="Audit repo")
    await logger.finish_trace("tr_example", status="completed")
    await logger.flush()
    await logger.close()


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, PersistenceStore } from "ish-harness";

const client = new IshClient();
const store = new PersistenceStore(client, {
  path: "./data/traces.db",
  mode: "DiskSync",
  capacity: 1024,
  overflowPolicy: "Block",
});

store.startTrace("tr_example", "planner", "Audit repo");
store.logSpan({
  spanId: "sp_01",
  traceId: "tr_example",
  name: "list_files",
  entityType: "tool",
  durationMs: 12.4,
  output: { count: 4 },
});
store.finishTrace("tr_example", "completed");
store.flush();

store.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::persistence::{OverflowPolicy, SqliteWalLogger, WalMode};

let logger = SqliteWalLogger::new_with_mode(
    "./data/traces.db",
    WalMode::DiskSync,
    1024,
    OverflowPolicy::Block,
)?;

logger.start_trace("tr_example", "planner", "Audit repo", 1_735_000_000.0)?;
logger.log_span(
    "sp_01",
    "tr_example",
    "list_files",
    "tool",
    Some(r#"{"count":4}"#),
    12.4,
)?;
logger.finish_trace("tr_example", 1_735_000_001.0, "completed")?;
logger.flush()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import "github.com/ish-harness/ish-harness/sdks/go/ish"

func main() {
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	store, err := ish.NewPersistenceStore(client, ish.PersistenceCreateRequest{
		Path:           new("./data/traces.db"),
		Mode:           new(ish.PersistenceCreateRequestModeDiskSync),
		Capacity:       new(int64(1024)),
		OverflowPolicy: new(ish.PersistenceCreateRequestOverflowPolicyBlock),
	})
	if err != nil {
		panic(err)
	}
	defer store.Close()

	_ = store.StartTrace(ish.PersistenceTraceStartRequest{
		TraceId: new("tr_example"), AgentName: new("planner"), InputPrompt: new("Audit repo"),
	})
	_ = store.LogSpan(ish.PersistenceSpanLogRequest{
		SpanId:     "sp_01",
		TraceId:    "tr_example",
		Name:       "list_files",
		EntityType: new("tool"),
		Output:     map[string]any{"count": 4},
		DurationMs: new(12.4),
	})
	_ = store.FinishTrace(ish.PersistenceTraceFinishRequest{TraceId: new("tr_example"), Status: new("completed")})
	_, _ = store.Flush()
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var store = new PersistenceStore(client, new PersistenceCreateRequest
{
    Path = "./data/traces.db",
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
    Output = new { count = 4 },
    DurationMs = 12.4,
});
store.FinishTrace(new PersistenceTraceFinishRequest { TraceId = "tr_example", Status = "completed" });
store.Flush();
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.PersistenceCreateRequestOverflowPolicy;
import io.github.ishharness.PersistenceSpanLogRequest;
import io.github.ishharness.PersistenceStore;
import io.github.ishharness.PersistenceTraceFinishRequest;
import io.github.ishharness.PersistenceTraceStartRequest;
import java.util.Map;

try (var client = IshClient.load();
     var store = new PersistenceStore(client.ops(), PersistenceCreateRequest.builder()
         .path("./data/traces.db")
         .mode(PersistenceCreateRequestMode.DISKSYNC)
         .capacity(1024L)
         .overflowPolicy(PersistenceCreateRequestOverflowPolicy.BLOCK)
         .build())) {
  store.startTrace(PersistenceTraceStartRequest.builder()
      .traceId("tr_example").agentName("planner").inputPrompt("Audit repo").build());
  store.logSpan(PersistenceSpanLogRequest.builder()
      .spanId("sp_01")
      .traceId("tr_example")
      .name("list_files")
      .entityType("tool")
      .output(Map.of("count", 4))
      .durationMs(12.4)
      .build());
  store.finishTrace(PersistenceTraceFinishRequest.builder().traceId("tr_example").status("completed").build());
  store.flush();
}
```

  </TabItem>
</Tabs>

## Choose a write mode

`SqliteWalLogger::open_with_options` selects `WalMode::Memory` by default when
no path (or `":memory:"`) is supplied, and `WalMode::DiskSync` when a
filesystem path is given. `SqliteWalLogger::new(path)` defaults to
`WalMode::DiskSync`, ring capacity `1024`, and `OverflowPolicy::Reject`.
Explicit `Tiered` or `DiskSync` modes require a file path.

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

### `WalMode` Semantics

| Mode | When a write returns | Tradeoff |
| --- | --- | --- |
| `Memory` | After the in-memory write | Fast; data is lost when the process exits |
| `DiskSync` | After SQLite commits the write to its WAL | The transaction is committed before return; the default `synchronous=NORMAL` setting can lose recent commits after an operating-system or power failure |
| `Tiered` | After the write enters a bounded buffer | Groups writes for throughput; a flush commits buffered writes using the configured SQLite sync setting |

## SQLite settings

SQLite uses write-ahead logging. The trace store uses `synchronous=NORMAL` to
balance throughput with recovery from application crashes; a host or power
failure can lose recent commits. Durable mailboxes use `synchronous=FULL` for
each commit, which asks SQLite to sync the WAL before reporting commit success:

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
the latest value. Use the store's durable-acknowledgment method when a caller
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

`SQLiteLogger` exposes `diagnostics`, `clear_diagnostics()`,
`set_diagnostic_capacity()`, and `get_commit_latency_percentiles()` in Python.
The other SDKs expose corresponding typed methods on `PersistenceStore`. They
use the same persistence behavior in every language. Host code can also add a
diagnostic message through `record_diagnostic` or its language-specific name.

## Configure a database path

For the optional `ish-server` CLI, pass `--db` to the command:

```bash
ish-server logs --db ./data/traces.db
```

## Attach persistence to an agent

Pass the persistence store into agent runs:

| SDK | Setting |
| --- | --- |
| Python | `Agent(persistence=logger)` |
| TypeScript | `persistence_handle: store.handle` |
| Go | `AgentRunRequest.PersistenceHandle: &store.Handle` (a `*string`) |
| C# | `AgentRunRequest.PersistenceHandle = store.Handle` |
| Java | `.persistenceHandle(store.handle())` |

Call `flush()` or the durable-acknowledgment method directly when custom
tooling requires an explicit commit barrier before handing off work across
processes.
