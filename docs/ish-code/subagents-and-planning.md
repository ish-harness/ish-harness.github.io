---
id: subagents-and-planning
title: Subagents and planning
description: "Turn on the planner and subagents for ish code; both are off in the coding preset."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Subagents and planning

The [`coding` preset](../coding/preset) keeps the tool set small: the default request carries `bash`, `read`, `edit`
and `write`. The planner, subagents, skills and a context store's tools are options that are off until you ask for
them.

```sh
ish code run --task-file ./task.md --planner --subagents --skills
```

- `--planner` adds the plan tool; `/plan` in an interactive session shows the plan.
- `--subagents` lets the agent hand isolated sub-tasks to child agents.
- `--skills` mounts the skills catalog and `--context-tools` mounts a context store's tools.

Every event a subagent produces is forwarded on its parent's stream with `parent_tool_call_id`, the call that started
it, and each subagent's trajectory is nested under that call in the [ATIF file](./headless-and-ci#trajectory). In
`coding`, the prompt tells the model not to call another model or AI service, so subagents stay off unless you turn
them on.

From an SDK, the same switches are the `tool_toggles` of the agent, on top of the `coding` preset:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

# The coding preset leaves the planner and subagents off. tool_toggles turns them on, as --planner and --subagents do.
agent = Agent(
    model="openai:gpt-4o-mini",
    preset="coding",
    tool_toggles={"planner": True, "subagents": True},
    sandbox=Sandbox(root_dir=".", read_only=True),
)
print(agent.run("Plan the change, then summarize it.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

// The coding preset leaves the planner and subagents off. tool_toggles turns them on, as --planner and --subagents do.
const agent = new Agent({
  model: "openai:gpt-4o-mini",
  preset: "coding",
  tool_toggles: { planner: true, subagents: true },
  sandbox: new Sandbox({ root_dir: ".", read_only: true }),
});
console.log(agent.run("Plan the change, then summarize it.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ToolToggles;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    // The coding preset leaves the planner and subagents off. tool_toggles turns them on, as --planner and --subagents do.
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir(".").read_only(true))?;
    let agent = Agent::new()
        .model("openai:gpt-4o-mini")
        .preset("coding")
        .tool_toggles(ToolToggles::new().planner(true).subagents(true))
        .sandbox(&sandbox);
    println!("{}", agent.run("Plan the change, then summarize it.")?.content);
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

func main() {
	// The coding preset leaves the planner and subagents off. tool_toggles turns them on, as --planner and --subagents do.
	sandbox, err := ish.NewSandbox(ish.SandboxOptions{RootDir: new("."), ReadOnly: true})
	if err != nil {
		panic(err)
	}
	agent := ish.Agent{
		Model:       "openai:gpt-4o-mini",
		Preset:      "coding",
		ToolToggles: types.ToolToggles{Planner: new(true), Subagents: new(true)},
		Sandbox:     sandbox,
	}
	result, err := agent.Run("Plan the change, then summarize it.")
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
using Ish.Harness.Types;

// The coding preset leaves the planner and subagents off. tool_toggles turns them on, as --planner and --subagents do.
var agent = new Agent
{
    Model = "openai:gpt-4o-mini",
    Preset = "coding",
    ToolToggles = new ToolToggles { Planner = true, Subagents = true },
    Sandbox = new Sandbox(rootDir: ".", readOnly: true),
};
Console.WriteLine(agent.Run("Plan the change, then summarize it.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxOptions;
import io.github.ishharness.types.ToolToggles;

// The coding preset leaves the planner and subagents off. tool_toggles turns them on, as --planner and --subagents do.
var agent = new Agent()
    .withModel("openai:gpt-4o-mini")
    .withPreset("coding")
    .withToolToggles(new ToolToggles().withPlanner(true).withSubagents(true))
    .withSandbox(new Sandbox(new SandboxOptions().withRootDir(".").withReadOnly(true)));
System.out.println(agent.run("Plan the change, then summarize it.").getContent());
```

  </TabItem>
</Tabs>
