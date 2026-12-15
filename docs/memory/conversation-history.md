---
id: conversation-history
title: Short-Term Dialogue
description: "Understand how ISH stores and resumes the dialogue for an agent session."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Short-Term Dialogue

Conversation history is the dialogue for one agent session: user messages,
assistant responses, and tool calls/results. Pass a stable `session_id` on each
run to have ISH load that session's previous messages and append the new turn.
To retain the dialogue after the process exits, also attach a persistence store
backed by a database. Without both settings, ISH does not provide durable
conversation history.

## Write dialogue to a SQLite database

This example stores the conversation in the `session_messages` table in
`./data/agent-state.sqlite3`. On the second run, the same `session_id` loads the
prior dialogue before sending the next request:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    ModelConfig,
    PersistenceCreateRequest,
    PersistenceSessionGetMessagesRequest,
    PersistenceStore,
    ProviderKind,
)

store = PersistenceStore.create(client, PersistenceCreateRequest(path="./data/agent-state.sqlite3"))

for prompt in ["My project is called Quartz.", "What is my project called?"]:
    answer = client.agent_run(
        AgentRunRequest(
            agent_name="assistant",
            model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
            persistence_handle=store.handle_id(),
            session_id="project-chat-7",
            user_prompt=prompt,
        ),
        AgentHandlers(),
    )
    print(answer.content)

saved = store.get_session_messages(PersistenceSessionGetMessagesRequest(session_id="project-chat-7"))
print(len(saved.messages or []), "messages saved")
store.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, PersistenceStore } from "ish-harness";

const client = IshClient.open({});
const store = PersistenceStore.create(client, { path: "./data/agent-state.sqlite3" });

for (const prompt of ["My project is called Quartz.", "What is my project called?"]) {
  const answer = client.agentRun(
    {
      agent_name: "assistant",
      model: { provider: "openai_chat", name: "gpt-4o-mini" },
      persistence_handle: store.handleId(),
      session_id: "project-chat-7",
      user_prompt: prompt,
    },
    {},
  );
  console.log(answer.content);
}

const saved = store.getSessionMessages({ session_id: "project-chat-7" });
console.log(saved.messages?.length ?? 0, "messages saved");
store.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, PersistenceCreateRequest};
use ish_harness::{PersistenceSessionGetMessagesRequest, PersistenceStore};

let store = PersistenceStore::create(
    &client,
    PersistenceCreateRequest {
        path: Some("./data/agent-state.sqlite3".into()),
        ..Default::default()
    },
)?;

for prompt in ["My project is called Quartz.", "What is my project called?"] {
    let answer = client.agent_run(
        AgentRunRequest {
            agent_name: Some("assistant".into()),
            model: Some(ModelConfig {
                provider: Some("openai_chat".into()),
                name: Some("gpt-4o-mini".into()),
                ..Default::default()
            }),
            persistence_handle: Some(store.handle_id()?.to_string()),
            session_id: Some("project-chat-7".into()),
            user_prompt: Some(prompt.into()),
            ..Default::default()
        },
        AgentHandlers::default(),
        None,
    )?;
    println!("{}", answer.content.unwrap_or_default());
}

let saved = store.get_session_messages(PersistenceSessionGetMessagesRequest {
    session_id: Some("project-chat-7".into()),
    ..Default::default()
})?;
println!("{} messages saved", saved.messages.map_or(0, |messages| messages.len()));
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
name, session := "assistant", "project-chat-7"
provider, model := ish.ProviderKindOpenaiChat, "gpt-4o-mini"
for _, prompt := range []string{"My project is called Quartz.", "What is my project called?"} {
	answer, err := client.AgentRun(ish.AgentRunRequest{
		AgentName:         &name,
		Model:             &ish.ModelConfig{Provider: &provider, Name: &model},
		PersistenceHandle: &handle,
		SessionId:         &session,
		UserPrompt:        &prompt,
	}, ish.AgentHandlers{}, nil)
	if err != nil {
		panic(err)
	}
	fmt.Println(*answer.Content)
}

