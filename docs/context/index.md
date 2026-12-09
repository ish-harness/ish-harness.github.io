---
id: index
title: Context for Agents
description: "Understand the difference between short-term dialogue, working context, and long-term agent memory in ISH."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Context for Agents

ISH separates short-term dialogue, working context, and long-term agent memory:

- **Short-term dialogue:** The user/assistant/tool history for a single session (see [Short-Term Dialogue](../memory/conversation-history)).
- **Working context (`ContextStore`):** Shared state for an agent, its tools, and subagents.
- **Long-term memory (`MemoryStore`):** Reusable knowledge recalled and saved across sessions.

Both `ContextStore` and `MemoryStore` are in-memory by default—pass a persistence store and namespace to persist portable JSON entries to SQLite or a configured `StorageConnector` (opaque host-language objects remain process-local).

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import ContextStore

context = ContextStore()
rev = context.set("case_status", "under_review", author="coordinator")
print(context.get("case_status"), "rev:", rev)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient } from "ish-harness";

const client = new IshClient();
const context = new ContextStore(client);
const rev = context.set("case_status", "under_review", { author: "coordinator" });
console.log(context.get("case_status")?.value, "rev:", rev);
context.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::ContextStore;
use serde_json::json;

let context = ContextStore::new();
let rev = context.set("case_status", json!("under_review"), "coordinator", "", None);
if let Some(entry) = context.get("case_status") {
    println!("{} (rev {})", entry.value, rev);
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

func main() {
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	store, err := ish.NewContextStore(client, ish.ContextCreateRequest{}, nil)
	if err != nil {
		panic(err)
	}
	defer store.Close()

	rev, err := store.Set(ish.ContextSetRequest{Key: "case_status", Value: "under_review", Author: new("coordinator")})
	if err != nil {
		panic(err)
	}
	if entry, err := store.Get(ish.ContextGetRequest{Key: "case_status"}); err == nil && entry != nil {
		fmt.Printf("%v (rev %d)\n", entry.Value, rev)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var context = new ContextStore(client, new ContextCreateRequest(), null);
var rev = context.Set(new ContextSetRequest { Key = "case_status", Value = "under_review", Author = "coordinator" });
var entry = context.Get(new ContextGetRequest { Key = "case_status" });
Console.WriteLine($"{entry?.Value} (rev {rev})");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ContextGetRequest;
import io.github.ishharness.ContextSetRequest;
import io.github.ishharness.ContextStore;
import io.github.ishharness.IshClient;

try (var client = IshClient.load();
     var context = new ContextStore(client.ops())) {
  long rev = context.set(ContextSetRequest.builder()
      .key("case_status").value("under_review").author("coordinator").build());
  var entry = context.get(ContextGetRequest.builder().key("case_status").build());
  System.out.println(entry.value() + " (rev " + rev + ")");
}
```

  </TabItem>
</Tabs>

## Persist working context when needed

`ContextStore` remains in memory unless you supply the persistence store and a
stable namespace. Durable mode stores portable JSON entries through Rust's
shared persistence engine. With SQLite, those entries are stored in the
`app_records` table under the `context_entries` collection in the database file
opened by `SQLiteLogger` / `PersistenceStore`. With a `StorageConnector`, they
are written to the connector's configured database or record service under the
same logical collection.

`storage_dir` is still only the rooted file area; it does not select the state
database. Python host objects that are not JSON remain local to the process.

For example, in Python, this persists portable context values in
`./data/agent-state.sqlite3`. Reopen that same file and use the same namespace
after a restart to restore them:

```python
import asyncio
from ish import ContextStore, SQLiteLogger


async def main():
    store = SQLiteLogger(db_path="./data/agent-state.sqlite3")
    await store.initialize()
    context = ContextStore(persistence=store, namespace="tenant-42")
    try:
        context.set("case_status", {"state": "under_review"})
    finally:
        await store.close()


asyncio.run(main())
```

The default `ContextStore()` constructor does not create a database or persist
values. Supplying `storage_dir` alone also does not persist its key/value state;
it only configures the rooted file area.

| SDK | Durable constructor |
| --- | --- |
| Python | `ContextStore(persistence=store, namespace="tenant-42")` |
| TypeScript | `new ContextStore(client, "./artifacts", { persistence: store, namespace: "tenant-42" })` |
| Go | `ish.NewContextStore(client, ish.ContextCreateRequest{StorageDir: new("./artifacts"), Namespace: new("tenant-42")}, store)` |
| C# | `new ContextStore(client, new ContextCreateRequest { StorageDir = "./artifacts", Namespace = "tenant-42" }, store)` |
| Java | `new ContextStore(client.ops(), ContextCreateRequest.builder().storageDir("./artifacts").namespace("tenant-42").build(), store)` |
| Rust core | `SqliteWalLogger` exposes app-record methods; the shared `context.create` operation accepts `persistence_handle` and `namespace` for the Rust-owned store. |

The namespace is an application-level isolation boundary. Recreate the store
with the same persistence backend and namespace to load its entries after a
restart. Use distinct namespaces for unrelated users or tenants.

For SQLite, the persistence store's database path is the file receiving this
data; `ContextStore` entries are stored in `app_records` under
`context_entries`. See [SQLite WAL](../persistence/sqlite-wal) for a complete
database-path setup and [Custom Storage Connectors](../persistence/enterprise-sql)
for PostgreSQL, SQL Server, Redis, and other connector-backed databases. Passing
`storage_dir` by itself only configures rooted artifact files; it does not
select or create the context database.

ISH keeps the conversation sent to the model separate from runtime-managed
state. The model sees instructions, recent messages, and compact references.
The runtime stores shared values and large artifacts, then retrieves the
requested content when a tool needs it.

:::note[The Control Plane is optional]
Context storage runs inside the SDK process and does not need a control plane.
If you want one, every SDK can start the in-process `ControlPlaneServer`
(provided by ish-core's default `server` feature, without a TLS stack). The
standalone `ish-server` binary is also optional. Both serve plain HTTP. See
[Control Plane](../integrations/control-plane).
:::

## Follow a value through a run

```mermaid
flowchart LR
    App["Your application"] --> Agent["Agent runtime"]
    Agent -->|"messages and tool calls"| Model["Model"]
    Model -->|"tool call or compact reference"| Agent
    Agent <-->|"read or update shared values"| Context["ContextStore"]
    Agent <-->|"store or resolve large results"| Files["Blob and object storage"]
```

The model receives a compact reference when a result is stored outside the
conversation. Before a tool uses that reference, the runtime resolves it to the
stored value and applies the configured policy. The reference is not a security
boundary by itself: permissions and data policies decide what may be accessed.

Two kinds of information appear throughout this guide:

- **Conversation context** is the messages and instructions sent to the model.
- **Working context** is data held by the context store or saved tool results.
  It is not automatically copied in full into each model request.

By default, attaching a `ContextStore` adds a short index of available keys.
The agent can use Blackboard tools to search or read relevant content. If a
specific small value must always be visible to the model, project that key into
the prompt explicitly.

## Which Primitive Should I Use?

- **Share values or documents across your app, agent, and subagents:**
  [Working context](./blackboard), including optional checks that reject an update if someone changed the value first.
- **Keep large tool results out of model messages while chaining tools:**
  [Tool result management](./tool-output-management) stores the full result separately and passes a short reference between tools.
- **Exchange worker updates and resolve conflicts consistently:**
  [Worker updates](./scratchpad-and-storage) explains the merge rule; your application sends updates between instances.
- **Keep long conversations within a chosen size:**
  [Conversation compaction](./conversation-compaction) summarizes older turns while retaining the original history for review.
- **Preserve agent or project knowledge across runs, or load repository rules:** See
  [Memory](../memory) (`MemoryStore` and `AgentsMdMemory`).

## Where each kind of context belongs

| Need | Channel | What it carries | Lifetime by default |
| --- | --- | --- | --- |
| Continue short-term dialogue | Session history | User, assistant, and tool messages | Saved when a persistence store and `session_id` are supplied; otherwise current agent/run state |
| Share facts and documents | `ContextStore` (Blackboard) | Named JSON values and searchable documents | In memory by default; optionally durable in a persistence store under a namespace |
| Exchange updates between workers | `SharedScratchpad` | Small values with conflict-resolving updates | In memory; synchronize or persist explicitly |
| Notify an agent or queue work | `EventBus` / mailbox | Events and targeted messages | EventBus is process-local; SQLite mailbox survives restart |
| Recall scoped facts | `MemoryStore` | Searchable notes by scope | In memory by default; optionally durable in a persistence store under a namespace |
| Load repository guidance | `AgentsMdMemory` | `AGENTS.md` instructions and recorded pitfalls | Repository file on disk |
| Delegate a task | Subagent call | Task prompt, selected context, and child report | Parent run; use persistence for durable work |
| Keep a large result out of prompts | Stored result reference | Short reference to content held separately | Depends on the configured storage |

## Data sharing across agents

A parent and child can exchange information in several ways:

- Attach a `ContextStore` when both should read or update the same named
  working values.
- Delegate with a task prompt when the child should return a focused report.
- Pass a context reference when the payload is large.
- Use EventBus messages to notify an agent that context changed or work is
  ready; use a durable mailbox when queued messages must survive a restart.

Messages can carry context, but they do not become shared state automatically.
An event announces or delivers a message, while Blackboard holds shared mutable
state that agents can query and update.

## Continue exploring context and memory

1. [Shared working context and document search](./blackboard) — share values, search documents, and reject updates based on an older value.
2. [Worker updates and file storage](./scratchpad-and-storage) — exchange small updates and store larger artifacts.
3. [Tool result management](./tool-output-management) — keep large tool results outside the conversation and retrieve them when needed.
4. [Conversation compaction](./conversation-compaction) — summarize older turns while retaining the original history for review.

For scoped recall and repository rules, see [Memory](../memory). A persistence store can hold session history, ContextStore entries, and MemoryStore entries; session IDs and namespaces define separate data boundaries.
