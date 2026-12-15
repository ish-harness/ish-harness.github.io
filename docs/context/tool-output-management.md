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
from ish import AgentHandlers, AgentRunRequest, ModelConfig

response = client.agent_run(
    AgentRunRequest(
        agent_name="log_reader",
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        system_prompt="Inspect logs and report the relevant findings.",
        user_prompt="Review the latest logs.",
        context_offload={"max_bytes": 32_000, "offload_dir": ".offload", "preview_chars": 800},
        auto_virtualize=True,
        virtualize_threshold=600,
        tombstone_observations=True,
        tombstone_threshold=150,
    ),
    AgentHandlers(),
)
print(response.content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient } from "ish-harness";

const client = IshClient.open({});
const response = client.agentRun(
  {
    agent_name: "log_reader",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    system_prompt: "Inspect logs and report the relevant findings.",
    user_prompt: "Review the latest logs.",
    context_offload: { max_bytes: 32_000, offload_dir: ".offload", preview_chars: 800 },
    auto_virtualize: true,
    virtualize_threshold: 600,
    tombstone_observations: true,
    tombstone_threshold: 150,
  },
  { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} },
);
console.log(response.content);
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig};

let response = client.agent_run(
    AgentRunRequest {
        agent_name: Some("log_reader".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        system_prompt: Some("Inspect logs and report the relevant findings.".into()),
        user_prompt: Some("Review the latest logs.".into()),
        context_offload: Some(serde_json::json!({ "max_bytes": 32_000, "offload_dir": ".offload", "preview_chars": 800 })),
        auto_virtualize: Some(true),
        virtualize_threshold: Some(600),
        tombstone_observations: Some(true),
        tombstone_threshold: Some(150),
        ..Default::default()
    },
    AgentHandlers::default(),
    None,
)?;
println!("{}", response.content);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
provider := ish.ModelConfigProviderOpenaiChat
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:    new("log_reader"),
	Model:        &ish.ModelConfig{Provider: &provider, Name: new("gpt-4o-mini")},
	SystemPrompt: new("Inspect logs and report the relevant findings."),
	UserPrompt:   new("Review the latest logs."),
	// ContextOffload takes the Rust schema's keys.
	ContextOffload: map[string]any{
		"max_bytes":     32_000,
		"offload_dir":   ".offload",
		"preview_chars": 800,
	},
	AutoVirtualize:        new(true),
	VirtualizeThreshold:   new(int64(600)),
	TombstoneObservations: new(true),
	TombstoneThreshold:    new(int64(150)),
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "log_reader",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Inspect logs and report the relevant findings.",
    UserPrompt = "Review the latest logs.",
    ContextOffload = JsonSerializer.SerializeToElement(new { max_bytes = 32_000, offload_dir = ".offload", preview_chars = 800 }),
    AutoVirtualize = true,
    VirtualizeThreshold = 600,
    TombstoneObservations = true,
    TombstoneThreshold = 150,
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;

var response = client.agentRun(new AgentRunRequest()
    .withAgentName("log_reader")
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withSystemPrompt("Inspect logs and report the relevant findings.")
    .withUserPrompt("Review the latest logs.")
    .withContextOffload(new ObjectMapper().createObjectNode()
        .put("max_bytes", 32_000)
        .put("offload_dir", ".offload")
        .put("preview_chars", 800))
    .withAutoVirtualize(true)
    .withVirtualizeThreshold(600L)
    .withTombstoneObservations(true)
    .withTombstoneThreshold(150L), new AgentHandlers(), null);
System.out.println(response.content());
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
one or more of these stages to keep prompts focused while preserving access to
the full result.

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
