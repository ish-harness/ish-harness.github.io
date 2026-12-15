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
providers are:

- OpenAI-compatible APIs (`openai_chat`, `openai_responses`);
- Anthropic (`anthropic`);
- Google Gemini (`gemini`);
- ordered fallbacks (`ModelConfig.providers`).

For offline tests, use a host model callback (`ModelHandler`) in every SDK. Keep
provider keys in environment variables or secure runtime configuration rather
than source code.

## Provider cascades (`ModelConfig.providers`)

A cascade lists providers in fallback order in the `providers` member of the
model configuration. Each entry has a `provider` and a `model` (and may carry its own
`base_url`, `api_key`, and retry settings). The Rust runtime evaluates it:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig, ModelConfigProvidersItem

model = ModelConfig(providers=[
    ModelConfigProvidersItem(provider="openai_chat", model="gpt-4o-mini"),
    ModelConfigProvidersItem(provider="anthropic", model="claude-sonnet-4-6"),
    ModelConfigProvidersItem(provider="gemini", model="gemini-2.5-flash"),
])
request = AgentRunRequest(
    agent_name="assistant",
    model=model,
    system_prompt="Be concise.",
    user_prompt="Explain failover cascades in one sentence.",
)
response = client.agent_run(request, AgentHandlers())
print(response.content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };
const response = client.agentRun({
  agent_name: "assistant",
  model: {
    providers: [
      { provider: "openai_chat", model: "gpt-4o-mini" },
      { provider: "anthropic", model: "claude-sonnet-4-6" },
      { provider: "gemini", model: "gemini-2.5-flash" },
    ],
  },
  system_prompt: "Be concise.",
  user_prompt: "Explain failover cascades in one sentence.",
}, handlers);
console.log(response.content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, ModelConfigProvidersItem};

let provider = |provider: &str, model: &str| ModelConfigProvidersItem {
    provider: Some(provider.into()),
    model: Some(model.into()),
    ..Default::default()
};
let request = AgentRunRequest {
    agent_name: Some("assistant".into()),
    model: Some(ModelConfig {
        providers: Some(vec![
            provider("openai_chat", "gpt-4o-mini"),
            provider("anthropic", "claude-sonnet-4-6"),
            provider("gemini", "gemini-2.5-flash"),
        ]),
        ..Default::default()
    }),
    system_prompt: Some("Be concise.".into()),
    user_prompt: Some("Explain failover cascades in one sentence.".into()),
    ..Default::default()
};
let response = client.agent_run(request, AgentHandlers::default(), None)?;
println!("{}", response.content);
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName: new("assistant"),
	Model: &ish.ModelConfig{Providers: []ish.ModelConfigProvidersItem{
		{Provider: new(ish.ModelConfigProvidersItemProviderOpenaiChat), Model: new("gpt-4o-mini")},
		{Provider: new(ish.ModelConfigProvidersItemProviderAnthropic), Model: new("claude-sonnet-4-6")},
		{Provider: new(ish.ModelConfigProvidersItemProviderGemini), Model: new("gemini-2.5-flash")},
	}},
	SystemPrompt: new("Be concise."),
	UserPrompt:   new("Explain failover cascades in one sentence."),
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
    AgentName = "assistant",
    Model = new ModelConfig
    {
        Providers =
        [
            new ModelConfigProvidersItem { Provider = "openai_chat", Model = "gpt-4o-mini" },
            new ModelConfigProvidersItem { Provider = "anthropic", Model = "claude-sonnet-4-6" },
            new ModelConfigProvidersItem { Provider = "gemini", Model = "gemini-2.5-flash" },
        ],
    },
    SystemPrompt = "Be concise.",
    UserPrompt = "Explain failover cascades in one sentence.",
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

var model = new ModelConfig().withProviders(List.of(
    new ModelConfigProvidersItem().withProvider(ModelConfigProvidersItemProvider.OPENAI_CHAT).withModel("gpt-4o-mini"),
    new ModelConfigProvidersItem().withProvider(ModelConfigProvidersItemProvider.ANTHROPIC).withModel("claude-sonnet-4-6"),
    new ModelConfigProvidersItem().withProvider(ModelConfigProvidersItemProvider.GEMINI).withModel("gemini-2.5-flash")));
var request = new AgentRunRequest()
    .withAgentName("assistant")
    .withModel(model)
    .withSystemPrompt("Be concise.")
    .withUserPrompt("Explain failover cascades in one sentence.");
