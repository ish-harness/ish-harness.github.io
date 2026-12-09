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
from ish import Agent, AnthropicModel, ModelCascade, OpenAICompatibleModel

cascade = ModelCascade(
    [
        OpenAICompatibleModel(model="gpt-4o-mini"),
        AnthropicModel(model="claude-sonnet-4-6"),
    ]
)

agent = Agent(name="assistant", model=cascade)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ModelCascade, type AgentOptions } from "ish-harness";

const cascade = new ModelCascade([
  { provider: "openai_chat", name: "gpt-4o-mini" },
  { provider: "anthropic", name: "claude-sonnet-4-6" },
]);

// Pass these options to agent.run(prompt, options).
const options: AgentOptions = { name: "assistant", model: cascade };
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
cascade, err := client.NewModelCascade([]ish.AgentRunRequestModel{
	{Provider: new(ish.AgentRunRequestModelProviderOpenaiChat), Name: new("gpt-4o-mini")},
	{Provider: new(ish.AgentRunRequestModelProviderAnthropic), Name: new("claude-sonnet-4-6")},
})
if err != nil {
	panic(err)
}
model, err := cascade.Model()
if err != nil {
	panic(err)
}

result, err := ish.NewAgent(client).Run(ctx, ish.AgentRequest{Request: ish.AgentRunRequest{
	AgentName:  new("assistant"),
	Model:      model,
	UserPrompt: new("Hello"),
}})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var cascade = new ModelCascade(
[
    new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    new AgentModel { Provider = "anthropic", Name = "claude-sonnet-4-6" },
]);

var request = new AgentRunRequest
{
    AgentName = "assistant",
    Model = cascade.ToAgentModel(),
    UserPrompt = "Hello",
};
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentRunRequestModelProvidersItem;
import io.github.ishharness.AgentRunRequestModelProvidersItemProvider;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelCascade;
import java.util.List;

var cascade = ModelCascade.fromOptions(client, List.of(
    AgentRunRequestModelProvidersItem.builder()
        .provider(AgentRunRequestModelProvidersItemProvider.OPENAI_CHAT)
        .model("gpt-4o-mini")
        .build(),
    AgentRunRequestModelProvidersItem.builder()
        .provider(AgentRunRequestModelProvidersItemProvider.ANTHROPIC)
        .model("claude-sonnet-4-6")
        .build()));

var request = new IshClient.AgentRequest("Hello")
    .agentName("assistant")
    .modelCascade(cascade);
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
| Python | `HostModelProvider(generate)` passed as `model=` |
| TypeScript | an object with a `generate(request)` method passed as `model` |
| Rust | `MockModel` |
| Go | the `Model` callback on `ish.AgentRequest` |
| C# | the `ModelCallback` delegate on `AgentRunRequest` |
| Java | `AgentRequest.modelProvider(...)` |

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, HostModelProvider

model = HostModelProvider(lambda request: {"content": "fixture response"})
agent = Agent(name="tester", model=model)
result = asyncio.run(agent.run("Check pipeline"))
print(result.content)  # fixture response
agent.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent();
const result = await agent.run("Check pipeline", {
  name: "tester",
  model: {
    generate: () => ({ content: "fixture response" }),
  },
});
console.log(result.content); // fixture response
agent.close();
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
	Request: ish.AgentRunRequest{AgentName: new("tester"), UserPrompt: new("Check pipeline")},
	Model: func(ctx context.Context, req map[string]any) (map[string]any, error) {
		return map[string]any{"content": "fixture response"}, nil
	},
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

var request = new AgentRunRequest
{
    AgentName = "tester",
    UserPrompt = "Check pipeline",
    ModelCallback = (_, _) => ValueTask.FromResult<object?>(new { content = "fixture response" }),
};
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import java.util.Map;

var request = new IshClient.AgentRequest("Check pipeline")
    .agentName("tester")
    .modelProvider(req -> Map.of("content", "fixture response"));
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
