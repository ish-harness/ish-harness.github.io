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
    PersistenceStore,
)


async def main() -> None:
    os.makedirs("./data", exist_ok=True)
    store = PersistenceStore("./data/traces.db", mode="DiskSync")

    cascade = ModelCascade([
        OpenAICompatibleModel(model="gpt-4o-mini", timeout_seconds=20),
        AnthropicModel(model="claude-sonnet-4-6", timeout_seconds=30),
        GeminiModel(model="gemini-2.5-flash", timeout_seconds=30),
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
        store.close()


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
    { provider: "openai_chat", name: "gpt-4o-mini", timeoutSeconds: 20 },
    { provider: "anthropic", name: "claude-sonnet-4-6", timeoutSeconds: 30 },
    { provider: "gemini", name: "gemini-2.5-flash", timeoutSeconds: 30 },
  ]);

  const agent = new Agent({
    name: "resilient-assistant",
    model: cascade,
    persistence: store,
    instructions: "Answer clearly and concisely.",
    max_turns: 4,
  });

  try {
    const result = await agent.run(
      "Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs.",
    );
    console.log("Response:\n", result.content);
    console.log(
      `Trace: ${result.trace_id} | Prompt: ${result.prompt_tokens} | Completion: ${result.completion_tokens}`,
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
use ish_harness::Agent;
use serde_json::json;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    let _logger = SqliteWalLogger::new("./data/traces.db")?;

    let cascade = model_backend_from_config(
        &json!({
            "providers": [
                { "provider": "openai_chat", "name": "gpt-4o-mini", "timeout_seconds": 20 },
                { "provider": "anthropic", "name": "claude-sonnet-4-6", "timeout_seconds": 30 },
                { "provider": "gemini", "name": "gemini-2.5-flash", "timeout_seconds": 30 }
            ]
        }),
        None,
    )?;

    let agent = Agent::builder(cascade)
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

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	_ = os.MkdirAll("./data", 0o755)
	client, err := ish.NewClient()
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	store, err := ish.NewPersistenceStore(client, "./data/traces.db", "DiskSync", nil, "")
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	cascade, err := ish.NewModelCascade([]ish.AgentModel{
		{Provider: "openai_chat", Name: "gpt-4o-mini"},
		{Provider: "anthropic", Name: "claude-sonnet-4-6"},
		{Provider: "gemini", Name: "gemini-2.5-flash"},
	})
	if err != nil {
		log.Fatal(err)
	}

	agent := ish.NewAgent(client, ish.AgentRunRequest{
		AgentName:    "resilient-assistant",
		Model:        cascade.ToAgentModel(),
		SystemPrompt: ish.StringPtr("Answer clearly and concisely."),
		MaxTurns:     ish.IntPtr(4),
	})

	res, err := agent.Run(
		context.Background(),
		"Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs.",
	)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Response:\n", res["content"])
	fmt.Printf("Trace: %v | Prompt: %v | Completion: %v\n",
		res["trace_id"], res["prompt_tokens"], res["completion_tokens"])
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
using var store = new PersistenceStore(client, path: "./data/traces.db", mode: "DiskSync");

var cascade = new ModelCascade(
[
    new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    new AgentModel { Provider = "anthropic", Name = "claude-sonnet-4-6" },
    new AgentModel { Provider = "gemini", Name = "gemini-2.5-flash" }
]);

var result = client.Run(new AgentRunRequest
{
    AgentName = "resilient-assistant",
    Model = cascade.ToAgentModel(),
    SystemPrompt = "Answer clearly and concisely.",
    UserPrompt = "Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs.",
    MaxTurns = 4
});

Console.WriteLine("Response:\n" + result.GetProperty("content").GetString());
Console.WriteLine($"Trace: {result.GetProperty("trace_id").GetString()}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelCascade;
import io.github.ishharness.ModelProviderOptions;
import io.github.ishharness.PersistenceStore;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public class ModelCascadeTracingRecipe {
  public static void main(String[] args) throws Exception {
    Files.createDirectories(Path.of("./data"));
    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
         var store = new PersistenceStore(client, "./data/traces.db", "DiskSync", null, null)) {
      var cascade = ModelCascade.fromOptions(List.of(
          new ModelProviderOptions("openai_chat", "gpt-4o-mini"),
          new ModelProviderOptions("anthropic", "claude-sonnet-4-6"),
          new ModelProviderOptions("gemini", "gemini-2.5-flash")));

      var request = new IshClient.AgentRequest(
              "gpt-4o-mini",
              "Answer clearly and concisely.",
              "Explain why a Rust-owned ModelCascade avoids duplicate retry logic across SDKs.")
          .agentName("resilient-assistant")
          .modelCascade(cascade)
          .maxTurns(4);

      JsonNode result = client.runAgent(request);
      System.out.println("Response:\n" + result.path("content").asText());
      System.out.println("Trace: " + result.path("trace_id").asText());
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
