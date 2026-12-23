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
assistant responses, and tool calls/results. Give the `Agent` a stable
`session_id` to have ISH load that session's previous messages on each run and
append the new turn. To retain the dialogue after the process exits, also give
the agent a `Persistence` object backed by a database (its `persistence`
member). Without both settings, ISH does not provide durable
conversation history.

## Write dialogue to a SQLite database

This example stores the conversation in the `session_messages` table in
`./data/agent-state.sqlite3`. On the second run, the same `session_id` loads the
prior dialogue before sending the next request:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Persistence

store = Persistence(path="./data/agent-state.sqlite3")
agent = Agent(name="assistant", model="openai:gpt-4o-mini", persistence=store, session_id="project-chat-7")

for prompt in ["My project is called Quartz.", "What is my project called?"]:
    print(agent.run(prompt).content)

saved = store.session_messages("project-chat-7")
print(len(saved), "messages saved")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Persistence } from "ish-harness";

const store = new Persistence({ path: "./data/agent-state.sqlite3" });
const agent = new Agent({ name: "assistant", model: "openai:gpt-4o-mini", persistence: store, session_id: "project-chat-7" });

for (const prompt of ["My project is called Quartz.", "What is my project called?"]) {
  console.log(agent.run(prompt).content);
}

const saved = store.sessionMessages("project-chat-7");
console.log(saved.length, "messages saved");
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Persistence, PersistenceOptions};

fn main() -> Result<(), Error> {
    let store = Persistence::new(PersistenceOptions::new().path("./data/agent-state.sqlite3"))?;
    let agent = Agent::new()
        .name("assistant")
        .model("openai:gpt-4o-mini")
        .persistence(&store)
        .session_id("project-chat-7");

    for prompt in ["My project is called Quartz.", "What is my project called?"] {
        println!("{}", agent.run(prompt)?.content);
    }

    let saved = store.session_messages("project-chat-7")?;
    println!("{} messages saved", saved.len());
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
	store := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./data/agent-state.sqlite3"}))
	agent := ish.Agent{Name: new("assistant"), Model: "openai:gpt-4o-mini", Persistence: store, SessionID: new("project-chat-7")}

	for _, prompt := range []string{"My project is called Quartz.", "What is my project called?"} {
		fmt.Println(must(agent.Run(prompt)).Content)
	}

	saved := must(store.SessionMessages("project-chat-7"))
	fmt.Println(len(saved), "messages saved")
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var store = new Persistence(path: "./data/agent-state.sqlite3");
var agent = new Agent { Name = "assistant", Model = "openai:gpt-4o-mini", Persistence = store, SessionId = "project-chat-7" };

foreach (var prompt in new[] { "My project is called Quartz.", "What is my project called?" })
{
    Console.WriteLine(agent.Run(prompt).Content);
}

var saved = store.SessionMessages("project-chat-7");
Console.WriteLine($"{saved.Count} messages saved");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

public final class ProjectChat {
  public static void main(String[] args) throws Exception {
    var store = new Persistence(new PersistenceOptions().withPath("./data/agent-state.sqlite3"));
    var agent = new Agent()
        .withName("assistant")
        .withModel("openai:gpt-4o-mini")
        .withPersistence(store)
        .withSessionId("project-chat-7");

    for (String prompt : List.of("My project is called Quartz.", "What is my project called?")) {
      System.out.println(agent.run(prompt).getContent());
    }

    var saved = store.sessionMessages("project-chat-7");
    System.out.println(saved.size() + " messages saved");
  }
}
```

  </TabItem>
</Tabs>

The database path selects the SQLite file. Any SDK that builds a
`Persistence` on the same path sees the same sessions. `session_messages`
returns the saved messages of one session. If the process ended before the
result of a tool call was saved, that call gets the result
"The call was cancelled before it finished …" each time the session is loaded,
and the stored messages stay as they are. After a
[compaction](../context/conversation-compaction), the next run goes on from the
last summary instead of loading every message; the store keeps them all. For PostgreSQL, SQL Server,
Redis, or another application-managed database, implement a `StorageConnector`;
the connector decides which database and tables or key space hold the records.

| SDK | Session ID setting |
| --- | --- |
| Python | `Agent(session_id="project-chat-7", persistence=store, ...)` |
| TypeScript | `new Agent({ session_id: "project-chat-7", persistence: store, ... })` |
| Rust | `Agent::new().session_id("project-chat-7").persistence(&store)` |
| Go | `ish.Agent{SessionID: new("project-chat-7"), Persistence: store, ...}` |
| C# | `new Agent { SessionId = "project-chat-7", Persistence = store, ... }` |
| Java | `new Agent().withSessionId("project-chat-7").withPersistence(store)` |

For database setup and durable write modes, see [SQLite WAL](../persistence/sqlite-wal).
For a database you already operate, see [Custom Storage Connectors](../persistence/enterprise-sql).

## Three kinds of agent state

ISH uses short-term memory for the dialogue in one session and long-term
memory for reusable knowledge that can cross sessions:

- **Short-term dialogue** is the ordered user, assistant, and tool history for
  one `session_id`. It is stored in `session_messages` when persistence is
  configured, then loaded into later runs that use the same session ID.
- **Long-term agent memory** is reusable knowledge the agent can search or save
  through [`Memory`](./scoped-memory). It is in memory by default and
  becomes durable when configured with a `Persistence` object and namespace. In
  normal agent use, the agent can decide to save useful knowledge through its
  memory tool; ISH does not silently archive every dialogue turn as a memory.
- **Working context** is mutable task state shared with tools or collaborating
  agents. Use [`Context`](../context) for named JSON values and documents.
  It is in memory by default; opt into database storage with a `Persistence`
  object and namespace. Context is working state, not the dialogue transcript
  or the agent's long-term memory.

These stores can use the same SQLite database file or `StorageConnector`, while
keeping separate tables/collections and boundaries: session ID for dialogue,
namespace for context and memory, and scope/key within an agent memory namespace. See
the [Memory overview](../memory) for the comparison and data layout.
