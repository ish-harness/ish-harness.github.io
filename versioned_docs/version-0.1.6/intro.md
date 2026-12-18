---
title: Overview
description: "ish-harness (ISH: Isolated State Harness) is a Rust-powered AI agent harness, runtime, and durable workflow engine with SDKs for Rust, Python, TypeScript, Go, C#, and Java."
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# ISH: Isolated State Harness

**ISH** (**I**solated **S**tate **H**arness) is an unconstrained,
protocol-driven execution harness for AI agents and durable workflows.

The name draws inspiration from the classical Sanskrit root **_īś_**
(**ईश्**), meaning **“to govern, command, or master”** — reflecting sovereign
authority and precise execution control over LLMs, tools, subagents, and
environments without forcing model-driven agents into a fixed workflow.
Deterministic pipelines are available through the separate durable workflow
primitive.

New to ISH? Start with the [plain-language adopter guide](./adopter-guide),
which explains installation status, agent setup, saved state, and workflows
without requiring Rust knowledge.

The example below gives an agent a shared context value and asks it to report
that value. It needs an `OPENAI_API_KEY`.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers, AgentRunRequest, ClientOptions, ContextCreateRequest, ContextSetRequest,
    ContextStore, IshClient, ModelConfig,
)

client = IshClient.open(ClientOptions())
with ContextStore.create(client, ContextCreateRequest()) as context:
    context.set(ContextSetRequest(key="case_status", value="under_review", author="host"))
    request = AgentRunRequest(
        agent_name="reviewer",
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        instructions="Summarize the active case status from context.",
        user_prompt="What is the current case status?",
        context_handle=context.handle_id(),
    )
    response = client.agent_run(request, AgentHandlers())
    print(response.content)
client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient } from "ish-harness";

const client = IshClient.open({});
const context = ContextStore.create(client, {});
context.set({ key: "case_status", value: "under_review", author: "host" });
try {
  const response = await client.agentRunAsync(
    {
      agent_name: "reviewer",
      model: { provider: "openai_chat", name: "gpt-4o-mini" },
      instructions: "Summarize the active case status from context.",
      user_prompt: "What is the current case status?",
      context_handle: context.handleId(),
    },
    { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} },
  );
  console.log(response.content);
} finally {
  context.close();
  client.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{
    AgentHandlers, AgentRunRequest, ClientOptions, ContextCreateRequest, ContextSetRequest,
    ContextStore, Error, IshClient, Json, ModelConfig,
};

fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let context = ContextStore::create(&client, ContextCreateRequest::default())?;
    context.set(ContextSetRequest {
        key: Some("case_status".into()),
        value: Some(Json::String("under_review".into())),
        author: Some("host".into()),
        ..Default::default()
    })?;
    let request = AgentRunRequest {
        agent_name: Some("reviewer".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some("Summarize the active case status from context.".into()),
        user_prompt: Some("What is the current case status?".into()),
        context_handle: Some(context.handle_id()?.to_string()),
        ..Default::default()
    };
    let response = client.agent_run(request, AgentHandlers::default(), None)?;
    println!("{}", response.content);
    context.close()?;
    client.close()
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
	client, err := ish.OpenIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	store, err := ish.CreateContextStore(client, ish.ContextCreateRequest{})
	if err != nil {
		panic(err)
	}
	defer store.Close()
	if _, err := store.Set(ish.ContextSetRequest{Key: new("case_status"), Value: "under_review", Author: new("host")}); err != nil {
		panic(err)
	}

	handle, err := store.HandleID()
	if err != nil {
		panic(err)
	}
	response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
		AgentName: new("reviewer"),
		Model: &ish.ModelConfig{
			Provider: new(ish.ModelConfigProviderOpenaiChat),
			Name:     new("gpt-4o-mini"),
		},
		Instructions: new("Summarize the active case status from context."),
		UserPrompt:   new("What is the current case status?"),
		ContextHandle: &handle,
	}, ish.AgentHandlers{})
	if err != nil {
		panic(err)
	}
	fmt.Println(response.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());
using var context = ContextStore.Create(client, new ContextCreateRequest());
context.Set(new ContextSetRequest
{
    Key = "case_status",
    Value = JsonSerializer.SerializeToElement("under_review"),
    Author = "host",
});
var request = new AgentRunRequest
{
    AgentName = "reviewer",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Summarize the active case status from context.",
    UserPrompt = "What is the current case status?",
    ContextHandle = context.HandleId(),
};
var response = client.AgentRun(request, new AgentHandlers());
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.TextNode;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.ContextCreateRequest;
import io.github.ishharness.ContextSetRequest;
import io.github.ishharness.ContextStore;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;

