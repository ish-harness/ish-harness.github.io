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
- **Model cascade** (`ModelConfig.providers`) — Rust-owned ordered failover across OpenAI-compatible, Anthropic, and Gemini endpoints. Set `providers` on the request's `ModelConfig` and Rust tries each entry in order.
- **Embedded SQLite WAL (`traces.db`)** — Captures `trace_id`, token counts, and run durations without external SaaS dependencies.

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

from ish import (
    AgentHandlers,
    AgentRunRequest,
    ClientOptions,
    IshClient,
    ModelConfig,
    ModelConfigProvidersItem,
    ModelConfigProvidersItemProvider,
    PersistenceCreateRequest,
    PersistenceStore,
)


async def main() -> None:
    os.makedirs("./data", exist_ok=True)
    client = await IshClient.open_async(ClientOptions())
    store = await PersistenceStore.create_async(client, PersistenceCreateRequest(path="./data/traces.db"))

    # Rust tries the providers in order and falls back on rate limits and timeouts.
    cascade = ModelConfig(
        providers=[
            ModelConfigProvidersItem(provider=ModelConfigProvidersItemProvider.OPENAI_CHAT, model="gpt-4o-mini", timeout=20),
            ModelConfigProvidersItem(provider=ModelConfigProvidersItemProvider.ANTHROPIC, model="claude-sonnet-4-6", timeout=30),
            ModelConfigProvidersItem(provider=ModelConfigProvidersItemProvider.GEMINI, model="gemini-2.5-flash", timeout=30),
        ]
    )

    try:
        result = await client.agent_run_async(
            AgentRunRequest(
                agent_name="resilient-assistant",
                model=cascade,
                persistence_handle=store.handle_id(),
                instructions="Answer clearly and concisely.",
                user_prompt="Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.",
                max_turns=4,
            ),
            AgentHandlers(),
        )
        print("Response:\n", result.content)
        print(
            f"\nTrace: {result.trace_id} | "
            f"Prompt tokens: {result.prompt_tokens} | "
            f"Completion tokens: {result.completion_tokens} | "
            f"Duration: {result.duration_ms} ms"
        )
    finally:
        await store.close_async()
        await client.close_async()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import { IshClient, PersistenceStore } from "ish-harness";

async function main(): Promise<void> {
  fs.mkdirSync("./data", { recursive: true });
  const client = IshClient.open({});
  const store = await PersistenceStore.createAsync(client, { path: "./data/traces.db" });

  // Rust tries the providers in order and falls back on rate limits and timeouts.
  const cascade = {
    providers: [
      { provider: "openai_chat", model: "gpt-4o-mini", timeout: 20 },
      { provider: "anthropic", model: "claude-sonnet-4-6", timeout: 30 },
      { provider: "gemini", model: "gemini-2.5-flash", timeout: 30 },
    ],
  };

  try {
    const result = await client.agentRunAsync(
      {
        agent_name: "resilient-assistant",
        model: cascade,
        persistence_handle: store.handleId(),
        instructions: "Answer clearly and concisely.",
        user_prompt: "Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.",
        max_turns: 4,
      },
      { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} },
    );
    console.log("Response:\n", result.content);
    console.log(
      `Trace: ${result.trace_id} | Prompt: ${result.prompt_tokens} | ` +
        `Completion: ${result.completion_tokens} | Duration: ${result.duration_ms} ms`,
    );
  } finally {
    await store.closeAsync();
    await client.closeAsync();
  }
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;

