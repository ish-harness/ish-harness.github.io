---
title: Rust Quickstart
description: "Install the Rust crate and build an ISH agent with a model, instructions, and tools."
sidebar_position: 3
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Rust quickstart

The `ish-harness` package provides an agent builder. Configure a model, tools,
and optional context, memory, or skills, then call the agent's run method.
Lower-level runtime controls are described in the
[advanced interface reference](../api-reference/overview).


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
    result = await agent.run(
        "Explain the difference between a list and a tuple in Python."
    )
    print(result.content)


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  name: "assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Answer clearly and briefly.",
  max_turns: 8,
});

const result = await agent.run(
  "Explain the difference between a list and a tuple in Python.",
);
console.log(result.content);
```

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

    let result = agent
        .run("Explain the difference between a list and a tuple in Python.")
        .await
        .map_err(io::Error::other)?;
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

	"github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		panic(err)
	}
	defer client.Close()

	agent := ish.NewAgent(client, ish.AgentRunRequest{
		AgentName:    "assistant",
		Model:        &ish.AgentModel{Provider: "openai_chat", Name: "gpt-4o-mini"},
		SystemPrompt: ish.StringPtr("Answer clearly and briefly."),
		MaxTurns:     ish.IntPtr(8),
	})
	result, err := agent.Run(
		context.Background(),
		"Explain the difference between a list and a tuple in Python.",
	)
	if err != nil {
		panic(err)
	}
	fmt.Println(result["content"])
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
var result = ish.Run(new AgentRunRequest
{
    AgentName = "assistant",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Answer clearly and briefly.",
    UserPrompt = "Explain the difference between a list and a tuple in Python.",
    MaxTurns = 8,
});
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import java.nio.file.Path;

public class Main {
  public static void main(String[] args) {
    try (var ish = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")))) {
      var request = new IshClient.AgentRequest(
              "gpt-4o-mini",
              "Answer clearly and briefly.",
              "Explain the difference between a list and a tuple in Python.")
          .provider("openai_chat")
          .agentName("assistant")
          .maxTurns(8);
      System.out.println(ish.runAgent(request).path("content").asText());
    }
  }
}
```

  </TabItem>
</Tabs>

## Package status

The `ish-harness` facade and `ish-core` runtime crates are published on
crates.io. The `ish` headless command described below is newer than the
published crate release, so build it from the repository checkout until a
release that includes the binary is available. For registry package details,
see [`ish-harness` on crates.io](https://crates.io/crates/ish-harness) and
[`ish-core` on crates.io](https://crates.io/crates/ish-core).

## Run an agent from the repository

Install Rust 1.97 or newer using [rustup](https://rustup.rs/) and set an
OpenAI API key:

```bash
export OPENAI_API_KEY="your-api-key"
cargo run -p ish-core --example basic_agent
```

The example uses the `OpenAIModel` adapter, creates an `Agent`, and prints
the final `AgentResult.content`. Its source is in the `ish-core` crate's
examples directory and is compiled with that crate.

## Run a headless Rust task

The repository also builds a small Rust-only `ish` command for one-shot tasks.
It is distinct from `ish-server`, which runs the Control Plane service. From a
source checkout, set `OPENAI_API_KEY` and run:

```bash
cargo run --release -p ish-harness --bin ish -- run \
  --model gpt-4o-mini --workspace . --mode readonly \
  --task "Summarize the project's main components"
```

Use `--task-file PATH` or `--task-file -` for a file or standard input. The
model can be set with `ISH_MODEL`, `OPENAI_MODEL`, or `AZURE_AI_MODEL`, then
overridden with `--model`. `OPENAI_BASE_URL` selects an OpenAI-compatible
endpoint. For Azure-compatible deployments, set that endpoint and
`AZURE_AI_API_KEY`. `readonly` is the default; it exposes read-only workspace
tools. `--mode auto` additionally enables changes and host-shell execution.
That shell runs with the workspace as its working directory but can still
access host files; use a container or VM when OS-level isolation is required.
The command runs one task and prints the final response. Use the Rust SDK when
you need a custom loop, tools, streaming, approval callbacks, or persistence.
The headless command has no interactive approval mode and currently builds
from the source checkout; it is not yet included in the published crate
release.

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

    let result = agent
        .run("Explain the difference between a list and a tuple in Python.")
        .await
        .map_err(io::Error::other)?;
    println!("{}", result.content);
    Ok(())
}
```

## Other language SDKs

The other SDKs expose the same runtime through APIs designed for their
languages. See the [advanced interface reference](../api-reference/overview)
for implementation and compatibility details:



## Tool implementations

Implement the Rust tool interface to register a tool. A tool provides its
name, description, parameter schema, and function that runs when selected. See
[Tools](../primitives/tools) for the full example and callback behavior. Run
the checked-in end-to-end example with `cargo run -p ish-core --example tool_agent`.

## Learn the shared concepts

- [Agents](../primitives/agents) — runner setup and results.
- [Tools](../primitives/tools) — expose application operations to the model.
- [Context API](../api-reference/context) — read and write shared JSON state.
- [SDK overview](./sdks) — package status, runtime boundaries, and all languages.
