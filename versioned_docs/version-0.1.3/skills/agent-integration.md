---
id: agent-integration
title: Use Skills with Agents
description: "Let agents discover skill instructions when needed and activate the tools associated with a skill."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Use skills with agents

Attaching a `SkillCatalog` lets the agent discover instructions on demand and enables tools only when their required skill is active.

Python and TypeScript pass the catalog object. Go, C#, and Java set the
catalog's handle and `MaxActiveSkills` on the agent request; Rust then adds the
skill tools and catalog prompt to the run.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, SkillCatalog

skills = SkillCatalog()
skills.add_search_path(path="./.agents/skills")

agent = Agent(
    model="gpt-4o-mini",
    instructions="Help with the user's task. Use an available skill when relevant.",
    skills=skills,
    max_active_skills=5,
)

async def main() -> None:
    try:
        result = await agent.run_async("Review our deployment checklist and verify prerequisites.")
        print(result.content)
    finally:
        agent.close()

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, SkillCatalog } from "ish-harness";

const client = new IshClient();
const catalog = new SkillCatalog(client);
catalog.addSearchPath({ path: "./.agents/skills" });

const agent = new Agent();
const result = await agent.runAsync("Review our deployment checklist and verify prerequisites.", {
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Help with the user's task. Use an available skill when relevant.",
  skill_catalog: catalog,
  max_active_skills: 5,
});
console.log(result.content);

agent.close();
catalog.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::{env, io, sync::Arc};
use ish_harness::{Agent, OpenAIModel, SkillCatalog};

let catalog = SkillCatalog::new();
let (_loaded, _diagnostics) = catalog.add_search_path("./.agents/skills");

let model = OpenAIModel::new(
    "gpt-4o-mini".into(),
    "https://api.openai.com/v1".into(),
    env::var("OPENAI_API_KEY")?,
    0.2,
);
let agent = Agent::builder(Arc::new(model))
    .instructions("Help with the user's task. Use an available skill when relevant.")
    .skills(catalog, Some(5))
    .build()
    .map_err(io::Error::other)?;

let result = agent
    .run("Review our deployment checklist and verify prerequisites.")
    .await
    .map_err(io::Error::other)?;
println!("{}", result.content);
```

</TabItem>
<TabItem value="go" label="Go">

```go
client, err := ish.Open("")
if err != nil {
	panic(err)
}
defer client.Close()

catalog, err := ish.NewSkillCatalog(client)
if err != nil {
	panic(err)
}
defer catalog.Close()

if _, err := catalog.AddSearchPath(ish.SkillsAddSearchPathRequest{Path: new("./.agents/skills")}); err != nil {
	panic(err)
}

result, err := client.Run(context.Background(), ish.AgentRequest{
	Request: ish.AgentRunRequest{
		Model:              &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt:       new("Help with the user's task. Use an available skill when relevant."),
		UserPrompt:         new("Review our deployment checklist and verify prerequisites."),
		SkillCatalogHandle: &catalog.Handle,
		MaxActiveSkills:    new(int64(5)),
	},
})
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var catalog = new SkillCatalog(client);
catalog.AddSearchPath(new SkillsAddSearchPathRequest { Path = "./.agents/skills" });

using var request = new AgentRunRequest
{
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Help with the user's task. Use an available skill when relevant.",
    UserPrompt = "Review our deployment checklist and verify prerequisites.",
    SkillCatalogHandle = catalog.Handle,
    MaxActiveSkills = 5,
};

var result = client.Run(request);
Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.SkillCatalog;
import io.github.ishharness.SkillsAddSearchPathRequest;

try (var client = IshClient.load();
     var catalog = new SkillCatalog(client.ops());
     var request = new IshClient.AgentRequest(
             "gpt-4o-mini",
             "Help with the user's task. Use an available skill when relevant.",
             "Review our deployment checklist and verify prerequisites.")
         .provider("openai_chat")) {
    catalog.addSearchPath(SkillsAddSearchPathRequest.builder().path("./.agents/skills").build());
    request.skillCatalogHandle(catalog.handle()).maxActiveSkills(5);
    var result = client.run(request);
    System.out.println(result.path("content").asText());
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

Use `requires_skill` for tools that should appear only while a named skill is active. The runtime hides inactive tools from the model and checks the requirement again before execution. For skill file layout and safe path rules, see [Authoring Skills](./authoring-skills).

