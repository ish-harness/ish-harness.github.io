---
title: SQLite WAL
sidebar_position: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# SQLite WAL

`SqliteWalLogger` (exposed in Python as `SQLiteLogger`, in Rust directly, and in TypeScript, Go, C#, and Java via `PersistenceStore`) stores records in the SQLite database file you configure. The WAL schema includes `traces`, `spans`, `session_messages`, workflow and approval tables, and `app_records`. Namespaced durable `ContextStore` and `MemoryStore` entries are JSON records in `app_records`, in the `context_entries` and `memory_entries` collections respectively. They are **not** persisted by their default in-memory constructors: pass a SQLite-backed persistence store and namespace. The CLI also accepts a database path through `--db`.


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
capSize := uint64(1024)
store, err := ish.NewPersistenceStore(client, "./data/traces.db", "DiskSync", &capSize, "Block")
if err != nil {
	panic(err)
}
defer store.Close()

_ = store.StartTrace("tr_example", "planner", "Audit repo", nil)
dur := 12.4
_ = store.LogSpan("sp_01", "tr_example", "list_files", "tool", map[string]any{"count": 4}, nil, &dur)
_ = store.FinishTrace("tr_example", "completed", nil)
_ = store.Flush()
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
using var store = new PersistenceStore(
    client,
    path: "./data/traces.db",
    mode: "DiskSync",
    capacity: 1024,
    overflowPolicy: "Block");

store.StartTrace("tr_example", "planner", "Audit repo");
using var spanOut = JsonDocument.Parse("{\"count\":4}");
store.LogSpan("sp_01", "tr_example", "list_files", "tool", spanOut.RootElement, durationMs: 12.4);
store.FinishTrace("tr_example", "completed");
store.Flush();
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.PersistenceStore;

try (var store = new PersistenceStore(client, "./data/traces.db", "DiskSync", 1024L, "Block")) {
    store.startTrace("tr_example", "planner", "Audit repo");
    var spanOut = new ObjectMapper().createObjectNode().put("count", 4);
    store.logSpan("sp_01", "tr_example", "list_files", "tool", spanOut, null, 12.4);
    store.finishTrace("tr_example", "completed");
    store.flush();
}
```

</TabItem>
</Tabs>

## Choose a write mode

`SqliteWalLogger::open_with_options` selects `WalMode::Memory` by default when no path (or `":memory:"`) is supplied, and `WalMode::DiskSync` when a filesystem path is given (`SqliteWalLogger::new(path)` defaults to `WalMode::DiskSync`, ring capacity `1024`, and `OverflowPolicy::Reject`). Explicit `Tiered` or `DiskSync` modes require a file path.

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

SQLite uses write-ahead logging. The trace store uses `synchronous=NORMAL` to balance throughput with recovery from application crashes; a host or power failure can lose recent commits. Durable mailboxes use `synchronous=FULL` for each commit, which asks SQLite to sync the WAL before reporting commit success:

| Store | Contains | Commit behavior |
| --- | --- | --- |
| Trace store | Traces, spans, sessions, workflow state, and checkpoints | WAL mode with `synchronous=NORMAL` |
| Durable mailbox | Messages and delivery claims | WAL mode with `synchronous=FULL` |
| Async job store | Background job state | WAL mode with `synchronous=FULL` |

## Why durable writes are not dropped

Buffered durable writes are never silently discarded. `OverflowPolicy` controls what happens when the buffer is full: reject the write, flush before accepting it, or wait for space. Best-effort event queues have their own explicit drop policies; these policies do not apply to durable trace or workflow records.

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

```bash
ish-server logs --db ./data/traces.db --limit 10
ish-server inspect tr_example --db ./data/traces.db
```

SQLite's Write-Ahead Logging mode can allow readers to proceed while a writer
commits changes. SQLite still serializes writes, and behavior depends on
transaction duration, filesystem characteristics, and connection use. There is
no fixed commit latency or zero-contention guarantee.

## Persistence diagnostics and commit timing

The Rust WAL logger owns a bounded diagnostic FIFO and a bounded set of commit
duration samples. A successful immediate write or nonempty tiered flush records
one duration in Rust. Enqueuing a tiered write and flushing an empty buffer do
not count as commits. The percentile methods report the stored samples; they
are not model latency or end-to-end agent time.

`SQLiteLogger` exposes `diagnostics`, `clear_diagnostics()`,
`set_diagnostic_capacity()`, and `get_commit_latency_percentiles()` in Python.
The other SDKs expose corresponding typed methods on `PersistenceStore`. They
call the same Rust `persistence.telemetry` operation. Host code can also record
diagnostics through the typed `record_diagnostic` method or its language naming
equivalent.

## Configure a database path

For CLI use, pass `--db` to the command:

```bash
ish-server logs --db ./data/traces.db
```

## Attach persistence to an agent



Pass the logger (`persistence=logger` in Python) or handle (`persistence_handle` / `PersistenceHandle` / `.persistenceHandle(...)` in TypeScript, Go, C#, and Java) into agent runs, or call `flush()` / `await_durable_ack()` directly when custom tooling requires an explicit commit barrier before handing off work across processes.
