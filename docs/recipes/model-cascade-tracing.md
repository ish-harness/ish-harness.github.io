---
title: Model Cascade & Cost Tracing
description: "End-to-end recipe: configure ordered multi-provider fallback with ModelCascade and record token usage, latency, and traces to embedded SQLite WAL across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 1: Model Cascade & Cost Tracing

> **Step 1 of 10** — Start with resilient LLM routing and local SQLite WAL observability before adding tools or state. See the [Cookbook Overview](./).

Production AI services need resilience when an upstream provider hits rate limits or transient timeouts, plus local observability into token usage and latency.

This recipe pairs:
- **`ModelCascade`** — Rust-owned ordered failover across OpenAI-compatible, Anthropic, and Gemini endpoints.
- **Embedded SQLite WAL (`traces.db`)** — Captures `trace_id`, token counts, and run durations without external SaaS dependencies.

```mermaid
flowchart LR
    Agent["Agent Turn"] --> Cascade["ModelCascade (Rust)"]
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
    Agent,
    AnthropicModel,
    GeminiModel,
    ModelCascade,
    OpenAICompatibleModel,
    SQLiteLogger,
)


async def main() -> None:
    os.makedirs("./data", exist_ok=True)
    store = SQLiteLogger(db_path="./data/traces.db")

    cascade = ModelCascade([
        OpenAICompatibleModel(model="gpt-4o-mini", timeout=20),
        AnthropicModel(model="claude-sonnet-4-6", timeout=30),
        GeminiModel(model="gemini-2.5-flash", timeout=30),
    ])

    agent = Agent(
        name="resilient-assistant",
        model=cascade,
        persistence=store,
        instructions="Answer clearly and concisely.",
        max_turns=4,
    )

    try:
        result = await agent.run(
            "Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs."
        )
        print("Response:\n", result.content)
        print(
            f"\nTrace: {result.trace_id} | "
            f"Prompt tokens: {result.prompt_tokens} | "
            f"Completion tokens: {result.completion_tokens} | "
            f"Duration: {result.duration_ms} ms"
        )
    finally:
        agent.close()
        await store.close()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import { Agent, IshClient, ModelCascade, PersistenceStore } from "ish-harness";

async function main(): Promise<void> {
  fs.mkdirSync("./data", { recursive: true });
  const client = new IshClient();
  const store = new PersistenceStore(client, {
    path: "./data/traces.db",
    mode: "DiskSync",
  });

  const cascade = new ModelCascade([
    { provider: "openai_chat", name: "gpt-4o-mini", timeout: 20 },
    { provider: "anthropic", name: "claude-sonnet-4-6", timeout: 30 },
    { provider: "gemini", name: "gemini-2.5-flash", timeout: 30 },
  ]);

  const agent = new Agent();
  try {
    const result = await agent.run(
      "Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs.",
      {
        name: "resilient-assistant",
        model: cascade,
        persistence_handle: store.handle,
        instructions: "Answer clearly and concisely.",
        max_turns: 4,
      },
    );
    console.log("Response:\n", result.content);
    console.log(
      `Trace: ${result.trace_id} | Prompt: ${result.prompt_tokens} | ` +
        `Completion: ${result.completion_tokens} | Duration: ${result.duration_ms} ms`,
    );
  } finally {
    agent.close();
    store.close();
    client.close();
  }
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;
use ish_harness::models::model_backend_from_config;
use ish_harness::persistence::SqliteWalLogger;
use ish_harness::{Agent, RunnerConfig};
use serde_json::json;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    let logger = SqliteWalLogger::new("./data/traces.db")?;

    let cascade = model_backend_from_config(
        &json!({
            "providers": [
                { "provider": "openai_chat", "name": "gpt-4o-mini", "timeout": 20 },
                { "provider": "anthropic", "name": "claude-sonnet-4-6", "timeout": 30 },
                { "provider": "gemini", "name": "gemini-2.5-flash", "timeout": 30 }
            ]
        }),
        None,
    )?;

    // Traces and usage are written to the SQLite WAL logger set on RunnerConfig.
    let agent = Agent::builder(cascade)
        .config(RunnerConfig {
            wal_logger: Some(logger),
            ..RunnerConfig::default()
        })
        .name("resilient-assistant")
        .instructions("Answer clearly and concisely.")
        .max_turns(4)
        .build()?;

    let result = agent
        .run("Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs.")
        .await?;

    println!("Response:\n{}", result.content);
    println!(
        "Trace: {} | Prompt tokens: {} | Completion tokens: {} | Duration: {} ms",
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
	"context"
	"fmt"
	"log"
	"os"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	_ = os.MkdirAll("./data", 0o755)
	client, err := ish.Open("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	store, err := ish.NewPersistenceStore(client, ish.PersistenceCreateRequest{
		Path: new("./data/traces.db"),
		Mode: new(ish.PersistenceCreateRequestModeDiskSync),
	})
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	cascade, err := client.NewModelCascade([]ish.AgentRunRequestModel{
		{Provider: new(ish.AgentRunRequestModelProviderOpenaiChat), Name: new("gpt-4o-mini")},
		{Provider: new(ish.AgentRunRequestModelProviderAnthropic), Name: new("claude-sonnet-4-6")},
		{Provider: new(ish.AgentRunRequestModelProviderGemini), Name: new("gemini-2.5-flash")},
	})
	if err != nil {
		log.Fatal(err)
	}
	model, err := cascade.Model()
	if err != nil {
		log.Fatal(err)
	}

	res, err := ish.NewAgent(client).Run(context.Background(), ish.AgentRequest{
		Request: ish.AgentRunRequest{
			AgentName:         new("resilient-assistant"),
			Model:             model,
			SystemPrompt:      new("Answer clearly and concisely."),
			UserPrompt:        new("Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs."),
			MaxTurns:          new(int64(4)),
			PersistenceHandle: &store.Handle,
		},
	})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Response:\n", res.Content)
	fmt.Printf("Trace: %v | Prompt: %v | Completion: %v\n",
		res.TraceId, res.PromptTokens, res.CompletionTokens)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.IO;
using Ish.Harness;

Directory.CreateDirectory("./data");
using var client = new IshClient();
using var store = new PersistenceStore(client, new PersistenceCreateRequest
{
    Path = "./data/traces.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
});

var cascade = new ModelCascade(client,
[
    new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    new AgentModel { Provider = "anthropic", Name = "claude-sonnet-4-6" },
    new AgentModel { Provider = "gemini", Name = "gemini-2.5-flash" },
]);

var result = client.Run(new AgentRunRequest
{
    AgentName = "resilient-assistant",
    Model = cascade.ToAgentModel(),
    SystemPrompt = "Answer clearly and concisely.",
    UserPrompt = "Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs.",
    MaxTurns = 4,
    PersistenceHandle = store.Handle,
});

Console.WriteLine("Response:\n" + result.GetProperty("content").GetString());
Console.WriteLine($"Trace: {result.GetProperty("trace_id").GetString()} | " +
    $"Prompt: {result.GetProperty("prompt_tokens")} | Completion: {result.GetProperty("completion_tokens")}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import io.github.ishharness.AgentRunRequestModelProvidersItem;
import io.github.ishharness.AgentRunRequestModelProvidersItemProvider;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelCascade;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.PersistenceStore;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public class ModelCascadeTracingRecipe {
  static AgentRunRequestModelProvidersItem provider(
      AgentRunRequestModelProvidersItemProvider provider, String model) {
    return AgentRunRequestModelProvidersItem.builder().provider(provider).model(model).build();
  }

  public static void main(String[] args) throws Exception {
    Files.createDirectories(Path.of("./data"));
    try (var client = IshClient.load();
         var store = new PersistenceStore(client.ops(), PersistenceCreateRequest.builder()
             .path("./data/traces.db")
             .mode(PersistenceCreateRequestMode.DISKSYNC)
             .build())) {
      var cascade = ModelCascade.fromOptions(client, List.of(
          provider(AgentRunRequestModelProvidersItemProvider.OPENAI_CHAT, "gpt-4o-mini"),
          provider(AgentRunRequestModelProvidersItemProvider.ANTHROPIC, "claude-sonnet-4-6"),
          provider(AgentRunRequestModelProvidersItemProvider.GEMINI, "gemini-2.5-flash")));

      try (var request = new IshClient.AgentRequest(
              "gpt-4o-mini",
              "Answer clearly and concisely.",
              "Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs.")
          .agentName("resilient-assistant")
          .modelCascade(cascade)
          .persistenceHandle(store.handle())
          .maxTurns(4)) {
        JsonNode result = client.runAgent(request);
        System.out.println("Response:\n" + result.path("content").asText());
        System.out.println("Trace: " + result.path("trace_id").asText());
      }
    }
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
