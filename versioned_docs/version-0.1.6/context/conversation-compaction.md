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
from ish import AgentHandlers, AgentRunRequest, ModelConfig

response = client.agent_run(
    AgentRunRequest(
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        system_prompt="Help with the task and preserve important facts from the conversation.",
        user_prompt="Continue the current task.",
        context_compaction=True,
        compaction_turn_threshold=12,
        context_window_tokens=32_768,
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
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    system_prompt: "Help with the task and preserve important facts from the conversation.",
    user_prompt: "Continue the current task.",
    context_compaction: true,
    compaction_turn_threshold: 12,
    context_window_tokens: 32_768,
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
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        system_prompt: Some("Help with the task and preserve important facts from the conversation.".into()),
        user_prompt: Some("Continue the current task.".into()),
        context_compaction: Some(true),
        compaction_turn_threshold: Some(12),
        context_window_tokens: Some(32_768),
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
	Model:                   &ish.ModelConfig{Provider: &provider, Name: new("gpt-4o-mini")},
	SystemPrompt:            new("Help with the task and preserve important facts from the conversation."),
	UserPrompt:              new("Continue the current task."),
	ContextCompaction:       new(true),
	CompactionTurnThreshold: new(int64(12)),
	ContextWindowTokens:     new(int64(32_768)),
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var response = client.AgentRun(new AgentRunRequest
{
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Help with the task and preserve important facts from the conversation.",
    UserPrompt = "Continue the current task.",
    ContextCompaction = true,
    CompactionTurnThreshold = 12,
    ContextWindowTokens = 32_768,
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var response = client.agentRun(new AgentRunRequest()
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withSystemPrompt("Help with the task and preserve important facts from the conversation.")
    .withUserPrompt("Continue the current task.")
    .withContextCompaction(true)
    .withCompactionTurnThreshold(12L)
    .withContextWindowTokens(32_768L), new AgentHandlers(), null);
System.out.println(response.content());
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

Every SDK also exposes the standalone Rust message compactor as one operation on the client, `context_compact_messages` (`contextCompactMessages` in TypeScript and Java, `ContextCompactMessages` in Go and C#), with an async form in every SDK. The `ContextCompactor` class wraps the same call. Defaults are `max_messages = 40`, `keep_first = 2`, and `keep_last = 20`.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import ContextCompactMessagesRequest, ContextCompactMessagesRequestMessagesItem

compacted = client.context_compact_messages(
    ContextCompactMessagesRequest(
        messages=[
            ContextCompactMessagesRequestMessagesItem(role="user", content="first"),
            ContextCompactMessagesRequestMessagesItem(role="assistant", content="middle"),
            ContextCompactMessagesRequestMessagesItem(role="user", content="last"),
        ],
        max_messages=2,
        keep_first=1,
        keep_last=1,
    )
)
print(compacted)  # the compacted messages
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient } from "ish-harness";

const client = IshClient.open({});
const compacted = client.contextCompactMessages({
  messages: [
    { role: "user", content: "first" },
    { role: "assistant", content: "middle" },
    { role: "user", content: "last" },
  ],
  max_messages: 2,
  keep_first: 1,
  keep_last: 1,
});
console.log(compacted); // the compacted messages
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{ContextCompactMessagesRequest, ContextCompactMessagesRequestMessagesItem};

let item = |role: &str, content: &str| ContextCompactMessagesRequestMessagesItem {
    role: Some(role.into()),
    content: Some(content.into()),
    ..Default::default()
};
let compacted = client.context_compact_messages(ContextCompactMessagesRequest {
    messages: Some(vec![item("user", "first"), item("assistant", "middle"), item("user", "last")]),
    max_messages: Some(2),
    keep_first: Some(1),
    keep_last: Some(1),
})?;
println!("{compacted}"); // the compacted messages
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
item := func(role, content string) ish.ContextCompactMessagesRequestMessagesItem {
	return ish.ContextCompactMessagesRequestMessagesItem{Role: &role, Content: &content}
}
compacted, err := client.ContextCompactMessages(ish.ContextCompactMessagesRequest{
	Messages:    []ish.ContextCompactMessagesRequestMessagesItem{item("user", "first"), item("assistant", "middle"), item("user", "last")},
	MaxMessages: new(int64(2)),
	KeepFirst:   new(int64(1)),
	KeepLast:    new(int64(1)),
})
if err != nil {
	panic(err)
}
fmt.Println(compacted) // the compacted messages
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var compacted = client.ContextCompactMessages(new ContextCompactMessagesRequest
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
Console.WriteLine(compacted); // the compacted messages
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

var compacted = client.contextCompactMessages(new ContextCompactMessagesRequest()
    .withMessages(List.of(
        new ContextCompactMessagesRequestMessagesItem().withRole("user").withContent("first"),
        new ContextCompactMessagesRequestMessagesItem().withRole("assistant").withContent("middle"),
        new ContextCompactMessagesRequestMessagesItem().withRole("user").withContent("last")))
    .withMaxMessages(2L)
    .withKeepFirst(1L)
    .withKeepLast(1L));
System.out.println(compacted); // the compacted messages
```

  </TabItem>
</Tabs>

## When to use compaction

Enable compaction (and optionally `context_window_tokens`) for long conversations.
ISH saves older turns outside the active prompt and can retrieve them later if
needed. Keep critical rules in system instructions or `ContextStore` rather than
relying only on old chat messages. Use [tool output management](./tool-output-management)
to keep large tool results from filling the conversation.
