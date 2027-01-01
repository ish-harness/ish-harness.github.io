---
id: scoped-memory
title: Scoped Memory Store (Memory)
description: "Store reusable agent knowledge across conversations with explicit memory scopes."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Scoped Memory Store (`Memory`)

`Memory` holds reusable knowledge for an agent across conversations. The
agent can search existing entries and, when useful, save new facts through its
memory tools.

It is in memory by default. Supply a `Persistence` object and namespace to reload
and save entries through the shared Rust persistence engine. Use the namespace
to isolate an agent, project, or tenant; use scopes to organize categories
inside that namespace. User-specific preferences are an optional use case, not
the default memory model.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Memory

mem = Memory()

# Store memories by key and scope
mem.store("deployment_policy", "Review migrations before rollout", scope="agent")
mem.store("primary_region", "eu-west-1", scope="project")
mem.store("rollback_check", "Verify the previous image remains available", scope="agent")
mem.store("service_owner", "platform-team", scope="project")

# Retrieve by key and scope
print(mem.get("deployment_policy", scope="agent"))

# Substring search across scopes
for entry in mem.search("rollout").results:
    print(f"[{entry.scope}] {entry.key} = {entry.content}")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Memory } from "ish-harness";

const mem = new Memory();

mem.store("deployment_policy", "Review migrations before rollout", { scope: "agent" });
mem.store("primary_region", "eu-west-1", { scope: "project" });
mem.store("rollback_check", "Verify the previous image remains available", { scope: "agent" });
mem.store("service_owner", "platform-team", { scope: "project" });

