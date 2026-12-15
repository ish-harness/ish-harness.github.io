---
id: conversation-compaction
title: Dialogue Compaction
description: "Learn how ISH reduces older dialogue while retaining useful information for longer agent runs."
sidebar_position: 4
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Keep long conversations manageable

Long-running agents can outgrow the amount of conversation a model can read at
once. Compaction saves older turns separately so the agent can continue with
recent messages and retrieve earlier details when needed. It is different from
shortening a large tool result or saving shared application data in
`ContextStore`.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(
    model="gpt-4o-mini",
    instructions="Help with the task and preserve important facts from the conversation.",
    context_compaction=True,
    compaction_turn_threshold=12,
    context_window_tokens=32_768,
)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, type AgentOptions } from "ish-harness";

const agent = new Agent();
const options: AgentOptions = {
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions:
    "Help with the task and preserve important facts from the conversation.",
  context_compaction: true,
  compaction_turn_threshold: 12,
  context_window_tokens: 32_768,
};
const result = await agent.runAsync("Continue the current task.", options);
console.log(result.content);
agent.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::{Agent, OpenAIModel, RunnerConfig};

let config = RunnerConfig {
    context_compaction: true,
    compaction_turn_threshold: 12,
    context_window_tokens: Some(32_768),
    ..RunnerConfig::default()
};

let agent = Agent::builder(Arc::new(model))
    .instructions("Help with the task and preserve important facts from the conversation.")
    .config(config)
    .build()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
result, err := client.Run(ctx, ish.AgentRequest{Request: ish.AgentRunRequest{
	Model:                   &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	SystemPrompt:            new("Help with the task and preserve important facts from the conversation."),
	UserPrompt:              new("Continue the current task."),
	ContextCompaction:       new(true),
	CompactionTurnThreshold: new(int64(12)),
	ContextWindowTokens:     new(int64(32_768)),
}})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
var result = client.Run(new AgentRunRequest
{
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Help with the task and preserve important facts from the conversation.",
    UserPrompt = "Continue the current task.",
    ContextCompaction = true,
    CompactionTurnThreshold = 12,
    ContextWindowTokens = 32_768,
});
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;

try (var client = IshClient.load();
     var request = new IshClient.AgentRequest(
             "gpt-4o-mini",
             "Help with the task and preserve important facts from the conversation.",
             "Continue the current task.")
             .provider("openai_chat")
             .contextCompaction(true)
             .compactionTurnThreshold(12)
             .contextWindowTokens(32_768)) {
  var result = client.run(request);
  System.out.println(result.path("content").asText());
}
```

  </TabItem>
</Tabs>

Compaction is off by default. Enable it when long conversations approach the model's context limit. The runtime keeps the opening instructions and recent turns, archives older complete exchanges, and can retrieve archived details when the agent needs them. Shared values in `ContextStore` are separate and are not removed by conversation compaction.

```mermaid
flowchart LR
    History[Conversation] --> Keep[Keep recent turns]
    History --> Archive[Archive older turns]
    Keep --> Prompt[Build next prompt]
    Archive --> Read[Retrieve when needed]
    Read --> Prompt
```

## When compaction runs

Choose a turn threshold, a context-window budget, or both. The runtime compacts before sending a prompt that is likely to exceed the configured budget. Compaction preserves complete tool-call exchanges, so a prompt never contains a tool result without its matching request.

## What stays available

The opening instructions and recent turns remain in the prompt. Older turns stay in the archive and can be read in pages. If you also enable tool-result offloading, that feature shortens individual tool outputs; it does not replace conversation archival.

## Manual compaction

Every SDK also exposes the standalone Rust message compactor:

| SDK | Entry point |
| --- | --- |
| Python, TypeScript, Go, C#, Java | `ContextCompactor.compact` (the `context.compact_messages` operation) |
| Rust | `ish_harness::context::compact_messages` and `compact_messages_recoverable` |

Defaults are `max_messages = 40`, `keep_first = 2`, and `keep_last = 20`.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import ContextCompactor

messages = [
    {"role": "user", "content": "first"},
    {"role": "assistant", "content": "middle"},
    {"role": "user", "content": "last"},
]
compacted = ContextCompactor().compact(
    messages=messages, max_messages=2, keep_first=1, keep_last=1
)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextCompactor, IshClient } from "ish-harness";

const client = new IshClient();
const compacted = new ContextCompactor(client).compact({
  messages: [
    { role: "user", content: "first" },
    { role: "assistant", content: "middle" },
    { role: "user", content: "last" },
  ],
  maxMessages: 2,
  keepFirst: 1,
  keepLast: 1,
});
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::context::compact_messages;
use ish_harness::types::ChatMessage;

let messages = vec![
    ChatMessage::user("first"),
    ChatMessage::assistant("middle"),
    ChatMessage::user("last"),
];
let compacted = compact_messages(messages, 2, 1, 1);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
compacted, err := ish.NewContextCompactor(client).Compact(ish.ContextCompactMessagesRequest{
	Messages: []ish.ContextCompactMessagesRequestMessagesItem{
		{Role: "user", Content: new("first")},
		{Role: "assistant", Content: new("middle")},
		{Role: "user", Content: new("last")},
	},
	MaxMessages: new(int64(2)),
	KeepFirst:   new(int64(1)),
	KeepLast:    new(int64(1)),
})
if err != nil {
	panic(err)
}
fmt.Println(string(*compacted)) // the compacted messages as JSON
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
var compacted = new ContextCompactor(client).Compact(new ContextCompactMessagesRequest
{
    Messages =
    [
        new ContextCompactMessagesRequestMessagesItem { Role = "user", Content = "first" },
        new ContextCompactMessagesRequestMessagesItem { Role = "assistant", Content = "middle" },
        new ContextCompactMessagesRequestMessagesItem { Role = "user", Content = "last" },
    ],
    MaxMessages = 2,
    KeepFirst = 1,
    KeepLast = 1,
});
Console.WriteLine(compacted); // the compacted messages as JSON
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ContextCompactMessagesRequest;
import io.github.ishharness.ContextCompactor;
import io.github.ishharness.ContextCompactMessagesRequestMessagesItem;
import io.github.ishharness.IshClient;
import java.util.List;

try (var client = IshClient.load()) {
  var compacted = new ContextCompactor(client.ops()).compact(ContextCompactMessagesRequest.builder()
      .messages(List.of(
          ContextCompactMessagesRequestMessagesItem.builder().role("user").content("first").build(),
          ContextCompactMessagesRequestMessagesItem.builder().role("assistant").content("middle").build(),
          ContextCompactMessagesRequestMessagesItem.builder().role("user").content("last").build()))
      .maxMessages(2L)
      .keepFirst(1L)
      .keepLast(1L)
      .build());
  System.out.println("Compacted message count: " + compacted.size());
}
```

  </TabItem>
</Tabs>

## When to use compaction

Enable compaction (and optionally `context_window_tokens`) for long conversations.
ISH saves older turns outside the active prompt and can retrieve them later if
needed. Keep critical rules in system instructions or `ContextStore` rather than
relying only on old chat messages. Use [tool output management](./tool-output-management)
to keep large tool results from filling the conversation.
