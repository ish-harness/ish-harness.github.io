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

Both `ContextStore` and `MemoryStore` are in-memory by default—pass a persistence store and namespace to persist JSON entries to SQLite or a configured `StorageConnector`.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import ContextCreateRequest, ContextGetRequest, ContextSetRequest, ContextStore

with ContextStore.create(client, ContextCreateRequest()) as context:
    rev = context.set(ContextSetRequest(key="case_status", value="under_review", author="coordinator")).revision
    entry = context.get(ContextGetRequest(key="case_status")).entry
    print(entry.value if entry else None, "rev:", rev)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient } from "ish-harness";

const client = IshClient.open({});
const context = ContextStore.create(client, {});
const { revision } = context.set({ key: "case_status", value: "under_review", author: "coordinator" });
const { entry } = context.get({ key: "case_status" });
console.log(entry?.value, "rev:", revision);
context.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use serde_json::json;
use ish_harness::{ContextCreateRequest, ContextGetRequest, ContextSetRequest, ContextStore};

let context = ContextStore::create(&client, ContextCreateRequest::default())?;
let stored = context.set(ContextSetRequest {
    key: Some("case_status".into()),
    value: Some(json!("under_review")),
    author: Some("coordinator".into()),
    ..Default::default()
})?;
let entry = context.get(ContextGetRequest { key: Some("case_status".into()), ..Default::default() })?.entry;
println!("{:?} rev: {:?}", entry.map(|e| e.value), stored.revision);
context.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.ContextStore{}.Create(client, ish.ContextCreateRequest{})
if err != nil {
	panic(err)
}
defer store.Close()

key, value, author := "case_status", "under_review", "coordinator"
set, err := store.Set(ish.ContextSetRequest{Key: &key, Value: value, Author: &author})
if err != nil {
	panic(err)
}
got, err := store.Get(ish.ContextGetRequest{Key: &key})
if err != nil {
	panic(err)
}
fmt.Println(got.Entry.Value, "rev:", *set.Revision)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var context = ContextStore.Create(client, new ContextCreateRequest());
var set = context.Set(new ContextSetRequest { Key = "case_status", Value = JsonSerializer.SerializeToElement("under_review"), Author = "coordinator" });
var entry = context.Get(new ContextGetRequest { Key = "case_status" }).Entry;
Console.WriteLine($"{entry?.Value} rev: {set.Revision}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.TextNode;
import io.github.ishharness.*;

try (var context = ContextStore.create(client, new ContextCreateRequest())) {
  var set = context.set(new ContextSetRequest().withKey("case_status").withValue(TextNode.valueOf("under_review")).withAuthor("coordinator"));
  var entry = context.get(new ContextGetRequest().withKey("case_status")).getEntry();
  System.out.println(entry.getValue() + " rev: " + set.getRevision());
}
```

  </TabItem>
</Tabs>

## Persist working context when needed

`ContextStore` remains in memory unless you supply a persistence store and a
stable namespace. Durable mode stores JSON entries through Rust's shared
persistence engine. With SQLite, those entries are stored in the `app_records`
table under the `context_entries` collection in the database file opened by
`PersistenceStore`. With a `StorageConnector`, they are written to the
connector's configured database or record service under the same logical
collection.

`storage_dir` is still only the rooted file area; it does not select the state
database. Context values must be JSON; a value that is not JSON-serializable is
rejected with Rust's `invalid_argument` error.

For example, this persists context values in `./agent-state.sqlite3`. Reopen
that same file and use the same namespace after a restart to restore them:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import ContextCreateRequest, ContextSetRequest, ContextStore, PersistenceCreateRequest, PersistenceStore

with PersistenceStore.create(client, PersistenceCreateRequest(path="./agent-state.sqlite3")) as state:
    request = ContextCreateRequest(persistence_handle=state.handle_id(), namespace="tenant-42")
    with ContextStore.create(client, request) as context:
        context.set(ContextSetRequest(key="case_status", value={"state": "under_review"}))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient, PersistenceStore } from "ish-harness";

const client = IshClient.open({});
const state = PersistenceStore.create(client, { path: "./agent-state.sqlite3" });
const context = ContextStore.create(client, { persistence_handle: state.handleId(), namespace: "tenant-42" });
context.set({ key: "case_status", value: { state: "under_review" } });
context.close();
state.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{ContextCreateRequest, ContextSetRequest, ContextStore, PersistenceCreateRequest, PersistenceStore};

let state = PersistenceStore::create(
    &client,
    PersistenceCreateRequest { path: Some("./agent-state.sqlite3".into()), ..Default::default() },
)?;
let context = ContextStore::create(
    &client,
    ContextCreateRequest {
        persistence_handle: Some(state.handle_id()?.to_string()),
        namespace: Some("tenant-42".into()),
        ..Default::default()
    },
)?;
context.set(ContextSetRequest {
    key: Some("case_status".into()),
    value: Some(serde_json::json!({ "state": "under_review" })),
    ..Default::default()
})?;
context.close()?;
state.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
state, err := ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{Path: new("./agent-state.sqlite3")})
if err != nil {
	panic(err)
}
defer state.Close()
handle, err := state.HandleID()
if err != nil {
	panic(err)
}
store, err := ish.ContextStore{}.Create(client, ish.ContextCreateRequest{PersistenceHandle: &handle, Namespace: new("tenant-42")})
if err != nil {
	panic(err)
}
defer store.Close()
if _, err := store.Set(ish.ContextSetRequest{Key: new("case_status"), Value: map[string]any{"state": "under_review"}}); err != nil {
	panic(err)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var state = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./agent-state.sqlite3" });
using var context = ContextStore.Create(client, new ContextCreateRequest { PersistenceHandle = state.HandleId(), Namespace = "tenant-42" });
context.Set(new ContextSetRequest { Key = "case_status", Value = JsonSerializer.SerializeToElement(new { state = "under_review" }) });
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;

try (var state = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./agent-state.sqlite3"));
     var context = ContextStore.create(client, new ContextCreateRequest()
         .withPersistenceHandle(state.handleId())
         .withNamespace("tenant-42"))) {
  context.set(new ContextSetRequest()
      .withKey("case_status")
      .withValue(new ObjectMapper().createObjectNode().put("state", "under_review")));
}
```

  </TabItem>
</Tabs>

The default `ContextStore.create(client, ContextCreateRequest())` call does not
create a database or persist values. Supplying `storage_dir` alone also does not
persist its key/value state; it only configures the rooted file area. The three
`ContextCreateRequest` members involved are:

| Member | Effect |
| --- | --- |
| `persistence_handle` | The handle of a `PersistenceStore` (`handle_id()` / `handleId()` / `HandleID()` / `HandleId()`) that receives the entries |
| `namespace` | The application-level isolation boundary for the entries |
| `storage_dir` | The rooted file area used by `write_file` and `read_file`; it does not persist values |

In Go and C# the members are `PersistenceHandle`, `Namespace`, and `StorageDir`; in
Java they are set with `withPersistenceHandle`, `withNamespace`, and `withStorageDir`.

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
| Exchange updates between workers | `Scratchpad` | Small values with conflict-resolving updates | In memory; synchronize or persist explicitly |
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
