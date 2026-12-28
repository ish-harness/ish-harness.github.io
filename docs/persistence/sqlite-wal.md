---
title: SQLite WAL
description: "Persist ISH traces, messages, and workflow records in a local SQLite database."
sidebar_position: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# SQLite database storage

`Persistence` stores records in the SQLite database file you configure. SQLite
uses a write-ahead log (WAL), a recovery file that helps it restore committed
changes after an interruption. The database stores traces, conversation
history, workflow progress, approvals, and namespaced context and memory
entries.

`Context` and `Memory` are in memory by default; build them with a SQLite-backed
`Persistence` value and a namespace to keep their entries after the process
exits. The optional standalone `ish-server` binary also accepts a database path
through `--db`.

The example records a trace with one span, commits it, and lists the stored
traces. Required values (the trace ID; the span, trace and name of a span) are
positional; optional ones are named options.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Persistence

persistence = Persistence(path="./traces.db")
persistence.start_trace("tr_example", input_prompt="Audit repo")
persistence.save_span("sp_01", "tr_example", "list_files", entity_type="tool", output={"count": 4})
persistence.finish_trace("tr_example")
persistence.flush()
print(persistence.traces())
print(persistence.journal_mode())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Persistence } from "ish-harness";

const persistence = new Persistence({ path: "./traces.db" });
persistence.startTrace("tr_example", { input_prompt: "Audit repo" });
persistence.saveSpan("sp_01", "tr_example", "list_files", { entity_type: "tool", output: { count: 4 } });
persistence.finishTrace("tr_example");
persistence.flush();
console.log(persistence.traces());
console.log(persistence.journalMode());
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{PersistenceSpanLogRequest, PersistenceTraceStartRequest};
use ish_harness::{Persistence, PersistenceOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let persistence = Persistence::new(PersistenceOptions::new().path("./traces.db"))?;
    persistence.start_trace_with("tr_example", PersistenceTraceStartRequest::new().input_prompt("Audit repo"))?;
    persistence.save_span_with("sp_01", "tr_example", "list_files",
        PersistenceSpanLogRequest::new().entity_type("tool").output(json!({"count": 4})))?;
    persistence.finish_trace("tr_example")?;
    persistence.flush()?;
    println!("{:?}", persistence.traces()?);
    println!("{:?}", persistence.journal_mode()?);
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

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./traces.db"}))
	check(persistence.StartTraceWith("tr_example", types.PersistenceTraceStartRequest{InputPrompt: "Audit repo"}))
	check(persistence.SaveSpanWith("sp_01", "tr_example", "list_files",
		types.PersistenceSpanLogRequest{EntityType: new("tool"), Output: map[string]any{"count": 4}}))
	check(persistence.FinishTrace("tr_example"))
	must(persistence.Flush())
	fmt.Println(must(persistence.Traces()))
	fmt.Println(must(persistence.JournalMode()))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var persistence = new Persistence(path: "./traces.db");
persistence.StartTrace("tr_example", inputPrompt: "Audit repo");
persistence.SaveSpan("sp_01", "tr_example", "list_files", entityType: "tool", output: new { count = 4 });
persistence.FinishTrace("tr_example");
persistence.Flush();
Console.WriteLine(persistence.Traces());
Console.WriteLine(persistence.JournalMode());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.Map;

public final class Main {
    public static void main(String[] argv) throws Exception {
        var persistence = new Persistence(new PersistenceOptions().withPath("./traces.db"));
        persistence.startTrace("tr_example", new PersistenceTraceStartRequest().withInputPrompt("Audit repo"));
        persistence.saveSpan("sp_01", "tr_example", "list_files",
            new PersistenceSpanLogRequest().withEntityType("tool").withOutput(Map.of("count", 4)));
        persistence.finishTrace("tr_example");
        persistence.flush();
        System.out.println(persistence.traces());
        System.out.println(persistence.journalMode());
    }
}
```

  </TabItem>
</Tabs>

## Choose a write mode

Set the write mode with the `mode` member of `Persistence`, next to `path`,
`capacity` and `overflow_policy`. Without a `path` (or with `":memory:"`),
`Persistence` uses the `Memory` mode. With a filesystem path the default mode is
`DiskSync`, the ring capacity is `1024`, and the overflow policy is `Reject`. An
explicit `Tiered` or `DiskSync` mode requires a file path: Rust refuses it
otherwise, when the object is built. As strings, the modes are `memory`,
`disk_sync` and `tiered`, and the policies `reject`, `force_flush` and `block`;
any other string is refused. `journal_mode` (`journalMode`,
`JournalMode`) returns the mode a store uses.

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
`sqlite_busy_timeout_ms` on `Persistence` to change them. A durable `Mailbox`
(one with a `path`) and the job store behind `Fleet` use `synchronous=FULL` for
each commit by default, which asks SQLite to sync the WAL before reporting
commit success:

| Store | Contains | Commit behavior |
| --- | --- | --- |
| Trace store | Traces, sessions, workflow state, and checkpoints | Recovery log with `synchronous=NORMAL` |
| Durable mailbox | Messages and delivery claims | WAL mode with `synchronous=FULL` |
| `Fleet` job store | Background job state | WAL mode with `synchronous=FULL` |

## Choose the database file

The path of a `Persistence` value, a durable `Mailbox` and the `db_path` of a
`Fleet` follow the same rules:

- `~` at the start is the home folder. Without a home folder, opening fails.
- Missing folders are created.
- The path must name a regular file. A folder, a special file and a symbolic link
  to a missing file are refused.
- A `file:` URI works like a plain path. With `mode=rw`, `mode=ro` or
  `immutable=1`, a missing file is an error; with `mode=rwc` or no `mode`, it is
  created.

On Unix, the database and its `-wal` and `-shm` files are readable and writable
by their owner only (mode `0600`). ish does not change a file it reaches through
a symbolic link; restrict that one yourself with `chmod 600`. A store whose files
ish cannot make private still opens and reports the warning
`store_not_private`, which `warnings()` of `Persistence`, `Mailbox`, `Fleet` and
`ControlPlaneServer` returns. A run or a session turn that uses the store has it
in its `warnings` too.

Every process that shares a store must run the same ish version. A store of an
earlier version is converted when a newer one opens it, and the earlier version
cannot use it afterwards.

## Why durable writes are not dropped

Buffered durable writes are never silently discarded. The `overflow_policy` member controls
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
the latest value. Call `flush` to commit every buffered write. Use `await_durable_ack` (`awaitDurableAck`,
`AwaitDurableAck`) with a sequence number (and an optional `timeout_ms`) when a
caller must know that a buffered write reached SQLite before continuing.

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

## Configure a database path

For the optional `ish-server` CLI, pass `--db` to the command:

```bash
ish-server logs --db ./data/traces.db
```

## Attach persistence to an agent

Pass the `Persistence` value to an agent as its `persistence` member:

| SDK | Setting |
| --- | --- |
| Python | `Agent(persistence=persistence)` |
| TypeScript | `new Agent({ persistence })` |
| Rust | `Agent::new().persistence(&persistence)` |
| Go | `ish.Agent{Persistence: persistence}` |
| C# | `new Agent { Persistence = persistence }` |
| Java | `new Agent().withPersistence(persistence)` |

The agent uses the store but never closes it. Call `flush` or `await_durable_ack`
directly when custom tooling requires an explicit commit barrier before handing
off work across processes, and `close` (or the language's cleanup syntax) when
the store is no longer needed.