use ish_harness::{
    AgentHandlers, AgentRunRequest, ClientOptions, IshClient, ModelConfig, ModelConfigProvidersItem,
    ModelConfigProvidersItemProvider, PersistenceCreateRequest, PersistenceStore,
};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    let client = IshClient::open(ClientOptions::default())?;
    let store = PersistenceStore::create(
        &client,
        PersistenceCreateRequest {
            path: Some("./data/traces.db".into()),
            ..Default::default()
        },
    )?;

    // Rust tries the providers in order and falls back on rate limits and timeouts.
    let provider = |provider: ModelConfigProvidersItemProvider, model: &str, timeout: f64| ModelConfigProvidersItem {
        provider: Some(provider),
        model: Some(model.into()),
        timeout: Some(timeout.into()),
        ..Default::default()
    };
    let cascade = ModelConfig {
        providers: Some(vec![
            provider(ModelConfigProvidersItemProvider::OPENAI_CHAT, "gpt-4o-mini", 20.0),
            provider(ModelConfigProvidersItemProvider::ANTHROPIC, "claude-sonnet-4-6", 30.0),
            provider(ModelConfigProvidersItemProvider::GEMINI, "gemini-2.5-flash", 30.0),
        ]),
        ..Default::default()
    };

    let result = client.agent_run(
        AgentRunRequest {
            agent_name: Some("resilient-assistant".into()),
            model: Some(cascade),
            persistence_handle: Some(store.handle_id()?.to_string()),
            instructions: Some("Answer clearly and concisely.".into()),
            user_prompt: Some("Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.".into()),
            max_turns: Some(4),
            ..Default::default()
        },
        AgentHandlers::default(),
        None,
    );
    store.close()?;
    let result = result?;
    println!("Response:\n{}", result.content);
    println!(
        "\nTrace: {} | Prompt tokens: {} | Completion tokens: {} | Duration: {} ms",
        result.trace_id, result.prompt_tokens, result.completion_tokens, result.duration_ms.0
    );
    client.close()?;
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
	"log"
	"os"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	if err := os.MkdirAll("./data", 0o755); err != nil {
		log.Fatal(err)
	}
	client, err := ish.OpenIshClient(ish.ClientOptions{})
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()
	store, err := ish.CreatePersistenceStore(client, ish.PersistenceCreateRequest{Path: new("./data/traces.db")})
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()
	handle, err := store.HandleID()
	if err != nil {
		log.Fatal(err)
	}

	// Rust tries the providers in order and falls back on rate limits and timeouts.
	cascade := ish.ModelConfig{Providers: []ish.ModelConfigProvidersItem{
		{Provider: new(ish.ModelConfigProvidersItemProviderOpenaiChat), Model: new("gpt-4o-mini"), Timeout: new(20.0)},
		{Provider: new(ish.ModelConfigProvidersItemProviderAnthropic), Model: new("claude-sonnet-4-6"), Timeout: new(30.0)},
		{Provider: new(ish.ModelConfigProvidersItemProviderGemini), Model: new("gemini-2.5-flash"), Timeout: new(30.0)},
	}}

	result, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
		AgentName:         new("resilient-assistant"),
		Model:             &cascade,
		PersistenceHandle: &handle,
		Instructions:      new("Answer clearly and concisely."),
		UserPrompt:        new("Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs."),
		MaxTurns:          new(int64(4)),
	}, ish.AgentHandlers{})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Response:\n", result.Content)
	fmt.Printf("\nTrace: %s | Prompt tokens: %d | Completion tokens: %d | Duration: %.1f ms\n",
		result.TraceId, result.PromptTokens, result.CompletionTokens, result.DurationMs)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

Directory.CreateDirectory("./data");
using var client = IshClient.Open(new ClientOptions());
using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./data/traces.db" });

// Rust tries the providers in order and falls back on rate limits and timeouts.
var cascade = new ModelConfig
{
    Providers =
    [
        new ModelConfigProvidersItem { Provider = ModelConfigProvidersItemProvider.OpenaiChat, Model = "gpt-4o-mini", Timeout = 20 },
        new ModelConfigProvidersItem { Provider = ModelConfigProvidersItemProvider.Anthropic, Model = "claude-sonnet-4-6", Timeout = 30 },
        new ModelConfigProvidersItem { Provider = ModelConfigProvidersItemProvider.Gemini, Model = "gemini-2.5-flash", Timeout = 30 },
    ],
};

var result = client.AgentRun(
    new AgentRunRequest
    {
        AgentName = "resilient-assistant",
        Model = cascade,
        PersistenceHandle = store.HandleId(),
        Instructions = "Answer clearly and concisely.",
        UserPrompt = "Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.",
        MaxTurns = 4,
    },
    new AgentHandlers());
Console.WriteLine($"Response:\n{result.Content}");
Console.WriteLine(
    $"\nTrace: {result.TraceId} | Prompt tokens: {result.PromptTokens} | " +
    $"Completion tokens: {result.CompletionTokens} | Duration: {result.DurationMs} ms");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

Files.createDirectories(Path.of("./data"));
try (var client = IshClient.open(new ClientOptions());
     var store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./data/traces.db"))) {
  // Rust tries the providers in order and falls back on rate limits and timeouts.
  var cascade = new ModelConfig().withProviders(List.of(
      new ModelConfigProvidersItem()
          .withProvider(ModelConfigProvidersItemProvider.OPENAI_CHAT).withModel("gpt-4o-mini").withTimeout(20.0),
      new ModelConfigProvidersItem()
          .withProvider(ModelConfigProvidersItemProvider.ANTHROPIC).withModel("claude-sonnet-4-6").withTimeout(30.0),
      new ModelConfigProvidersItem()
          .withProvider(ModelConfigProvidersItemProvider.GEMINI).withModel("gemini-2.5-flash").withTimeout(30.0)));

  var result = client.agentRun(
      new AgentRunRequest()
          .withAgentName("resilient-assistant")
          .withModel(cascade)
          .withPersistenceHandle(store.handleId())
          .withInstructions("Answer clearly and concisely.")
          .withUserPrompt("Explain why a Rust-owned model cascade avoids duplicate retry logic across SDKs.")
          .withMaxTurns(4L),
      new AgentHandlers(),
      null);
  System.out.println("Response:\n" + result.content());
  System.out.println("\nTrace: " + result.traceId() + " | Prompt tokens: " + result.promptTokens()
      + " | Completion tokens: " + result.completionTokens() + " | Duration: " + result.durationMs() + " ms");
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
