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
[`https://agents.md`](https://agents.md) convention through `AgentsMdMemory`,
a generated class that every SDK has. Create it with
`AgentsMdMemory.create(client, AgentsMdCreateRequest(path="AGENTS.md"))`
(`ish.CreateAgentsMdMemory` in Go) and close it when you are done.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    AgentsMdCreateRequest,
    AgentsMdLoadRequest,
    AgentsMdMemory,
    ModelConfig,
)

repo_mem = AgentsMdMemory.create(client, AgentsMdCreateRequest(path="AGENTS.md"))
rules = repo_mem.load(AgentsMdLoadRequest()).content

result = client.agent_run(
    AgentRunRequest(
        agent_name="developer",
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        instructions=rules,
        user_prompt="Review the diff for rule compliance.",
    ),
    AgentHandlers(),
)
print(result.content)
repo_mem.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { AgentsMdMemory, IshClient } from "ish-harness";

const client = IshClient.open({});
const repoMem = AgentsMdMemory.create(client, { path: "AGENTS.md" });
const rules = repoMem.load({}).content;

const result = client.agentRun(
  {
    agent_name: "developer",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: rules,
    user_prompt: "Review the diff for rule compliance.",
  },
  { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} },
);
console.log(result.content);
repoMem.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, AgentsMdCreateRequest, AgentsMdLoadRequest};
use ish_harness::{AgentsMdMemory, ModelConfig};

let repo_mem = AgentsMdMemory::create(
    &client,
    AgentsMdCreateRequest {
        path: Some("AGENTS.md".into()),
        ..Default::default()
    },
)?;
let rules = repo_mem.load(AgentsMdLoadRequest::default())?.content;

