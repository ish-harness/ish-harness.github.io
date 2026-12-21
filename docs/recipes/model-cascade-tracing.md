---
title: Model Cascade & Cost Tracing
description: "End-to-end recipe: configure ordered multi-provider fallback with a model cascade and record token usage, latency, and traces to embedded SQLite WAL across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 1: Model Cascade & Cost Tracing

> **Step 1 of 10** — Start with resilient LLM routing and local SQLite WAL observability before adding tools or state. See the [Cookbook Overview](./).

Production AI services need resilience when an upstream provider hits rate limits or transient timeouts, plus local observability into token usage and latency.

This recipe pairs:
- **Model cascade** (`ModelConfig.providers`) — Rust-owned ordered failover across OpenAI-compatible, Anthropic, and Gemini endpoints. Set `providers` on the agent's `model_config` and Rust tries each entry in order.
- **Embedded SQLite WAL (`traces.db`)** — A `Persistence` object on the agent captures `trace_id`, token counts, and run durations without external SaaS dependencies.

```mermaid
flowchart LR
    Agent["Agent Turn"] --> Cascade["Model cascade (Rust)"]
    Cascade -->|"1. Primary"| OpenAI["openai_chat / gpt-4o-mini"]
    OpenAI -->|"429 / Timeout"| Anthropic["anthropic / claude-sonnet-4-6"]
    Anthropic -->|"Fallback"| Gemini["gemini / gemini-2.5-flash"]
    Agent -->|"Traces & Usage"| WAL["SQLite WAL (traces.db)"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import asyncio
import os

from ish import Agent, ModelConfig, Persistence, ProviderKind


async def main() -> None:
    os.makedirs("./data", exist_ok=True)
    persistence = Persistence(path="./data/traces.db")

    # Rust tries the providers in order and falls back on rate limits and timeouts.
    cascade = ModelConfig(
        providers=[
            {"provider": ProviderKind.OPENAI_CHAT, "model": "gpt-4o-mini", "timeout": 20},
            {"provider": ProviderKind.ANTHROPIC, "model": "claude-sonnet-4-6", "timeout": 30},
            {"provider": ProviderKind.GEMINI, "model": "gemini-2.5-flash", "timeout": 30},
        ]
    )

    agent = Agent(
        name="resilient-assistant",
        model_config=cascade,
        persistence=persistence,
        instructions="Answer clearly and concisely.",
        max_turns=4,
    )
    result = await agent.run_async("Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.")
    print("Response:\n", result.content)
    print(
        f"\nTrace: {result.trace_id} | "
        f"Prompt tokens: {result.prompt_tokens} | "
        f"Completion tokens: {result.completion_tokens} | "
        f"Duration: {result.duration_ms} ms"
    )


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import { Agent, ModelConfig, Persistence, ProviderKind } from "ish-harness";

fs.mkdirSync("./data", { recursive: true });
const persistence = new Persistence({ path: "./data/traces.db" });

// Rust tries the providers in order and falls back on rate limits and timeouts.
const cascade: ModelConfig = {
  providers: [
    { provider: ProviderKind.OPENAI_CHAT, model: "gpt-4o-mini", timeout: 20 },
    { provider: ProviderKind.ANTHROPIC, model: "claude-sonnet-4-6", timeout: 30 },
    { provider: ProviderKind.GEMINI, model: "gemini-2.5-flash", timeout: 30 },
  ],
};

const agent = new Agent({
  name: "resilient-assistant",
  model_config: cascade,
  persistence,
  instructions: "Answer clearly and concisely.",
  max_turns: 4,
});
const result = await agent.runAsync("Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.");
console.log("Response:\n", result.content);
console.log(
  `Trace: ${result.trace_id} | Prompt tokens: ${result.prompt_tokens} | ` +
    `Completion tokens: ${result.completion_tokens} | Duration: ${result.duration_ms} ms`,
);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;

use ish_harness::types::ModelProvider;
use ish_harness::{Agent, ModelConfig, Persistence, PersistenceOptions, ProviderKind};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    let persistence = Persistence::new(PersistenceOptions::new().path("./data/traces.db"))?;

    // Rust tries the providers in order and falls back on rate limits and timeouts.
    let cascade = ModelConfig::new().providers([
        ModelProvider::new().provider(ProviderKind::OPENAI_CHAT).model("gpt-4o-mini").timeout(20.0),
        ModelProvider::new().provider(ProviderKind::ANTHROPIC).model("claude-sonnet-4-6").timeout(30.0),
        ModelProvider::new().provider(ProviderKind::GEMINI).model("gemini-2.5-flash").timeout(30.0),
    ]);

    let agent = Agent::new()
        .name("resilient-assistant")
        .model_config(cascade)
        .persistence(&persistence)
        .instructions("Answer clearly and concisely.")
        .max_turns(4);
    let result = agent
        .run_async("Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.")
        .await?;
    println!("Response:\n{}", result.content);
    println!(
        "\nTrace: {:?} | Prompt tokens: {:?} | Completion tokens: {:?} | Duration: {:?} ms",
        result.trace_id, result.prompt_tokens, result.completion_tokens, result.duration_ms
    );
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"
	"os"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	if err := os.MkdirAll("./data", 0o755); err != nil {
		panic(err)
	}
	persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./data/traces.db"}))

	// Rust tries the providers in order and falls back on rate limits and timeouts.
	cascade := &ish.ModelConfig{Providers: new([]types.ModelProvider{
		{Provider: new(ish.ProviderKindOpenaiChat), Model: "gpt-4o-mini", Timeout: new(20.0)},
		{Provider: new(ish.ProviderKindAnthropic), Model: "claude-sonnet-4-6", Timeout: new(30.0)},
		{Provider: new(ish.ProviderKindGemini), Model: "gemini-2.5-flash", Timeout: new(30.0)},
	})}

	agent := ish.Agent{
		Name:         new("resilient-assistant"),
		ModelConfig:  cascade,
		Persistence:  persistence,
		Instructions: new("Answer clearly and concisely."),
		MaxTurns:     new(4),
	}
	result := must(agent.RunAsync("Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.").Wait())
	fmt.Println("Response:\n", result.Content)
	fmt.Printf("\nTrace: %v | Prompt tokens: %v | Completion tokens: %v | Duration: %v ms\n",
		result.TraceID, result.PromptTokens, result.CompletionTokens, result.DurationMs)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

Directory.CreateDirectory("./data");
var persistence = new Persistence(path: "./data/traces.db");

// Rust tries the providers in order and falls back on rate limits and timeouts.
var cascade = new ModelConfig
{
    Providers =
    [
        new() { Provider = ProviderKind.OpenaiChat, Model = "gpt-4o-mini", Timeout = 20 },
        new() { Provider = ProviderKind.Anthropic, Model = "claude-sonnet-4-6", Timeout = 30 },
        new() { Provider = ProviderKind.Gemini, Model = "gemini-2.5-flash", Timeout = 30 },
    ],
};

var agent = new Agent
{
    Name = "resilient-assistant",
    ModelConfig = cascade,
    Persistence = persistence,
    Instructions = "Answer clearly and concisely.",
    MaxTurns = 4,
};
var result = await agent.RunAsync("Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.");
Console.WriteLine($"Response:\n{result.Content}");
Console.WriteLine(
    $"\nTrace: {result.TraceId} | Prompt tokens: {result.PromptTokens} | " +
    $"Completion tokens: {result.CompletionTokens} | Duration: {result.DurationMs} ms");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public final class ModelCascade {
    public static void main(String[] argv) throws Exception {
        Files.createDirectories(Path.of("./data"));
        var persistence = new Persistence(new PersistenceOptions().withPath("./data/traces.db"));

        // Rust tries the providers in order and falls back on rate limits and timeouts.
        var cascade = new ModelConfig().withProviders(List.of(
            new ModelProvider().withProvider(ProviderKind.OPENAI_CHAT).withModel("gpt-4o-mini").withTimeout(20.0),
            new ModelProvider().withProvider(ProviderKind.ANTHROPIC).withModel("claude-sonnet-4-6").withTimeout(30.0),
            new ModelProvider().withProvider(ProviderKind.GEMINI).withModel("gemini-2.5-flash").withTimeout(30.0)));

        var agent = new Agent()
            .withName("resilient-assistant")
            .withModelConfig(cascade)
            .withPersistence(persistence)
            .withInstructions("Answer clearly and concisely.")
            .withMaxTurns(4);
        var result = agent.runAsync("Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.").get();
        System.out.println("Response:\n" + result.getContent());
        System.out.println("\nTrace: " + result.getTraceId() + " | Prompt tokens: " + result.getPromptTokens()
            + " | Completion tokens: " + result.getCompletionTokens() + " | Duration: " + result.getDurationMs() + " ms");
    }
}
```

</TabItem>
</Tabs>

---

## Related Docs

- [Models & Cascades](../integrations/models)
- [Observability & Tracing](../interceptors/observability)
- [SQLite WAL Persistence](../persistence/sqlite-wal)
- **Next step:** [Step 2: Workspace Sandbox & File Tools →](./mcp-sandbox)
