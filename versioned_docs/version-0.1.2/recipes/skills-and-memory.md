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
from ish import MemoryStore, ScopedMemoryEntry


def main() -> None:
    mem = MemoryStore(
        initial_entries=[
            ScopedMemoryEntry(
                key="deployment_policy",
                value="Review migrations before rollout",
                scope="agent",
            ),
            ScopedMemoryEntry(
                key="primary_region",
                value="eu-west-1",
                scope="project",
            ),
        ]
    )

    mem.store("rollback_check", "Keep the previous image available", scope="agent")
    mem.store("service_owner", "platform-team", scope="project")

    policy = mem.get("deployment_policy", scope="agent")
    print("Policy:", policy)

    for entry in mem.search("rollout"):
        print(f"[{entry.scope}] {entry.key} = {entry.value}")


main()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, MemoryStore } from "ish-harness";

const client = new IshClient();
const mem = new MemoryStore(client);

try {
  mem.store("deployment_policy", "Review migrations before rollout", "agent");
  mem.store("primary_region", "eu-west-1", "project");
  mem.store("rollback_check", "Keep the previous image available", "agent");
  mem.store("service_owner", "platform-team", "project");

  console.log("Policy:", mem.get("deployment_policy", "agent"));

  const { entries } = mem.search("rollout");
  for (const entry of entries) {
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

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	mem, err := ish.NewMemoryStore(client, "")
	if err != nil {
		log.Fatal(err)
	}
	defer mem.Close()

	_ = mem.Store("deployment_policy", "Review migrations before rollout", "agent")
	_ = mem.Store("primary_region", "eu-west-1", "project")
	_ = mem.Store("rollback_check", "Keep the previous image available", "agent")
	_ = mem.Store("service_owner", "platform-team", "project")

	if policy, err := mem.Get("deployment_policy", "agent"); err == nil && policy != nil {
		fmt.Println("Policy:", *policy)
	}
	if res, err := mem.Search("rollout", ""); err == nil {
		for _, entry := range res.Entries {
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
using var mem = new MemoryStore(client);

mem.Store("deployment_policy", "Review migrations before rollout", "agent");
mem.Store("primary_region", "eu-west-1", "project");
mem.Store("rollback_check", "Keep the previous image available", "agent");
mem.Store("service_owner", "platform-team", "project");

var policy = mem.Get("deployment_policy", "agent");
Console.WriteLine($"Policy: {policy}");

var search = mem.Search("rollout");
foreach (var entry in search.Entries)
{
    Console.WriteLine($"[{entry.Scope}] {entry.Key} = {entry.Content}");
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.MemoryStore;
import java.nio.file.Path;

public class ScopedMemoryRecipe {
  public static void main(String[] args) {
    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
         var mem = new MemoryStore(client)) {
      mem.store("deployment_policy", "Review migrations before rollout", "agent");
      mem.store("primary_region", "eu-west-1", "project");
      mem.store("rollback_check", "Keep the previous image available", "agent");
      mem.store("service_owner", "platform-team", "project");

      String policy = mem.get("deployment_policy", "agent");
      System.out.println("Policy: " + policy);

      var search = mem.search("rollout");
      for (var entry : search.entries()) {
        System.out.printf("[%s] %s = %s%n", entry.scope(), entry.key(), entry.content());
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
