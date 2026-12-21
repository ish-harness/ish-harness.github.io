---
id: tool-output-management
title: Tool Output Management
description: "Keep large tool results from overwhelming later model requests by storing and summarizing tool output."
sidebar_position: 3
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Keep large tool results out of the prompt

Large tool results can dominate later model prompts if every result is copied
into the conversation on every turn. ISH can hide sensitive values, store large
results outside the conversation, and keep only a short reference in history.
The next tool can still receive the full stored result when it needs it.

In this page, “shorten” means replacing older tool output in the conversation
with a short note. The original result remains available to tools that need it.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(
    name="log_reader",
    model="openai:gpt-4o-mini",
    instructions="Inspect logs and report the relevant findings.",
    context_offload={"max_bytes": 32_000, "offload_dir": ".offload", "preview_chars": 800},
    auto_virtualize=True,
    virtualize_threshold=600,
    tombstone_observations=True,
    tombstone_threshold=150,
)
print(agent.run("Review the latest logs.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  name: "log_reader",
  model: "openai:gpt-4o-mini",
  instructions: "Inspect logs and report the relevant findings.",
  context_offload: { max_bytes: 32_000, offload_dir: ".offload", preview_chars: 800 },
  auto_virtualize: true,
  virtualize_threshold: 600,
  tombstone_observations: true,
  tombstone_threshold: 150,
});
console.log(agent.run("Review the latest logs.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;
use serde_json::json;

fn main() -> Result<(), Error> {
    let agent = Agent::new()
        .name("log_reader")
        .model("openai:gpt-4o-mini")
        .instructions("Inspect logs and report the relevant findings.")
        .context_offload(json!({ "max_bytes": 32_000, "offload_dir": ".offload", "preview_chars": 800 }))
        .auto_virtualize(true)
        .virtualize_threshold(600)
        .tombstone_observations(true)
        .tombstone_threshold(150);
    println!("{}", agent.run("Review the latest logs.")?.content);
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
	agent := ish.Agent{
		Name:         new("log_reader"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Inspect logs and report the relevant findings."),
		// ContextOffload takes the Rust schema's keys.
		ContextOffload: map[string]any{
			"max_bytes":     32_000,
			"offload_dir":   ".offload",
			"preview_chars": 800,
		},
		AutoVirtualize:        true,
		VirtualizeThreshold:   new(600),
		TombstoneObservations: true,
		TombstoneThreshold:    new(150),
	}
	fmt.Println(must(agent.Run("Review the latest logs.")).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent
{
    Name = "log_reader",
    Model = "openai:gpt-4o-mini",
    Instructions = "Inspect logs and report the relevant findings.",
    ContextOffload = new { max_bytes = 32_000, offload_dir = ".offload", preview_chars = 800 },
    AutoVirtualize = true,
    VirtualizeThreshold = 600,
    TombstoneObservations = true,
    TombstoneThreshold = 150,
};
Console.WriteLine(agent.Run("Review the latest logs.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.Map;

public final class LogReader {
  public static void main(String[] args) throws Exception {
    var agent = new Agent()
        .withName("log_reader")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("Inspect logs and report the relevant findings.")
        .withContextOffload(Map.of("max_bytes", 32_000, "offload_dir", ".offload", "preview_chars", 800))
        .withAutoVirtualize(true)
        .withVirtualizeThreshold(600)
        .withTombstoneObservations(true)
        .withTombstoneThreshold(150);
    System.out.println(agent.run("Review the latest logs.").getContent());
  }
}
```

  </TabItem>
</Tabs>

```mermaid
flowchart LR
    Tool["Tool result"] --> Protect["Mask secrets and check output"]
    Protect --> Store{"Large result?"}
    Store -->|"Yes"| Reference["Store result; keep reference"]
    Store -->|"No"| History["Keep result in recent history"]
    Reference --> History
    History --> Model["Next model request"]
    Model -->|"Uses a reference"| Resolve["Check and resolve access"]
    Resolve --> NextTool["Next tool receives the full value"]
```

## How large tool results are handled

A tool can return far more text than the model needs to continue. Configure
one or more of these stages as members of the `Agent` to keep prompts focused
while preserving access to the full result. Each one applies to every run of
that agent; Rust performs the offloading, so the same members behave the same
way in every SDK.

### Save a result as a file

Enable `context_offload` when you want the full text on disk and a short preview in the conversation. Keep the offload directory available to any process that needs to read those files later.

### Store a result behind a reference

Enable `auto_virtualize` when later tools need the full value but the model does not need to see it all at once. The prompt receives a compact reference; authorized tools can use that reference as an argument.

### Shorten older results

Enable `tombstone_observations` to replace older, large tool results in the active conversation with a short notice. The original result remains available to tools during the run.

## Choosing the right stage

| Need | Choose | Prompt impact |
| --- | --- | --- |
| Keep full output on disk | File offload | Shows a short preview and file location |
| Let later tools use the full value | Virtualization | Shows a compact reference |
| Reduce older conversation content | Shorten old results | Replaces older results with a short note |

Keep the configured offload directory available to downstream tools and resumed runs. For
archiving older conversation turns across long multi-turn runs, see
[conversation compaction](./conversation-compaction); for shared mutable task
state, see [Blackboard](./blackboard).
