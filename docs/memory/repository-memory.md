---
id: repository-memory
title: Repository Memory (AGENTS.md)
description: "Give coding agents durable project guidance using repository-level instructions."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Repository Memory (`AGENTS.md`)

Engineering and codebase agents need durable project conventions that travel
with the repository across developers, CI jobs, and separate agent runs.
Rather than inventing a proprietary rule format, ISH implements the open
[`https://agents.md`](https://agents.md) convention through `AgentsMdMemory` in
`ish_context` across all six SDKs.

| SDK | Repository memory type |
| --- | --- |
| Python, TypeScript, Rust | `AgentsMdMemory` |
| Go, C#, Java | An `AgentsMdMemory` from `AgentsMdCreateHandle` (`agentsMdCreateHandle` in Java) |

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio

from ish import Agent, AgentsMdMemory

repo_mem = AgentsMdMemory(path="AGENTS.md")

agent = Agent(
    name="developer",
    model="gpt-4o-mini",
    instructions=repo_mem.load(),
)


async def main() -> None:
    result = await agent.run_async("Review the diff for rule compliance.")
    print(result.content)


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, AgentsMdMemory, IshClient } from "ish-harness";

const client = new IshClient();
const repoMem = new AgentsMdMemory(client, { path: "AGENTS.md" });

const agent = new Agent();
const result = await agent.runAsync("Review the diff for rule compliance.", {
  name: "developer",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: repoMem.load(),
});
console.log(result.content);
agent.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::{Agent, AgentsMdMemory, OpenAIModel};

let repo_mem = AgentsMdMemory::new("AGENTS.md");

