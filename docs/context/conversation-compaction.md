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
`Context`.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(
    model="openai:gpt-4o-mini",
    instructions="Help with the task and preserve important facts from the conversation.",
    context_compaction=True,
    compaction_turn_threshold=12,
    context_window_tokens=32_768,
)
print(agent.run("Continue the current task.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  model: "openai:gpt-4o-mini",
  instructions: "Help with the task and preserve important facts from the conversation.",
  context_compaction: true,
  compaction_turn_threshold: 12,
  context_window_tokens: 32_768,
});
console.log(agent.run("Continue the current task.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new()
        .model("openai:gpt-4o-mini")
        .instructions("Help with the task and preserve important facts from the conversation.")
        .context_compaction(true)
        .compaction_turn_threshold(12)
        .context_window_tokens(32_768);
    println!("{}", agent.run("Continue the current task.")?.content);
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
	agent := ish.Agent{
		Model:                   "openai:gpt-4o-mini",
		Instructions:            new("Help with the task and preserve important facts from the conversation."),
		ContextCompaction:       true,
		CompactionTurnThreshold: new(12),
		ContextWindowTokens:     new(32_768),
	}
	fmt.Println(must(agent.Run("Continue the current task.")).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent
{
    Model = "openai:gpt-4o-mini",
    Instructions = "Help with the task and preserve important facts from the conversation.",
    ContextCompaction = true,
    CompactionTurnThreshold = 12,
    ContextWindowTokens = 32_768,
};
Console.WriteLine(agent.Run("Continue the current task.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

public final class LongConversation {
  public static void main(String[] args) throws Exception {
    var agent = new Agent()
        .withModel("openai:gpt-4o-mini")
        .withInstructions("Help with the task and preserve important facts from the conversation.")
        .withContextCompaction(true)
        .withCompactionTurnThreshold(12)
        .withContextWindowTokens(32_768);
    System.out.println(agent.run("Continue the current task.").getContent());
  }
}
```

  </TabItem>
</Tabs>

Compaction is off by default. Enable it when long conversations approach the model's context limit. The runtime keeps the opening instructions and recent turns, archives older complete exchanges, and can retrieve archived details when the agent needs them. Shared values in a `Context` are separate and are not removed by conversation compaction.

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

## Compaction is an agent setting

Compaction is configured only through the `Agent` members shown above
(`context_compaction`, `compaction_turn_threshold`, `context_window_tokens`).
The Rust message compactor that does the work is internal: no SDK exposes a
separate compactor class or a standalone compaction call. Because the members
belong to the agent, every run of that agent compacts the same way, and the
behaviour is identical in all six SDKs.

## When to use compaction

Enable compaction on the agent (and optionally `context_window_tokens`) for long conversations.
ISH saves older turns outside the active prompt and can retrieve them later if
needed. Keep critical rules in the agent's `instructions` or a `Context` rather than
relying only on old chat messages. Use [tool output management](./tool-output-management)
to keep large tool results from filling the conversation.
