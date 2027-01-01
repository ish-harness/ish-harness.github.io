---
title: Persistence
description: "Choose which ISH run records and workflow state to preserve after a process exits."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Persistence

Persistence keeps traces and supported run state after the SDK process exits.
One Rust engine backs it, available through each language SDK as the
`Persistence` class. The default storage is SQLite; a `postgres://` path keeps the
same records in [PostgreSQL](../memory/conversation-history#save-to-postgresql). Use
a custom storage connector (`Persistence.connect`) when your application needs to store the same records
in a database or service it already operates.

Build a `Persistence` value with a database path and pass it to an `Agent` as its
`persistence` member. With a file path the write mode is `DiskSync`, so each
write is committed before the call returns.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Persistence

persistence = Persistence(path="./traces.db")
agent = Agent(name="audited_assistant", model="openai:gpt-4o-mini", persistence=persistence)
result = agent.run("Summarize today's deployment checklist.")
persistence.flush()
print(result.content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Persistence } from "ish-harness";

const persistence = new Persistence({ path: "./traces.db" });
const agent = new Agent({ name: "audited_assistant", model: "openai:gpt-4o-mini", persistence });
const result = agent.run("Summarize today's deployment checklist.");
persistence.flush();
console.log(result.content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Persistence, PersistenceOptions};

fn main() -> Result<(), Error> {
    let persistence = Persistence::new(PersistenceOptions::new().path("./traces.db"))?;
    let agent = Agent::new()
        .name("audited_assistant")
        .model("openai:gpt-4o-mini")
        .persistence(&persistence);
    let result = agent.run("Summarize today's deployment checklist.")?;
    persistence.flush()?;
    println!("{}", result.content);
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
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./traces.db"}))
	agent := ish.Agent{Name: new("audited_assistant"), Model: "openai:gpt-4o-mini", Persistence: persistence}
	result := must(agent.Run("Summarize today's deployment checklist."))
	must(persistence.Flush())
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var persistence = new Persistence(path: "./traces.db");
var agent = new Agent { Name = "audited_assistant", Model = "openai:gpt-4o-mini", Persistence = persistence };
var result = agent.Run("Summarize today's deployment checklist.");
persistence.Flush();
Console.WriteLine(result.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

public final class Main {
    public static void main(String[] argv) throws Exception {
        var persistence = new Persistence(new PersistenceOptions().withPath("./traces.db"));
        var agent = new Agent()
            .withName("audited_assistant")
            .withModel("openai:gpt-4o-mini")
            .withPersistence(persistence);
        var result = agent.run("Summarize today's deployment checklist.");
        persistence.flush();
        System.out.println(result.getContent());
    }
}
```

  </TabItem>
</Tabs>

## Where saved data goes

SQLite keeps a recovery log so it can restore committed changes after an
interruption. Select `DiskSync` when each write should be committed before the
call returns, or `Tiered` when grouped writes are useful. Before updating
workflow progress, ISH saves any earlier buffered changes first. The details
below are for readers who need to understand storage behavior; the example
shows the usual setup.

```mermaid
flowchart LR
    SDK["Any SDK"] --> Store["Shared Rust persistence engine"]
    Store --> SQLite["SQLite database"]
    Store --> Postgres["PostgreSQL database"]
    Store --> Connector["Optional storage connector"]
    Store --> Traces["Traces and session history"]
    Store --> Workflows["Workflow steps and checkpoints"]
    Control["Optional Control Plane"] -. "reads stored telemetry" .-> SQLite
```

## SQLite

SQLite is useful for local development and single-host deployments because it
does not require a separate database service. The Control Plane tools read
a SQLite WAL database, not PostgreSQL, and use the
configured one for trace data by default. If you run the
optional standalone `ish-server` binary, select another path with its `--db`
option.

```bash
ish-server logs --db ./data/traces.db
```

SQLite WAL mode supports concurrent readers while a writer is active, subject
to SQLite's transaction and filesystem constraints. Actual throughput and
latency depend on workload, configuration, and storage; this documentation
makes no fixed latency guarantee.

## What SQLite stores

SQLite persistence stores the records needed to inspect runs and resume durable work:

| Data | What it records | How it helps recovery |
| --- | --- | --- |
| Run history | Agent runs and model/tool activity | Inspect a run after it finishes |
| Conversation history | Messages associated with a session | Continue the conversation with the same `session_id` |
| Workflow steps and snapshots | Completed outputs and approval state | Reuse completed work and resume after interruption |
| Runner checkpoints | The latest saved agent state | Continue a run without repeating completed model/tool work |
| Evaluation runs | Case results and report summaries | Verify and compare evaluation results |
| External action records | Request ID and action status | Check uncertain work before retrying an external action |

`Evaluation.build_suite` takes the `Persistence` object as its `persistence` option (`buildSuite` in TypeScript and Java,
`BuildSuite` in Go and C#), not a handle id. A case whose `expected` has a misspelt member or a value of the wrong type is
refused; a `null` assertion is not made. With `captures`, `Evaluation.suite` takes its cases as they are declared, with the
assertions under `expected` and `tags` beside it. A case's `safety_assertions` run wherever the case is taken, the suite
included: a case that fails one has `passed: false`.
An evaluation artifact stored by 0.2.0 is still taken by save, replay, the quality gate, diff and aggregate, and is not
rewritten.

Session messages are stored when the agent has a `persistence` member and the run supplies a `session_id`; a later run with the same session ID can load that history. Without those settings, ISH does not provide durable conversation history. Stored messages keep their text, images and reasoning.

`Context` and `Memory` are separate stores and remain in memory by default. To
keep either after the process exits, build it with the same `Persistence`
value and a stable namespace. Context stores working values and documents;
memory stores searchable facts organized by scope and key. A namespace keeps
one user's, project's, or tenant's data separate from another's. `AgentsMd`
continues to use repository files for instructions and recorded pitfalls.

Writers of one durable `Context` or `Memory` namespace do not undo each other: an
operation stores only what it changed. When another writer changed the same
record meanwhile, it fails with `revision_conflict`.

| Data | Settings | Storage boundary |
| --- | --- | --- |
| Dialogue history (short-term conversation) | `Agent(persistence=...)` plus `session_id` for the run | Keyed by session ID |
| Working context (short-term task state) | `Context(persistence=..., namespace=...)` | Keyed by namespace |
| Long-term memory | `Memory(persistence=..., namespace=...)` | Keyed by namespace and scope |

The same `Persistence` value can back all three; they use distinct record collections and keys. Use a stable, application-controlled namespace and avoid putting secrets into searchable memory.

For a database-file example for each store, see [Short-Term Dialogue](../memory/conversation-history), [Context](../context), and [Memory](../memory). For the SQLite path and durability modes, see [SQLite WAL](./sqlite-wal); for application-managed databases, see [Custom Storage Connectors](./enterprise-sql).

## Use another storage backend

The built-in backends are SQLite and PostgreSQL: the `path` of `Persistence` is a file name or a `postgres://`
connection string, with the [limits of PostgreSQL](../memory/conversation-history#postgresql-details-and-limits)
(for one, Session API sessions stay in SQLite). To use SQL Server, Redis, or another
application-managed backend, or a connection pool of your own, implement a
[custom storage connector](./enterprise-sql) and open it with `Persistence.connect`.

## Related pages

- [SQLite WAL](./sqlite-wal) — the database file, durability, buffering, and SQLite settings.
- [State snapshots](./state-snapshots) — pause for approval, resume safely, and inspect saved agent progress after an interruption.
- [Custom Storage Connectors](./enterprise-sql) — the connector contract, atomic revisions, and database adapter patterns.
- [Durable workflows](../workflows/durable-replay) — replaying completed steps and recording external actions with `SideEffect`.