saved, err := store.GetSessionMessages(ish.PersistenceSessionGetMessagesRequest{SessionId: &session})
if err != nil {
	panic(err)
}
fmt.Println(len(saved.Messages), "messages saved")
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./data/agent-state.sqlite3" });

foreach (var prompt in new[] { "My project is called Quartz.", "What is my project called?" })
{
    var answer = client.AgentRun(
        new AgentRunRequest
        {
            AgentName = "assistant",
            Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
            PersistenceHandle = store.HandleId(),
            SessionId = "project-chat-7",
            UserPrompt = prompt,
        },
        new AgentHandlers());
    Console.WriteLine(answer.Content);
}

var saved = store.GetSessionMessages(new PersistenceSessionGetMessagesRequest { SessionId = "project-chat-7" });
Console.WriteLine($"{saved.Messages?.Count} messages saved");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceSessionGetMessagesRequest;
import io.github.ishharness.PersistenceStore;
import java.util.List;

try (var store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./data/agent-state.sqlite3"))) {
  for (String prompt : List.of("My project is called Quartz.", "What is my project called?")) {
    var answer = client.agentRun(
        new AgentRunRequest()
            .withAgentName("assistant")
            .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
            .withPersistenceHandle(store.handleId())
            .withSessionId("project-chat-7")
            .withUserPrompt(prompt),
        new AgentHandlers(),
        null);
    System.out.println(answer.getContent());
  }

  var saved = store.getSessionMessages(new PersistenceSessionGetMessagesRequest().withSessionId("project-chat-7"));
  System.out.println(saved.getMessages().size() + " messages saved");
}
```

  </TabItem>
</Tabs>

The database path selects the SQLite file. Any SDK that opens a
`PersistenceStore` on the same path sees the same sessions. For PostgreSQL, SQL Server,
Redis, or another application-managed database, implement a `StorageConnector`;
the connector decides which database and tables or key space hold the records.

| SDK | Session ID setting |
| --- | --- |
| Python | `AgentRunRequest(session_id="project-chat-7", persistence_handle=store.handle_id(), ...)` |
| TypeScript | `session_id: "project-chat-7"` and `persistence_handle: store.handleId()` in the request object |
| Rust | `session_id: Some("project-chat-7".into())` and `persistence_handle: Some(..)` on `AgentRunRequest` |
| Go | `AgentRunRequest.SessionId` and `PersistenceHandle` (both `*string`) |
| C# | `AgentRunRequest.SessionId` and `PersistenceHandle` |
| Java | `new AgentRunRequest().withSessionId("project-chat-7").withPersistenceHandle(...)` |

For database setup and durable write modes, see [SQLite WAL](../persistence/sqlite-wal).
For a database you already operate, see [Custom Storage Connectors](../persistence/enterprise-sql).

## Three kinds of agent state

ISH uses short-term memory for the dialogue in one session and long-term
memory for reusable knowledge that can cross sessions:

- **Short-term dialogue** is the ordered user, assistant, and tool history for
  one `session_id`. It is stored in `session_messages` when persistence is
  configured, then loaded into later runs that use the same session ID.
- **Long-term agent memory** is reusable knowledge the agent can search or save
  through [`MemoryStore`](./scoped-memory). It is in memory by default and
  becomes durable when configured with a persistence store and namespace. In
  normal agent use, the agent can decide to save useful knowledge through its
  memory tool; ISH does not silently archive every dialogue turn as a memory.
- **Working context** is mutable task state shared with tools or collaborating
  agents. Use [`ContextStore`](../context) for named JSON values and documents.
  It is in memory by default; opt into database storage with a persistence
  store and namespace. Context is working state, not the dialogue transcript
  or the agent's long-term memory.

These stores can use the same SQLite database file or `StorageConnector`, while
keeping separate tables/collections and boundaries: session ID for dialogue,
namespace for context and memory, and scope/key within an agent memory namespace. See
the [Memory overview](../memory) for the comparison and data layout.
