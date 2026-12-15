---
id: index
title: Skills
description: "Package reusable agent instructions, reference files, and optional tools as ISH skills."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Skills

Skills package reusable instructions, reference files, and optional tools in a directory. An agent starts with a compact catalog and loads detailed material only when it is relevant, keeping the initial prompt focused. ISH follows the [Agent Skills directory convention](https://agentskills.io/).

In every SDK the catalog is a generated `SkillCatalog` class. Set its handle
(`handle_id()`) as `skill_catalog_handle` on the agent request, together with
`max_active_skills`; Rust then adds the skill tools and the catalog prompt to
the run.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    ModelConfig,
    SkillCatalog,
    SkillsAddSearchPathRequest,
    SkillsCreateRequest,
)

skills = SkillCatalog.create(client, SkillsCreateRequest())
skills.add_search_path(SkillsAddSearchPathRequest(path="./my-skills"))

result = client.agent_run(
    AgentRunRequest(
        agent_name="repository_helper",
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        instructions="Help with repository tasks.",
        skill_catalog_handle=skills.handle_id(),
        max_active_skills=5,
        user_prompt="Review the repository using relevant skills.",
    ),
    AgentHandlers(),
)
print(result.content)
skills.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, SkillCatalog } from "ish-harness";

const client = IshClient.open({});
const skills = SkillCatalog.create(client, {});
skills.addSearchPath({ path: "./my-skills" });

const result = client.agentRun(
  {
    agent_name: "repository_helper",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Help with repository tasks.",
    skill_catalog_handle: skills.handleId(),
    max_active_skills: 5,
    user_prompt: "Review the repository using relevant skills.",
  },
  { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} },
);
console.log(result.content);
skills.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, SkillCatalog};
use ish_harness::{SkillsAddSearchPathRequest, SkillsCreateRequest};

let skills = SkillCatalog::create(&client, SkillsCreateRequest::default())?;
skills.add_search_path(SkillsAddSearchPathRequest {
    path: Some("./my-skills".into()),
    ..Default::default()
})?;

let result = client.agent_run(
    AgentRunRequest {
        agent_name: Some("repository_helper".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some("Help with repository tasks.".into()),
        skill_catalog_handle: Some(skills.handle_id()?.to_string()),
        max_active_skills: Some(5),
        user_prompt: Some("Review the repository using relevant skills.".into()),
        ..Default::default()
    },
    AgentHandlers::default(),
    None,
)?;
println!("{}", result.content);
skills.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
skills, err := ish.CreateSkillCatalog(client, ish.SkillsCreateRequest{})
if err != nil {
	panic(err)
}
defer skills.Close()

path := "./my-skills"
if _, err := skills.AddSearchPath(ish.SkillsAddSearchPathRequest{Path: &path}); err != nil {
	panic(err)
}
handle, err := skills.HandleID()
if err != nil {
	panic(err)
}

agentName := "repository_helper"
instructions, prompt := "Help with repository tasks.", "Review the repository using relevant skills."
provider, model, maxActive := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini", int64(5)
result, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:         &agentName,
	Model:              &ish.ModelConfig{Provider: &provider, Name: &model},
	Instructions:       &instructions,
	SkillCatalogHandle: &handle,
	MaxActiveSkills:    &maxActive,
	UserPrompt:         &prompt,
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

using var skills = SkillCatalog.Create(client, new SkillsCreateRequest());
skills.AddSearchPath(new SkillsAddSearchPathRequest { Path = "./my-skills" });

var result = client.AgentRun(
    new AgentRunRequest
    {
        AgentName = "repository_helper",
        Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
        Instructions = "Help with repository tasks.",
        SkillCatalogHandle = skills.HandleId(),
        MaxActiveSkills = 5,
        UserPrompt = "Review the repository using relevant skills.",
    },
    new AgentHandlers());
Console.WriteLine(result.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.SkillCatalog;
import io.github.ishharness.SkillsAddSearchPathRequest;
import io.github.ishharness.SkillsCreateRequest;

try (var skills = SkillCatalog.create(client, new SkillsCreateRequest())) {
  skills.addSearchPath(new SkillsAddSearchPathRequest().withPath("./my-skills"));

  var result = client.agentRun(
      new AgentRunRequest()
          .withAgentName("repository_helper")
          .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
          .withInstructions("Help with repository tasks.")
          .withSkillCatalogHandle(skills.handleId())
          .withMaxActiveSkills(5L)
          .withUserPrompt("Review the repository using relevant skills."),
      new AgentHandlers(),
      null);
  System.out.println(result.content());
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

Set a `SkillCatalog`'s handle on the agent request to expose `search_skills`, `read_skill`, and `activate_skill` to the agent. See [Authoring Skills](./authoring-skills) for file layout and [Use Skills with Agents](./agent-integration) for activation and tool gating.

## Trust boundaries

- Skills are **instructional and resource bundles**, not OS sandboxes or authorization policies. Review every third-party `SKILL.md` and `scripts/` directory as application code before attaching it to an agent.
- While `read_skill` enforces strict directory containment under the skill folder, once a skill body enters model context its instructions can steer subsequent model tool calls within whatever capabilities your agent grants.
- Skill discovery reads skill metadata and instructions. It does not import or execute code from a skill directory. A `tools.py` file has no special meaning to the SDKs.
- The standard sandbox `execute` tool sets the command's working directory and applies process limits, but it does not isolate the process from the host filesystem or network. Do not use it as a security boundary for untrusted skill scripts. ISH also exposes process execution through an available OS sandbox backend (the `Sandbox` process call with `kernel_isolation` set to true) and fails closed when no backend is available. That backend restricts writes and disables network by default, but permits reads from the host filesystem; use a container or VM with a minimal filesystem for untrusted scripts. An application must explicitly provide an agent tool that calls this path and make the skill files available inside its workspace. See [Sandbox execution](../integrations/sandboxes).

## Author a skill

Create a folder with a `SKILL.md` file. Add a short YAML header with a unique `name` and a specific `description`, then write the instructions the agent should receive only when the skill is activated. Optional `references/` files can hold longer material. See the [skill authoring guide](./authoring-skills) for the full format and examples.

## Use skills in an agent

Add the skill folder to a `SkillCatalog`, then set that catalog's handle as `skill_catalog_handle` on the agent request. The agent can search the compact catalog, read a skill when it is relevant, and activate its instructions. Use `max_active_skills` to limit active skills and `requires_skill` to gate tools. See [using skills with agents](./agent-integration) for SDK examples and activation behavior.
