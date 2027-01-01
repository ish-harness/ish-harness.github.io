---
id: models
title: Model Providers
description: "Configure a model provider and connect it to an ISH agent."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Model Providers

An agent uses a model to decide what to say or which tool to call. ISH provides one model interface for supported providers. The usual setting is one string on the agent, `model="openai:gpt-4o-mini"`; the full form is a model configuration (`ModelConfig`) in the agent's `model_config` member, whose `providers` list configures an ordered fallback. Rust refuses an agent that sets both.

You can also supply a host function for tests or custom providers. Every SDK uses the shared Rust model request and response handling.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent, ModelConfig, ProviderKind

config = ModelConfig(providers=[
    {"provider": ProviderKind.OPENAI_CHAT, "model": "gpt-4o-mini"},
    {"provider": ProviderKind.ANTHROPIC, "model": "claude-sonnet-4-6"},
    {"provider": ProviderKind.GEMINI, "model": "gemini-2.5-flash"},
])
agent = Agent(name="assistant", model_config=config, instructions="Be concise.")
print(agent.run("Explain failover cascades in one sentence.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, ModelConfig, ProviderKind } from "ish-harness";

const config: ModelConfig = {
  providers: [
    { provider: ProviderKind.OPENAI_CHAT, model: "gpt-4o-mini" },
    { provider: ProviderKind.ANTHROPIC, model: "claude-sonnet-4-6" },
    { provider: ProviderKind.GEMINI, model: "gemini-2.5-flash" },
  ],
};
const agent = new Agent({ name: "assistant", model_config: config, instructions: "Be concise." });
console.log(agent.run("Explain failover cascades in one sentence.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::types::ModelProvider;
use ish_harness::{Agent, ModelConfig, ProviderKind};

let config = ModelConfig::new().providers([
    ModelProvider::new().provider(ProviderKind::OPENAI_CHAT).model("gpt-4o-mini"),
    ModelProvider::new().provider(ProviderKind::ANTHROPIC).model("claude-sonnet-4-6"),
    ModelProvider::new().provider(ProviderKind::GEMINI).model("gemini-2.5-flash"),
]);
let agent = Agent::new().name("assistant").model_config(config).instructions("Be concise.");
println!("{}", agent.run("Explain failover cascades in one sentence.")?.content);
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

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
            new() { Provider = ProviderKind.OpenaiChat, Model = "gpt-4o-mini" },
            new() { Provider = ProviderKind.Anthropic, Model = "claude-sonnet-4-6" },
            new() { Provider = ProviderKind.Gemini, Model = "gemini-2.5-flash" },
        ],
    },
    Instructions = "Be concise.",
};
Console.WriteLine(agent.Run("Explain failover cascades in one sentence.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;

var config = new ModelConfig().withProviders(List.of(
    new ModelProvider().withProvider(ProviderKind.OPENAI_CHAT).withModel("gpt-4o-mini"),
    new ModelProvider().withProvider(ProviderKind.ANTHROPIC).withModel("claude-sonnet-4-6"),
    new ModelProvider().withProvider(ProviderKind.GEMINI).withModel("gemini-2.5-flash")));
var agent = new Agent().withName("assistant").withModelConfig(config).withInstructions("Be concise.");
System.out.println(agent.run("Explain failover cascades in one sentence.").getContent());
```

</TabItem>
</Tabs>

To connect directly to a custom OpenAI-compatible endpoint, set `base_url` and `api_key` on the model configuration:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```python
from ish import Agent, ModelConfig, ProviderKind

config = ModelConfig(
    provider=ProviderKind.OPENAI_CHAT,
    name="Qwen/Qwen2.5-72B-Instruct",
    base_url="http://localhost:8000/v1",
    api_key="local-token",
)
print(Agent(model_config=config).run("Say hello.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```typescript
import { Agent, ModelConfig, ProviderKind } from "ish-harness";

const config: ModelConfig = {
  provider: ProviderKind.OPENAI_CHAT,
  name: "Qwen/Qwen2.5-72B-Instruct",
  base_url: "http://localhost:8000/v1",
  api_key: "local-token",
};
console.log(new Agent({ model_config: config }).run("Say hello.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```rust
use ish_harness::{Agent, ModelConfig, ProviderKind};

let config = ModelConfig::new()
    .provider(ProviderKind::OPENAI_CHAT)
    .name("Qwen/Qwen2.5-72B-Instruct")
    .base_url("http://localhost:8000/v1")
    .api_key("local-token");
println!("{}", Agent::new().model_config(config).run("Say hello.")?.content);
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```go
import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

agent := ish.Agent{ModelConfig: &ish.ModelConfig{
	Provider: new(ish.ProviderKindOpenaiChat),
	Name:     new("Qwen/Qwen2.5-72B-Instruct"),
	BaseURL:  new("http://localhost:8000/v1"),
	ApiKey:   new("local-token"),
}}
result, err := agent.Run("Say hello.")
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```csharp
using Ish.Harness;

var config = new ModelConfig
{
    Provider = ProviderKind.OpenaiChat,
    Name = "Qwen/Qwen2.5-72B-Instruct",
    BaseUrl = "http://localhost:8000/v1",
    ApiKey = "local-token",
};
Console.WriteLine(new Agent { ModelConfig = config }.Run("Say hello.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: needs an OpenAI-compatible model server listening on localhost:8000 */}
```java
import io.github.ishharness.*;

var config = new ModelConfig()
    .withProvider(ProviderKind.OPENAI_CHAT)
    .withName("Qwen/Qwen2.5-72B-Instruct")
    .withBaseUrl("http://localhost:8000/v1")
    .withApiKey("local-token");
System.out.println(new Agent().withModelConfig(config).run("Say hello.").getContent());
```

</TabItem>
</Tabs>

```mermaid
flowchart LR
    Agent -->|"ModelRequest"| Cascade["Provider cascade / Backend"]
    Cascade -->|"OpenAI Chat / Responses"| OpenAI["OpenAI / Local / Gateway"]
    Cascade -->|"Messages API"| Anthropic["Anthropic Claude"]
    Cascade -->|"GenerateContent"| Gemini["Google Gemini"]
    Cascade -->|"Offline / Test"| Host["Host model_handler"]
```

## Model by name

The agent's `model` member is a string: a `provider:name` value such as `openai:gpt-4o-mini`, or a plain model name such as `gpt-4o-mini`. Rust parses and validates the string and resolves the provider and settings from it, the same as a full model configuration.

`Model` is the same string as a value of its own: `Model("openai:gpt-4o-mini").generate(prompt)` sends one prompt to the model without an agent loop and returns the model's response.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Model

agent = Agent(name="assistant", model="gpt-4o-mini")
print(agent.run("Say hello.").content)
print(Model("openai:gpt-4o-mini").generate("Say hello."))
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Model } from "ish-harness";

const agent = new Agent({ name: "assistant", model: "gpt-4o-mini" });
console.log(agent.run("Say hello.").content);
console.log(new Model("openai:gpt-4o-mini").generate("Say hello."));
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{Agent, Model};

let agent = Agent::new().name("assistant").model("gpt-4o-mini");
println!("{}", agent.run("Say hello.")?.content);
println!("{:?}", Model::new("openai:gpt-4o-mini").generate("Say hello.")?);
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

agent := ish.Agent{Name: new("assistant"), Model: "gpt-4o-mini"}
result, err := agent.Run("Say hello.")
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
generated, err := ish.Model{Model: "openai:gpt-4o-mini"}.Generate("Say hello.")
if err != nil {
	panic(err)
}
fmt.Println(generated)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Name = "assistant", Model = "gpt-4o-mini" };
Console.WriteLine(agent.Run("Say hello.").Content);
Console.WriteLine(new Model("openai:gpt-4o-mini").Generate("Say hello."));
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var agent = new Agent().withName("assistant").withModel("gpt-4o-mini");
System.out.println(agent.run("Say hello.").getContent());
System.out.println(new Model("openai:gpt-4o-mini").generate("Say hello."));
```

</TabItem>
</Tabs>

## Provider Architecture

1. **Unified message history**: User, assistant, system, and tool-call turns use one normalized payload contract across providers.
2. **Failover cascades**: `ModelConfig.providers` configures an ordered list of providers handled natively by Rust, with retry and fallback semantics on transient failures.
3. **Host functions and deterministic tests**: Every SDK supports offline, deterministic model providers through the same agent member, `model_handler`: a plain function that serves the run's model calls.

## Provider identifiers

Use these identifiers in a model configuration (`ModelConfig.provider`, or the `provider` of each `providers` entry). Keep the matching API
key in the process environment or another secure configuration source.

| Provider identifier | Service | Credential |
| --- | --- | --- |
| `openai_chat` | OpenAI Chat Completions or a compatible endpoint | `OPENAI_API_KEY`, then `AZURE_AI_KEY` |
| `openai_responses` | OpenAI Responses API | `OPENAI_API_KEY`, then `AZURE_AI_KEY` |
| `anthropic` | Anthropic Messages API | `ANTHROPIC_API_KEY` |
| `gemini` | Google Gemini GenerateContent API | `GEMINI_API_KEY` |

A model with no `base_url` (including a model string) uses the endpoint in
the provider's variable, which Rust reads when the run starts, so every SDK sees
the same default. Without the variable, it uses the provider's own endpoint.

| Provider identifier | Endpoint variable |
| --- | --- |
| `openai_chat`, `openai_responses` | `OPENAI_BASE_URL`, then `AZURE_AI_ENDPOINT` |
| `anthropic` | `ANTHROPIC_BASE_URL` |
| `gemini` | `GEMINI_BASE_URL` |

A `base_url` starts with `http://` or `https://`; anything else is a configuration error. Such a URL, an API key with a
character that no HTTP header can carry, and a negative or non-finite cost rate are also refused by the operations that
check a configuration (`model.cascade.normalize`, `agent.configuration` and `session.start`; `model.provider.normalize`
for the URL and the key, `agent.options.validate` for the cost rates), before any model request.
ish does not follow a redirect from a model endpoint, so set `base_url` to the final URL. The Gemini key is sent in the
`x-goog-api-key` header; a proxy in front of Gemini must pass that header on.

`ModelConfig.providers` accepts an ordered list of these providers. Every entry is an object: a string, a number or
`null` in the list is refused with `invalid_type`, and an empty list or a cascade inside a cascade with
`invalid_argument`. Nothing else stands beside `providers`: a member there, `extra` included, is refused with
`invalid_argument`, so set options such as `timeout` or `retry_attempts` on each entry. The agent's `timeout` limits each
entry that sets none, and its `reasoning_effort` applies to every entry. A session of such an agent has no `model`
config option. The runtime applies
the configured retry and fallback policy; a cascade cannot guarantee that a
provider remains available. Context-overflow, length (`length_error`), and room-too-small
errors, and a request the provider refuses as invalid (400 or 422, for example), stop the cascade and keep their own error codes instead of falling through or being
wrapped as a generic failure.

The provider names above configure agent model calls. `Decisions.decide`
uses a separate provider setting: `openai` selects the OpenAI decisions endpoint
(`POST {base_url}/decisions`), while `jev` selects TypeSafe AI Jev. Neither identifier
is an alias for the agent model provider `openai_chat`; `jev` is not an agent
model provider.

## Offline testing with host functions

Run deterministic unit tests without network calls by serving the model from your own code. Set the agent's `model_handler` member to a plain function (a blocking function), or `async_model_handler` to an async one; Rust refuses an agent that sets both. The function receives Rust's model request for each model call of the run and returns the model's response, with at least `content`, in place of a provider. Because the handler is an ordinary agent member, the agent's tools, instructions, and other members work as they do against a real provider.

## Decisions API (`model.decide`)

`model.decide` provides a schema-validated structured decision endpoint
implemented by the shared runtime. It accepts named `predicate`, `choice`,
and `score` questions in one request without requiring an agent tool loop.

### Supported providers for `model.decide`

| Provider | Wire protocol | Environment variable | Default `base_url` |
| :--- | :--- | :--- | :--- |
| `openai` | Decisions endpoint, `POST {base_url}/decisions` | `OPENAI_API_KEY`, then `AZURE_AI_KEY` | `https://api.openai.com/v1` |
| `gemini` | Google `generateContent` + `responseSchema` | `GEMINI_API_KEY` | `https://generativelanguage.googleapis.com/v1beta` |
| `jev` | TypeSafe AI Jev decision API, `POST {base_url}/systemone` | none: pass `api_key` | `https://api.typesafe.ai/v1` |
| `anthropic` | Anthropic Messages + tool-forcing JSON output | `ANTHROPIC_API_KEY` | `https://api.anthropic.com/v1` |

The [control plane](./control-plane.md) exposes `model.decide` as the authenticated `POST /api/decide` route. The request body names the `provider` (default `openai`) and `model`. When the body has no `api_key`, the server uses the provider's key from its own environment, and only a system administrator may use that server-configured key. `ISH_DECISIONS_RATE_LIMIT` sets the per-tenant requests per minute.

### Retries and errors of a decision

A decision is retried on 429, on a 5xx status other than 501 and 505, and when the connection fails, up to
`retry_attempts` times (3 by default, at most 10). `timeout` limits the whole call, retries included: 60 seconds by
default, at most 600. It is not retried when the provider sends no response headers in time: the provider
may still be working on the request and bill it.

A decision that fails after the provider answered can still cost tokens, for example when the answer does not match the
questions. The error then has the code `unclassified_error`, and its details carry `input_tokens` and `output_tokens`.
`POST /api/decide` returns the same `code` and `details`.

### Polyglot usage

Every SDK submits a decision to the shared Rust runtime with the static `Decisions.decide(text, questions)` (`Decisions.Decide` in Go and C#); the C ABI makes the same operation available to native callers. `Decisions` holds no state, so there is nothing to create or close. The text and the questions are positional; `provider`, `model`, and the other members of `ModelDecideRequest` are named options of each call.

The examples pass `provider` and `model` with each call.

Questions use Rust's tagged schema: `predicate` has `name` and `instructions`; `choice` adds a `choices` string array; `score` adds a `levels` string array. Answers are keyed by `name`.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```python
from ish import Decisions

result = Decisions.decide(
    "Should we deploy?",
    [
        {"type": "predicate", "name": "safe", "instructions": "Is the build safe?"},
        {"type": "choice", "name": "environment", "instructions": "Choose a target.", "choices": ["staging", "production"]},
        {"type": "score", "name": "confidence", "instructions": "Rate confidence.", "levels": ["low", "medium", "high"]},
    ],
    provider="openai",
    model="gpt-4o-mini",
)
print(result)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```typescript
import { Decisions } from "ish-harness";

const result = Decisions.decide(
  "Should we deploy?",
  [
    { type: "predicate", name: "safe", instructions: "Is the build safe?" },
    { type: "choice", name: "environment", instructions: "Choose a target.", choices: ["staging", "production"] },
    { type: "score", name: "confidence", instructions: "Rate confidence.", levels: ["low", "medium", "high"] },
  ],
  { provider: "openai", model: "gpt-4o-mini" },
);
console.log(result);
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```rust
use ish_harness::types::{DecisionQuestion, ModelDecideRequest};
use ish_harness::Decisions;

let questions = [
    DecisionQuestion::new().r#type("predicate").name("safe").instructions("Is the build safe?"),
    DecisionQuestion::new().r#type("choice").name("environment").instructions("Choose a target.")
        .choices(["staging", "production"]),
    DecisionQuestion::new().r#type("score").name("confidence").instructions("Rate confidence.")
        .levels(["low", "medium", "high"]),
];
let result = Decisions::decide_with(
    "Should we deploy?",
    questions,
    ModelDecideRequest::new().provider("openai").model("gpt-4o-mini"),
)?;
println!("{:?}", result);
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```go
import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

result, err := ish.Decisions.DecideWith("Should we deploy?", []types.DecisionQuestion{
	{Type: "predicate", Name: "safe", Instructions: "Is the build safe?"},
	{Type: "choice", Name: "environment", Instructions: "Choose a target.", Choices: []string{"staging", "production"}},
	{Type: "score", Name: "confidence", Instructions: "Rate confidence.", Levels: []string{"low", "medium", "high"}},
}, types.ModelDecideRequest{Provider: new("openai"), Model: new("gpt-4o-mini")})
if err != nil {
	panic(err)
}
fmt.Println(result)
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```csharp
using Ish.Harness;

var result = Decisions.Decide(
    "Should we deploy?",
    [
        new() { Type = "predicate", Name = "safe", Instructions = "Is the build safe?" },
        new() { Type = "choice", Name = "environment", Instructions = "Choose a target.", Choices = ["staging", "production"] },
        new() { Type = "score", Name = "confidence", Instructions = "Rate confidence.", Levels = ["low", "medium", "high"] },
    ],
    provider: "openai",
    model: "gpt-4o-mini");
Console.WriteLine(result);
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: calls the real OpenAI decisions endpoint over the network */}
```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;

var result = Decisions.decide(
    "Should we deploy?",
    List.of(
        new DecisionQuestion().withType("predicate").withName("safe").withInstructions("Is the build safe?"),
        new DecisionQuestion().withType("choice").withName("environment").withInstructions("Choose a target.")
            .withChoices(List.of("staging", "production")),
        new DecisionQuestion().withType("score").withName("confidence").withInstructions("Rate confidence.")
            .withLevels(List.of("low", "medium", "high"))),
    new ModelDecideRequest().withProvider("openai").withModel("gpt-4o-mini"));
System.out.println(result);
```

</TabItem>
</Tabs>
