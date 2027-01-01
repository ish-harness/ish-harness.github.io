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
[`https://agents.md`](https://agents.md) convention through `AgentsMd`,
a generated class that every SDK has. Build it from its `path` member
(`AgentsMd(path="AGENTS.md")`, `ish.NewAgentsMd(ish.AgentsMdOptions{Path: "AGENTS.md"})` in Go) and
close it when you are done.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, AgentsMd

rules = AgentsMd(path="AGENTS.md").load()

agent = Agent(name="developer", model="openai:gpt-4o-mini", instructions=rules)
print(agent.run("Review the diff for rule compliance.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, AgentsMd } from "ish-harness";

const rules = new AgentsMd({ path: "AGENTS.md" }).load();

const agent = new Agent({ name: "developer", model: "openai:gpt-4o-mini", instructions: rules });
console.log(agent.run("Review the diff for rule compliance.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, AgentsMd, AgentsMdOptions};

fn main() -> Result<(), Error> {
    let rules = AgentsMd::new(AgentsMdOptions::new().path("AGENTS.md"))?.load()?;

    let agent = Agent::new().name("developer").model("openai:gpt-4o-mini").instructions(rules);
    println!("{}", agent.run("Review the diff for rule compliance.")?.content);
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
	rules := must(must(ish.NewAgentsMd(ish.AgentsMdOptions{Path: "AGENTS.md"})).Load())

	agent := ish.Agent{Name: new("developer"), Model: "openai:gpt-4o-mini", Instructions: new(rules)}
	fmt.Println(must(agent.Run("Review the diff for rule compliance.")).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var rules = new AgentsMd(path: "AGENTS.md").Load();

var agent = new Agent { Name = "developer", Model = "openai:gpt-4o-mini", Instructions = rules };
Console.WriteLine(agent.Run("Review the diff for rule compliance.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

public final class RuleReview {
  public static void main(String[] args) throws Exception {
    var rules = new AgentsMd(new AgentsMdOptions().withPath("AGENTS.md")).load();

    var agent = new Agent().withName("developer").withModel("openai:gpt-4o-mini").withInstructions(rules);
    System.out.println(agent.run("Review the diff for rule compliance.").getContent());
  }
}
```

  </TabItem>
</Tabs>

Internally, `AgentsMd` pairs a target file path (`"AGENTS.md"` by
default) with an in-memory note store for transient session notes and a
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
| **`append`** (`content`) | Internal note store (`scope="agents_md"`, `key="notes"`) | Newline-delimited append; surfaced under `## Notes` by `load()` | No (session only) |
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

`AgentsMd` reads the configured file path (defaulting to `"AGENTS.md"` in
the current working directory). Pass an explicit path when loading from another
location, and avoid committing secrets or environment-specific credentials into
versioned Markdown.

---

## Loading `AGENTS.md` into an Agent

`load()` takes no arguments and returns the text directly; pass it as the
agent's `instructions` member. When the file does not exist yet, the text is
empty.

---

`AgentsMd` reads only a regular file, at most 1 MiB of it, and leaves a file it did not read whole as it is. For a file
named from the current folder (without `..`) it does not follow a link that leads out of that folder. The `coding` preset
and `ish code` read `AGENTS.md`, `CLAUDE.md` and `.agents/AGENTS.md` only when each is a regular file inside the
workspace once every link is resolved, and take its first 256 KiB.

---

## Record notes, pitfalls

`append_pitfall` raises when the file cannot be read as UTF-8 text or cannot be written.

`append(content)` records session-only text under `## Notes`, while
`append_pitfall(pitfall)` (with an optional named `context`) writes deduplicated `- <pitfall> (<context>)` entries
under `## Pitfalls & Lessons Learned` in the target `AGENTS.md` file on disk
(creating the file when it does not exist). This example is self-contained: it
builds the `AgentsMd`, records one note and one pitfall, and prints the result.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import AgentsMd

repo_mem = AgentsMd(path="AGENTS.md")
repo_mem.append("Keep validation rules in the shared runtime.")
repo_mem.append_pitfall("Always check returned errors before using values.", context="runtime")
print(repo_mem.load())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { AgentsMd } from "ish-harness";

const repoMem = new AgentsMd({ path: "AGENTS.md" });
repoMem.append("Keep validation rules in the shared runtime.");
repoMem.appendPitfall("Always check returned errors before using values.", { context: "runtime" });
console.log(repoMem.load());
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::AgentsMdAppendPitfallRequest;
use ish_harness::{AgentsMd, AgentsMdOptions};

fn main() -> Result<(), Error> {
    let repo_mem = AgentsMd::new(AgentsMdOptions::new().path("AGENTS.md"))?;
    repo_mem.append("Keep validation rules in the shared runtime.")?;
    repo_mem.append_pitfall_with(
        "Always check returned errors before using values.",
        AgentsMdAppendPitfallRequest::new().context("runtime"),
    )?;
    println!("{}", repo_mem.load()?);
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
	repoMem := must(ish.NewAgentsMd(ish.AgentsMdOptions{Path: "AGENTS.md"}))
	check(repoMem.Append("Keep validation rules in the shared runtime."))
	check(repoMem.AppendPitfallWith("Always check returned errors before using values.",
		types.AgentsMdAppendPitfallRequest{Context: "runtime"}))
	fmt.Println(must(repoMem.Load()))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var repoMem = new AgentsMd(path: "AGENTS.md");
repoMem.Append("Keep validation rules in the shared runtime.");
repoMem.AppendPitfall("Always check returned errors before using values.", context: "runtime");
Console.WriteLine(repoMem.Load());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class RecordPitfall {
  public static void main(String[] args) throws Exception {
    var repoMem = new AgentsMd(new AgentsMdOptions().withPath("AGENTS.md"));
    repoMem.append("Keep validation rules in the shared runtime.");
    repoMem.appendPitfall("Always check returned errors before using values.",
        new AgentsMdAppendPitfallRequest().withContext("runtime"));
    System.out.println(repoMem.load());
  }
}
```

  </TabItem>
</Tabs>
