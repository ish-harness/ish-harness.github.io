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
from ish import Agent, AgentRequest

agent = Agent(
    request=AgentRequest(
        agent_name="log_reader",
        model="gpt-4o-mini",
        instructions="Inspect logs and report the relevant findings.",
        context_offload={
            "max_bytes": 32_000,
            "offload_dir": ".offload",
            "preview_chars": 800,
        },
        auto_virtualize=True,
        virtualize_threshold=600,
        tombstone_observations=True,
        tombstone_threshold=150,
    ),
)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, type AgentRequest, IshClient } from "ish-harness";

const ish = new IshClient();

const options: Partial<AgentRequest> = {
  agent_name: "log_reader",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Inspect logs and report the relevant findings.",
  context_offload: {
    max_bytes: 32_000,
    offload_dir: ".offload",
    preview_chars: 800,
  },
  auto_virtualize: true,
  virtualize_threshold: 600,
  tombstone_observations: true,
  tombstone_threshold: 150,
};
const agent = new Agent(ish, options);
const result = await agent.runAsync("Review the latest logs.");
console.log(result.content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::{runner::ContextOffloadConfig, Agent, BlobTable, OpenAIModel, RunnerConfig};

let config = RunnerConfig {
    context_offload: Some(ContextOffloadConfig {
        max_bytes: 32_000,
        offload_dir: ".offload".to_string(),
        preview_chars: 800,
    }),
    blob_table: Some(BlobTable::new(None::<&str>)),
    auto_virtualize: true,
    virtualize_threshold: 600,
    tombstone_observations: true,
    tombstone_threshold: 150,
    ..RunnerConfig::default()
};

let agent = Agent::builder(Arc::new(model))
    .instructions("Inspect logs and report the relevant findings.")
    .config(config)
    .build()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
result, err := client.Run(ctx, ish.AgentRequest{
	Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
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
})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = new IshClient();
var result = client.Run(new AgentRequest
{
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Inspect logs and report the relevant findings.",
    UserPrompt = "Review the latest logs.",
    ContextOffload = JsonSerializer.SerializeToElement(new
    {
        max_bytes = 32_000,
        offload_dir = ".offload",
        preview_chars = 800,
    }),
    AutoVirtualize = true,
    VirtualizeThreshold = 600,
    TombstoneObservations = true,
    TombstoneThreshold = 150,
});
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;

try (var client = new IshClient()) {
  var request = new IshClient.AgentRequest( "gpt-4o-mini", "Inspect logs and report the relevant findings.", "Review the latest logs.") .autoVirtualize(true) .virtualizeThreshold(600) .contextOffload(new ObjectMapper().createObjectNode() .put("max_bytes", 32_000) .put("offload_dir", ".offload") .put("preview_chars", 800)) .tombstoneObservations(true) .tombstoneThreshold(150);
  var result = client.run(request);
  System.out.println(result.path("content").asText());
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
