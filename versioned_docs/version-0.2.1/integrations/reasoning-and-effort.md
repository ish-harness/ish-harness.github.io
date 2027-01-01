---
id: reasoning-and-effort
title: Reasoning and effort
description: "How ish sends a model's earlier reasoning back on every turn, how the effort setting maps to each provider, and what reasoning tokens are reported."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Reasoning replay and effort

Reasoning models think before they answer, and on a tool-using task they work better when they can see their earlier
thinking. If a harness drops it between turns, the model starts each turn without the reasoning it had, and the same task
takes more calls and costs more. ish sends the model's earlier reasoning back to it, on every turn, in the form it came.

## Reasoning is sent back

The reasoning of every earlier turn is kept in the conversation and sent back unchanged, in the field and shape the
provider used:

| Provider API | What is kept and sent back |
| :--- | :--- |
| Chat Completions | `reasoning`, `reasoning_content` or `reasoning_details` (including fragments streamed by index), in the same field, on every assistant turn |
| Responses | Encrypted reasoning items (`include: ["reasoning.encrypted_content"]`), in order with the function calls |
| Anthropic | Thinking blocks with their signatures |
| Gemini | `thought` parts and each part's `thoughtSignature`, in the model turn they came in |

Reasoning survives the history you read back, compaction (for the turns kept verbatim), session load and resume. In the
message content it is a typed `reasoning` part next to the `text` and `image` parts.

Self-hosted servers whose chat template decides what to keep can ask for all of it with the `preserve_thinking` model
option; ish sends `chat_template_kwargs: {"preserve_thinking": true}` in the Chat Completions body. With
any other provider the option is a configuration error.

A provider that omits or rejects reasoning still works; nothing is required of it.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(name="thinker", model="openai:gpt-4o-mini")
result = agent.run("Which is larger, 9.11 or 9.9?")
for message in result.history:
    for part in message.get("content") or []:
        if part["type"] == "reasoning":
            print(message["role"], "reasoning:", part.get("text"))
