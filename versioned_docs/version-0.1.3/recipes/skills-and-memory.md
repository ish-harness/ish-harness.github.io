---
title: Scoped Memory & Skills
description: "End-to-end recipe: store and search scoped long-term agent memories across sessions using MemoryStore across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 6: Scoped Memory & Skills

> **Step 6 of 10** — Now that your agent runs safely with approvals, persist organizational rules and learned facts across sessions. Previous: [Step 5: Human-in-the-Loop Approval Gate](./human-in-the-loop).

Unlike conversation dialogue (which resets per session), **`MemoryStore`** holds reusable facts organized by `scope` (`agent`, `project`, or custom scopes) and `key`. Attach a SQLite persistence path to retain memories across restarts, and combine it with `SkillCatalog` for progressive `SKILL.md` instructions.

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
from ish import MemoryStore


def main() -> None:
    mem = MemoryStore()
    try:
        mem.store("deployment_policy", "Review migrations before rollout", scope="agent")
        mem.store("primary_region", "eu-west-1", scope="project")
        mem.store("rollback_check", "Keep the previous image available", scope="agent")
        mem.store("service_owner", "platform-team", scope="project")

        policy = mem.get("deployment_policy", scope="agent")
        print("Policy:", policy)

        for entry in mem.search("rollout")["results"]:
            print(f"[{entry['scope']}] {entry['key']} = {entry['content']}")
    finally:
        mem.close()


main()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, MemoryStore } from "ish-harness";

const client = new IshClient();
const mem = new MemoryStore(client);

try {
  mem.store({ key: "deployment_policy", content: "Review migrations before rollout", scope: "agent" });
  mem.store({ key: "primary_region", content: "eu-west-1", scope: "project" });
  mem.store({ key: "rollback_check", content: "Keep the previous image available", scope: "agent" });
  mem.store({ key: "service_owner", content: "platform-team", scope: "project" });

  console.log("Policy:", mem.get({ key: "deployment_policy", scope: "agent" }));

  const { results } = mem.search({ query: "rollout" }) as { results: { scope: string; key: string; content: string }[] };
  for (const entry of results) {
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
use ish_harness::MemoryStore;

fn main() {
    let mem = MemoryStore::new();
    mem.store("agent", "deployment_policy", "Review migrations before rollout");
    mem.store("project", "primary_region", "eu-west-1");
    mem.store("agent", "rollback_check", "Keep the previous image available");
    mem.store("project", "service_owner", "platform-team");

    if let Some(policy) = mem.get("deployment_policy", Some("agent")) {
        println!("Policy: {policy}");
    }
    for entry in mem.search("rollout", None) {
        println!("[{}] {} = {}", entry.scope, entry.key, entry.content);
    }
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
	client, err := ish.Open("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	mem, err := ish.NewMemoryStore(client, ish.MemoryCreateRequest{}, nil)
	if err != nil {
		log.Fatal(err)
	}
	defer mem.Close()

	entries := []ish.MemoryStoreRequest{
		{Key: "deployment_policy", Content: "Review migrations before rollout", Scope: new("agent")},
		{Key: "primary_region", Content: "eu-west-1", Scope: new("project")},
		{Key: "rollback_check", Content: "Keep the previous image available", Scope: new("agent")},
		{Key: "service_owner", Content: "platform-team", Scope: new("project")},
	}
	for _, entry := range entries {
		if err := mem.Store(entry); err != nil {
			log.Fatal(err)
		}
	}

	if policy, err := mem.Get(ish.MemoryGetRequest{Key: "deployment_policy", Scope: new("agent")}); err == nil && policy != nil {
		fmt.Println("Policy:", *policy)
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
using System;
using Ish.Harness;

using var client = new IshClient();
using var mem = new MemoryStore(client, new MemoryCreateRequest(), null);

mem.Store(new MemoryStoreRequest { Key = "deployment_policy", Content = "Review migrations before rollout", Scope = "agent" });
mem.Store(new MemoryStoreRequest { Key = "primary_region", Content = "eu-west-1", Scope = "project" });
mem.Store(new MemoryStoreRequest { Key = "rollback_check", Content = "Keep the previous image available", Scope = "agent" });
mem.Store(new MemoryStoreRequest { Key = "service_owner", Content = "platform-team", Scope = "project" });

var policy = mem.Get(new MemoryGetRequest { Key = "deployment_policy", Scope = "agent" });
Console.WriteLine($"Policy: {policy}");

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

public class ScopedMemoryRecipe {
  static MemoryStoreRequest entry(String key, String content, String scope) {
    return MemoryStoreRequest.builder().key(key).content(content).scope(scope).build();
  }

  public static void main(String[] args) {
    try (var client = IshClient.load();
         var mem = new MemoryStore(client.ops())) {
      mem.store(entry("deployment_policy", "Review migrations before rollout", "agent"));
      mem.store(entry("primary_region", "eu-west-1", "project"));
      mem.store(entry("rollback_check", "Keep the previous image available", "agent"));
      mem.store(entry("service_owner", "platform-team", "project"));

      String policy = mem.get(
          MemoryGetRequest.builder().key("deployment_policy").scope("agent").build());
      System.out.println("Policy: " + policy);

      var search = mem.search(MemorySearchRequest.builder().query("rollout").build());
      for (var item : search.results()) {
        System.out.printf("[%s] %s = %s%n", item.scope(), item.key(), item.content());
      }
    }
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
