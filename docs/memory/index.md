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
  conversations through [`Memory`](./scoped-memory).
- **Working context** ([`Context`](../context)) holds mutable values and
  documents shared during a task.

Context and long-term memory are in-memory by default; to keep them after the
process exits, pass a `Persistence` object and a namespace.
[AgentsMd](./repository-memory) reads repository instructions from
`AGENTS.md` and can write recorded pitfalls to that file.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Memory

mem = Memory()
mem.store("deployment_review", "Check migrations before rollout", scope="agent")
print(mem.get("deployment_review", scope="agent"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Memory } from "ish-harness";

const mem = new Memory();
mem.store("deployment_review", "Check migrations before rollout", { scope: "agent" });
console.log(mem.get("deployment_review", { scope: "agent" }));
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{MemoryGetRequest, MemoryStoreRequest};
use ish_harness::{Memory, MemoryOptions};

fn main() -> Result<(), Error> {
    let mem = Memory::new(MemoryOptions::new())?;
    mem.store_with("deployment_review", "Check migrations before rollout", MemoryStoreRequest::new().scope("agent"))?;
    println!("{:?}", mem.get_with("deployment_review", MemoryGetRequest::new().scope("agent"))?);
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
	mem := must(ish.NewMemory(ish.MemoryOptions{}))
	check(mem.StoreWith("deployment_review", "Check migrations before rollout", types.MemoryStoreRequest{Scope: new("agent")}))
	fmt.Println(must(mem.GetWith("deployment_review", types.MemoryGetRequest{Scope: new("agent")})))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var mem = new Memory();
mem.Store("deployment_review", "Check migrations before rollout", scope: "agent");
Console.WriteLine(mem.Get("deployment_review", scope: "agent"));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class MemoryBasics {
  public static void main(String[] args) throws Exception {
    var mem = new Memory(new MemoryOptions());
    mem.store("deployment_review", "Check migrations before rollout", new MemoryStoreRequest().withScope("agent"));
    System.out.println(mem.get("deployment_review", new MemoryGetRequest().withScope("agent")));
  }
}
```

  </TabItem>
</Tabs>

## Opt into durable memory

To store memory in a SQLite database, build a `Persistence` object with a
database file path and pass it as the `persistence` member of `Memory`. For
example, this writes memory to `./data/agent-state.sqlite3`; the file and its
parent directory are created by the SQLite persistence layer as needed:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Memory, Persistence

store = Persistence(path="./data/agent-state.sqlite3")
memory = Memory(persistence=store, namespace="deployment-reviewer", default_scope="agent")
memory.store("deployment_review", "Check migrations before rollout")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Memory, Persistence } from "ish-harness";

const store = new Persistence({ path: "./data/agent-state.sqlite3" });
const memory = new Memory({ persistence: store, namespace: "deployment-reviewer", default_scope: "agent" });
memory.store("deployment_review", "Check migrations before rollout");
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Memory, MemoryOptions, Persistence, PersistenceOptions};

fn main() -> Result<(), Error> {
    let store = Persistence::new(PersistenceOptions::new().path("./data/agent-state.sqlite3"))?;
    let memory = Memory::new(MemoryOptions::new().persistence(&store).namespace("deployment-reviewer").default_scope("agent"))?;
    memory.store("deployment_review", "Check migrations before rollout")?;
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"github.com/ish-harness/ish-harness/sdks/go/ish"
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
	store := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./data/agent-state.sqlite3"}))
	memory := must(ish.NewMemory(ish.MemoryOptions{Persistence: store, Namespace: new("deployment-reviewer"), DefaultScope: new("agent")}))
	check(memory.Store("deployment_review", "Check migrations before rollout"))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var store = new Persistence(path: "./data/agent-state.sqlite3");
var memory = new Memory(persistence: store, @namespace: "deployment-reviewer", defaultScope: "agent");
memory.Store("deployment_review", "Check migrations before rollout");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

public final class DurableMemory {
  public static void main(String[] args) throws Exception {
    var store = new Persistence(new PersistenceOptions().withPath("./data/agent-state.sqlite3"));
    var memory = new Memory(new MemoryOptions().withPersistence(store).withNamespace("deployment-reviewer").withDefaultScope("agent"));
    memory.store("deployment_review", "Check migrations before rollout");
  }
}
```

  </TabItem>
</Tabs>

On a later process start, open the same database file and recreate the
`Memory` with the same namespace to load the saved entries. The SQLite table is
`app_records`; memory records use collection `memory_entries` and are keyed by
namespace, scope, and entry key. A `StorageConnector` writes the same logical
collection and keys to the database table or key space implemented by your
connector.

Use a namespace to isolate an agent, project, or tenant; use `scope`
to classify entries within that agent's memory. User IDs may be part of a
namespace when the application needs per-user isolation, but user-scoped memory
is not required by the store.

In every SDK the durable store is built from the same three members:
`persistence` (the `Persistence` object), `namespace` and `default_scope`
(fields `Persistence`, `Namespace`, `DefaultScope` of `MemoryOptions` in Go,
`.persistence()`, `.namespace()`, `.default_scope()` of `MemoryOptions` in Rust,
`withPersistence`, `withNamespace`, `withDefaultScope` of `MemoryOptions` in
Java, and the named arguments `persistence`, `@namespace`, `defaultScope` in
C#). The constructor creates the memory and raises the Rust error if it cannot.
Pass the same `Persistence`
object as the agent's `persistence` member to save conversation messages in the
same database.

In-memory is still the default. Merely setting a namespace does
not write to a database; a `Persistence` object is required. Choose a namespace
that matches the knowledge owner, such as one agent or project. Add a tenant or
user boundary when your application requires that isolation.

## Agent-managed memory

Pass a `Memory` as the agent's `memory` member and Rust gives the agent the
memory prompt block (a compact list of available memory keys) and its tools to
recall or save entries. Long-term memory is then agent-managed during ordinary
runs: the agent can recall relevant entries and save useful, reusable knowledge
through `persist_memory`, without the user calling `Memory.store()` for every
interaction.

The application chooses the memory owner, namespace, persistence backend, and
any applicable instructions or approval rules. This is an explicit memory-tool
write, not silent transcript archiving: dialogue remains in short-term session
history, while long-term entries are saved when the agent or application
chooses to persist them.

Whether the model saves a particular fact depends on its instructions and
response; tool availability does not guarantee that every useful fact will be
stored. See [Agent Memory Tools](./scoped-memory#agent-memory-tools).

- **`Memory`** keeps entries by scope and key. By default it is
  process-local; with a `Persistence` object and namespace it reloads and saves
  entries through the shared Rust persistence engine. Scope separates kinds of
  knowledge within an agent's memory; the namespace separates agents, projects,
  or tenants.
- **`AgentsMd`** loads repository guidance from an `AGENTS.md` file.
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

Unlike [`Context`](../context), which manages shared task state, rooted
artifact files, and relevance-ranked document search,
`Memory` and `AgentsMd` focus on cross-turn recall and repository
conventions:

| Need | Use | What it contains | Current persistence |
| --- | --- | --- | --- |
| Continue short-term dialogue | [Session history](./conversation-history) (`session_id` + `Persistence` on the `Agent`) | User, assistant, and tool messages | SQLite `session_messages` table or configured `StorageConnector` when both are supplied |
| Share working context | [`Context`](../context) | Blackboard values and indexed documents | In memory by default; optionally SQLite `app_records` / `context_entries` or the connector's equivalent collection |
| Recall long-term agent knowledge | `Memory` | Searchable notes by scope and key | In memory by default; optionally SQLite `app_records` / `memory_entries` or the connector's equivalent collection |
| Load project rules and record pitfalls | `AgentsMd` | Repository instructions and pitfalls | `AGENTS.md` on disk; ordinary appended notes are process-local |

Do not store raw credentials or secrets in `Memory` or `AGENTS.md`, and
treat recalled memories as hints that should be verified against current task
inputs before mutating external systems.

## Learn more

- [Scoped memory](./scoped-memory) explains scopes, search, and agent recall tools.
- [Repository memory](./repository-memory) explains how `AGENTS.md` instructions and recorded pitfalls are handled.

## What is written to the database

With SQLite persistence configured, ISH saves run details and conversation
messages. It also saves `Context` and `Memory` entries when you pass
them the `Persistence` object and a namespace. Those stores are in memory by
default.

With a `StorageConnector`, ISH sends the same
kinds of records to the database or record service you configure; ISH does not
create or select that database for you.

For copyable database-backed setup examples, see [Short-Term Dialogue](./conversation-history), [SQLite WAL](../persistence/sqlite-wal), and [Custom Storage Connectors](../persistence/enterprise-sql).
