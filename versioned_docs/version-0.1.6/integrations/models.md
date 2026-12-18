---
id: models
title: Model Providers
description: "Configure a model provider and connect it to an ISH agent."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Model Providers

An agent uses a model to decide what to say or which tool to call. ISH provides one model interface for supported providers and lets you configure an ordered fallback with the `providers` list of a model configuration (`ModelConfig`).

You can also supply a host callback for tests or custom providers. The language SDKs use the shared Rust model request and response handling.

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

To connect directly to a custom OpenAI-compatible endpoint, set `base_url` and `api_key` on the model configuration:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig

model = ModelConfig(
    provider="openai_chat",
    name="Qwen/Qwen2.5-72B-Instruct",
    base_url="http://localhost:8000/v1",
    api_key="local-token",
)
response = client.agent_run(AgentRunRequest(model=model, user_prompt="Say hello."), AgentHandlers())
print(response.content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```typescript
const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };
const response = client.agentRun({
  model: {
    provider: "openai_chat",
    name: "Qwen/Qwen2.5-72B-Instruct",
    base_url: "http://localhost:8000/v1",
    api_key: "local-token",
  },
  user_prompt: "Say hello.",
}, handlers);
console.log(response.content);
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig};

let request = AgentRunRequest {
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("Qwen/Qwen2.5-72B-Instruct".into()),
        base_url: Some("http://localhost:8000/v1".into()),
        api_key: Some("local-token".into()),
        ..Default::default()
    }),
    user_prompt: Some("Say hello.".into()),
    ..Default::default()
};
let response = client.agent_run(request, AgentHandlers::default(), None)?;
println!("{}", response.content);
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```go
import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	Model: &ish.ModelConfig{
		Provider: new(ish.ModelConfigProviderOpenaiChat),
		Name:     new("Qwen/Qwen2.5-72B-Instruct"),
		BaseUrl:  new("http://localhost:8000/v1"),
		ApiKey:   new("local-token"),
	},
	UserPrompt: new("Say hello."),
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```csharp
using Ish.Harness;

var response = client.AgentRun(new AgentRunRequest
{
    Model = new ModelConfig
    {
        Provider = "openai_chat",
        Name = "Qwen/Qwen2.5-72B-Instruct",
        BaseUrl = "http://localhost:8000/v1",
        ApiKey = "local-token",
    },
    UserPrompt = "Say hello.",
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```java
import io.github.ishharness.*;

var model = new ModelConfig()
    .withProvider(ModelConfigProvider.OPENAI_CHAT)
    .withName("Qwen/Qwen2.5-72B-Instruct")
    .withBaseUrl("http://localhost:8000/v1")
    .withApiKey("local-token");
var request = new AgentRunRequest().withModel(model).withUserPrompt("Say hello.");
System.out.println(client.agentRun(request, new AgentHandlers(), null).content());
```

</TabItem>
</Tabs>

```mermaid
flowchart LR
    Agent -->|"ModelRequest"| Cascade["Provider cascade / Backend"]
    Cascade -->|"OpenAI Chat / Responses"| OpenAI["OpenAI / Local / Gateway"]
    Cascade -->|"Messages API"| Anthropic["Anthropic Claude"]
    Cascade -->|"GenerateContent"| Gemini["Google Gemini"]
    Cascade -->|"Offline / Test"| Host["Host ModelHandler"]
```

## Model by name

Build `model` (and `speculative_draft_model`) from a plain model name with `ModelConfig.from_name` (`fromName`, `FromName`, `ModelConfigFromName`). Rust resolves the provider and settings from the name, the same as a full model config.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig

request = AgentRunRequest(agent_name="assistant", model=ModelConfig.from_name("gpt-4o-mini"), user_prompt="Say hello.")
print(client.agent_run(request, AgentHandlers()).content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { ModelConfig } from "ish-harness";

const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };
const response = client.agentRun({
  agent_name: "assistant",
  model: ModelConfig.fromName("gpt-4o-mini"),
  user_prompt: "Say hello.",
}, handlers);
console.log(response.content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig};

let request = AgentRunRequest {
    agent_name: Some("assistant".into()),
    model: Some(ModelConfig::from_name("gpt-4o-mini")),
    user_prompt: Some("Say hello.".into()),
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

model := ish.ModelConfigFromName("gpt-4o-mini")
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:  new("assistant"),
	Model:      &model,
	UserPrompt: new("Say hello."),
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
    Model = ModelConfig.FromName("gpt-4o-mini"),
    UserPrompt = "Say hello.",
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var request = new AgentRunRequest()
    .withAgentName("assistant")
    .withModel(ModelConfig.fromName("gpt-4o-mini"))
    .withUserPrompt("Say hello.");
System.out.println(client.agentRun(request, new AgentHandlers(), null).content());
```

</TabItem>
</Tabs>

## Provider Architecture

1. **Unified message history**: User, assistant, system, and tool-call turns use one normalized payload contract across providers.
2. **Failover cascades**: `ModelConfig.providers` configures an ordered list of providers handled natively by Rust, with retry and fallback semantics on transient failures.
3. **Host callbacks and deterministic tests**: Every SDK supports offline, deterministic model providers through the same host model callback, a `ModelHandler` in the `model` member of `AgentHandlers`.

## Provider identifiers

Use these identifiers in an agent model configuration. Keep the matching API
key in the process environment or another secure configuration source.

| Provider identifier | Service | Credential |
| --- | --- | --- |
| `openai_chat` | OpenAI Chat Completions or a compatible endpoint | `OPENAI_API_KEY` |
| `openai_responses` | OpenAI Responses API | `OPENAI_API_KEY` |
| `anthropic` | Anthropic Messages API | `ANTHROPIC_API_KEY` |
| `gemini` | Google Gemini GenerateContent API | `GEMINI_API_KEY` |

A model with no `base_url` (including a plain model name) uses the endpoint in
the provider's variable, which Rust reads when the run starts, so every SDK sees
the same default. Without the variable, it uses the provider's own endpoint.

| Provider identifier | Endpoint variable |
| --- | --- |
| `openai_chat`, `openai_responses` | `OPENAI_BASE_URL`, then `AZURE_AI_ENDPOINT` |
| `anthropic` | `ANTHROPIC_BASE_URL` |
| `gemini` | `GEMINI_BASE_URL` |

`ModelConfig.providers` accepts an ordered list of these providers. The runtime applies
the configured retry and fallback policy; a cascade cannot guarantee that a
provider remains available.

The provider names above configure agent model calls. The `DecisionsClient`
uses a separate provider setting: `openai` selects OpenAI Chat Completions for
structured decisions, while `jev` selects TypeSafe AI Jev. Neither identifier
is an alias for the agent model provider `openai_chat`; `jev` is not an agent
model provider.

## Offline testing with host callbacks

Run deterministic unit tests without network calls using a host-language model callback. The callback receives Rust's model request and returns a response with at least `content`:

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

Every SDK submits a decision request to the shared Rust runtime with `client.model_decide(request)` (`modelDecide`, `ModelDecide`); the C ABI makes the same operation available to native callers. A `DecisionsClient` holds the provider, model, `base_url`, and `api_key` as defaults (`DecisionsClientOptions`) for the requests you send through it.

The examples pass `provider` and `model` in each `ModelDecideRequest`.

Questions use Rust's tagged schema: `predicate` has `name` and `instructions`; `choice` adds a `choices` string array; `score` adds a `levels` string array. Answers are keyed by `name`.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```python
from ish import ModelDecideRequest, ModelDecideRequestQuestionsItem

result = client.model_decide(ModelDecideRequest(
    provider="openai",
    model="gpt-4o-mini",
    input="Should we deploy?",
    questions=[
        ModelDecideRequestQuestionsItem(type="predicate", name="safe", instructions="Is the build safe?"),
        ModelDecideRequestQuestionsItem(type="choice", name="environment", instructions="Choose a target.", choices=["staging", "production"]),
        ModelDecideRequestQuestionsItem(type="score", name="confidence", instructions="Rate confidence.", levels=["low", "medium", "high"]),
    ],
))
for answer in result.answers:
    print(answer.name, answer.answer)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```typescript
const result = client.modelDecide({
  provider: "openai",
  model: "gpt-4o-mini",
  input: "Should we deploy?",
  questions: [
    { type: "predicate", name: "safe", instructions: "Is the build safe?" },
    { type: "choice", name: "environment", instructions: "Choose a target.", choices: ["staging", "production"] },
    { type: "score", name: "confidence", instructions: "Rate confidence.", levels: ["low", "medium", "high"] },
  ],
});
for (const answer of result.answers) console.log(answer.name, answer.answer);
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```rust
use ish_harness::{ModelDecideRequest, ModelDecideRequestQuestionsItem};

let question = |kind: &str, name: &str, instructions: &str| ModelDecideRequestQuestionsItem {
    r#type: Some(kind.into()),
    name: Some(name.into()),
    instructions: Some(instructions.into()),
    ..Default::default()
};
let result = client.model_decide(ModelDecideRequest {
    provider: Some("openai".into()),
    model: Some("gpt-4o-mini".into()),
    input: Some("Should we deploy?".into()),
    questions: Some(vec![
        question("predicate", "safe", "Is the build safe?"),
        ModelDecideRequestQuestionsItem {
            choices: Some(vec!["staging".into(), "production".into()]),
            ..question("choice", "environment", "Choose a target.")
        },
        ModelDecideRequestQuestionsItem {
            levels: Some(vec!["low".into(), "medium".into(), "high".into()]),
            ..question("score", "confidence", "Rate confidence.")
        },
    ]),
    ..Default::default()
})?;
for answer in result.answers {
    println!("{} {}", answer.name, answer.answer);
}
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```go
import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

predicate, choice, score := ish.ModelDecideRequestQuestionsItemTypePredicate, ish.ModelDecideRequestQuestionsItemTypeChoice, ish.ModelDecideRequestQuestionsItemTypeScore
result, err := client.ModelDecide(ish.ModelDecideRequest{
	Provider: new("openai"),
	Model:    new("gpt-4o-mini"),
	Input:    new("Should we deploy?"),
	Questions: []ish.ModelDecideRequestQuestionsItem{
		{Type: &predicate, Name: new("safe"), Instructions: new("Is the build safe?")},
		{Type: &choice, Name: new("environment"), Instructions: new("Choose a target."), Choices: []string{"staging", "production"}},
		{Type: &score, Name: new("confidence"), Instructions: new("Rate confidence."), Levels: []string{"low", "medium", "high"}},
	},
})
if err != nil {
	panic(err)
}
for _, answer := range result.Answers {
	fmt.Println(answer.Name, answer.Answer)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```csharp
using Ish.Harness;

var result = client.ModelDecide(new ModelDecideRequest
{
    Provider = "openai",
    Model = "gpt-4o-mini",
    Input = "Should we deploy?",
    Questions =
    [
        new ModelDecideRequestQuestionsItem { Type = "predicate", Name = "safe", Instructions = "Is the build safe?" },
        new ModelDecideRequestQuestionsItem { Type = "choice", Name = "environment", Instructions = "Choose a target.", Choices = ["staging", "production"] },
        new ModelDecideRequestQuestionsItem { Type = "score", Name = "confidence", Instructions = "Rate confidence.", Levels = ["low", "medium", "high"] },
    ],
});
foreach (var answer in result.Answers) Console.WriteLine($"{answer.Name} {answer.Answer}");
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```java
import io.github.ishharness.*;
import java.util.List;

var result = client.modelDecide(new ModelDecideRequest()
    .withProvider("openai")
    .withModel("gpt-4o-mini")
    .withInput("Should we deploy?")
    .withQuestions(List.of(
        new ModelDecideRequestQuestionsItem()
            .withType(ModelDecideRequestQuestionsItemType.PREDICATE).withName("safe").withInstructions("Is the build safe?"),
        new ModelDecideRequestQuestionsItem()
            .withType(ModelDecideRequestQuestionsItemType.CHOICE).withName("environment").withInstructions("Choose a target.")
            .withChoices(List.of("staging", "production")),
        new ModelDecideRequestQuestionsItem()
            .withType(ModelDecideRequestQuestionsItemType.SCORE).withName("confidence").withInstructions("Rate confidence.")
            .withLevels(List.of("low", "medium", "high")))));
for (var answer : result.answers()) System.out.println(answer.name() + " " + answer.answer());
```

</TabItem>
</Tabs>