console.log(mem.get("deployment_policy", { scope: "agent" }));
for (const entry of mem.search("rollout").results) {
  console.log(`[${entry.scope}] ${entry.key} = ${entry.content}`);
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{MemoryGetRequest, MemoryStoreRequest};
use ish_harness::{Memory, MemoryOptions};

fn main() -> Result<(), Error> {
    let mem = Memory::new(MemoryOptions::new())?;
    let store = |key: &str, content: &str, scope: &str| mem.store_with(key, content, MemoryStoreRequest::new().scope(scope));
    store("deployment_policy", "Review migrations before rollout", "agent")?;
    store("primary_region", "eu-west-1", "project")?;
    store("rollback_check", "Verify the previous image remains available", "agent")?;
    store("service_owner", "platform-team", "project")?;

    println!("{:?}", mem.get_with("deployment_policy", MemoryGetRequest::new().scope("agent"))?);
    for entry in mem.search("rollout")?.results {
        println!("[{:?}] {:?} = {:?}", entry.scope, entry.key, entry.content);
    }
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
	store := func(key, content, scope string) {
		check(mem.StoreWith(key, content, types.MemoryStoreRequest{Scope: new(scope)}))
	}
	store("deployment_policy", "Review migrations before rollout", "agent")
	store("primary_region", "eu-west-1", "project")
	store("rollback_check", "Verify the previous image remains available", "agent")
	store("service_owner", "platform-team", "project")

	fmt.Println(must(mem.GetWith("deployment_policy", types.MemoryGetRequest{Scope: new("agent")})))
	for _, entry := range must(mem.Search("rollout")).Results {
		fmt.Printf("[%v] %v = %v\n", entry.Scope, entry.Key, entry.Content)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var mem = new Memory();

mem.Store("deployment_policy", "Review migrations before rollout", scope: "agent");
mem.Store("primary_region", "eu-west-1", scope: "project");
mem.Store("rollback_check", "Verify the previous image remains available", scope: "agent");
mem.Store("service_owner", "platform-team", scope: "project");

Console.WriteLine(mem.Get("deployment_policy", scope: "agent"));
foreach (var entry in mem.Search("rollout").Results)
{
    Console.WriteLine($"[{entry.Scope}] {entry.Key} = {entry.Content}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class ScopedMemory {
  public static void main(String[] args) throws Exception {
    var mem = new Memory(new MemoryOptions());
    mem.store("deployment_policy", "Review migrations before rollout", new MemoryStoreRequest().withScope("agent"));
    mem.store("primary_region", "eu-west-1", new MemoryStoreRequest().withScope("project"));
    mem.store("rollback_check", "Verify the previous image remains available", new MemoryStoreRequest().withScope("agent"));
    mem.store("service_owner", "platform-team", new MemoryStoreRequest().withScope("project"));

    System.out.println(mem.get("deployment_policy", new MemoryGetRequest().withScope("agent")));
    for (var entry : mem.search("rollout").getResults()) {
      System.out.printf("[%s] %s = %s%n", entry.getScope(), entry.getKey(), entry.getContent());
    }
  }
}
```

  </TabItem>
</Tabs>

A `Memory` built with no members stays in memory unless persistence is
explicitly supplied (the `persistence` and `namespace` members).
Durable stores use the same SQLite WAL or `StorageConnector` backend as agent
traces. Recreate a store with the same namespace after restart to recover its
entries. Context entries and memories are stored separately even when they
share one `Persistence` object.

```mermaid
flowchart LR
    App["Application"] --> Save["Save memory with scope and key"]
    Save --> Store["Shared Memory"]
    Agent["Agent"] --> Query["Recall or search within a scope"]
    Query --> Store
    Store --> Result["Matching memory entries"]
    Result --> Agent
```

---

## Find saved entries

`search` (a positional `query` and an optional `scope`) performs
case-insensitive substring matching against each entry's key and content. A
`scope` limits results to that exact
scope; results follow insertion order. Short queries work, but search does not
rank by meaning or infer related terms. Store concise notes with useful keys,
then search with words likely to appear in the note. For passage retrieval over
a larger value stored in context, use the `Context` document operations
described in the [Blackboard guide](../context/blackboard).

---

## Keep memories separate by scope

`scope` is a free-form category matched by exact equality, defaulting to
`"agent"` when omitted. It separates categories of knowledge, not access or
retention: persistence is controlled by the configured backend and
authorization remains the application's responsibility. Two entries may share
the same `key` under different scopes without overwriting one another. A
lookup without a scope returns the most recently stored entry for that key.

| Scope | Common use |
| :--- | :--- |
| **`agent`** | Agent-owned operating rules, learned tool notes, and reusable heuristics. This is the default scope. |
| **`project`** | Decisions, environment facts, and conventions shared by agents working on one project. |
| **`domain`** | Knowledge reused by agents with the same specialist role. |
| **`global`** | Shared rules or constants when broad access is intentional. |
| **`user`** | Individual preferences when an application explicitly needs user-specific memory. |

### Isolate Memory Namespaces

Use a distinct `namespace` for each agent or project that must have isolated
long-term memory. `scope` is an exact-match category inside one namespace; it
is not an authorization boundary. Enforce tenant access in the application and
use distinct namespaces when separate tenants must not see one another's
memory.

---

## Memory APIs Across SDKs

Every SDK has the same `Memory` methods. Required members are positional
parameters (`store(key, content)`, `get(key)`, `search(query)`), and optional
members such as `scope` are named arguments. Only the casing and the
[host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences)
(async model, error wrappers, cleanup syntax) differ:

| SDK | Create | Store call |
| --- | --- | --- |
| Python | `Memory()` | `mem.store(key, content, scope=...)` |
| TypeScript | `new Memory()` | `mem.store(key, content, { scope })` |
| Rust | `Memory::new(MemoryOptions::new())?` | `mem.store_with(key, content, MemoryStoreRequest::new().scope(..))?` |
| Go | `ish.NewMemory(ish.MemoryOptions{})` | `mem.StoreWith(key, content, types.MemoryStoreRequest{Scope: new(scope)})` |
| C# | `new Memory()` | `mem.Store(key, content, scope: ...)` |
| Java | `new Memory(new MemoryOptions())` | `mem.store(key, content, new MemoryStoreRequest().withScope(..))` |

`close()` releases a `Memory` when you are done. `get` returns the stored
content directly, or nothing (`None`, `null`, `nil`) when no entry matches.
`recall_text(query)` returns the same `[SCOPE] key: content` lines the agent's
recall tool produces, and `prompt_text()` returns the prompt block described
below.

An unscoped `get` (without `scope`) returns the value from the most recently
written scope for that key. Pass `scope` when the exact scope matters; scoped
lookups never fall through to another scope.

---

## Agent Memory Tools

When used with an agent, `Memory` avoids injecting full entry payloads
into every prompt. Instead, its prompt block (`prompt_text()`) emits only a
compact index header:

```text
[Available Memories (N items): `key1`, `key2`. Use `recall_memory` to fetch details.]
```

Two Rust-backed tools let the agent manage reusable knowledge during a run:

- **`recall_memory(query, scope?)`** (`read_only = true`, `parallel_safe = true`):
  Runs `recall_text` and returns `[SCOPE] key: content` lines joined by
  newlines.
- **`persist_memory(key, content, scope?)`** (`mutates = true`,
  `parallel_safe = false`): Writes into the `Memory` under `scope` (or
  `default_scope`, `"agent"`).

This makes long-term memory agent-managed in normal use: the model can recall
relevant notes and proactively save stable findings without a person manually
writing each entry. Saving still happens through an explicit tool call. The
runtime does not silently turn every message into a memory, and durable storage
still requires a `Persistence` object and namespace. The model may decide not to
save a particular fact, so provide clear instructions or approval rules when
your application requires predictable memory updates.

In every SDK, pass the `Memory` as the agent's `memory` member (`Memory` in Go
and C#, `withMemory` in Java, `.memory(&mem)` in Rust). Rust then adds the
prompt block to the agent's instructions and gives the agent both tools; it
runs the tool operations itself, so no host function is needed. The agent
does not close the `Memory`; you do, when you are done with it.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Memory

mem = Memory()
mem.store("deployment_policy", "Review migrations before rollout", scope="agent")

agent = Agent(
    name="assistant",
    model="openai:gpt-4o-mini",
    instructions="Use saved deployment guidance. Save stable new rollout rules when useful.",
    memory=mem,
)
print(agent.run("What should be checked before deployment?").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Memory } from "ish-harness";

const mem = new Memory();
mem.store("deployment_policy", "Review migrations before rollout", { scope: "agent" });

const agent = new Agent({
  name: "assistant",
  model: "openai:gpt-4o-mini",
  instructions: "Use saved deployment guidance. Save stable new rollout rules when useful.",
  memory: mem,
});
console.log(agent.run("What should be checked before deployment?").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::MemoryStoreRequest;
use ish_harness::{Agent, Memory, MemoryOptions};

fn main() -> Result<(), Error> {
    let mem = Memory::new(MemoryOptions::new())?;
    mem.store_with("deployment_policy", "Review migrations before rollout", MemoryStoreRequest::new().scope("agent"))?;

    let agent = Agent::new()
        .name("assistant")
        .model("openai:gpt-4o-mini")
        .instructions("Use saved deployment guidance. Save stable new rollout rules when useful.")
        .memory(&mem);
    println!("{}", agent.run("What should be checked before deployment?")?.content);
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
	check(mem.StoreWith("deployment_policy", "Review migrations before rollout", types.MemoryStoreRequest{Scope: new("agent")}))

	agent := ish.Agent{
		Name:         new("assistant"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Use saved deployment guidance. Save stable new rollout rules when useful."),
		Memory:       mem,
	}
	fmt.Println(must(agent.Run("What should be checked before deployment?")).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var mem = new Memory();
mem.Store("deployment_policy", "Review migrations before rollout", scope: "agent");

var agent = new Agent
{
    Name = "assistant",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use saved deployment guidance. Save stable new rollout rules when useful.",
    Memory = mem,
};
Console.WriteLine(agent.Run("What should be checked before deployment?").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class MemoryAgent {
  public static void main(String[] args) throws Exception {
    var mem = new Memory(new MemoryOptions());
    mem.store("deployment_policy", "Review migrations before rollout", new MemoryStoreRequest().withScope("agent"));

    var agent = new Agent()
        .withName("assistant")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("Use saved deployment guidance. Save stable new rollout rules when useful.")
        .withMemory(mem);
    System.out.println(agent.run("What should be checked before deployment?").getContent());
  }
}
```

  </TabItem>
</Tabs>
