---
title: Persistence
description: "Choose which ISH run records and workflow state to preserve after a process exits."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Persistence

Persistence keeps traces and supported run state after the SDK process exits.
The default storage is SQLite, backed by one Rust engine and available through
each language SDK. Use a `StorageConnector` when your application needs to
store the same records in a database or service it already operates.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig, PersistenceCreateRequest, PersistenceFlushRequest, PersistenceStore

store = PersistenceStore.create(client, PersistenceCreateRequest(path="./traces.db", mode="DiskSync"))
response = client.agent_run(
    AgentRunRequest(
        agent_name="audited_assistant",
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        persistence_handle=store.handle_id(),
        user_prompt="Summarize today's deployment checklist.",
    ),
    AgentHandlers(),
)
store.flush(PersistenceFlushRequest())
print(response.content)
store.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { PersistenceStore } from "ish-harness";

const store = PersistenceStore.create(
  client,
  { path: "./traces.db", mode: "DiskSync" },
);
const response = client.agentRun(
  {
    agent_name: "audited_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    persistence_handle: store.handleId(),
    user_prompt: "Summarize today's deployment checklist.",
  },
  { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} },
);
store.flush({});
console.log(response.content);
store.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, PersistenceCreateRequest, PersistenceFlushRequest, PersistenceStore};

let store = PersistenceStore::create(&client, PersistenceCreateRequest {
    path: Some("./traces.db".into()),
    mode: Some("DiskSync".into()),
    ..Default::default()
})?;
let response = client.agent_run(
    AgentRunRequest {
        agent_name: Some("audited_assistant".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        persistence_handle: Some(store.handle_id()?.to_string()),
        user_prompt: Some("Summarize today's deployment checklist.".into()),
        ..Default::default()
    },
    AgentHandlers::default(),
    None,
)?;
store.flush(PersistenceFlushRequest::default())?;
println!("{}", response.content);
store.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.CreatePersistenceStore(client, ish.PersistenceCreateRequest{
	Path: new("./traces.db"),
	Mode: new(ish.PersistenceCreateRequestModeDiskSync),
})
if err != nil {
	panic(err)
}
defer store.Close()

handle, err := store.HandleID()
if err != nil {
	panic(err)
}
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:         new("audited_assistant"),
	Model:             &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	PersistenceHandle: &handle,
	UserPrompt:        new("Summarize today's deployment checklist."),
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
if _, err := store.Flush(ish.PersistenceFlushRequest{}); err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var store = PersistenceStore.Create(client, new PersistenceCreateRequest
{
    Path = "./traces.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
});
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "audited_assistant",
    Model = new ModelConfig { Provider = ModelConfigProvider.OpenaiChat, Name = "gpt-4o-mini" },
    PersistenceHandle = store.HandleId(),
    UserPrompt = "Summarize today's deployment checklist.",
}, new AgentHandlers());
store.Flush(new PersistenceFlushRequest());
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.PersistenceFlushRequest;
import io.github.ishharness.PersistenceStore;

try (var store = PersistenceStore.create(client, new PersistenceCreateRequest()
    .withPath("./traces.db")
    .withMode(PersistenceCreateRequestMode.DISK_SYNC))) {
  var response = client.agentRun(new AgentRunRequest()
      .withAgentName("audited_assistant")
      .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withPersistenceHandle(store.handleId())
      .withUserPrompt("Summarize today's deployment checklist."), new AgentHandlers(), null);
  store.flush(new PersistenceFlushRequest());
  System.out.println(response.content());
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
    Store --> Connector["Optional StorageConnector"]
    Store --> Traces["Traces and session history"]
    Store --> Workflows["Workflow steps and checkpoints"]
    Control["Optional Control Plane"] -. "reads stored telemetry" .-> SQLite
```

## SQLite

SQLite is useful for local development and single-host deployments because it
does not require a separate database service. The Control Plane tools use the
configured SQLite WAL database for trace data by default. If you run the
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

Session messages are stored when the run supplies a `session_id` along with a persistence store; a later run with the same session ID can load that history. Without those settings, ISH does not provide durable conversation history.

`ContextStore` and `MemoryStore` are separate stores and remain in memory by
default. To keep either after the process exits, create it with the same
persistence store and a stable namespace. Context stores working values and
documents; memory stores searchable facts organized by scope and key. A
namespace keeps one user's, project's, or tenant's data separate from another's.
`AgentsMdMemory` continues to use repository files for
instructions and recorded pitfalls.

| Data | Request settings | Storage boundary |
| --- | --- | --- |
| Dialogue history (short-term conversation) | `persistence_handle` plus `session_id` on each `AgentRunRequest` | Keyed by session ID |
| Working context (short-term task state) | `persistence_handle` plus `namespace` on `ContextCreateRequest` | Keyed by namespace |
| Long-term memory | `persistence_handle` plus `namespace` on `MemoryCreateRequest` | Keyed by namespace and scope |

The same persistence handle can back all three; they use distinct record collections and keys. Use a stable, application-controlled namespace and avoid putting secrets into searchable memory.

For a database-file example for each store, see [Short-Term Dialogue](../memory/conversation-history), [Context](../context), and [Memory](../memory). For the SQLite path and durability modes, see [SQLite WAL](./sqlite-wal); for application-managed databases, see [Custom Storage Connectors](./enterprise-sql).

## Use another storage backend

The built-in backend is SQLite (`PersistenceStore` in every SDK). To use PostgreSQL, SQL Server, Redis, or another
application-managed backend, implement a
[custom storage connector](./enterprise-sql).

## Related pages

- [SQLite WAL](./sqlite-wal) — durability, buffering, and SQLite settings.
- [State snapshots](./state-snapshots) — pause for approval, resume safely, and inspect saved agent progress after an interruption.
- [Custom Storage Connectors](./enterprise-sql) — the five-operation connector contract, atomic revisions, and database adapter patterns.
- [Durable workflows](../workflows/durable-replay) — workflow claim leases and `side_effect_intents` crash reconciliation.
