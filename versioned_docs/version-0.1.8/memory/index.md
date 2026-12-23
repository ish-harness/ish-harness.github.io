---
id: index
title: Memory
description: "Compare short-term dialogue, long-term agent memory, and working context in ISH."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Memory

ISH has two memory horizons plus working context:

- **Short-term memory** is the conversation dialogue: user messages, assistant
  replies, and tool calls/results for one `session_id`. With a persistence
  store, that dialogue is saved in the database's `session_messages` table.
- **Long-term memory** is scoped knowledge an agent can recall across
  conversations through [`MemoryStore`](./scoped-memory).
- **Working context** ([`ContextStore`](../context)) holds mutable values and
  documents shared during a task.

Context and long-term memory are in-memory by default; to keep them after the
process exits, pass a persistence store and namespace.
[AgentsMdMemory](./repository-memory) reads repository instructions from
`AGENTS.md` and can write recorded pitfalls to that file.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import MemoryCreateRequest, MemoryGetRequest, MemoryStore, MemoryStoreRequest

mem = MemoryStore.create(client, MemoryCreateRequest())
mem.store(MemoryStoreRequest(key="deployment_review", content="Check migrations before rollout", scope="agent"))
print(mem.get(MemoryGetRequest(key="deployment_review", scope="agent")).value)
mem.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, MemoryStore } from "ish-harness";

const client = IshClient.open({});
const mem = MemoryStore.create(client, {});
mem.store({ key: "deployment_review", content: "Check migrations before rollout", scope: "agent" });
console.log(mem.get({ key: "deployment_review", scope: "agent" }).value);
mem.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{MemoryCreateRequest, MemoryGetRequest, MemoryStore, MemoryStoreRequest};

let mem = MemoryStore::create(&client, MemoryCreateRequest::default())?;
mem.store(MemoryStoreRequest {
    key: Some("deployment_review".into()),
    content: Some("Check migrations before rollout".into()),
    scope: Some("agent".into()),
    ..Default::default()
})?;
let found = mem.get(MemoryGetRequest {
    key: Some("deployment_review".into()),
    scope: Some("agent".into()),
    ..Default::default()
})?;
println!("{:?}", found.value);
mem.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
mem, err := ish.MemoryStore{}.Create(client, ish.MemoryCreateRequest{})
if err != nil {
	panic(err)
}
defer mem.Close()

key, content, scope := "deployment_review", "Check migrations before rollout", "agent"
if err := mem.Store(ish.MemoryStoreRequest{Key: &key, Content: &content, Scope: &scope}); err != nil {
	panic(err)
}
found, err := mem.Get(ish.MemoryGetRequest{Key: &key, Scope: &scope})
if err != nil {
	panic(err)
}
fmt.Println(*found.Value)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var mem = MemoryStore.Create(client, new MemoryCreateRequest());
mem.Store(new MemoryStoreRequest { Key = "deployment_review", Content = "Check migrations before rollout", Scope = "agent" });
Console.WriteLine(mem.Get(new MemoryGetRequest { Key = "deployment_review", Scope = "agent" }).Value);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.MemoryCreateRequest;
import io.github.ishharness.MemoryGetRequest;
import io.github.ishharness.MemoryStore;
import io.github.ishharness.MemoryStoreRequest;

