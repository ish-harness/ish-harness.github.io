---
title: Scoped Memory & Skills
description: "End-to-end recipe: store and search scoped long-term agent memories across sessions using Memory across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 6: Scoped Memory & Skills

> **Step 6 of 10** — Now that your agent runs safely with approvals, persist organizational rules and learned facts across sessions. Previous: [Step 5: Human-in-the-Loop Approval Gate](./human-in-the-loop).

Unlike conversation dialogue (which resets per session), **`Memory`** holds reusable facts organized by `scope` (`agent`, `project`, or custom scopes) and `key`. Build it with a `Persistence` object as its `persistence` member (for example `Persistence(path="memories.db")`, a SQLite store) to retain memories across restarts, and combine it with `Skills` for progressive `SKILL.md` instructions.

```mermaid
flowchart LR
    App["App / Agent"] -->|"store(key, value, scope)"| Mem["Memory (Rust)"]
    Mem -->|"search(query, scope?)"| Recall["Matching Entries"]
    Mem -->|"Optional SQLite WAL"| DB["memories.db"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Memory


def main() -> None:
    memory = Memory()
    try:
        memory.store("deployment_policy", "Review migrations before rollout", scope="agent")
        memory.store("primary_region", "eu-west-1", scope="project")
        memory.store("rollback_check", "Keep the previous image available", scope="agent")
        memory.store("service_owner", "platform-team", scope="project")

        print("Policy:", memory.get("deployment_policy", scope="agent"))
        for entry in memory.search("rollout").results:
            print(f"[{entry.scope}] {entry.key} = {entry.content}")
    finally:
        memory.close()


main()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Memory } from "ish-harness";

const memory = new Memory();
try {
  memory.store("deployment_policy", "Review migrations before rollout", { scope: "agent" });
  memory.store("primary_region", "eu-west-1", { scope: "project" });
  memory.store("rollback_check", "Keep the previous image available", { scope: "agent" });
  memory.store("service_owner", "platform-team", { scope: "project" });

  console.log("Policy:", memory.get("deployment_policy", { scope: "agent" }));
  for (const entry of memory.search("rollout").results) {
    console.log(`[${entry.scope}] ${entry.key} = ${entry.content}`);
  }
} finally {
  memory.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{MemoryGetRequest, MemoryStoreRequest};
use ish_harness::{Memory, MemoryOptions};

fn main() -> Result<(), Error> {
    let memory = Memory::new(MemoryOptions::new())?;

    for (key, content, scope) in [
        ("deployment_policy", "Review migrations before rollout", "agent"),
        ("primary_region", "eu-west-1", "project"),
        ("rollback_check", "Keep the previous image available", "agent"),
        ("service_owner", "platform-team", "project"),
    ] {
        memory.store_with(key, content, MemoryStoreRequest::new().scope(scope))?;
    }

    let policy = memory.get_with("deployment_policy", MemoryGetRequest::new().scope("agent"))?;
    println!("Policy: {}", policy.unwrap_or_default());
    for entry in memory.search("rollout")?.results {
        println!("[{}] {} = {}", entry.scope, entry.key, entry.content);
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
	memory := must(ish.NewMemory(ish.MemoryOptions{}))
	defer memory.Close()

	for _, entry := range [][3]string{
		{"deployment_policy", "Review migrations before rollout", "agent"},
		{"primary_region", "eu-west-1", "project"},
		{"rollback_check", "Keep the previous image available", "agent"},
		{"service_owner", "platform-team", "project"},
	} {
		check(memory.StoreWith(entry[0], entry[1], types.MemoryStoreRequest{Scope: new(entry[2])}))
	}

	if policy := must(memory.GetWith("deployment_policy", types.MemoryGetRequest{Scope: new("agent")})); policy != nil {
		fmt.Println("Policy:", *policy)
	}
	for _, entry := range must(memory.Search("rollout")).Results {
		fmt.Printf("[%s] %s = %s\n", entry.Scope, entry.Key, entry.Content)
	}
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var memory = new Memory();

memory.Store("deployment_policy", "Review migrations before rollout", scope: "agent");
memory.Store("primary_region", "eu-west-1", scope: "project");
memory.Store("rollback_check", "Keep the previous image available", scope: "agent");
memory.Store("service_owner", "platform-team", scope: "project");

Console.WriteLine($"Policy: {memory.Get("deployment_policy", scope: "agent")}");
foreach (var entry in memory.Search("rollout").Results)
{
    Console.WriteLine($"[{entry.Scope}] {entry.Key} = {entry.Content}");
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

try (var memory = new Memory(new MemoryOptions())) {
  memory.store("deployment_policy", "Review migrations before rollout", new MemoryStoreRequest().withScope("agent"));
  memory.store("primary_region", "eu-west-1", new MemoryStoreRequest().withScope("project"));
  memory.store("rollback_check", "Keep the previous image available", new MemoryStoreRequest().withScope("agent"));
  memory.store("service_owner", "platform-team", new MemoryStoreRequest().withScope("project"));

  System.out.println("Policy: " + memory.get("deployment_policy", new MemoryGetRequest().withScope("agent")));
  for (var item : memory.search("rollout").getResults()) {
    System.out.printf("[%s] %s = %s%n", item.getScope(), item.getKey(), item.getContent());
  }
}
```

</TabItem>
</Tabs>

To give an agent the same memories, pass the object as its `memory` member and
the skill folder as `skill_paths` (or a `Skills` object as `skills`):
`Agent(model="openai:gpt-4o-mini", memory=memory, skill_paths=["./skills"])`.
Rust adds the memory tools and prompt block, and builds a skill catalog for the
run from the paths.

---

## Related Docs

- [Scoped Memory](../memory/scoped-memory)
- [Memory Overview](../memory)
- [Skills in Agents](../skills/agent-integration)
- **Next step:** [Step 7: Multi-Agent Team with Blackboard →](./multi-agent-blackboard)
