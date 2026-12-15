---
id: agent
title: Agent API Overview
description: "Reference for configuring and running ISH agents, handling results, streaming events, and managing agent resources."
slug: /api-reference/agent
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent API overview

An agent run is described by one `AgentRunRequest`: a model, instructions, tools,
and optional runtime controls. The client's `agent_run` operation takes the
request and an `AgentHandlers` value (the host tools, model, lifecycle, and
policy handlers your application serves) and returns one typed
`AgentRunResponse` in every SDK. `agent_stream` takes the same arguments and
returns an `AgentStream`.

Names are cased per language and optional members follow each language's
convention (keyword arguments in Python, object members in TypeScript, `Option`
values in Rust, pointers in Go, object initializers in C#, and `withX` methods
in Java). See the [SDK references](./overview) for complete package details.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ClientOptions, IshClient, ModelConfig

client = IshClient.open(ClientOptions())
request = AgentRunRequest(
    agent_name="assistant",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Answer clearly and briefly.",
    max_turns=8,
    user_prompt="Summarize the request.",
)
response = client.agent_run(request, AgentHandlers())
print(response.content)
client.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient } from "ish-harness";

const client = IshClient.open({});
const request = {
  agent_name: "assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Answer clearly and briefly.",
  max_turns: 8,
  user_prompt: "Summarize the request.",
};
const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };

const response = await client.agentRunAsync(request, handlers);
console.log(response.content);
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ClientOptions, Error, IshClient, ModelConfig};

fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let request = AgentRunRequest {
        agent_name: Some("assistant".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some("Answer clearly and briefly.".into()),
        max_turns: Some(8),
        user_prompt: Some("Summarize the request.".into()),
        ..Default::default()
    };
    let response = client.agent_run(request, AgentHandlers::default(), None)?;
    println!("{}", response.content);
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

	agentName, instructions, prompt := "assistant", "Answer clearly and briefly.", "Summarize the request."
	provider, model, maxTurns := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini", int64(8)
	response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
		AgentName:    &agentName,
		Model:        &ish.ModelConfig{Provider: &provider, Name: &model},
		Instructions: &instructions,
		MaxTurns:     &maxTurns,
		UserPrompt:   &prompt,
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
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());
var request = new AgentRunRequest
{
    AgentName = "assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Answer clearly and briefly.",
    MaxTurns = 8,
    UserPrompt = "Summarize the request.",
};
var response = client.AgentRun(request, new AgentHandlers());
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;

AgentRunRequest request = new AgentRunRequest()
    .withAgentName("assistant")
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withInstructions("Answer clearly and briefly.")
    .withMaxTurns(8L)
    .withUserPrompt("Summarize the request.");
var response = client.agentRun(request, new AgentHandlers(), null);
System.out.println(response.content());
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

See [Tools](../primitives/tools) for host tools: a `ToolDescriptor` with a JSON
Schema, served by a `ToolHandler`.

Additional options configure context, subagents, skills, budgets,
permissions, persistence, lifecycle hooks, and streaming. Consult each SDK's
README and types for exact option names, defaults, and behavior. See
[SDK conformance](../getting-started/sdks) for cross-language coverage.

## Run, stream, and remote operations

There is no agent class: every SDK runs agents with explicit operations of the
`IshClient`. Each operation has a blocking form and an asynchronous form.

| Language | Run | Stream | Remote ISH endpoint |
| --- | --- | --- | --- |
| Python | `client.agent_run(request, handlers)` / `agent_run_async` | `client.agent_stream(request, handlers)` / `agent_stream_async` | `client.remote_agent_run(request)` / `remote_agent_run_async` |
| TypeScript | `client.agentRun(request, handlers)` / `agentRunAsync` | `client.agentStream(request, handlers)` / `agentStreamAsync` | `client.remoteAgentRun(request)` / `remoteAgentRunAsync` |
| Rust | `client.agent_run(request, handlers, None)` / `agent_run_async` | `client.agent_stream(request, handlers, None)` / `agent_stream_async` | `client.remote_agent_run(request)` / `remote_agent_run_async` |
| Go | `client.AgentRun(ctx, request, handlers)` / `AgentRunAsync` | `client.AgentStream(ctx, request, handlers)` / `AgentStreamAsync` | `client.RemoteAgentRun(request)` / `RemoteAgentRunAsync` |
| C# | `client.AgentRun(request, handlers)` / `AgentRunAsync` | `client.AgentStream(request, handlers)` / `AgentStreamAsync` | `client.RemoteAgentRun(request)` / `RemoteAgentRunAsync` |
| Java | `client.agentRun(request, handlers, null)` / `agentRunAsync` | `client.agentStream(request, handlers, null)` / `agentStreamAsync` | `client.remoteAgentRun(request)` / `remoteAgentRunAsync` |

The asynchronous form returns a future in Go (`*ish.Future[T]`), a `Task` in C#,
a `CompletableFuture` in Java, a promise in TypeScript, and an awaitable in
Python and Rust. A run can be cancelled with the language's cancellation
primitive (the optional last argument, or the `context.Context` in Go). Every
SDK also exposes the shared `remote_agent_run` operation through its typed
method and a generated `RemoteAgent` class that holds the remote endpoint's
options.