try (var mem = MemoryStore.create(client, new MemoryCreateRequest())) {
  mem.store(new MemoryStoreRequest().withKey("deployment_review").withContent("Check migrations before rollout").withScope("agent"));
  System.out.println(mem.get(new MemoryGetRequest().withKey("deployment_review").withScope("agent")).getValue());
}
```

  </TabItem>
</Tabs>

## Opt into durable memory

To store memory in a SQLite database, create a persistence store with a database
file path and pass its handle to the memory store in `MemoryCreateRequest`. For
example, this writes memory to `./data/agent-state.sqlite3`; the file and its
parent directory are created by the SQLite persistence layer as needed:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import MemoryCreateRequest, MemoryStore, MemoryStoreRequest, PersistenceCreateRequest, PersistenceStore

store = PersistenceStore.create(client, PersistenceCreateRequest(path="./data/agent-state.sqlite3"))
memory = MemoryStore.create(
    client,
    MemoryCreateRequest(
        persistence_handle=store.handle_id(),
        namespace="deployment-reviewer",
        default_scope="agent",
    ),
)
try:
    memory.store(MemoryStoreRequest(key="deployment_review", content="Check migrations before rollout"))
finally:
    memory.close()
    store.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, MemoryStore, PersistenceStore } from "ish-harness";

const client = IshClient.open({});
const store = PersistenceStore.create(client, { path: "./data/agent-state.sqlite3" });
const memory = MemoryStore.create(client, {
  persistence_handle: store.handleId(),
  namespace: "deployment-reviewer",
  default_scope: "agent",
});
try {
  memory.store({ key: "deployment_review", content: "Check migrations before rollout" });
} finally {
  memory.close();
  store.close();
  client.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{MemoryCreateRequest, MemoryStore, MemoryStoreRequest, PersistenceCreateRequest, PersistenceStore};

let store = PersistenceStore::create(
    &client,
    PersistenceCreateRequest {
        path: Some("./data/agent-state.sqlite3".into()),
        ..Default::default()
    },
)?;
let memory = MemoryStore::create(
    &client,
    MemoryCreateRequest {
        persistence_handle: Some(store.handle_id()?.to_string()),
        namespace: Some("deployment-reviewer".into()),
        default_scope: Some("agent".into()),
    },
)?;
memory.store(MemoryStoreRequest {
    key: Some("deployment_review".into()),
    content: Some("Check migrations before rollout".into()),
    ..Default::default()
})?;
memory.close()?;
store.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
path := "./data/agent-state.sqlite3"
store, err := ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{Path: &path})
if err != nil {
	panic(err)
}
defer store.Close()

handle, err := store.HandleID()
if err != nil {
	panic(err)
}
namespace, scope := "deployment-reviewer", "agent"
memory, err := ish.MemoryStore{}.Create(client, ish.MemoryCreateRequest{
	PersistenceHandle: &handle,
	Namespace:         &namespace,
	DefaultScope:      &scope,
})
if err != nil {
	panic(err)
}
defer memory.Close()

key, content := "deployment_review", "Check migrations before rollout"
if err := memory.Store(ish.MemoryStoreRequest{Key: &key, Content: &content}); err != nil {
	panic(err)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./data/agent-state.sqlite3" });
using var memory = MemoryStore.Create(client, new MemoryCreateRequest
{
    PersistenceHandle = store.HandleId(),
    Namespace = "deployment-reviewer",
    DefaultScope = "agent",
});
memory.Store(new MemoryStoreRequest { Key = "deployment_review", Content = "Check migrations before rollout" });
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.MemoryCreateRequest;
import io.github.ishharness.MemoryStore;
import io.github.ishharness.MemoryStoreRequest;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceStore;

try (var store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./data/agent-state.sqlite3"));
     var memory = MemoryStore.create(client, new MemoryCreateRequest()
         .withPersistenceHandle(store.handleId())
         .withNamespace("deployment-reviewer")
         .withDefaultScope("agent"))) {
  memory.store(new MemoryStoreRequest().withKey("deployment_review").withContent("Check migrations before rollout"));
}
```

  </TabItem>
</Tabs>

On a later process start, open the same database file and recreate the memory
store with the same namespace to load the saved entries. The SQLite table is
`app_records`; memory records use collection `memory_entries` and are keyed by
namespace, scope, and entry key. A `StorageConnector` writes the same logical
collection and keys to the database table or key space implemented by your
connector.

Use a namespace to isolate an agent, project, or tenant; use `scope`
to classify entries within that agent's memory. User IDs may be part of a
namespace when the application needs per-user isolation, but user-scoped memory
is not required by the store.