let result = client.agent_run(
    AgentRunRequest {
        agent_name: Some("developer".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some(rules),
        user_prompt: Some("Review the diff for rule compliance.".into()),
        ..Default::default()
    },
    AgentHandlers::default(),
    None,
)?;
println!("{}", result.content);
repo_mem.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
path := "AGENTS.md"
repoMem, err := ish.CreateAgentsMdMemory(client, ish.AgentsMdCreateRequest{Path: &path})
if err != nil {
	panic(err)
}
defer repoMem.Close()

rules, err := repoMem.Load(ish.AgentsMdLoadRequest{})
if err != nil {
	panic(err)
}

name, prompt := "developer", "Review the diff for rule compliance."
provider, model := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini"
result, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:    &name,
	Model:        &ish.ModelConfig{Provider: &provider, Name: &model},
	Instructions: &rules.Content,
	UserPrompt:   &prompt,
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var repoMem = AgentsMdMemory.Create(client, new AgentsMdCreateRequest { Path = "AGENTS.md" });
var rules = repoMem.Load(new AgentsMdLoadRequest()).Content;

var result = client.AgentRun(
    new AgentRunRequest
    {
        AgentName = "developer",
        Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
        Instructions = rules,
        UserPrompt = "Review the diff for rule compliance.",
    },
    new AgentHandlers());
Console.WriteLine(result.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.AgentsMdCreateRequest;
import io.github.ishharness.AgentsMdLoadRequest;
import io.github.ishharness.AgentsMdMemory;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;

try (var repoMem = AgentsMdMemory.create(client, new AgentsMdCreateRequest().withPath("AGENTS.md"))) {
  var rules = repoMem.load(new AgentsMdLoadRequest()).content();

  var result = client.agentRun(
      new AgentRunRequest()
          .withAgentName("developer")
          .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
          .withInstructions(rules)
          .withUserPrompt("Review the diff for rule compliance."),
      new AgentHandlers(),
      null);
  System.out.println(result.content());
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
| **`append`** (`content`) | Internal `MemoryStore` (`scope="agents_md"`, `key="notes"`) | Newline-delimited append; surfaced under `## Notes` by `load()` | No (session only) |
| **`append_pitfall`** (`pitfall`, `context`) | In-memory `pitfalls` list + `AGENTS.md` on disk | Exact duplicate check against in-memory tuples and file lines; splices `- <pitfall> (<context>)` inside `## Pitfalls & Lessons Learned` | Yes (Markdown on disk) |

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
  gotchas programmatically via `append_pitfall` (`appendPitfall`,
  `AppendPitfall`) so future runs avoid repeating the same mistake.

`AgentsMdMemory` reads the configured file path (defaulting to `"AGENTS.md"` in
the current working directory). Pass an explicit path when loading from another
location, and avoid committing secrets or environment-specific credentials into
versioned Markdown.

---

## Loading `AGENTS.md` into an Agent

`load` takes an `AgentsMdLoadRequest` and answers an `AgentsMdLoadResponse`; its
`content` (`Content` in Go and C#, `content()` in Java) is the text to pass as
the agent's `instructions` or `system_prompt`. When the file does not exist yet,
the content is empty.

---

## Record notes, pitfalls

`append` (an `AgentsMdAppendRequest` with `content`) records session-only text
under `## Notes`, while `append_pitfall` (an `AgentsMdAppendPitfallRequest` with
`pitfall` and `context`) writes deduplicated `- <pitfall> (<context>)` entries
under `## Pitfalls & Lessons Learned` in the target `AGENTS.md` file on disk
(creating the file when it does not exist). This example is self-contained: it
creates the memory, records one note and one pitfall, and prints the result.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentsMdAppendPitfallRequest,
    AgentsMdAppendRequest,
    AgentsMdCreateRequest,
    AgentsMdLoadRequest,
    AgentsMdMemory,
)

repo_mem = AgentsMdMemory.create(client, AgentsMdCreateRequest(path="AGENTS.md"))
repo_mem.append(AgentsMdAppendRequest(content="Keep validation rules in the shared runtime."))
repo_mem.append_pitfall(
    AgentsMdAppendPitfallRequest(
        pitfall="Do not use bare except blocks in API endpoint handlers.",
        context="api",
    )
)
print(repo_mem.load(AgentsMdLoadRequest()).content)
repo_mem.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { AgentsMdMemory, IshClient } from "ish-harness";

const client = IshClient.open({});
const repoMem = AgentsMdMemory.create(client, { path: "AGENTS.md" });
repoMem.append({ content: "Keep validation rules in the shared runtime." });
repoMem.appendPitfall({
  pitfall: "Do not use bare catch blocks in API endpoint handlers.",
  context: "api",
});
console.log(repoMem.load({}).content);
repoMem.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentsMdAppendPitfallRequest, AgentsMdAppendRequest, AgentsMdCreateRequest};
use ish_harness::{AgentsMdLoadRequest, AgentsMdMemory};

let repo_mem = AgentsMdMemory::create(
    &client,
    AgentsMdCreateRequest {
        path: Some("AGENTS.md".into()),
        ..Default::default()
    },
)?;
repo_mem.append(AgentsMdAppendRequest {
    content: Some("Keep validation rules in the shared runtime.".into()),
    ..Default::default()
})?;
repo_mem.append_pitfall(AgentsMdAppendPitfallRequest {
    pitfall: Some("Do not block the async executor.".into()),
    context: Some("runtime".into()),
    ..Default::default()
})?;
println!("{}", repo_mem.load(AgentsMdLoadRequest::default())?.content);
repo_mem.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
path := "AGENTS.md"
repoMem, err := ish.CreateAgentsMdMemory(client, ish.AgentsMdCreateRequest{Path: &path})
if err != nil {
	panic(err)
}
defer repoMem.Close()

note := "Keep validation rules in the shared runtime."
pitfall, pitfallContext := "Always check returned errors before using values.", "runtime"
if err := repoMem.Append(ish.AgentsMdAppendRequest{Content: &note}); err != nil {
	panic(err)
}
if err := repoMem.AppendPitfall(ish.AgentsMdAppendPitfallRequest{Pitfall: &pitfall, Context: &pitfallContext}); err != nil {
	panic(err)
}
loaded, err := repoMem.Load(ish.AgentsMdLoadRequest{})
if err != nil {
	panic(err)
}
fmt.Println(loaded.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var repoMem = AgentsMdMemory.Create(client, new AgentsMdCreateRequest { Path = "AGENTS.md" });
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
import io.github.ishharness.AgentsMdAppendPitfallRequest;
import io.github.ishharness.AgentsMdAppendRequest;
import io.github.ishharness.AgentsMdCreateRequest;
import io.github.ishharness.AgentsMdLoadRequest;
import io.github.ishharness.AgentsMdMemory;

try (var repoMem = AgentsMdMemory.create(client, new AgentsMdCreateRequest().withPath("AGENTS.md"))) {
  repoMem.append(new AgentsMdAppendRequest().withContent("Keep validation rules in the shared runtime."));
  repoMem.appendPitfall(new AgentsMdAppendPitfallRequest()
      .withPitfall("Close native handles in try-with-resources.")
      .withContext("runtime"));
  System.out.println(repoMem.load(new AgentsMdLoadRequest()).content());
}
```

  </TabItem>
</Tabs>
