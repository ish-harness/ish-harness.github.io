---
id: agent-integration
title: Use Skills with Agents
description: "Let agents discover skill instructions when needed and activate the tools associated with a skill."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Use skills with agents

Giving the agent a `SkillCatalog` lets it discover instructions on demand and enables tools only when their required skill is active.

In every SDK, create the catalog with `SkillCatalog.create(client, request)` and
set its handle (`handle_id()`) as `skill_catalog_handle` on the `AgentRunRequest`,
together with `max_active_skills`. Rust then adds the skill tools and the
catalog prompt to the run.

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
skills.add_search_path(SkillsAddSearchPathRequest(path="./.agents/skills"))

result = client.agent_run(
    AgentRunRequest(
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        instructions="Help with the user's task. Use an available skill when relevant.",
        skill_catalog_handle=skills.handle_id(),
        max_active_skills=5,
        user_prompt="Review our deployment checklist and verify prerequisites.",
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
skills.addSearchPath({ path: "./.agents/skills" });

const result = client.agentRun(
  {
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Help with the user's task. Use an available skill when relevant.",
    skill_catalog_handle: skills.handleId(),
    max_active_skills: 5,
    user_prompt: "Review our deployment checklist and verify prerequisites.",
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
    path: Some("./.agents/skills".into()),
    ..Default::default()
})?;

let result = client.agent_run(
    AgentRunRequest {
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some("Help with the user's task. Use an available skill when relevant.".into()),
        skill_catalog_handle: Some(skills.handle_id()?.to_string()),
        max_active_skills: Some(5),
        user_prompt: Some("Review our deployment checklist and verify prerequisites.".into()),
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

path := "./.agents/skills"
if _, err := skills.AddSearchPath(ish.SkillsAddSearchPathRequest{Path: &path}); err != nil {
	panic(err)
}
handle, err := skills.HandleID()
if err != nil {
	panic(err)
}

instructions, prompt := "Help with the user's task. Use an available skill when relevant.", "Review our deployment checklist and verify prerequisites."
provider, model, maxActive := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini", int64(5)
result, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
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
skills.AddSearchPath(new SkillsAddSearchPathRequest { Path = "./.agents/skills" });

var result = client.AgentRun(
    new AgentRunRequest
    {
        Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
        Instructions = "Help with the user's task. Use an available skill when relevant.",
        SkillCatalogHandle = skills.HandleId(),
        MaxActiveSkills = 5,
        UserPrompt = "Review our deployment checklist and verify prerequisites.",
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
  skills.addSearchPath(new SkillsAddSearchPathRequest().withPath("./.agents/skills"));

  var result = client.agentRun(
      new AgentRunRequest()
          .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
          .withInstructions("Help with the user's task. Use an available skill when relevant.")
          .withSkillCatalogHandle(skills.handleId())
          .withMaxActiveSkills(5L)
          .withUserPrompt("Review our deployment checklist and verify prerequisites."),
      new AgentHandlers(),
      null);
  System.out.println(result.content());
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

Use `requires_skill` for tools that should appear only while a named skill is active: set `requires_skill` and `skill_catalog_handle` on the tool's `ToolDescriptor`, or call `SkillCatalog.bind_tool` (a `SkillsBindToolRequest` with `skill_name` and the tool), which answers the tool with both members set. The runtime hides inactive tools from the model and checks the requirement again before execution. For skill file layout and safe path rules, see [Authoring Skills](./authoring-skills).

