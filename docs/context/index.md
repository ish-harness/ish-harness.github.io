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
- **Working context (`Context`):** Shared state for an agent, its tools, and subagents.
- **Long-term memory (`Memory`):** Reusable knowledge recalled and saved across sessions.

Both `Context` and `Memory` are in-memory by default. Pass a `Persistence` object and a namespace to persist JSON entries to SQLite, PostgreSQL, or a configured `StorageConnector`.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Context

context = Context()
rev = context.set("case_status", "under_review", author="coordinator").revision
entry = context.get("case_status")
print(entry.value if entry else None, "rev:", rev)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Context } from "ish-harness";

const context = new Context();
const { revision } = context.set("case_status", "under_review", { author: "coordinator" });
const entry = context.get("case_status");
console.log(entry?.value, "rev:", revision);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ContextSetRequest;
use ish_harness::{Context, ContextOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let context = Context::new(ContextOptions::new())?;
    let stored = context.set_with("case_status", json!("under_review"), ContextSetRequest::new().author("coordinator"))?;
    let entry = context.get("case_status")?;
    println!("{:?} rev: {:?}", entry.map(|e| e.value), stored.revision);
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

func main() {
	context := must(ish.NewContext(ish.ContextOptions{}))
	set := must(context.SetWith("case_status", "under_review", types.ContextSetRequest{Author: new("coordinator")}))
	entry := must(context.Get("case_status"))
	fmt.Println(entry.Value, "rev:", set.Revision)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var context = new Context();
var set = context.Set("case_status", "under_review", author: "coordinator");
var entry = context.Get("case_status");
Console.WriteLine($"{entry?.Value} rev: {set.Revision}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class ContextBasics {
  public static void main(String[] args) throws Exception {
    var context = new Context(new ContextOptions());
    var set = context.set("case_status", "under_review", new ContextSetRequest().withAuthor("coordinator"));
    var entry = context.get("case_status");
    System.out.println(entry.getValue() + " rev: " + set.getRevision());
  }
}
```

  </TabItem>
</Tabs>

## Persist working context when needed

`Context` remains in memory unless you supply a `Persistence` object and a
stable namespace. Durable mode stores JSON entries through Rust's shared
persistence engine. With SQLite, those entries are stored in the `app_records`
table under the `context_entries` collection in the database file opened by
`Persistence`. With a `StorageConnector`, they are written to the
connector's configured database or record service under the same logical
collection.

`storage_dir` is still only the rooted file area; it does not select the state
database. Context values must be JSON; a value that is not JSON-serializable is
rejected with Rust's `invalid_argument` error. So is a line range, pattern, JSON path, section, content or size
that the context store or a document index cannot take, such as a grep result over its byte limit, a value over the
key's ceiling or a full store. A value of the wrong type is refused with `invalid_type`, and a path that leaves the
storage folder with `permission_denied`.

For example, this persists context values in `./agent-state.sqlite3`. Reopen
that same file and use the same namespace after a restart to restore them:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Context, Persistence

state = Persistence(path="./agent-state.sqlite3")
context = Context(persistence=state, namespace="tenant-42")
context.set("case_status", {"state": "under_review"})
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Context, Persistence } from "ish-harness";

const state = new Persistence({ path: "./agent-state.sqlite3" });
const context = new Context({ persistence: state, namespace: "tenant-42" });
context.set("case_status", { state: "under_review" });
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Context, ContextOptions, Persistence, PersistenceOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let state = Persistence::new(PersistenceOptions::new().path("./agent-state.sqlite3"))?;
    let context = Context::new(ContextOptions::new().persistence(&state).namespace("tenant-42"))?;
    context.set("case_status", json!({ "state": "under_review" }))?;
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

func main() {
	state := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./agent-state.sqlite3"}))
	context := must(ish.NewContext(ish.ContextOptions{Persistence: state, Namespace: new("tenant-42")}))
	must(context.Set("case_status", map[string]any{"state": "under_review"}))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var state = new Persistence(path: "./agent-state.sqlite3");
var context = new Context(persistence: state, @namespace: "tenant-42");
context.Set("case_status", new { state = "under_review" });
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.Map;

public final class DurableContext {
  public static void main(String[] args) throws Exception {
    var state = new Persistence(new PersistenceOptions().withPath("./agent-state.sqlite3"));
    var context = new Context(new ContextOptions().withPersistence(state).withNamespace("tenant-42"));
    context.set("case_status", Map.of("state", "under_review"));
  }
}
```

  </TabItem>
</Tabs>

A `Context` built with no members does not create a database or persist values.
Supplying `storage_dir` alone also does not persist its key/value state; it only
configures the rooted file area. The three `Context` members involved are:

| Member | Effect |
| --- | --- |
| `persistence` | The `Persistence` object that receives the entries |
| `namespace` | The application-level isolation boundary for the entries |
| `storage_dir` | The rooted file area used by `write_file` and `read_file`; it does not persist values |

In Go the members are the fields `Persistence`, `Namespace`, and `StorageDir` of
`ContextOptions`; in C# the named arguments `persistence`, `@namespace`, and
`storageDir`; in Java they are set with `withPersistence`, `withNamespace`, and
`withStorageDir` of `ContextOptions`; in Rust with the `persistence`,
`namespace`, and `storage_dir` setters of `ContextOptions`. The constructor
creates the context and raises the Rust error if it cannot.

The namespace is an application-level isolation boundary. Recreate the
`Context` with the same persistence backend and namespace to load its entries
after a restart. Use distinct namespaces for unrelated users or tenants.

For SQLite, the `Persistence` database path is the file receiving this
data; `Context` entries are stored in `app_records` under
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
    Agent <-->|"read or update shared values"| Context["Context"]
    Agent <-->|"store or resolve large results"| Files["Blob and object storage"]
```

The model receives a compact reference when a result is stored outside the
conversation. Before a tool uses that reference, the runtime resolves it to the
stored value and applies the configured policy. The reference is not a security
boundary by itself: permissions and data policies decide what may be accessed.

Two kinds of information appear throughout this guide:

- **Conversation context** is the messages and instructions sent to the model.
- **Working context** is data held by a `Context` or saved tool results.
  It is not automatically copied in full into each model request.

By default, passing a `Context` to an `Agent` (its `context` member) adds a
short index of available keys to the prompt. The agent can use Blackboard tools
to search or read relevant content. If a specific small value must always be
visible to the model, project that key into the prompt explicitly.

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
  [Memory](../memory) (`Memory` and `AgentsMd`).

## Where each kind of context belongs

| Need | Channel | What it carries | Lifetime by default |
| --- | --- | --- | --- |
| Continue short-term dialogue | Session history | User, assistant, and tool messages | Saved when an `Agent` has a `persistence` object and a `session_id`; otherwise current agent/run state |
| Share facts and documents | `Context` (Blackboard) | Named JSON values and searchable documents | In memory by default; optionally durable in a `Persistence` store under a namespace |
| Exchange updates between workers | `Scratchpad` | Small values with conflict-resolving updates | In memory; synchronize or persist explicitly |
| Notify an agent or queue work | `EventBus` / `Mailbox` | Events and targeted messages | EventBus is process-local; a `Mailbox` with a `path` survives restart |
| Recall scoped facts | `Memory` | Searchable notes by scope | In memory by default; optionally durable in a `Persistence` store under a namespace |
| Load repository guidance | `AgentsMd` | `AGENTS.md` instructions and recorded pitfalls | Repository file on disk |
| Delegate a task | Subagent call | Task prompt, selected context, and child report | Parent run; use persistence for durable work |
| Keep a large result out of prompts | Stored result reference | Short reference to content held separately | Depends on the configured storage |

## Data sharing across agents

A parent and child can exchange information in several ways:

- Give both the same `Context` when they should read or update the same named
  working values.
- Delegate with a task prompt when the child should return a focused report.
- Pass a context reference when the payload is large.
- Use EventBus messages to notify an agent that context changed or work is
  ready; use a durable `Mailbox` when queued messages must survive a restart.

Messages can carry context, but they do not become shared state automatically.
An event announces or delivers a message, while Blackboard holds shared mutable
state that agents can query and update.

## Continue exploring context and memory

1. [Shared working context and document search](./blackboard) — share values, search documents, and reject updates based on an older value.
2. [Worker updates and file storage](./scratchpad-and-storage) — exchange small updates and store larger artifacts.
3. [Tool result management](./tool-output-management) — keep large tool results outside the conversation and retrieve them when needed.
4. [Conversation compaction](./conversation-compaction) — summarize older turns while retaining the original history for review.

For scoped recall and repository rules, see [Memory](../memory). A `Persistence` store can hold session history, `Context` entries, and `Memory` entries; session IDs and namespaces define separate data boundaries.
