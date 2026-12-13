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
- ordered `ModelCascade` fallbacks.

For offline tests, use a host model callback (every SDK except Rust) or
`MockModel` (Rust). Keep provider keys in environment variables or secure
runtime configuration rather than source code.

## Provider cascades (`ModelCascade`)

A cascade lists providers in fallback order. The Rust runtime evaluates it:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, AgentRequest, ModelCascade, ModelProviders

providers = ModelProviders()
cascade = ModelCascade(
    [
        providers.openai_chat(model="gpt-4o-mini"),
        providers.anthropic(model="claude-sonnet-4-6"),
    ]
)

agent = Agent(request=AgentRequest(agent_name="assistant", model=cascade))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, ModelCascade } from "ish-harness";

const cascade = new ModelCascade([
  { provider: "openai_chat", name: "gpt-4o-mini" },
  { provider: "anthropic", name: "claude-sonnet-4-6" },
]);

const agent = new Agent(new IshClient(), { agent_name: "assistant", model: cascade });
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::models::model_backend_from_config;
use ish_harness::Agent;
use serde_json::json;

let cascade = model_backend_from_config(
    &json!({
        "providers": [
            { "provider": "openai_chat", "name": "gpt-4o-mini" },
            { "provider": "anthropic", "name": "claude-sonnet-4-6" }
        ]
    }),
    None,
)?;
let agent = Agent::builder(cascade).name("assistant").build()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
cascade, err := ish.NewModelCascade([]ish.ModelConfig{
	{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	{Provider: new(ish.ModelConfigProviderAnthropic), Name: new("claude-sonnet-4-6")},
})
if err != nil {
	panic(err)
}
model, err := cascade.ToModelConfig()
if err != nil {
	panic(err)
}

result, err := client.Run(ctx, ish.AgentRequest{
	AgentName:  new("assistant"),
	Model:      model,
	UserPrompt: new("Hello"),
})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
var providers = new ModelProviders(ish);
var cascade = new ModelCascade(
[
    providers.OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    providers.Anthropic(new ModelConfigRequest { Model = "claude-sonnet-4-6" }),
]);

var request = new AgentRequest
{
    AgentName = "assistant",
    Model = cascade.ToModelConfig(),
    UserPrompt = "Hello",
};
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelCascade;
import io.github.ishharness.ModelConfigProvidersItem;
import io.github.ishharness.ModelConfigProvidersItemProvider;
import java.util.List;

var json = new ObjectMapper();
var cascade = new ModelCascade(List.of(
    json.valueToTree(ModelConfigProvidersItem.builder()
        .provider(ModelConfigProvidersItemProvider.OPENAI_CHAT)
        .model("gpt-4o-mini")
        .build()),
    json.valueToTree(ModelConfigProvidersItem.builder()
        .provider(ModelConfigProvidersItemProvider.ANTHROPIC)
        .model("claude-sonnet-4-6")
        .build())));

var request = new IshClient.AgentRequest("Hello")
    .agentName("assistant")
    .model(cascade.toModelConfig());
```

  </TabItem>
</Tabs>

A cascade sets the fallback order. Failure classification and the retry policy
decide when the runtime moves to the next provider. A cascade does not
guarantee uninterrupted provider availability.

## Offline model tests

Run unit tests without network requests by giving the agent an in-process
model:

| Language | Offline model |
| --- | --- |
| Python | `HostModelProvider(generate)` passed as `model=` (`generate` receives a `HostModelRequest`) |
| TypeScript | an object with a `generate(request)` method passed as `model` |
| Rust | `MockModel` |
| Go | the `Model` callback on `ish.AgentRequest` |
| C# | `HostModelProvider` on `AgentRequest.ModelProvider` |
| Java | `AgentRequest.modelProvider(...)` |

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, AgentRequest, HostModelProvider

model = HostModelProvider(lambda request: {"content": "fixture response"})
agent = Agent(request=AgentRequest(agent_name="tester", model_provider=model))
result = agent.run("Check pipeline")
print(result.content)  # fixture response
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient } from "ish-harness";

const ish = new IshClient();

const agent = new Agent(ish, {
  agent_name: "tester",
  model: {
    generate: () => ({ content: "fixture response" }),
  },
});
const result = await agent.runAsync("Check pipeline");
console.log(result.content); // fixture response
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::data_plane::types::ModelResponse;
use ish_harness::{Agent, MockModel};

let response = ModelResponse {
    content: Some("fixture response".to_string()),
    tool_calls: vec![],
    prompt_tokens: 0,
    cached_prompt_tokens: 0,
    cache_write_tokens: 0,
    completion_tokens: 0,
    reasoning_tokens: 0,
    total_tokens: 0,
    latency_ms: 0.0,
    provider: None,
    model: None,
    estimated_cost_usd: None,
    cost_rate_provenance: None,
};
let agent = Agent::builder(Arc::new(MockModel::new(vec![response]))).build()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
res, err := client.Run(context.Background(), ish.AgentRequest{
	AgentName: new("tester"), UserPrompt: new("Check pipeline"),
	ModelProvider: ish.NewHostModelProvider(ish.HostModelFunc(func(ctx context.Context, req ish.HostModelRequest) (ish.ModelResponse, error) {
		return ish.ModelResponse{Content: new("fixture response")}, nil
	}), nil),
})
if err != nil {
	panic(err)
}
fmt.Println(res.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var request = new AgentRequest
{
    AgentName = "tester",
    UserPrompt = "Check pipeline",
    ModelProvider = new HostModelProvider((_, _) => new ModelResponse { Content = "fixture response" }),
};
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.HostModelHandler;
import io.github.ishharness.HostModelProvider;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelResponse;

var request = new IshClient.AgentRequest("Check pipeline")
    .agentName("tester")
    .modelProvider(new HostModelProvider((HostModelHandler) (req, cancellation) ->
        ModelResponse.builder().content("fixture response").build()));
```

  </TabItem>
</Tabs>

See [Model integrations](../integrations/models) for structured decisions
(`model.decide`), endpoint options, retry settings, and pricing rates.

## DecisionsClient

All SDKs expose a typed `DecisionsClient` over Rust's `model.decide`. Questions
are tagged JSON objects:

- `{type: "predicate", name, instructions}`
- `{type: "choice", name, instructions, choices: string[]}`
- `{type: "score", name, instructions, levels: string[]}`

Do not use the former `single_select` / `options` shape. See
[the integration examples](../integrations/models#decisions-api-modeldecide)
for all six language snippets.
