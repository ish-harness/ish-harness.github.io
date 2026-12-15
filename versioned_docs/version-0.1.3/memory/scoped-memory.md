---
id: scoped-memory
title: Scoped Memory Store (MemoryStore)
description: "Store reusable agent knowledge across conversations with explicit memory scopes."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Scoped Memory Store (`MemoryStore`)

`MemoryStore` holds reusable knowledge for an agent across conversations. The
agent can search existing entries and, when useful, save new facts through its
memory tools.

It is in memory by default. Supply a persistence store and namespace to reload
and save entries through the shared Rust persistence engine. Use the namespace
to isolate an agent, project, or tenant; use scopes to organize categories
inside that namespace. User-specific preferences are an optional use case, not
the default memory model.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import MemoryStore

mem = MemoryStore()

# Store memories by key and scope
mem.store("deployment_policy", "Review migrations before rollout", scope="agent")
mem.store("primary_region", "eu-west-1", scope="project")
mem.store("rollback_check", "Verify the previous image remains available", scope="agent")
mem.store("service_owner", "platform-team", scope="project")

# Retrieve by key and scope
policy = mem.get("deployment_policy", scope="agent")
print(policy)

# Substring search across scopes
for entry in mem.search("rollout")["results"]:
    print(f"[{entry['scope']}] {entry['key']} = {entry['content']}")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, MemoryStore } from "ish-harness";

const client = new IshClient();
const mem = new MemoryStore(client);

mem.store({ key: "deployment_policy", content: "Review migrations before rollout", scope: "agent" });
mem.store({ key: "primary_region", content: "eu-west-1", scope: "project" });
mem.store({ key: "rollback_check", content: "Keep the previous image available", scope: "agent" });
mem.store({ key: "service_owner", content: "platform-team", scope: "project" });

const policy = mem.get({ key: "deployment_policy", scope: "agent" });
console.log(policy);
const { results } = mem.search({ query: "rollout" }) as {
  results: { scope: string; key: string; content: string }[];
};
for (const entry of results) {
  console.log(`[${entry.scope}] ${entry.key} = ${entry.content}`);
}

mem.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::MemoryStore;

let mem = MemoryStore::new();
mem.store("agent", "deployment_policy", "Review migrations before rollout");
mem.store("project", "primary_region", "eu-west-1");
mem.store("agent", "rollback_check", "Keep the previous image available");
mem.store("project", "service_owner", "platform-team");

