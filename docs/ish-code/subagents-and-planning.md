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
- `--subagents` lets the agent hand isolated sub-tasks to two child agents, `explorer` and `verifier`. Both have only
  `read`, `grep` and `glob`.
- `--skills` mounts the skills catalog and `--context-tools` mounts a context store's tools.

Every event a subagent produces is forwarded on its parent's stream with `parent_tool_call_id`, the call that started
it, and the result of that call refers to the subagent's trajectory in the [ATIF file](./headless-and-ci#trajectory). In
`ish code`, the prompt tells the model not to call another model or AI service, so subagents stay off unless you turn
them on.

From an SDK, give the agent a `Plan` and your own [subagents](../primitives/subagents). The `planner` and `subagents`
members of `tool_toggles` add no tools there:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Plan, Sandbox, Subagent

sandbox = Sandbox(root_dir=".", read_only=True)
explorer = Agent(name="explorer", model="openai:gpt-4o-mini", instructions="Find the code asked about.", sandbox=sandbox)


def explore(arguments, cancellation):
    return explorer.run(arguments["prompt"]).content


plan = Plan()
agent = Agent(
    model="openai:gpt-4o-mini",
    plan=plan,
    subagents=[Subagent("explorer", "Searches the workspace and reports what it finds.", explore)],
    sandbox=sandbox,
)
print(agent.run("Plan the change, then summarize it.").content)
print(plan.markdown().markdown)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Plan, Sandbox, Subagent } from "ish-harness";

const sandbox = new Sandbox({ root_dir: ".", read_only: true });
const explorer = new Agent({
  name: "explorer",
  model: "openai:gpt-4o-mini",
  instructions: "Find the code asked about.",
  sandbox,
});
const explore = (args: Record<string, unknown>) => explorer.run(String(args.prompt)).content;

const plan = new Plan();
const agent = new Agent({
  model: "openai:gpt-4o-mini",
  plan,
  subagents: [new Subagent("explorer", "Searches the workspace and reports what it finds.", explore)],
  sandbox,
});
console.log(agent.run("Plan the change, then summarize it.").content);
console.log(plan.markdown().markdown);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Plan, Sandbox, SandboxOptions, Subagent};
use serde_json::{Map, Value};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir(".").read_only(true))?;
    let explorer = Agent::new()
        .name("explorer")
        .model("openai:gpt-4o-mini")
        .instructions("Find the code asked about.")
        .sandbox(&sandbox);
    let explore = move |args: Map<String, Value>, _: Cancellation| {
        explorer.run(args["prompt"].as_str().unwrap_or_default()).map(|result| result.content)
    };

    let plan = Plan::new()?;
    let agent = Agent::new()
        .model("openai:gpt-4o-mini")
        .plan(&plan)
        .subagents([Subagent::new("explorer", "Searches the workspace and reports what it finds.", explore)])
        .sandbox(&sandbox);
    println!("{}", agent.run("Plan the change, then summarize it.")?.content);
    println!("{}", plan.markdown()?.markdown);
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
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new("."), ReadOnly: true}))
	defer sandbox.Close()
	explorer := ish.Agent{
		Name:         new("explorer"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Find the code asked about."),
		Sandbox:      sandbox,
	}
	explore := func(args map[string]any, _ *ish.Cancellation) (any, error) {
		result, err := explorer.Run(fmt.Sprint(args["prompt"]))
		if err != nil {
			return nil, err
		}
		return result.Content, nil
	}

	plan := must(ish.NewPlan())
	defer plan.Close()
	agent := ish.Agent{
		Model:     "openai:gpt-4o-mini",
		Plan:      plan,
		Subagents: []ish.Subagent{{Name: "explorer", Description: "Searches the workspace and reports what it finds.", Function: explore}},
		Sandbox:   sandbox,
	}
	fmt.Println(must(agent.Run("Plan the change, then summarize it.")).Content)
	fmt.Println(must(plan.Markdown()).Markdown)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = new Sandbox(rootDir: ".", readOnly: true);
var explorer = new Agent
{
    Name = "explorer",
    Model = "openai:gpt-4o-mini",
    Instructions = "Find the code asked about.",
    Sandbox = sandbox,
};

using var plan = new Plan();
var agent = new Agent
{
    Model = "openai:gpt-4o-mini",
    Plan = plan,
    Subagents = [new Subagent("explorer", "Searches the workspace and reports what it finds.",
        (args, c) => explorer.Run((string)args["prompt"]!).Content)],
    Sandbox = sandbox,
};
Console.WriteLine(agent.Run("Plan the change, then summarize it.").Content);
Console.WriteLine(plan.Markdown().Markdown);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var sandbox = new Sandbox(new SandboxOptions().withRootDir(".").withReadOnly(true)); var plan = new Plan()) {
  var explorer = new Agent()
      .withName("explorer")
      .withModel("openai:gpt-4o-mini")
      .withInstructions("Find the code asked about.")
      .withSandbox(sandbox);
  var agent = new Agent()
      .withModel("openai:gpt-4o-mini")
      .withPlan(plan)
      .withSubagents(List.of(new Subagent("explorer", "Searches the workspace and reports what it finds.",
          (args, cancellation) -> explorer.run(args.get("prompt").asText()).getContent())))
      .withSandbox(sandbox);
  System.out.println(agent.run("Plan the change, then summarize it.").getContent());
  System.out.println(plan.markdown().getMarkdown());
}
```

  </TabItem>
</Tabs>