System.out.println(client.agentRun(request, new AgentHandlers(), null).content());
```

</TabItem>
</Tabs>

A cascade sets the fallback order. Failure classification and the retry policy
decide when the runtime moves to the next provider. A cascade does not
guarantee uninterrupted provider availability.

## Offline model tests

Run unit tests without network requests by giving the agent an in-process
model. It is the `model` member of `AgentHandlers`, built with a blocking or an
asynchronous constructor:

| Language | Offline model |
| --- | --- |
| Python | `ModelHandler.blocking(generate)` or `ModelHandler.asynchronous(generate)`; `generate` receives a `HostModelRequest`, a `ModelChunks`, and a `Cancellation` |
| TypeScript | `ModelHandler.blocking(fn)` or `ModelHandler.asynchronous(fn)` as `handlers.model` |
| Rust | `ModelHandler::blocking(closure)` or `ModelHandler::asynchronous(closure)` as `AgentHandlers { model: Some(...) }` |
| Go | `ish.BlockingModelHandler(fn)` or `ish.AsynchronousModelHandler(fn)` as `AgentHandlers.Model` |
| C# | `ModelHandler.Blocking(fn)` or `ModelHandler.Asynchronous(fn)` as `AgentHandlers.Model` |
| Java | `ModelHandler.blocking(fn)` or `ModelHandler.asynchronous(fn)` through `AgentHandlers.withModel(...)` |

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelHandler, ModelResponse


def generate(request, chunks, cancellation):
    return ModelResponse(content="Fixed test response")


handlers = AgentHandlers(model=ModelHandler.blocking(generate))
response = client.agent_run(AgentRunRequest(agent_name="tester", user_prompt="Check pipeline"), handlers)
assert response.content == "Fixed test response"
print(response.content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { ModelHandler } from "ish-harness";

const handlers = {
  tools: [],
  workflows: [],
  hostSubagents: [],
  hostPersistence: {},
  model: ModelHandler.blocking(() => ({ content: "Fixed test response" })),
};
const response = client.agentRun({ agent_name: "tester", user_prompt: "Check pipeline" }, handlers);
if (response.content !== "Fixed test response") throw new Error("unexpected response");
console.log(response.content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelHandler, ModelResponse};

let handlers = AgentHandlers {
    model: Some(ModelHandler::blocking(|_request, _chunks, _cancel| {
        Ok(ModelResponse { content: Some("Fixed test response".into()), ..Default::default() })
    })),
    ..Default::default()
};
let request = AgentRunRequest {
    agent_name: Some("tester".into()),
    user_prompt: Some("Check pipeline".into()),
    ..Default::default()
};
let response = client.agent_run(request, handlers, None)?;
assert_eq!(response.content, "Fixed test response");
println!("{}", response.content);
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

model := ish.BlockingModelHandler(func(ctx context.Context, request ish.HostModelRequest, chunks *ish.ModelChunks) (ish.ModelResponse, error) {
	return ish.ModelResponse{Content: new("Fixed test response")}, nil
})
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:  new("tester"),
	UserPrompt: new("Check pipeline"),
}, ish.AgentHandlers{Model: &model})
if err != nil {
	panic(err)
}
if response.Content != "Fixed test response" {
	panic("unexpected response")
}
fmt.Println(response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var handlers = new AgentHandlers
{
    Model = ModelHandler.Blocking((request, chunks, cancellationToken) => new ModelResponse { Content = "Fixed test response" }),
};
var response = client.AgentRun(new AgentRunRequest { AgentName = "tester", UserPrompt = "Check pipeline" }, handlers);
if (response.Content != "Fixed test response") throw new Exception("unexpected response");
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var handlers = new AgentHandlers()
    .withModel(ModelHandler.blocking((request, chunks, cancel) -> new ModelResponse().withContent("Fixed test response")));
var request = new AgentRunRequest().withAgentName("tester").withUserPrompt("Check pipeline");
var response = client.agentRun(request, handlers, null);
if (!"Fixed test response".equals(response.content())) throw new IllegalStateException("unexpected response");
System.out.println(response.content());
```

</TabItem>
</Tabs>

See [Model integrations](../integrations/models) for structured decisions
(`model.decide`), endpoint options, retry settings, and pricing rates.

## Decisions (`model.decide`)

All SDKs expose Rust's `model.decide` as `client.model_decide(request)`
(`modelDecide`, `ModelDecide`), and as a `DecisionsClient` that holds the provider,
model, `base_url`, and `api_key` as defaults. Questions are tagged JSON objects:

- `{type: "predicate", name, instructions}`
- `{type: "choice", name, instructions, choices: string[]}`
- `{type: "score", name, instructions, levels: string[]}`

Do not use the former `single_select` / `options` shape. See
[the integration examples](../integrations/models#decisions-api-modeldecide)
for all six language snippets.