In every SDK the durable store is the same request: `MemoryCreateRequest` with
`persistence_handle` (the handle of the `PersistenceStore`), `namespace` and
`default_scope`. The handle comes from `store.handle_id()` (`handleId()` in
TypeScript, `HandleId()` in C#, `HandleID()` in Go, `handleId()` in Java).
Pass the same handle in the `persistence_handle` member of the agent request
to save conversation messages in the same database.

In-memory is still the default. Merely setting a namespace does
not write to a database; a persistence store is required. Choose a namespace
that matches the knowledge owner, such as one agent or project. Add a tenant or
user boundary when your application requires that isolation.

## Agent-managed memory

Give an agent a `MemoryStore`'s prompt block (a compact list of available
memory keys) and its tools to recall or save entries. Long-term memory is then
agent-managed during ordinary runs: the agent can recall relevant entries and
save useful, reusable knowledge through `persist_memory`, without the user
calling `MemoryStore.store()` for every interaction.

The application chooses the memory owner, namespace, persistence backend, and
any applicable instructions or approval rules. This is an explicit memory-tool
write, not silent transcript archiving: dialogue remains in short-term session
history, while long-term entries are saved when the agent or application
chooses to persist them.

Whether the model saves a particular fact depends on its instructions and
response; tool availability does not guarantee that every useful fact will be
stored. See [Agent Memory Tools](./scoped-memory#agent-memory-tools).

- **`MemoryStore`** keeps entries by scope and key. By default it is
  process-local; with a persistence store and namespace it reloads and saves
  entries through the shared Rust persistence engine. Scope separates kinds of
  knowledge within an agent's memory; the namespace separates agents, projects,
  or tenants.
- **`AgentsMdMemory`** loads repository guidance from an `AGENTS.md` file.
  `append_pitfall` writes deduplicated lessons to that file; ordinary appended
  notes remain in memory for the lifetime of the store.

```mermaid
flowchart LR
    Agent["Agent"] --> Prompt["Load relevant instructions"]
    Prompt --> Repo["Repository instructions"]
    Prompt --> Memory["Scoped saved memories"]
    Agent --> Tools["Recall or save a memory"]
    Tools <--> Memory
    Agent <--> Context["Working context and documents"]
```

## Choosing the Right Store

Unlike [`ContextStore`](../context), which manages shared task state, rooted
artifact files, and relevance-ranked document search,
`MemoryStore` and `AgentsMdMemory` focus on cross-turn recall and repository
conventions:

| Need | Use | What it contains | Current persistence |
| --- | --- | --- | --- |
| Continue short-term dialogue | [Session history](./conversation-history) (`session_id` + persistence store) | User, assistant, and tool messages | SQLite `session_messages` table or configured `StorageConnector` when both are supplied |
| Share working context | [`ContextStore`](../context) | Blackboard values and indexed documents | In memory by default; optionally SQLite `app_records` / `context_entries` or the connector's equivalent collection |
| Recall long-term agent knowledge | `MemoryStore` | Searchable notes by scope and key | In memory by default; optionally SQLite `app_records` / `memory_entries` or the connector's equivalent collection |
| Load project rules and record pitfalls | `AgentsMdMemory` | Repository instructions and pitfalls | `AGENTS.md` on disk; ordinary appended notes are process-local |

Do not store raw credentials or secrets in `MemoryStore` or `AGENTS.md`, and
treat recalled memories as hints that should be verified against current task
inputs before mutating external systems.

## Learn more

- [Scoped memory](./scoped-memory) explains scopes, search, and agent recall tools.
- [Repository memory](./repository-memory) explains how `AGENTS.md` instructions and recorded pitfalls are handled.

## What is written to the database

With SQLite persistence configured, ISH saves run details and conversation
messages. It also saves `ContextStore` and `MemoryStore` entries when you pass
them the persistence store and a namespace. Those stores are in memory by
default.

With a `StorageConnector`, ISH sends the same
kinds of records to the database or record service you configure; ISH does not
create or select that database for you.

For copyable database-backed setup examples, see [Short-Term Dialogue](./conversation-history), [SQLite WAL](../persistence/sqlite-wal), and [Custom Storage Connectors](../persistence/enterprise-sql).