print(result.content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ name: "thinker", model: "openai:gpt-4o-mini" });
const result = agent.run("Which is larger, 9.11 or 9.9?");
for (const message of result.history) {
  for (const part of message.content ?? []) {
    if (part.type === "reasoning" && "text" in part) {
      console.log(message.role, "reasoning:", part.text);
    }
  }
}
console.log(result.content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ContentPart;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new().name("thinker").model("openai:gpt-4o-mini");
    let result = agent.run("Which is larger, 9.11 or 9.9?")?;
    for message in &result.history {
        for part in message.content.iter().flatten() {
            if let ContentPart::ReasoningPart(reasoning) = part {
                println!("{} reasoning: {:?}", message.role, reasoning.text);
            }
        }
    }
    println!("{}", result.content);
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
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func main() {
	agent := ish.Agent{Name: new("thinker"), Model: "openai:gpt-4o-mini"}
	result, err := agent.Run("Which is larger, 9.11 or 9.9?")
	if err != nil {
		panic(err)
	}
	for _, message := range result.History {
		if message.Content == nil {
			continue
		}
		for _, part := range *message.Content {
			if reasoning, ok := part.(types.ReasoningPart); ok && reasoning.Text != nil {
				fmt.Println(message.Role, "reasoning:", *reasoning.Text)
			}
		}
	}
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var agent = new Agent { Name = "thinker", Model = "openai:gpt-4o-mini" };
var result = agent.Run("Which is larger, 9.11 or 9.9?");
foreach (var message in result.History)
{
    foreach (var part in message.Content ?? [])
    {
        if (part is ReasoningPart reasoning)
        {
            Console.WriteLine($"{message.Role} reasoning: {reasoning.Text}");
        }
    }
}
Console.WriteLine(result.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.ReasoningPart;

var agent = new Agent().withName("thinker").withModel("openai:gpt-4o-mini");
var result = agent.run("Which is larger, 9.11 or 9.9?");
for (var message : result.getHistory()) {
    if (message.getContent() == null) {
        continue;
    }
    for (var part : message.getContent()) {
        if (part instanceof ReasoningPart reasoning) {
            System.out.println(message.getRole() + " reasoning: " + reasoning.getText());
        }
    }
}
System.out.println(result.getContent());
```

  </TabItem>
</Tabs>

## Effort

The effort setting says how much a model should think. It is sent on every model call of the run, including compaction
summaries and retries.

| Provider API | What `effort` becomes |
| :--- | :--- |
| Chat Completions | `reasoning_effort`, the string as you wrote it |
| Responses | `reasoning.effort`, the string as you wrote it |
| Gemini | `thinkingConfig`: `thinkingLevel` on models that have levels, otherwise a `thinkingBudget` of 4,096 (low), 16,384 (medium) or 32,768 (high; at most 24,576 on the 2.5 Flash models) |
| Anthropic | Adaptive thinking with `output_config.effort` on models that have it, otherwise `thinking: {type: "enabled", budget_tokens}` with the same budgets |

For Gemini and Anthropic: `minimal` means `low`, and `xhigh` and `max` mean `high`. Anthropic models with adaptive
thinking take `max` as it is, and `xhigh` where the model has that level. Any other value is a configuration
error (`invalid_argument`) that names the accepted ones, raised before any request. Chat Completions and Responses pass any string through.
`default` sends no effort field to any provider; so does leaving the setting unset.

The budget never exceeds the reply limit minus 1,024. When the reply limit is below 2,048, no thinking is sent, and a
`thinking_skipped` warning event says so. For Gemini and Anthropic, `none` and `off` turn thinking off where the model
allows it. A model that always thinks gets its lowest level, except Gemini 2.5 Pro, which gets no thinking field and
thinks by its own default. Summary calls for [compaction](../context/conversation-compaction)
cap the budget at 4,096; models with levels or adaptive thinking get `low` there.

```sh
ish code run --task-file ./task.md --provider-api anthropic --effort high
ish code run --task-file ./task.md --provider-api anthropic --effort extreme   # exit status 2, before any request
```

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, ModelConfig, ProviderKind

config = ModelConfig(
    provider=ProviderKind.OPENAI_CHAT,
    name="gpt-4o-mini",
    reasoning_effort="high",
)
agent = Agent(name="thinker", model_config=config)
result = agent.run("Which is larger, 9.11 or 9.9?")
print(result.content)
for warning in result.warnings:
    print(warning.code, warning.message)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, ModelConfig, ProviderKind } from "ish-harness";

const config: ModelConfig = {
  provider: ProviderKind.OPENAI_CHAT,
  name: "gpt-4o-mini",
  reasoning_effort: "high",
};
const agent = new Agent({ name: "thinker", model_config: config });
const result = agent.run("Which is larger, 9.11 or 9.9?");
console.log(result.content);
for (const warning of result.warnings) {
  console.log(warning.code, warning.message);
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, ModelConfig, ProviderKind};

fn main() -> Result<(), Error> {
    let config = ModelConfig::new()
        .provider(ProviderKind::OPENAI_CHAT)
        .name("gpt-4o-mini")
        .reasoning_effort("high");
    let agent = Agent::new().name("thinker").model_config(config);
    let result = agent.run("Which is larger, 9.11 or 9.9?")?;
    println!("{}", result.content);
    for warning in &result.warnings {
        println!("{} {}", warning.code, warning.message);
    }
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

func main() {
	agent := ish.Agent{
		Name: new("thinker"),
		ModelConfig: &ish.ModelConfig{
			Provider:        new(ish.ProviderKindOpenaiChat),
			Name:            new("gpt-4o-mini"),
			ReasoningEffort: new("high"),
		},
	}
	result, err := agent.Run("Which is larger, 9.11 or 9.9?")
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
	for _, warning := range result.Warnings {
		fmt.Println(warning.Code, warning.Message)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent
{
    Name = "thinker",
    ModelConfig = new ModelConfig
    {
        Provider = ProviderKind.OpenaiChat,
        Name = "gpt-4o-mini",
        ReasoningEffort = "high",
    },
};
var result = agent.Run("Which is larger, 9.11 or 9.9?");
Console.WriteLine(result.Content);
foreach (var warning in result.Warnings)
{
    Console.WriteLine($"{warning.Code} {warning.Message}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

var config = new ModelConfig()
    .withProvider(ProviderKind.OPENAI_CHAT)
    .withName("gpt-4o-mini")
    .withReasoningEffort("high");
var agent = new Agent().withName("thinker").withModelConfig(config);
var result = agent.run("Which is larger, 9.11 or 9.9?");
System.out.println(result.getContent());
for (var warning : result.getWarnings()) {
    System.out.println(warning.getCode() + " " + warning.getMessage());
}
```

  </TabItem>
</Tabs>

### Readable reasoning

With an effort set, ish asks Anthropic and Gemini for readable summaries of the model's reasoning. Set
`reasoning_display` to `omitted` on the model configuration to get none; the default is `summarized`. The setting has no
effect without `reasoning_effort`, or on Chat Completions and Responses requests. It does not change what is billed or the
reasoning that is sent back.

### Thinking blocks that are left out

Anthropic binds a thinking block to the conversation before it. When that history was rewritten, for example by a
compaction, ish leaves out the blocks that no longer fit, and a `thinking_dropped` warning says how many. A run reports it
once.

## Reasoning tokens

Usage reports reasoning tokens for each provider that gives a count: Responses `output_tokens_details.reasoning_tokens`,
Chat Completions `completion_tokens_details.reasoning_tokens`, and Gemini's `thoughtsTokenCount` (which stays inside the
completion tokens, which are what is billed, and is also reported as reasoning tokens). For Anthropic it is
`output_tokens_details.thinking_tokens`; that thinking is also part of `output_tokens`. A provider that sends no count is
reported as 0. Cached and cache-write tokens
are reported too; see `ModelUsage` in the [0.2.1 migration notes](../migration#021-changes).

## No default temperature

ish sends no temperature unless you set one. A value you set is sent, and if the provider rejects it, you get the
provider's error; ish does not retry without it.

Anthropic is the exception, because its models limit the temperature:

- Models from Claude Opus 4.7 on, and a Claude name ish does not know (except a Claude 3 name), accept only 1. ish does
  not send another value to them, and a `temperature_dropped` warning says so, once a run.
- Claude 4.5 and 4.6 accept another value only without thinking. With an effort set as well, ish sends both, and the
  provider's error is returned. Set the temperature to 1, or leave one of the two out.

A name that is not a Claude model's, such as another vendor's model behind the Messages protocol, gets the temperature
you set.
