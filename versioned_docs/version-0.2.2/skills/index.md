---
id: index
title: Skills
description: "Package reusable agent instructions, reference files, and optional tools as ISH skills."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Skills

Skills package reusable instructions, reference files, and optional tools in a directory. An agent starts with a compact catalog and loads detailed material only when it is relevant, keeping the initial prompt focused. ISH follows the [Agent Skills directory convention](https://agentskills.io/).

In every SDK the catalog is a generated `Skills` class. Pass it to the agent as
its `skills` member, together with `max_active_skills`; Rust then adds the
skill tools and the catalog prompt to the run. When you only need folders,
pass them as strings instead (`skill_paths=["./my-skills"]`): Rust builds a
catalog for the run and releases it when the run ends.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Skills

skills = Skills()
skills.add_search_path("./my-skills")

agent = Agent(
    name="repository_helper",
    model="openai:gpt-4o-mini",
    instructions="Help with repository tasks.",
    skills=skills,
    max_active_skills=5,
)
print(agent.run("Review the repository using relevant skills.").content)
skills.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Skills } from "ish-harness";

const skills = new Skills();
skills.addSearchPath("./my-skills");

const agent = new Agent({
  name: "repository_helper",
  model: "openai:gpt-4o-mini",
  instructions: "Help with repository tasks.",
  skills,
  max_active_skills: 5,
});
console.log(agent.run("Review the repository using relevant skills.").content);
skills.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Skills};

fn main() -> Result<(), Error> {
    let skills = Skills::new()?;
    skills.add_search_path("./my-skills")?;

    let agent = Agent::new()
        .name("repository_helper")
        .model("openai:gpt-4o-mini")
        .instructions("Help with repository tasks.")
        .skills(&skills)
        .max_active_skills(5);
    println!("{}", agent.run("Review the repository using relevant skills.")?.content);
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
	must(skills.AddSearchPath("./my-skills"))

	agent := ish.Agent{
		Name:            new("repository_helper"),
		Model:           "openai:gpt-4o-mini",
		Instructions:    new("Help with repository tasks."),
		Skills:          skills,
		MaxActiveSkills: new(5),
	}
	fmt.Println(must(agent.Run("Review the repository using relevant skills.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var skills = new Skills();
skills.AddSearchPath("./my-skills");

var agent = new Agent
{
    Name = "repository_helper",
    Model = "openai:gpt-4o-mini",
    Instructions = "Help with repository tasks.",
    Skills = skills,
    MaxActiveSkills = 5,
};
Console.WriteLine(agent.Run("Review the repository using relevant skills.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var skills = new Skills()) {
  skills.addSearchPath("./my-skills");

  var agent = new Agent()
      .withName("repository_helper")
      .withModel("openai:gpt-4o-mini")
      .withInstructions("Help with repository tasks.")
      .withSkills(skills)
      .withMaxActiveSkills(5);
  System.out.println(agent.run("Review the repository using relevant skills.").getContent());
}
```

</TabItem>
</Tabs>

## Skill discovery

```mermaid
flowchart LR
    Files["Skill files"] --> Catalog["Skill catalog"]
    Catalog --> Summary["Show skill summaries"]
    Summary --> Choose["Search or activate skill"]
    Choose --> Instructions["Load the selected instructions"]
    Instructions --> Tools["Expose tools gated by that skill"]
```

### Why skills load on demand

| Phase | What the agent receives | When it receives it |
| --- | --- | --- |
| Catalog | Skill names and short descriptions | When the catalog is on the run |
| Instructions | The selected `SKILL.md` body | After the agent activates that skill |
| References and gated tools | Requested files and tools tied to the skill | Only when the agent needs them and the skill is active |

## Directory layout

```text
my-skills/
└── git-hygiene/
    ├── SKILL.md
    ├── references/
    └── scripts/
```

- **`SKILL.md` (required):** YAML frontmatter with a name and description, followed by Markdown instructions.
- **`references/` (optional):** Longer documentation, schemas, or checklists the agent can read on demand.
- **`scripts/` (optional):** Helper scripts that your application may expose through its own tools. Discovering, listing, reading, or activating a skill does not execute files in this directory. A script runs only if an application explicitly exposes and invokes an execution tool.

Example `SKILL.md`:

```markdown
---
name: git-hygiene
description: Use when reviewing branch history or preparing a Git change.
---

# Git hygiene

Check the working tree before editing. Keep each change focused and verify it
with the repository's documented checks.
```

## Load a skill catalog

Pass a `Skills` object as the agent's `skills` member (or the folders as `skill_paths`) to expose `search_skills`, `read_skill`, and `activate_skill` to the agent. See [Authoring Skills](./authoring-skills) for file layout and [Use Skills with Agents](./agent-integration) for activation and tool gating.

## Trust boundaries

- Links in a folder of skills are followed only within it. A skill folder or `SKILL.md` that a link takes outside the
  search path is not loaded, and a workspace's skill folders may link anywhere in that workspace, not out of it. A
  `SKILL.md` over 256 KiB, or one that is no regular file, is not loaded. `add_search_path` names what it left out in
  `diagnostics`; a run or session turn that leaves one out carries the warning `skill_not_loaded`.
- Skills are **instructional and resource bundles**, not OS sandboxes or authorization policies. Review every third-party `SKILL.md` and `scripts/` directory as application code before giving it to an agent.
- While `read_skill` enforces strict directory containment under the skill folder, once a skill body enters model context its instructions can steer subsequent model tool calls within whatever capabilities your agent grants.
- Skill discovery reads skill metadata and instructions. It does not import or execute code from a skill directory. A `tools.py` file has no special meaning to the SDKs.
- The agent's `bash` tool uses the sandbox's kernel isolation settings when enabled.
  The backend restricts writes and disables network by default, and can still permit host
  filesystem reads. Use a container or VM with a minimal filesystem for untrusted scripts.
  An application must explicitly provide a tool that calls this path and make skill files
  available inside its workspace. See [Sandbox execution](../integrations/sandboxes).

## Author a skill

Create a folder with a `SKILL.md` file. Add a short YAML header with a unique `name` and a specific `description`, then write the instructions the agent should receive only when the skill is activated. Optional `references/` files can hold longer material. See the [skill authoring guide](./authoring-skills) for the full format and examples.

## Use skills in an agent

Add the skill folder to a `Skills` object, then pass it as the agent's `skills` member (or pass the folder in `skill_paths`). The agent can search the compact catalog, read a skill when it is relevant, and activate its instructions. Use `max_active_skills` to limit active skills and `requires_skill` to gate tools. See [using skills with agents](./agent-integration) for SDK examples and activation behavior.