public final class Overview {
  public static void main(String[] args) throws Exception {
    try (IshClient client = IshClient.open(new ClientOptions());
        ContextStore context = ContextStore.create(client, new ContextCreateRequest())) {
      context.set(new ContextSetRequest()
          .withKey("case_status")
          .withValue(TextNode.valueOf("under_review"))
          .withAuthor("host"));
      var response = client.agentRun(new AgentRunRequest()
          .withAgentName("reviewer")
          .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
          .withInstructions("Summarize the active case status from context.")
          .withUserPrompt("What is the current case status?")
          .withContextHandle(context.handleId()), new AgentHandlers(), null);
      System.out.println(response.content());
    }
  }
}
```

  </TabItem>
</Tabs>

## Two ways to run work

ISH is a runtime for building tool-using agents and durable workflows. It gives
your application two ways to run work:

- **Agents** (`agent_run` on the client) let a model choose tools as it works through a request.
- **Durable workflows** (`DurableWorkflow` in every SDK) run steps and branches
  that your application defines.

Both use the same Rust runtime and persistence engine. All six SDKs are
generated from one description of the Rust core and have the same public API: an
explicit `IshClient`, one typed request and one typed response per operation, a
blocking and an async form of every call, and Rust's own error in every failure.
The Python, TypeScript, Go, C#, and Java SDKs call the core through one stable C
ABI (4.0); the Rust SDK links it in process. Each SDK bridges host callbacks,
transports, and resource lifetimes.

Large tool results and shared working data can stay in runtime storage
instead of being copied into every model request.

The optional [Control Plane](./integrations/control-plane) is an HTTP service
for traces, metrics, and database inspection; agents do not need it to run.
The Python, TypeScript, Go, C#, and Java SDKs can start it inside your process
with `ControlPlaneServer`, through `ish-core`'s default `server` feature. The
optional standalone `ish-server` binary runs the same service as a separate
process.

The model still does the reasoning. ISH runs the tool loop, applies configured
policies, stores state, and handles pauses and recovery around model calls.

## One runtime, six language SDKs

```mermaid
flowchart LR
    App["Your application"] --> SDK["Six SDKs"]
    SDK --> Runtime["Shared Rust runtime"]
    Runtime --> Agent["Agent chooses actions"]
    Runtime --> Workflow["Workflow follows steps"]
    Agent --> State["Shared state and persistence"]
    Workflow --> State
    Control["Optional Control Plane"] -. "inspects stored traces" .-> State
```

Read the diagram from left to right: your application uses one SDK; both
execution styles use shared Rust runtime operations and can use the same
persistence. The SDK also supplies host-language callbacks and any native or
HTTP/MCP transport adapters needed by the application.

The Control Plane is an optional observer of stored data, not a required
runtime service. Run it in-process with `ControlPlaneServer` or as the
standalone `ish-server` binary.

## Choose how to run work

| Use | When | Who decides the next action? |
| --- | --- | --- |
| [`Agent`](./primitives/agents) | The request needs model reasoning and tool use | The model, based on the conversation and tool results |
| [Durable workflow](./workflows) | The process has known steps, branches, approvals, or replay requirements | Your workflow definition |

These are complementary: a workflow step can call an agent, and an agent can
delegate to subagents. Use a workflow when the order and branching rules must be
explicit; use an agent when the next action depends on what the model learns.

## What happens during a run

1. The SDK dispatches shared runtime operations and registers any host callbacks
   the runtime needs to invoke.
2. An agent asks the model for a response or tool call; a workflow selects its
   next declared step.
3. ISH runs configured tools and policies. Large results may be stored outside
   the conversation and represented there by a compact reference.
4. When persistence is configured, ISH records run state so supported work can
   be inspected or resumed after interruption.

The exact behavior depends on the feature and storage setting. Replaying a
workflow step does not guarantee that a separate service action ran only once.
For actions such as charging a card, use a request ID that makes retries safe,
or check the service before retrying.

## Shared capabilities

- **Context and memory:** Keep shared values and large artifacts outside the
  prompt, then retrieve relevant pieces when needed. See [Context concepts](./context).
- **Safety:** Configure permissions, approvals, and content guardrails around
  model and tool calls. See [Guardrails](./interceptors/guardrails).
- **Durability:** Persist traces, workflow steps, and checkpoints with the Rust
  storage layer. See [Persistence](./persistence).
- **Integrations:** Connect model providers and protocols such as MCP, A2A, ACP,
  and AG-UI. See [Integrations](./integrations).

The six SDKs share a behavioral conformance suite. See
[Language SDKs](./getting-started/sdks) for installation, platform support, and
details about how the shared runtime is bound into each language.

## State, in plain language

These terms describe separate kinds of information an agent may use:

- **Conversation history** is the dialogue: user messages, assistant replies,
  and tool calls/results for one session. A persistence store plus a stable
  session ID writes it to the database. See [Short-Term Dialogue](./memory/conversation-history).
- **Working context** is short-term task state that tools or collaborating
  agents can read and update. `ContextStore` keeps JSON values and documents;
  persistence is opt-in. See [Context](./context).
- **Long-term memory** is searchable information intended to be recalled in
  later conversations. `MemoryStore` is in memory by default and can be saved
  to a database with persistence enabled. See [Memory](./memory).
- **Persistence store** is the configured SQLite database file or a
  `StorageConnector` that writes records to a database or service your
  application operates. See [SQLite WAL](./persistence/sqlite-wal) and
  [Storage Connectors](./persistence/enterprise-sql).

## Start here

Follow this path if you are new to ISH:

1. [Run your first agent](./getting-started/quickstart) in the language you use.
2. [Add tools and configure an agent](./primitives/agents).
3. [Choose where working data belongs](./context): in the model conversation,
   shared context, or artifact storage.
4. Add [memory](./memory) when information must be available across runs, or use
   a [durable workflow](./workflows) when your code owns the process steps.
5. Add [permissions and guardrails](./interceptors/guardrails) before exposing
   tools that can change data.

Use [Language SDKs](./getting-started/sdks) for setup and platform requirements,
or the [Rust quickstart](./getting-started/rust) if you want to call the native
Rust APIs directly. The [integrations guide](./integrations) covers model
providers, protocols, and HTTP servers.

