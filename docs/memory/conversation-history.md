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
assistant responses, and tool calls/results. You do not write a save loop for it.
Give the `Agent` a stable `session_id` and a `Persistence` object (its
`persistence` member), and every run loads that session's earlier messages and
saves the new ones. Without both settings, ISH does not provide durable
conversation history.

## Save to PostgreSQL

Set the `path` of `Persistence` to a `postgres://` (or `postgresql://`)
connection string, such as `postgres://user:password@host:5432/database`. No
storage connector is needed. Here the string comes from the `DATABASE_URL`
environment variable:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

{/* ish:no-run: needs a PostgreSQL server */}
```python
from os import environ
from ish import Agent, Persistence

store = Persistence(path=environ["DATABASE_URL"])
agent = Agent(name="assistant", model="openai:gpt-4o-mini", persistence=store, session_id="project-chat-7")

for prompt in ["My project is called Quartz.", "What is my project called?"]:
    print(agent.run(prompt).content)

saved = store.session_messages("project-chat-7")
print(len(saved), "messages saved")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

{/* ish:no-run: needs a PostgreSQL server */}
```typescript
import { Agent, Persistence } from "ish-harness";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("set DATABASE_URL");

const store = new Persistence({ path: url });
const agent = new Agent({ name: "assistant", model: "openai:gpt-4o-mini", persistence: store, session_id: "project-chat-7" });

for (const prompt of ["My project is called Quartz.", "What is my project called?"]) {
  console.log(agent.run(prompt).content);
}

const saved = store.sessionMessages("project-chat-7");
console.log(saved.length, "messages saved");
```

  </TabItem>
  <TabItem value="rust" label="Rust">

{/* ish:no-run: needs a PostgreSQL server */}
```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Persistence, PersistenceOptions};

fn main() -> Result<(), Error> {
    let url = std::env::var("DATABASE_URL").expect("set DATABASE_URL");
    let store = Persistence::new(PersistenceOptions::new().path(url))?;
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

{/* ish:no-run: needs a PostgreSQL server */}
```go
package main

import (
	"fmt"
	"os"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		panic("set DATABASE_URL")
	}
	store := must(ish.NewPersistence(ish.PersistenceOptions{Path: url}))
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

{/* ish:no-run: needs a PostgreSQL server */}
```csharp
using Ish.Harness;

var url = Environment.GetEnvironmentVariable("DATABASE_URL") ?? throw new InvalidOperationException("set DATABASE_URL");
var store = new Persistence(path: url);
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

{/* ish:no-run: needs a PostgreSQL server */}
```java
import io.github.ishharness.*;
import java.util.List;
import java.util.Objects;

public final class ProjectChat {
  public static void main(String[] args) throws Exception {
    var url = Objects.requireNonNull(System.getenv("DATABASE_URL"), "set DATABASE_URL");
    var store = new Persistence(new PersistenceOptions().withPath(url));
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

Run the program again with the same `session_id` and the agent still knows the
earlier turns, from this process or another one that uses the same database.
`session_messages` is only for reading what was saved; the agent does not need it.

## Save to a SQLite file

For a single host, give `path` a file name instead. Nothing else in the code
above changes:

| SDK | `Persistence` for a file |
| --- | --- |
| Python | `Persistence(path="./data/agent-state.sqlite3")` |
| TypeScript | `new Persistence({ path: "./data/agent-state.sqlite3" })` |
| Rust | `Persistence::new(PersistenceOptions::new().path("./data/agent-state.sqlite3"))?` |
| Go | `ish.NewPersistence(ish.PersistenceOptions{Path: "./data/agent-state.sqlite3"})` |
| C# | `new Persistence(path: "./data/agent-state.sqlite3")` |
| Java | `new Persistence(new PersistenceOptions().withPath("./data/agent-state.sqlite3"))` |

## What is loaded

Session messages load in the order they were saved. If the process ended before
the result of a tool call was saved, that call gets the result
"The call was cancelled before it finished …" each time the session is loaded,
and the stored messages stay as they are. After a
[compaction](../context/conversation-compaction), the next run goes on from the
last summary instead of loading every message; the store keeps them all.

| SDK | Session ID setting |
| --- | --- |
| Python | `Agent(session_id="project-chat-7", persistence=store, ...)` |
| TypeScript | `new Agent({ session_id: "project-chat-7", persistence: store, ... })` |
| Rust | `Agent::new().session_id("project-chat-7").persistence(&store)` |
| Go | `ish.Agent{SessionID: new("project-chat-7"), Persistence: store, ...}` |
| C# | `new Agent { SessionId = "project-chat-7", Persistence = store, ... }` |
| Java | `new Agent().withSessionId("project-chat-7").withPersistence(store)` |

## PostgreSQL details and limits

The same `Persistence` value keeps everything it holds in PostgreSQL: session
messages, snapshots, workflow steps, traces, spans, context and memory.

- **Tables.** `ish_meta` and `ish_records` are created on first use, so that
  first connection needs the right to create tables. Nothing is ever dropped.
  Do not point it at a database that already has a table of your own with one of
  these names.
- **Session API.** Sessions of the Session API (`start_session`, and the sessions
  served by `serve_acp` and `serve_http`) are kept in SQLite only. Starting or
  loading one with a PostgreSQL `Persistence` is refused with `invalid_argument`.
  Use a SQLite `Persistence` there, or leave `persistence` out. The `session_id`
  of an agent run shown on this page is not affected.
- **TLS.** `sslmode` in the connection string is `disable`, `prefer` (the
  default) or `require`; other values, such as `verify-full`, are refused. A TLS
  connection always verifies the server's certificate. With `prefer`, a server
  that offers no TLS is used without encryption, so use `require` across a
  network you do not trust. `sslrootcert` is not accepted: the certificate must
  be trusted by the TLS library of your build (the system's root certificates in
  the bundled libraries).
- **Timeouts.** Connecting fails after 10 seconds, or after `connect_timeout`
  from the connection string. A call to a server that stops answering fails after
  60 seconds and the next call connects again; a failed statement is not repeated.
  If the database sets no `statement_timeout`, ISH sets 30 seconds on its own
  connection.
- **One connection.** Each `Persistence` value uses one connection and runs its
  calls one at a time.
- **Settings.** `sqlite_synchronous`, `sqlite_busy_timeout_ms` and the `memory`
  write mode do not apply and are refused.
- **Secrets.** The password is never logged or repeated in an error, and the
  debug text of every SDK shows `path` as `<redacted>`. Percent-encode special
  characters of a password in the URL.

For SQLite write modes, see [SQLite WAL](../persistence/sqlite-wal). For any
other database, such as SQL Server or Redis, see
[Custom Storage Connectors](../persistence/enterprise-sql).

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

These stores can use the same SQLite file, PostgreSQL database or `StorageConnector`, while
keeping separate tables/collections and boundaries: session ID for dialogue,
namespace for context and memory, and scope/key within an agent memory namespace. See
the [Memory overview](../memory) for the comparison and data layout.
