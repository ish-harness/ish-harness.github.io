---
id: agent
title: Agent API Overview
description: "Reference for configuring and running ISH agents, handling results, streaming events, and managing agent resources."
slug: /api-reference/agent
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent API overview

Agent APIs configure a model, instructions, tools, and optional runtime
controls. They run a prompt and return the agent result: a typed result in
Python, TypeScript, Rust, and Go, and a JSON payload in C# and Java.

Signatures and option builders differ by language. See the
[SDK references](./overview) for complete package details.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent


async def main() -> None:
    agent = Agent(
        name="assistant",
        model="gpt-4o-mini",
        instructions="Answer clearly and briefly.",
        max_turns=8,
    )
    try:
        result = await agent.run_async("Summarize the request.")
        print(result.content)
    finally:
        agent.close()


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, type AgentOptions } from "ish-harness";

async function main(): Promise<void> {
  const agent = new Agent();
  const options: AgentOptions = {
    name: "assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Answer clearly and briefly.",
    max_turns: 8,
  };

  try {
    const result = await agent.runAsync("Summarize the request.", options);
    console.log(result.content);
  } finally {
    agent.close();
  }
}

main().catch(console.error);
```

The TypeScript `Agent` constructor takes optional default options. Pass the
agent options to each `runAsync` or `streamAsync` call, or to the constructor
to apply them to every call.

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::{env, io, sync::Arc};
use ish_harness::{Agent, OpenAIModel};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.2,
    );
    let agent = Agent::builder(Arc::new(model))
        .name("assistant")
        .instructions("Answer clearly and briefly.")
        .max_turns(8)
        .build()
        .map_err(io::Error::other)?;

    let result = agent.run("Summarize the request.").await.map_err(io::Error::other)?;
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
	if err != nil {
		panic(err)
	}
	defer client.Close()

	result, err := client.Run(context.Background(), ish.AgentRequest{
		Request: ish.AgentRunRequest{
			AgentName:    new("assistant"),
			Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Answer clearly and briefly."),
			UserPrompt:   new("Summarize the request."),
			MaxTurns:     new(int64(8)),
		},
	})
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var ish = new IshClient();
var result = ish.Run(new AgentRunRequest
{
    AgentName = "assistant",
    Model = new ModelProviders(ish).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Answer clearly and briefly.",
    UserPrompt = "Summarize the request.",
    MaxTurns = 8,
});
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;

public class AgentOverview {
  public static void main(String[] args) {
    try (IshClient client = IshClient.load();
        IshClient.AgentRequest request =
            new IshClient.AgentRequest(
                    "gpt-4o-mini", "Answer clearly and briefly.", "Summarize the request.")
                .provider("openai_chat")
                .agentName("assistant")
                .maxTurns(8)) {
      var result = client.run(request);
      System.out.println(result.path("content").asText());
    }
  }
}
```

  </TabItem>
</Tabs>

## Configure an agent

The examples above show the minimum inputs: a model, agent instructions, and a
user prompt. Configure the provider credentials required by the selected model
before starting a run. Add tools and runtime options only when the application
needs them.

## Tools and options

Tools are callable capabilities exposed to the model. Their descriptions and
input schemas are sent with model requests, and tool outputs are returned to the
execution loop.

See [Tools](../primitives/tools) for Python's `@tool` decorator, Rust's
`ToolBackend`, and JSON Schema descriptors in TypeScript, Go, C#, and Java.

Additional options configure context, subagents, skills, budgets,
permissions, persistence, lifecycle hooks, and streaming. Consult each SDK's
README and types for exact option names, defaults, and behavior. See
[SDK conformance](../getting-started/sdks) for cross-language coverage.

## Reusable agent setup

All six SDKs expose a reusable agent abstraction alongside the lower-level
client or runner APIs:

| Language | Reusable agent | Remote ISH endpoint |
| --- | --- | --- |
| Python | `Agent` | `RemoteAgent(url, api_key=None, timeout=None)` |
| TypeScript | `Agent` (default options in the constructor, per-call options in `runAsync` / `streamAsync`) | `new RemoteAgent(client, url, apiKey?, timeout?)` |
| Rust | `Agent::builder(...)` | the `remote_agent.run` operation |
| Go | `ish.NewAgent(client)` (set `Defaults`, then `Run(ctx, prompt)`) | `ish.NewRemoteAgent(client, url, apiKey, timeout)` |
| C# | `new Agent(ish, request)` | `new RemoteAgent(ish, url, apiKey, timeout)` |
| Java | `new Agent(client, request)` | `new RemoteAgent(client.ops(), url)` |

Every SDK also exposes the shared `remote_agent.run` operation through its
typed method (for example `client.RemoteAgentRun(...)` in Go).
