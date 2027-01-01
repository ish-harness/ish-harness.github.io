---
id: models
title: Model Provider Reference
description: "Reference for model providers, configuration, request options, and supported model behavior in ISH."
slug: /api-reference/models
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Model Providers

All six SDKs route model calls through the shared Rust runtime. Supported
providers (`ProviderKind`) are:

- OpenAI-compatible APIs (`openai_chat`, `openai_responses`);
- Anthropic (`anthropic`);
- Google Gemini (`gemini`);
- ordered fallbacks (`ModelConfig.providers`).

An agent names its model in one of two members. `model` is a string such as
`"openai:gpt-4o-mini"`: Rust parses the provider prefix and the model name.
`model_config` is the full `ModelConfig` (`provider`, `name`, `base_url`,
`api_key`, `timeout`, `retry_attempts`, `reasoning_display`, `max_output_tokens`, `providers`, and
the other provider settings). Rust refuses an agent that sets both. An empty `model` (`""`) is the same as leaving it
out, also beside `model_config`; with neither, the agent uses the default model.

What the agent's own model is refused for is `invalid_argument`, in a run, its stream, `model.generate` and the turn of
a session. Examples are an unknown `provider`, a timeout or retry back-off that is not above zero, an
`sse_max_line_bytes` of 0, a `context_window_tokens` below 4, and a `reasoning_effort` that an `anthropic` or `gemini`
model does not take.

The members of `model_config`'s `extra` are sent as given in the body of every request of a built-in provider, also for
sub-agents, draft models and cascade members (for a cascade, set them on each member). ish refuses a name that it writes
itself (such as `messages`, `max_tokens` or `tools`), a member of `ModelConfig` and a name that `extra_body` sets too.
The texts of `extra` and `extra_body` are masked in provider errors and stored sessions when the name says it holds a
credential or the text has 16 characters or more. See [the migration guide](../migration) for the full list.

For offline tests, give the agent a host model function (`model_handler`) in
every SDK. Keep provider keys in environment variables or secure runtime
configuration rather than source code.

## Call a model directly

`Model` is a value like `Agent`: its one required member is the model string,
and `generate(prompt)` sends a single model request without the agent loop. It
returns the provider's response (a `types.ModelGenerateResponse`).

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Model

print(Model("openai:gpt-4o-mini").generate("Say hello."))
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Model } from "ish-harness";

console.log(new Model("openai:gpt-4o-mini").generate("Say hello."));
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Model;

