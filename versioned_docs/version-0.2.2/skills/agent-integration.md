---
id: agent-integration
title: Use Skills with Agents
description: "Let agents discover skill instructions when needed and activate the tools associated with a skill."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Use skills with agents

Giving the agent a `Skills` catalog lets it discover instructions on demand and enables tools only when their required skill is active.

In every SDK, build the catalog with `Skills()` (`must(ish.NewSkills())` in Go,
`Skills::new()?` in Rust), load folders with `add_search_path(path)`, and pass it
to the `Agent` as its `skills` member, together with `max_active_skills`. Rust
then adds the skill tools and the catalog prompt to the run. The agent uses
the catalog but never closes it. To skip the object, pass the folders as
strings in `skill_paths`; Rust builds a catalog for the run and releases it
when the run ends.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Skills

skills = Skills()
skills.add_search_path("./.agents/skills")

agent = Agent(
    model="openai:gpt-4o-mini",
    instructions="Help with the user's task. Use an available skill when relevant.",
    skills=skills,
    max_active_skills=5,
)
print(agent.run("Review our deployment checklist and verify prerequisites.").content)
skills.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Skills } from "ish-harness";

const skills = new Skills();
skills.addSearchPath("./.agents/skills");

const agent = new Agent({
  model: "openai:gpt-4o-mini",
  instructions: "Help with the user's task. Use an available skill when relevant.",
  skills,
  max_active_skills: 5,
});
console.log(agent.run("Review our deployment checklist and verify prerequisites.").content);
skills.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Skills};

fn main() -> Result<(), Error> {
    let skills = Skills::new()?;
    skills.add_search_path("./.agents/skills")?;

    let agent = Agent::new()
        .model("openai:gpt-4o-mini")
        .instructions("Help with the user's task. Use an available skill when relevant.")
        .skills(&skills)
        .max_active_skills(5);
    println!("{}", agent.run("Review our deployment checklist and verify prerequisites.")?.content);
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
	skills := must(ish.NewSkills())
	defer skills.Close()
	must(skills.AddSearchPath("./.agents/skills"))

	agent := ish.Agent{
		Model:           "openai:gpt-4o-mini",
		Instructions:    new("Help with the user's task. Use an available skill when relevant."),
		Skills:          skills,
		MaxActiveSkills: new(5),
	}
	fmt.Println(must(agent.Run("Review our deployment checklist and verify prerequisites.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var skills = new Skills();
skills.AddSearchPath("./.agents/skills");

var agent = new Agent
{
    Model = "openai:gpt-4o-mini",
    Instructions = "Help with the user's task. Use an available skill when relevant.",
    Skills = skills,
    MaxActiveSkills = 5,
};
Console.WriteLine(agent.Run("Review our deployment checklist and verify prerequisites.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var skills = new Skills()) {
  skills.addSearchPath("./.agents/skills");

  var agent = new Agent()
      .withModel("openai:gpt-4o-mini")
      .withInstructions("Help with the user's task. Use an available skill when relevant.")
      .withSkills(skills)
      .withMaxActiveSkills(5);
  System.out.println(agent.run("Review our deployment checklist and verify prerequisites.").getContent());
}
```

</TabItem>
</Tabs>

A skill-enabled agent receives a short catalog, then reads and activates a skill only when it is relevant. The active skill's instructions are added to the model context; its gated tools become available at that point.

## What happens when an agent activates a skill

```mermaid
sequenceDiagram
    participant Agent
    participant Catalog as Skill catalog
    participant Model

    Agent->>Model: Send skill summaries and available tools
    Model->>Agent: Request a skill
    Agent->>Catalog: Activate the skill
    Catalog-->>Agent: Skill instructions
    Agent->>Model: Continue with skill instructions
    Agent->>Model: Show tools enabled by the active skill
```

## Skill tools

A skill-enabled agent can search the catalog, read a skill's instructions or reference files, and activate a skill. The catalog search and file reads do not make a skill active; activation adds its instructions and enables any tools gated by that skill.

| Tool | Use it to |
| --- | --- |
| `search_skills` | Find a relevant skill by name or description |
| `read_skill` | Read instructions or a file within the skill directory |
| `activate_skill` | Add a skill's instructions and enable its tools |

## Limit the number of active skills

Set `max_active_skills` to bound how many skills remain active at once. Activating a skill already in the active set makes it recent; when the limit is reached, the least recently used skill is removed. Deactivation takes effect before the next model request.

## Gate tools by skill

Use `requires_skill` for tools that should appear only while a named skill is active: set it as a named option of the `Tool` (`Tool("deploy", "Deploy the service.", "service: string", deploy, requires_skill="deployment-checklist")`; `RequiresSkill` in Go, `withRequiresSkill` in Java, `.requires_skill(...)` in Rust) on an agent that has `skills` or `skill_paths`. The runtime hides inactive tools from the model and checks the requirement again before execution. `Skills.active_skills()` lists the active skills and `Skills.deactivate(name)` removes one. For skill file layout and safe path rules, see [Authoring Skills](./authoring-skills).

