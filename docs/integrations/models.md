---
id: models
title: Model Providers
description: "Configure a model provider and connect it to an ISH agent."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Model Providers

An agent uses a model to decide what to say or which tool to call. ISH provides one model interface for supported providers and lets you configure an ordered fallback with `ModelCascade`.

You can also supply a host callback for tests or custom providers. The language SDKs use the shared Rust model request and response handling.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import (
    Agent,
    AnthropicModel,
    GeminiModel,
    ModelCascade,
    OpenAICompatibleModel,
)

async def main() -> None:
    cascade = ModelCascade([
        OpenAICompatibleModel(model="gpt-4o-mini"),
        AnthropicModel(model="claude-sonnet-4-6"),
        GeminiModel(model="gemini-2.5-flash"),
    ])

    # Or connect directly to a custom OpenAI-compatible endpoint:
    # model = OpenAICompatibleModel(
    #     model="Qwen/Qwen2.5-72B-Instruct",
    #     base_url="http://localhost:8000/v1",
    #     api_key="local-token",
    # )

    agent = Agent(name="assistant", model=cascade, instructions="Be concise.")
    try:
        result = await agent.run("Explain failover cascades in one sentence.")
        print(result.content)
    finally:
        agent.close()

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, ModelCascade } from "ish-harness";

const cascade = new ModelCascade([
  { provider: "openai_chat", name: "gpt-4o-mini" },
  { provider: "anthropic", name: "claude-sonnet-4-6" },
  { provider: "gemini", name: "gemini-2.5-flash" },
]);