let agent = Agent::builder(Arc::new(model))
    .name("developer")
    .instructions(repo_mem.load())
    .build()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	repoMem, _, err := client.AgentsMdCreateHandle(ish.AgentsMdCreateRequest{Path: new("AGENTS.md")})
	if err != nil {
		panic(err)
	}
	defer repoMem.Close()

	rules, err := repoMem.Load(ish.AgentsMdLoadRequest{})
	if err != nil {
		panic(err)
	}

	result, err := client.Run(context.Background(), ish.AgentRequest{Request: ish.AgentRunRequest{
		AgentName:    new("developer"),
		Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new(rules.Content),
		UserPrompt:   new("Review the diff for rule compliance."),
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
using var repoMem = client.AgentsMdCreateHandle(new AgentsMdCreateRequest { Path = "AGENTS.md" });

var result = client.Run(new AgentRunRequest
{
    AgentName = "developer",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = repoMem.Load(new AgentsMdLoadRequest()).Content,
    UserPrompt = "Review the diff for rule compliance.",
});
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentsMdCreateRequest;
import io.github.ishharness.IshClient;

try (var client = IshClient.load();
     var repoMem = client.ops().agentsMdCreateHandle(
         AgentsMdCreateRequest.builder().path("AGENTS.md").build());
     var request = new IshClient.AgentRequest(
             "gpt-4o-mini",
             repoMem.load().content(),
             "Review the diff for rule compliance.")
             .agentName("developer")
             .provider("openai_chat")) {
  var result = client.run(request);
  System.out.println(result.path("content").asText());
}
```

  </TabItem>
</Tabs>

Internally, `AgentsMdMemory` pairs a target file path (`"AGENTS.md"` by
default) with an in-memory `MemoryStore` for transient session notes and a
synchronized `pitfalls` cache for persistent, deduplicated lessons written
back to disk.

```mermaid
flowchart LR
    Start["Start repository task"] --> Load["Read AGENTS.md and session notes"]
    Load --> Instructions["Use instructions for this run"]
    Instructions --> Work["Agent works on the task"]
    Work --> Note{"New recurring lesson?"}
    Note -->|No| Done["Finish"]
    Note -->|Yes| Save["Record a repo pitfall"]
    Save --> Next["Available to a later run"]
```

---

## Session notes

| Operation | Where It Writes | Deduplication & Structure | Survives Restart |
| :--- | :--- | :--- | :--- |
| **`append(text)`** | Internal `MemoryStore` (`scope="agents_md"`, `key="notes"`) | Newline-delimited append; surfaced under `## Notes` by `load()` | No (session only) |
| **`append_pitfall(pitfall, context)`** | In-memory `pitfalls` list + `AGENTS.md` on disk | Exact duplicate check against in-memory tuples and file lines; splices `- <pitfall> (<context>)` inside `## Pitfalls & Lessons Learned` | Yes (Markdown on disk) |

When updating the file on disk, `insert_markdown_section_item` scans for an
existing `## Pitfalls & Lessons Learned` heading and inserts the new bullet at
the end of that section immediately before the next `#`-prefixed heading—or
creates the section at the end of the file if none exists—preserving existing
sections and downstream document order.

---

## When to Use `AGENTS.md`

- **Codebase & Engineering Agents**: Enforce repository architecture patterns,
  module boundaries, and build/test commands in version control.
- **Team-Shared Invariants**: Keep coding standards, disallowed APIs, and
  review checklists in a single file read by human contributors and agent SDKs
  alike.
- **Continuous Pitfall Capture**: Record post-mortem fixes and operational
  gotchas programmatically via `append_pitfall` / `appendPitfall` /
  `AppendPitfall` so future runs avoid repeating the same mistake.

`AgentsMdMemory` reads the configured file path (defaulting to `"AGENTS.md"` in
the current working directory). Pass an explicit path when loading from another
location, and avoid committing secrets or environment-specific credentials into
versioned Markdown.

---

## Loading `AGENTS.md` into an Agent

Pass the loaded text into the agent's instructions or system prompt:

- Python, TypeScript, and Rust: `load()` returns the text.
- Go, C#, and Java: `Load(...)` / `load()` returns a response; read its
  `Content` (`content()` in Java).

---

## Record notes, pitfalls

`append` records session-only text under `## Notes`, while `append_pitfall` /
`appendPitfall` / `AppendPitfall` writes deduplicated `- <pitfall> (<context>)`
entries under `## Pitfalls & Lessons Learned` in the target `AGENTS.md` file
on disk. These snippets continue the example above (`repo_mem` / `repoMem`).

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
repo_mem.append(content="Keep validation rules in the shared runtime.")
repo_mem.append_pitfall(
    pitfall="Do not use bare except blocks in API endpoint handlers.",
    context="api",
)
print(repo_mem.load())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
repoMem.append("Keep validation rules in the shared runtime.");
repoMem.appendPitfall(
  "Do not use bare catch blocks in API endpoint handlers.",
  "api",
);
console.log(repoMem.load());
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
repo_mem.append("Keep validation rules in the shared runtime.");
repo_mem.append_pitfall("Do not block the async executor.", "runtime");
println!("{}", repo_mem.load());
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
_, _ = repoMem.Append(ish.AgentsMdAppendRequest{Content: new("Keep validation rules in the shared runtime.")})
_, _ = repoMem.AppendPitfall(ish.AgentsMdAppendPitfallRequest{
	Pitfall: new("Always check returned errors before using values."),
	Context: new("runtime"),
})
loaded, _ := repoMem.Load(ish.AgentsMdLoadRequest{})
fmt.Println(loaded.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
repoMem.Append(new AgentsMdAppendRequest { Content = "Keep validation rules in the shared runtime." });
repoMem.AppendPitfall(new AgentsMdAppendPitfallRequest
{
    Pitfall = "Do not block async continuations synchronously.",
    Context = "runtime",
});
Console.WriteLine(repoMem.Load(new AgentsMdLoadRequest()).Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
repoMem.append(AgentsMdAppendRequest.builder()
    .content("Keep validation rules in the shared runtime.").build());
repoMem.appendPitfall(AgentsMdAppendPitfallRequest.builder()
    .pitfall("Close native handles in try-with-resources.").context("runtime").build());
System.out.println(repoMem.load().content());
```

  </TabItem>
</Tabs>