fn main() -> Result<(), Error> {
    println!("{:?}", Model::new("openai:gpt-4o-mini").generate("Say hello.")?);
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
	response, err := ish.Model{Model: "openai:gpt-4o-mini"}.Generate("Say hello.")
	if err != nil {
		panic(err)
	}
	fmt.Println(response)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

Console.WriteLine(new Model("openai:gpt-4o-mini").Generate("Say hello."));
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.Model;

System.out.println(new Model("openai:gpt-4o-mini").generate("Say hello."));
```

</TabItem>
</Tabs>

## Provider cascades (`ModelConfig.providers`)

A cascade lists providers in fallback order in the `providers` member of the
model configuration. Each entry (a `types.ModelProvider`, always an object) has a `provider` and
a `model` (and may carry its own `base_url`, `api_key`, `timeout` and retry settings). Nothing else stands beside
`providers`, and the agent's `timeout` limits each entry that sets none.
The Rust runtime evaluates it:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent, ModelConfig

model_config = ModelConfig(providers=[
    {"provider": "openai_chat", "model": "gpt-4o-mini"},
    {"provider": "anthropic", "model": "claude-sonnet-4-6"},
    {"provider": "gemini", "model": "gemini-2.5-flash"},
])
agent = Agent(name="assistant", model_config=model_config, instructions="Be concise.")
print(agent.run("Explain failover cascades in one sentence.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, type ModelConfig } from "ish-harness";

const modelConfig: ModelConfig = {
  providers: [
    { provider: "openai_chat", model: "gpt-4o-mini" },
    { provider: "anthropic", model: "claude-sonnet-4-6" },
    { provider: "gemini", model: "gemini-2.5-flash" },
  ],
};
const agent = new Agent({ name: "assistant", model_config: modelConfig, instructions: "Be concise." });
console.log(agent.run("Explain failover cascades in one sentence.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ModelProvider;
use ish_harness::{Agent, ModelConfig, ProviderKind};

fn main() -> Result<(), Error> {
    let model_config = ModelConfig::new().providers([
        ModelProvider::new().provider(ProviderKind::OPENAI_CHAT).model("gpt-4o-mini"),
        ModelProvider::new().provider(ProviderKind::ANTHROPIC).model("claude-sonnet-4-6"),
        ModelProvider::new().provider(ProviderKind::GEMINI).model("gemini-2.5-flash"),
    ]);
    let agent = Agent::new().name("assistant").model_config(model_config).instructions("Be concise.");
    println!("{}", agent.run("Explain failover cascades in one sentence.")?.content);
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
	agent := ish.Agent{
		Name: new("assistant"),
		ModelConfig: &ish.ModelConfig{Providers: new([]types.ModelProvider{
			{Provider: new(ish.ProviderKindOpenaiChat), Model: "gpt-4o-mini"},
			{Provider: new(ish.ProviderKindAnthropic), Model: "claude-sonnet-4-6"},
			{Provider: new(ish.ProviderKindGemini), Model: "gemini-2.5-flash"},
		})},
		Instructions: new("Be concise."),
	}
	result, err := agent.Run("Explain failover cascades in one sentence.")
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent
{
    Name = "assistant",
    ModelConfig = new ModelConfig
    {
        Providers =
        [
            new() { Provider = "openai_chat", Model = "gpt-4o-mini" },
            new() { Provider = "anthropic", Model = "claude-sonnet-4-6" },
            new() { Provider = "gemini", Model = "gemini-2.5-flash" },
        ],
    },
    Instructions = "Be concise.",
};
Console.WriteLine(agent.Run("Explain failover cascades in one sentence.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;
import io.github.ishharness.types.ModelProvider;
import java.util.List;

var modelConfig = new ModelConfig().withProviders(List.of(
    new ModelProvider().withProvider(ProviderKind.OPENAI_CHAT).withModel("gpt-4o-mini"),
    new ModelProvider().withProvider(ProviderKind.ANTHROPIC).withModel("claude-sonnet-4-6"),
    new ModelProvider().withProvider(ProviderKind.GEMINI).withModel("gemini-2.5-flash")));
var agent = new Agent().withName("assistant").withModelConfig(modelConfig).withInstructions("Be concise.");
System.out.println(agent.run("Explain failover cascades in one sentence.").getContent());
```

</TabItem>
</Tabs>

A cascade sets the fallback order. Failure classification and the retry policy
decide when the runtime moves to the next provider. A cascade does not
guarantee uninterrupted provider availability.

## Offline model tests

Run unit tests without network requests by giving the agent an in-process
model: a plain function in the agent's `model_handler` member (or
`async_model_handler` for an asynchronous function; Rust refuses an agent that
sets both). The function answers each model request of the run with a
`types.ModelResponse`, so the agent loop, tools, and policies run exactly as
they do against a provider.

| Language | Offline model member |
| --- | --- |
| Python | `Agent(model_handler=generate)` |
| TypeScript | `new Agent({ model_handler: generate })` |
| Rust | `Agent::new().model_handler(generate)` |
| Go | `ish.Agent{ModelHandler: generate}` |
| C# | `new Agent { ModelHandler = Generate }` |
| Java | `new Agent().withModelHandler(...)` |

See [Model integrations](../integrations/models) for structured decisions,
endpoint options, retry settings, and pricing rates.

## Decisions (`model.decide`)

All SDKs expose Rust's `model.decide` as the static method
`Decisions.decide(text, questions)` (`Decisions.Decide` in Go and C#). The
optional members of `types.ModelDecideRequest` are named options of the call
(`DecideWith` in Go, `decide_with` in Rust, a `ModelDecideRequest` argument
in Java).
Questions are tagged JSON objects:

- `{type: "predicate", name, instructions}`
- `{type: "choice", name, instructions, choices: string[]}`
- `{type: "score", name, instructions, levels: string[]}`

See [the integration examples](../integrations/models) for all six language
snippets.
