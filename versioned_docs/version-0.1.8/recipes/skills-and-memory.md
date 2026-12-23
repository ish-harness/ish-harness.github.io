---
title: Scoped Memory & Skills
description: "End-to-end recipe: store and search scoped long-term agent memories across sessions using MemoryStore across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 6: Scoped Memory & Skills

> **Step 6 of 10** — Now that your agent runs safely with approvals, persist organizational rules and learned facts across sessions. Previous: [Step 5: Human-in-the-Loop Approval Gate](./human-in-the-loop).

Unlike conversation dialogue (which resets per session), **`MemoryStore`** holds reusable facts organized by `scope` (`agent`, `project`, or custom scopes) and `key`. Pass a `PersistenceStore` handle as `persistence_handle` in `MemoryCreateRequest` (for example a SQLite store) to retain memories across restarts, and combine it with `SkillCatalog` for progressive `SKILL.md` instructions.

```mermaid
flowchart LR
    App["App / Agent"] -->|"store(key, value, scope)"| Mem["MemoryStore (Rust)"]
    Mem -->|"search(query, scope?)"| Recall["Matching Entries"]
    Mem -->|"Optional SQLite WAL"| DB["memories.db"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    ClientOptions,
    IshClient,
    MemoryCreateRequest,
    MemoryGetRequest,
    MemorySearchRequest,
    MemoryStore,
    MemoryStoreRequest,
)


def main() -> None:
    client = IshClient.open(ClientOptions())
    try:
        mem = MemoryStore.create(client, MemoryCreateRequest())
        try:
            mem.store(MemoryStoreRequest(key="deployment_policy", content="Review migrations before rollout", scope="agent"))
            mem.store(MemoryStoreRequest(key="primary_region", content="eu-west-1", scope="project"))
            mem.store(MemoryStoreRequest(key="rollback_check", content="Keep the previous image available", scope="agent"))
            mem.store(MemoryStoreRequest(key="service_owner", content="platform-team", scope="project"))

            policy = mem.get(MemoryGetRequest(key="deployment_policy", scope="agent"))
            print("Policy:", policy.value)
            for entry in mem.search(MemorySearchRequest(query="rollout")).results or []:
                print(f"[{entry.scope}] {entry.key} = {entry.content}")
        finally:
            mem.close()
    finally:
        client.close()


main()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, MemoryStore } from "ish-harness";

const client = IshClient.open({});
const mem = MemoryStore.create(client, {});
try {
  mem.store({ key: "deployment_policy", content: "Review migrations before rollout", scope: "agent" });
  mem.store({ key: "primary_region", content: "eu-west-1", scope: "project" });
  mem.store({ key: "rollback_check", content: "Keep the previous image available", scope: "agent" });
  mem.store({ key: "service_owner", content: "platform-team", scope: "project" });

  console.log("Policy:", mem.get({ key: "deployment_policy", scope: "agent" }).value);
  for (const entry of mem.search({ query: "rollout" }).results ?? []) {
    console.log(`[${entry.scope}] ${entry.key} = ${entry.content}`);
  }
} finally {
  mem.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{ClientOptions, IshClient, MemoryCreateRequest, MemoryGetRequest};
use ish_harness::{MemorySearchRequest, MemoryStore, MemoryStoreRequest};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = IshClient::open(ClientOptions::default())?;
    let mem = MemoryStore::create(&client, MemoryCreateRequest::default())?;

    let store = |key: &str, content: &str, scope: &str| {
        mem.store(MemoryStoreRequest {
            key: Some(key.into()),
            content: Some(content.into()),
            scope: Some(scope.into()),
            ..Default::default()
        })
    };
    store("deployment_policy", "Review migrations before rollout", "agent")?;
    store("primary_region", "eu-west-1", "project")?;
    store("rollback_check", "Keep the previous image available", "agent")?;
    store("service_owner", "platform-team", "project")?;

    let policy = mem.get(MemoryGetRequest {
        key: Some("deployment_policy".into()),
        scope: Some("agent".into()),
        ..Default::default()
    })?;
    println!("Policy: {}", policy.value.unwrap_or_default());
    let found = mem.search(MemorySearchRequest {
        query: Some("rollout".into()),
        ..Default::default()
    })?;
    for entry in found.results.unwrap_or_default() {
        let field = |v: Option<String>| v.unwrap_or_default();
        println!("[{}] {} = {}", field(entry.scope), field(entry.key), field(entry.content));
    }

    mem.close()?;
    client.close()?;
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"
	"log"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	mem, err := ish.MemoryStore{}.Create(client, ish.MemoryCreateRequest{})
	if err != nil {
		log.Fatal(err)
	}
	defer mem.Close()

	entries := []ish.MemoryStoreRequest{
		{Key: new("deployment_policy"), Content: new("Review migrations before rollout"), Scope: new("agent")},
		{Key: new("primary_region"), Content: new("eu-west-1"), Scope: new("project")},
		{Key: new("rollback_check"), Content: new("Keep the previous image available"), Scope: new("agent")},
		{Key: new("service_owner"), Content: new("platform-team"), Scope: new("project")},
	}
	for _, entry := range entries {
		if err := mem.Store(entry); err != nil {
			log.Fatal(err)
		}
	}

	policy, err := mem.Get(ish.MemoryGetRequest{Key: new("deployment_policy"), Scope: new("agent")})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Policy:", *policy.Value)

	found, err := mem.Search(ish.MemorySearchRequest{Query: new("rollout")})
	if err != nil {
		log.Fatal(err)
	}
	for _, entry := range found.Results {
		fmt.Printf("[%s] %s = %s\n", *entry.Scope, *entry.Key, *entry.Content)
	}
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());
using var mem = MemoryStore.Create(client, new MemoryCreateRequest());

mem.Store(new MemoryStoreRequest { Key = "deployment_policy", Content = "Review migrations before rollout", Scope = "agent" });
mem.Store(new MemoryStoreRequest { Key = "primary_region", Content = "eu-west-1", Scope = "project" });
mem.Store(new MemoryStoreRequest { Key = "rollback_check", Content = "Keep the previous image available", Scope = "agent" });
mem.Store(new MemoryStoreRequest { Key = "service_owner", Content = "platform-team", Scope = "project" });

var policy = mem.Get(new MemoryGetRequest { Key = "deployment_policy", Scope = "agent" });
Console.WriteLine($"Policy: {policy.Value}");
foreach (var entry in mem.Search(new MemorySearchRequest { Query = "rollout" }).Results ?? [])
{
    Console.WriteLine($"[{entry.Scope}] {entry.Key} = {entry.Content}");
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.ClientOptions;
import io.github.ishharness.IshClient;
import io.github.ishharness.MemoryCreateRequest;
import io.github.ishharness.MemoryGetRequest;
import io.github.ishharness.MemorySearchRequest;
import io.github.ishharness.MemoryStore;
import io.github.ishharness.MemoryStoreRequest;

try (var client = IshClient.open(new ClientOptions());
     var mem = MemoryStore.create(client, new MemoryCreateRequest())) {
  mem.store(new MemoryStoreRequest().withKey("deployment_policy").withContent("Review migrations before rollout").withScope("agent"));
  mem.store(new MemoryStoreRequest().withKey("primary_region").withContent("eu-west-1").withScope("project"));
  mem.store(new MemoryStoreRequest().withKey("rollback_check").withContent("Keep the previous image available").withScope("agent"));
  mem.store(new MemoryStoreRequest().withKey("service_owner").withContent("platform-team").withScope("project"));

  var policy = mem.get(new MemoryGetRequest().withKey("deployment_policy").withScope("agent"));
  System.out.println("Policy: " + policy.getValue());
  for (var item : mem.search(new MemorySearchRequest().withQuery("rollout")).getResults()) {
    System.out.printf("[%s] %s = %s%n", item.getScope(), item.getKey(), item.getContent());
  }
}
```

</TabItem>
</Tabs>

---

## Related Docs

- [Scoped Memory](../memory/scoped-memory)
- [Memory Overview](../memory)
- [Skills in Agents](../skills/agent-integration)
- **Next step:** [Step 7: Multi-Agent Team with Blackboard →](./multi-agent-blackboard)