const agent = new Agent();
try {
  const result = await agent.run("Explain failover cascades in one sentence.", {
    name: "assistant",
    model: cascade,
    instructions: "Be concise.",
  });
  console.log(result.content);
} finally {
  agent.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::models::model_backend_from_config;
use ish_harness::Agent;
use serde_json::json;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let cascade = model_backend_from_config(
        &json!({
            "providers": [
                { "provider": "openai_chat", "name": "gpt-4o-mini" },
                { "provider": "anthropic", "name": "claude-sonnet-4-6" },
                { "provider": "gemini", "name": "gemini-2.5-flash" }
            ]
        }),
        None,
    )?;

    let agent = Agent::builder(cascade)
        .name("assistant")
        .instructions("Be concise.")
        .build()?;

    let result = agent.run("Explain failover cascades in one sentence.").await?;
    println!("{}", result.content);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil { panic(err) }
	defer client.Close()

	cascade, err := client.NewModelCascade([]ish.AgentRunRequestModel{
		{Provider: new(ish.AgentRunRequestModelProviderOpenaiChat), Name: new("gpt-4o-mini")},
		{Provider: new(ish.AgentRunRequestModelProviderAnthropic), Name: new("claude-sonnet-4-6")},
		{Provider: new(ish.AgentRunRequestModelProviderGemini), Name: new("gemini-2.5-flash")},
	})
	if err != nil { panic(err) }
	model, err := cascade.Model()
	if err != nil { panic(err) }

	res, err := ish.NewAgent(client).Run(context.Background(), ish.AgentRequest{Request: ish.AgentRunRequest{
		Model:        model,
		SystemPrompt: new("Be concise."),
		UserPrompt:   new("Explain failover cascades in one sentence."),
	}})
	if err != nil { panic(err) }
	fmt.Println(res.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();

var cascade = new ModelCascade(ish,
[
    new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    new AgentModel { Provider = "anthropic", Name = "claude-sonnet-4-6" },
    new AgentModel { Provider = "gemini", Name = "gemini-2.5-flash" },
]);

var result = ish.Run(new AgentRunRequest
{
    Model = cascade.ToAgentModel(),
    SystemPrompt = "Be concise.",
    UserPrompt = "Explain failover cascades in one sentence.",
});
Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import io.github.ishharness.AgentRunRequestModelProvidersItem;
import io.github.ishharness.AgentRunRequestModelProvidersItemProvider;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelCascade;
import java.util.List;

public class ModelProvidersExample {
  public static void main(String[] args) {
    try (var ish = IshClient.load()) {
      var cascade =
          ModelCascade.fromOptions(
              ish,
              List.of(
                  provider(AgentRunRequestModelProvidersItemProvider.OPENAI_CHAT, "gpt-4o-mini"),
                  provider(AgentRunRequestModelProvidersItemProvider.ANTHROPIC, "claude-sonnet-4-6"),
                  provider(AgentRunRequestModelProvidersItemProvider.GEMINI, "gemini-2.5-flash")));

      try (var request =
          new IshClient.AgentRequest("Explain failover cascades in one sentence.")
              .systemPrompt("Be concise.")
              .modelCascade(cascade)) {
        JsonNode result = ish.runAgent(request);
        System.out.println(result.path("content").asText());
      }
    }
  }

  static AgentRunRequestModelProvidersItem provider(
      AgentRunRequestModelProvidersItemProvider provider, String model) {
    return AgentRunRequestModelProvidersItem.builder().provider(provider).model(model).build();
  }
}
```

</TabItem>
</Tabs>

```mermaid
flowchart LR
    Agent -->|"ModelRequest"| Cascade["ModelCascade / Backend"]
    Cascade -->|"OpenAI Chat / Responses"| OpenAI["OpenAI / Local / Gateway"]
    Cascade -->|"Messages API"| Anthropic["Anthropic Claude"]
    Cascade -->|"GenerateContent"| Gemini["Google Gemini"]
    Cascade -->|"Offline / Test"| Host["Host callback / MockModel"]
```

## Provider Architecture

1. **Unified message history**: User, assistant, system, and tool-call turns use one normalized payload contract across providers.
2. **Failover cascades**: `ModelCascade` configures an ordered list of providers handled natively by Rust, with retry and fallback semantics on transient failures.
3. **Host callbacks and deterministic tests**: Every SDK supports offline, deterministic model providers: a host model callback in Python (`HostModelProvider`), TypeScript, Go, C#, and Java, and `MockModel` in Rust.

## Provider identifiers

Use these identifiers in an agent model configuration. Keep the matching API
key in the process environment or another secure configuration source.

| Provider identifier | Service | Credential |
| --- | --- | --- |
| `openai_chat` | OpenAI Chat Completions or a compatible endpoint | `OPENAI_API_KEY` |
| `openai_responses` | OpenAI Responses API | `OPENAI_API_KEY` |
| `anthropic` | Anthropic Messages API | `ANTHROPIC_API_KEY` |
| `gemini` | Google Gemini GenerateContent API | `GEMINI_API_KEY` |

`ModelCascade` accepts an ordered list of these providers. The runtime applies
the configured retry and fallback policy; a cascade cannot guarantee that a
provider remains available.

The provider names above configure agent model calls. The `DecisionsClient`
uses a separate provider setting: `openai` selects OpenAI Chat Completions for
structured decisions, while `jev` selects TypeSafe AI Jev. Neither identifier
is an alias for the agent model provider `openai_chat`; `jev` is not an agent
model provider.

## Offline testing with host callbacks

Run deterministic unit tests without network calls using a host-language model callback, or `MockModel` in Rust. The callback receives Rust's model request and returns a response with at least `content`:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, HostModelProvider, HostModelRequest, ModelResponse

def generate(request: HostModelRequest) -> ModelResponse:
    return ModelResponse(content="Fixed test response")

async def main() -> None:
    agent = Agent(name="tester", model=HostModelProvider(generate))
    try:
        result = await agent.run("Check pipeline")
        assert result.content == "Fixed test response"
    finally:
        agent.close()

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent();
try {
  const result = await agent.run("Check pipeline", {
    name: "tester",
    model: {
      generate(_request) {
        return { content: "Fixed test response" };
      },
    },
    instructions: "Be concise.",
  });
  console.log(result.content);
} finally {
  agent.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::data_plane::types::ModelResponse;
use ish_harness::{Agent, MockModel};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let response = ModelResponse {
        content: Some("Fixed test response".to_string()),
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
    let model = Arc::new(MockModel::new(vec![response]));
    let agent = Agent::builder(model).name("tester").build()?;

    let result = agent.run("Check pipeline").await?;
    assert_eq!(result.content, "Fixed test response");
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil { panic(err) }
	defer client.Close()

	res, err := client.Run(context.Background(), ish.AgentRequest{
		Request: ish.AgentRunRequest{UserPrompt: new("Check pipeline")},
		// The host model callback answers every model turn.
		Model: func(ctx context.Context, req map[string]any) (map[string]any, error) {
			return map[string]any{"content": "Fixed test response"}, nil
		},
	})
	if err != nil { panic(err) }
	fmt.Println(res.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();

var result = ish.Run(new AgentRunRequest
{
    UserPrompt = "Check pipeline",
    // The host model callback answers every model turn.
    ModelCallback = (_, _) => ValueTask.FromResult<object?>(new { content = "Fixed test response" }),
});
Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import io.github.ishharness.IshClient;
import java.util.Map;

public class OfflineModelExample {
  public static void main(String[] args) {
    try (var ish = IshClient.load();
        var request =
            new IshClient.AgentRequest("Check pipeline")
                // The host model callback answers every model turn.
                .modelProvider(req -> Map.of("content", "Fixed test response"))) {
      JsonNode result = ish.runAgent(request);
      System.out.println(result.path("content").asText());
    }
  }
}
```

</TabItem>
</Tabs>

## Decisions API (`model.decide`)

`model.decide` provides a schema-validated structured decision endpoint
implemented by the shared runtime. It accepts named `predicate`, `choice`,
and `score` questions in one request without requiring an agent tool loop.

### Supported providers for `model.decide`

| Provider | Wire protocol | Environment variable | Default `base_url` |
| :--- | :--- | :--- | :--- |
| `openai` | Chat Completions + `response_format` JSON Schema | `OPENAI_API_KEY` | `https://api.openai.com/v1` |
| `gemini` | Google `generateContent` + `responseJsonSchema` | `GEMINI_API_KEY` | `https://generativelanguage.googleapis.com/v1beta` |
| `jev` | TypeSafe AI Jev decision API with structured output | `JEV_API_KEY` (or `OPENAI_API_KEY`) | `https://api.typesafe.ai/v1` |
| `anthropic` | Anthropic Messages + tool-forcing JSON output | `ANTHROPIC_API_KEY` | `https://api.anthropic.com/v1` |

The [control plane](./control-plane.md) exposes `model.decide` as the authenticated `POST /api/decide` route. The request body names the `provider` (default `openai`) and `model`. When the body has no `api_key`, the server uses the provider's key from its own environment, and only a system administrator may use that server-configured key. `ISH_DECISIONS_RATE_LIMIT` sets the per-tenant requests per minute.

### Polyglot usage

Each SDK exposes a `DecisionsClient` that submits a decision request to the shared Rust runtime. Rust applications can use that same client directly; the C ABI also makes the operation available to native callers.

Python takes the provider and model when you create the client. TypeScript, Go, C#, and Java take them in each request; Go, C#, and Java can also set defaults on the client.

Questions use Rust's tagged schema: `predicate` has `name` and `instructions`; `choice` adds a `choices` string array; `score` adds a `levels` string array. Answers are keyed by `name`.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish.decisions import DecisionsClient

client = DecisionsClient(provider="openai", model="gpt-4o-mini")
result = client.decide("Should we deploy?", [
    {"type": "predicate", "name": "safe", "instructions": "Is the build safe?"},
    {"type": "choice", "name": "environment", "instructions": "Choose a target.", "choices": ["staging", "production"]},
    {"type": "score", "name": "confidence", "instructions": "Rate confidence.", "levels": ["low", "medium", "high"]},
])
print(result["answers"])
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { DecisionsClient, IshClient } from "ish-harness";

const ish = new IshClient();
const decisions = new DecisionsClient(ish);
try {
  const result = decisions.decide({
    provider: "openai",
    model: "gpt-4o-mini",
    input: "Should we deploy?",
    questions: [
      { type: "predicate", name: "safe", instructions: "Is the build safe?" },
      { type: "choice", name: "environment", instructions: "Choose a target.", choices: ["staging", "production"] },
      { type: "score", name: "confidence", instructions: "Rate confidence.", levels: ["low", "medium", "high"] },
    ],
  });
  console.log(result.answers);
} finally {
  ish.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::models::{DecisionQuestion, DecisionsClient};

let client = DecisionsClient::new("openai".into(), "gpt-4o-mini".into(), None, std::env::var("OPENAI_API_KEY")?);
let result = client.decide("Should we deploy?", &[
    DecisionQuestion::Predicate { name: "safe".into(), instructions: "Is the build safe?".into() },
    DecisionQuestion::Choice { name: "environment".into(), instructions: "Choose a target.".into(), choices: vec!["staging".into(), "production".into()] },
    DecisionQuestion::Score { name: "confidence".into(), instructions: "Rate confidence.".into(), levels: vec!["low".into(), "medium".into(), "high".into()] },
]).await?;
println!("{:?}", result.answers);
```

</TabItem>
<TabItem value="go" label="Go">

```go
client, err := ish.Open("")
if err != nil { panic(err) }
defer client.Close()

decisions := ish.NewDecisionsClient(client)
result, err := decisions.Decide(ish.ModelDecideRequest{
	Provider: new("openai"),
	Model:    new("gpt-4o-mini"),
	Input:    "Should we deploy?",
	Questions: []ish.ModelDecideRequestQuestionsItem{
		{Type: ish.ModelDecideRequestQuestionsItemTypePredicate, Name: "safe", Instructions: "Is the build safe?"},
		{Type: ish.ModelDecideRequestQuestionsItemTypeChoice, Name: "environment", Instructions: "Choose a target.", Choices: []string{"staging", "production"}},
		{Type: ish.ModelDecideRequestQuestionsItemTypeScore, Name: "confidence", Instructions: "Rate confidence.", Levels: []string{"low", "medium", "high"}},
	},
})
if err != nil { panic(err) }
fmt.Println(result.Answers)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
var decisions = new DecisionsClient(ish, new DecisionsClientDefaults { Provider = "openai", Model = "gpt-4o-mini" });

var result = decisions.Decide(new ModelDecideRequest
{
    Input = "Should we deploy?",
    Questions =
    [
        new ModelDecideRequestQuestionsItem { Type = ModelDecideRequestQuestionsItemType.Predicate, Name = "safe", Instructions = "Is the build safe?" },
        new ModelDecideRequestQuestionsItem { Type = ModelDecideRequestQuestionsItemType.Choice, Name = "environment", Instructions = "Choose a target.", Choices = ["staging", "production"] },
        new ModelDecideRequestQuestionsItem { Type = ModelDecideRequestQuestionsItemType.Score, Name = "confidence", Instructions = "Rate confidence.", Levels = ["low", "medium", "high"] },
    ],
});
foreach (var answer in result.Answers) Console.WriteLine(answer);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.DecisionsClient;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelDecideRequest;
import io.github.ishharness.ModelDecideRequestQuestionsItem;
import io.github.ishharness.ModelDecideRequestQuestionsItemType;
import java.util.List;

public class DecisionsExample {
  public static void main(String[] args) {
    try (var ish = IshClient.load()) {
      var decisions = new DecisionsClient(ish.ops());
      var result =
          decisions.decide(
              ModelDecideRequest.builder()
                  .provider("openai")
                  .model("gpt-4o-mini")
                  .input("Should we deploy?")
                  .questions(
                      List.of(
                          ModelDecideRequestQuestionsItem.builder()
                              .type(ModelDecideRequestQuestionsItemType.PREDICATE)
                              .name("safe")
                              .instructions("Is the build safe?")
                              .build(),
                          ModelDecideRequestQuestionsItem.builder()
                              .type(ModelDecideRequestQuestionsItemType.CHOICE)
                              .name("environment")
                              .instructions("Choose a target.")
                              .choices(List.of("staging", "production"))
                              .build(),
                          ModelDecideRequestQuestionsItem.builder()
                              .type(ModelDecideRequestQuestionsItemType.SCORE)
                              .name("confidence")
                              .instructions("Rate confidence.")
                              .levels(List.of("low", "medium", "high"))
                              .build()))
                  .build());
      System.out.println(result.answers());
    }
  }
}
```

</TabItem>
</Tabs>