if let Some(policy) = mem.get("deployment_policy", Some("agent")) {
    println!("deployment_policy = {policy}");
}
for entry in mem.search("rollout", None) {
    println!("[{}] {} = {}", entry.scope, entry.key, entry.content);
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

	mem, err := ish.NewMemoryStore(client, ish.MemoryCreateRequest{}, nil)
	if err != nil {
		panic(err)
	}
	defer mem.Close()

	store := func(key, content, scope string) {
		if err := mem.Store(ish.MemoryStoreRequest{Key: key, Content: content, Scope: new(scope)}); err != nil {
			panic(err)
		}
	}
	store("deployment_policy", "Review migrations before rollout", "agent")
	store("primary_region", "eu-west-1", "project")
	store("rollback_check", "Keep the previous image available", "agent")
	store("service_owner", "platform-team", "project")

	if policy, err := mem.Get(ish.MemoryGetRequest{Key: "deployment_policy", Scope: new("agent")}); err == nil && policy != nil {
		fmt.Println(*policy)
	}
	if res, err := mem.Search(ish.MemorySearchRequest{Query: "rollout"}); err == nil {
		for _, entry := range res.Results {
			fmt.Printf("[%s] %s = %s\n", entry.Scope, entry.Key, entry.Content)
		}
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var mem = new MemoryStore(client, new MemoryCreateRequest(), null);

mem.Store(new MemoryStoreRequest { Key = "deployment_policy", Content = "Review migrations before rollout", Scope = "agent" });
mem.Store(new MemoryStoreRequest { Key = "primary_region", Content = "eu-west-1", Scope = "project" });
mem.Store(new MemoryStoreRequest { Key = "rollback_check", Content = "Keep the previous image available", Scope = "agent" });
mem.Store(new MemoryStoreRequest { Key = "service_owner", Content = "platform-team", Scope = "project" });

var policy = mem.Get(new MemoryGetRequest { Key = "deployment_policy", Scope = "agent" });
Console.WriteLine(policy);
var search = mem.Search(new MemorySearchRequest { Query = "rollout" });
foreach (var entry in search.Results)
{
    Console.WriteLine($"[{entry.Scope}] {entry.Key} = {entry.Content}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.MemoryGetRequest;
import io.github.ishharness.MemorySearchRequest;
import io.github.ishharness.MemoryStore;
import io.github.ishharness.MemoryStoreRequest;

try (var client = IshClient.load();
     var mem = new MemoryStore(client.ops())) {
  mem.store(MemoryStoreRequest.builder()
      .key("deployment_policy").content("Review migrations before rollout").scope("agent").build());
  mem.store(MemoryStoreRequest.builder().key("primary_region").content("eu-west-1").scope("project").build());
  mem.store(MemoryStoreRequest.builder()
      .key("rollback_check").content("Keep the previous image available").scope("agent").build());
  mem.store(MemoryStoreRequest.builder().key("service_owner").content("platform-team").scope("project").build());

  String policy = mem.get(MemoryGetRequest.builder().key("deployment_policy").scope("agent").build());
  System.out.println(policy);
  var search = mem.search(MemorySearchRequest.builder().query("rollout").build());
  for (var entry : search.results()) {
    System.out.printf("[%s] %s = %s%n", entry.scope(), entry.key(), entry.content());
  }
}
```

  </TabItem>
</Tabs>

The constructor stays in-memory unless persistence is explicitly supplied.
Durable stores use the same SQLite WAL or `StorageConnector` backend as agent
traces. Recreate a store with the same namespace after restart to recover its
entries. Context entries and memories are stored separately even when they
share one persistence handle.

```mermaid
flowchart LR
    App["Application"] --> Save["Save memory with scope and key"]
    Save --> Store["Shared MemoryStore"]
    Agent["Agent"] --> Query["Recall or search within a scope"]
    Query --> Store
    Store --> Result["Matching memory entries"]
    Result --> Agent
```

---

## Find saved entries

`search(query, scope?)` performs case-insensitive substring matching against
each entry's key and content. A scope argument limits results to that exact
scope; results follow insertion order. Short queries work, but search does not
rank by meaning or infer related terms. Store concise notes with useful keys,
then search with words likely to appear in the note. For passage retrieval over
a larger value stored in context, use the `ContextStore` document operations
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

The argument order differs by SDK:

| SDK | Store call |
| --- | --- |
| Rust | `MemoryStore::store(scope, key, content)` (scope first) |
| Python | `store(key, content, scope=...)` |
| TypeScript | `store({ key, content, scope })` |
| Go, C#, Java | A `MemoryStoreRequest` with `Key`, `Content`, and `Scope` fields (builder methods in Java) |

An unscoped `get(key)` returns the value from the most recently written scope
for that key. Use `get(key, scope=...)` when the exact scope matters; scoped
lookups never fall through to another scope.

---

## Agent Memory Tools

When used with an agent, `MemoryStore` avoids injecting full entry payloads
into every prompt. Instead, `get_system_prompt_block()` emits only a compact
index header:

```text
[Available Memories (N items): `key1`, `key2`. Use `recall_memory` to fetch details.]
```

Two Rust-backed tools let the agent manage reusable knowledge during a run:

- **`recall_memory(query, scope?)`** (`read_only = true`, `parallel_safe = true`):
  Runs `recall_formatted(query, scope)` and returns `[SCOPE] key: content`
  lines joined by newlines.
- **`persist_memory(key, content, scope?)`** (`mutates = true`,
  `parallel_safe = false`): Writes into `MemoryStore` under `scope` (or
  `default_scope`, `"agent"`) and updates the trigram index immediately.

This makes long-term memory agent-managed in normal use: the model can recall
relevant notes and proactively save stable findings without a person manually
writing each entry. Saving still happens through an explicit tool call. The
runtime does not silently turn every message into a memory, and durable storage
still requires a persistence store and namespace. The model may decide not to
save a particular fact, so provide clear instructions or approval rules when
your application requires predictable memory updates.

Rust (`Agent::builder(model).memory(mem)`) attaches both tools and the prompt
key-list block automatically. In the other SDKs, add the prompt block to the
instructions and pass the memory tools on the run:

| SDK | Prompt block | Tools |
| --- | --- | --- |
| Python | `mem.get_system_prompt_block()` | `Agent(tools=mem.agent_tools())` |
| TypeScript | `mem.getSystemPromptBlock()` | `tools: mem.agentTools()` |
| Go | `mem.GetSystemPromptBlock()` | Decode `mem.AgentTools()` into `[]ish.AgentRunRequestToolsItem` |
| C# | `mem.GetSystemPromptBlock()` | `AgentTool.FromDescriptors(mem.AgentTools())` |
| Java | `mem.getSystemPromptBlock()` | Register each `mem.agentTools()` descriptor with `request.operationTool(...)` |

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio

from ish import Agent, MemoryStore


async def main() -> None:
    mem = MemoryStore()
    mem.store("deployment_policy", "Review migrations before rollout", scope="agent")

    agent = Agent(
        name="assistant",
        model="gpt-4o-mini",
        instructions=(
            "Use saved deployment guidance. Save stable new rollout rules when useful.\n\n"
            + mem.get_system_prompt_block()
        ),
        tools=mem.agent_tools(),
    )
    try:
        result = await agent.run_async("What should be checked before deployment?")
        print(result.content)
    finally:
        agent.close()
        mem.close()


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, MemoryStore } from "ish-harness";

const client = new IshClient();
const mem = new MemoryStore(client);
mem.store({ key: "deployment_policy", content: "Review migrations before rollout", scope: "agent" });

const agent = new Agent();
const result = await agent.runAsync("What should be checked before deployment?", {
  name: "assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: `Use saved deployment guidance. Save stable new rollout rules when useful.\n\n${mem.getSystemPromptBlock()}`,
  tools: mem.agentTools(),
});
console.log(result.content);
agent.close();
mem.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::{env, error::Error, sync::Arc};
use ish_harness::{Agent, MemoryStore, OpenAIModel};

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.2,
    );
    let mem = MemoryStore::new();
    mem.store("agent", "deployment_policy", "Review migrations before rollout");

    let agent = Agent::builder(Arc::new(model))
        .name("assistant")
        .instructions("Use saved deployment guidance. Save stable new rollout rules when useful.")
        .memory(mem)
        .build()?;
    let result = agent.run("What should be checked before deployment?").await?;
    println!("{}", result.content);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	mem, err := ish.NewMemoryStore(client, ish.MemoryCreateRequest{DefaultScope: new("agent")}, nil)
	if err != nil {
		panic(err)
	}
	defer mem.Close()
	if err := mem.Store(ish.MemoryStoreRequest{Key: "deployment_policy", Content: "Review migrations before rollout", Scope: new("agent")}); err != nil {
		panic(err)
	}

	promptBlock, err := mem.GetSystemPromptBlock()
	if err != nil {
		panic(err)
	}

	// Rust-operation tool descriptors: decode them into request tools.
	memTools, err := mem.AgentTools()
	if err != nil {
		panic(err)
	}
	raw, _ := json.Marshal(memTools)
	var tools []ish.AgentRunRequestToolsItem
	if err := json.Unmarshal(raw, &tools); err != nil {
		panic(err)
	}

	result, err := client.Run(context.Background(), ish.AgentRequest{Request: ish.AgentRunRequest{
		AgentName:    new("assistant"),
		Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new("Use saved deployment guidance. Save stable new rollout rules when useful.\n\n" + promptBlock),
		Tools:        tools,
		UserPrompt:   new("What should be checked before deployment?"),
	}})
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var mem = new MemoryStore(client, new MemoryCreateRequest(), null);
mem.Store(new MemoryStoreRequest { Key = "deployment_policy", Content = "Review migrations before rollout", Scope = "agent" });

var result = client.Run(new AgentRunRequest
{
    AgentName = "assistant",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = $"Use saved deployment guidance. Save stable new rollout rules when useful.\n\n{mem.GetSystemPromptBlock()}",
    Tools = AgentTool.FromDescriptors(mem.AgentTools()),
    UserPrompt = "What should be checked before deployment?",
});
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.IshJson;
import io.github.ishharness.MemoryStore;
import io.github.ishharness.MemoryStoreRequest;

try (var client = IshClient.load();
     var mem = new MemoryStore(client.ops())) {
  mem.store(MemoryStoreRequest.builder()
      .key("deployment_policy").content("Review migrations before rollout").scope("agent").build());
  var request = new IshClient.AgentRequest(
          "gpt-4o-mini",
          "Use saved deployment guidance. Save stable new rollout rules when useful.\n\n" + mem.getSystemPromptBlock(),
          "What should be checked before deployment?")
          .agentName("assistant")
          .provider("openai_chat");
  for (var tool : mem.agentTools()) {
    request.operationTool(IshJson.parse(IshJson.text(tool)));
  }
  var result = client.run(request);
  System.out.println(result.path("content").asText());
}
```

  </TabItem>
</Tabs>
