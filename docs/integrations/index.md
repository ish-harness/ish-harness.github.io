---
id: index
title: Integrations
description: "Connect ISH agents to model providers, tools, sandboxes, storage, protocols, and optional servers."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Integrations

The integration layer connects agents to external models, tools, sandboxes, durable stores, and servers while keeping shared policy, persistence, and safety logic in the Rust runtime.


<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, OpenAICompatibleModel, SQLiteLogger, filesystem_tools

async def main() -> None:
    logger = SQLiteLogger(db_path="./data/traces.db")
    await logger.initialize()
    agent = Agent(
        name="workspace_assistant",
        model=OpenAICompatibleModel(model="gpt-4o-mini"),
        instructions="Inspect workspace files and summarize changes.",
        tools=filesystem_tools(root_dir="./workspace"),
        persistence=logger,
    )
    try:
        result = await agent.run("List files in the workspace.")
        print(result.content)
    finally:
        agent.close()
        await logger.close()

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, PersistenceStore, Sandbox } from "ish-harness";

const client = new IshClient();
const sandbox = new Sandbox(client, "./workspace");
const store = new PersistenceStore(client, { path: "./data/traces.db", mode: "DiskSync" });
const agent = new Agent();

try {
  const result = await agent.run("List files in the workspace.", {
    name: "workspace_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    instructions: "Inspect workspace files and summarize changes.",
    tools: sandbox.agentTools(),
    persistence_handle: store.handle,
    max_turns: 4,
  });
  console.log(result.content);
} finally {
  agent.close();
  store.close();
  sandbox.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::persistence::SqliteWalLogger;
use ish_harness::sandbox::LocalSandbox;
use ish_harness::{Agent, OpenAIModel, RunnerConfig};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let api_key = std::env::var("OPENAI_API_KEY")?;
    let model = Arc::new(OpenAIModel::new(
        "gpt-4o-mini".to_string(),
        "https://api.openai.com/v1".to_string(),
        api_key,
        0.0,
    ));
    let sandbox = LocalSandbox::new("./workspace");
    let workspace_entries = sandbox.glob("*", ".")?;
    let logger = SqliteWalLogger::new("./data/traces.db")?;
    let config = RunnerConfig { wal_logger: Some(logger), ..RunnerConfig::default() };

    let agent = Agent::builder(model)
        .name("workspace_assistant")
        .instructions("Inspect workspace files and summarize changes.")
        .config(config)
        .max_turns(4)
        .build()?;

    let result = agent.run(format!("Summarize these workspace entries: {workspace_entries}")).await?;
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
	"encoding/json"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil { panic(err) }
	defer client.Close()

	sandbox, err := ish.NewSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
	if err != nil { panic(err) }
	defer sandbox.Close()

	store, err := ish.NewPersistenceStore(client, ish.PersistenceCreateRequest{
		Path: new("./data/traces.db"),
		Mode: new(ish.PersistenceCreateRequestModeDiskSync),
	})
	if err != nil { panic(err) }
	defer store.Close()

	// Sandbox tool descriptors are bound to the sandbox; Rust runs each tool's operation.
	descriptors, err := sandbox.AgentTools(ish.SandboxToolsRequest{})
	if err != nil { panic(err) }
	raw, _ := json.Marshal(descriptors)
	var tools []ish.AgentRunRequestToolsItem
	if err := json.Unmarshal(raw, &tools); err != nil { panic(err) }

	result, err := client.Run(context.Background(), ish.AgentRequest{Request: ish.AgentRunRequest{
		AgentName:         new("workspace_assistant"),
		Model:             &ish.AgentRunRequestModel{Provider: new(ish.AgentRunRequestModelProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt:      new("Inspect workspace files and summarize changes."),
		UserPrompt:        new("List files in the workspace."),
		Tools:             tools,
		MaxTurns:          new(int64(4)),
		PersistenceHandle: &store.Handle,
	}})
	if err != nil { panic(err) }
	fmt.Println(result.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var sandbox = new Sandbox(ish, new SandboxCreateRequest { RootDir = "./workspace" });
using var store = new PersistenceStore(ish, new PersistenceCreateRequest
{
    Path = "./data/traces.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
});

var result = ish.Run(new AgentRunRequest
{
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Inspect workspace files and summarize changes.",
    UserPrompt = "List files in the workspace.",
    Tools = AgentTool.FromDescriptors(sandbox.AgentTools()),
    PersistenceHandle = store.Handle,
    MaxTurns = 4,
});
Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.PersistenceStore;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxCreateRequest;

public class IntegrationExample {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var ish = IshClient.load();
        var sandbox =
            new Sandbox(ish.ops(), SandboxCreateRequest.builder().rootDir("./workspace").build());
        var store =
            new PersistenceStore(
                ish.ops(),
                PersistenceCreateRequest.builder()
                    .path("./data/traces.db")
                    .mode(PersistenceCreateRequestMode.DISKSYNC)
                    .build());
        var request =
            new IshClient.AgentRequest(
                    "gpt-4o-mini",
                    "Inspect workspace files and summarize changes.",
                    "List files in the workspace.")
                .provider("openai_chat")
                .maxTurns(4)
                .persistenceHandle(store.handle())) {
      for (var tool : sandbox.agentTools()) {
        request.operationTool((JsonNode) mapper.valueToTree(tool));
      }
      JsonNode result = ish.runAgent(request);
      System.out.println(result.path("content").asText());
    }
  }
}
```

</TabItem>
</Tabs>

| Integration | Purpose | Link |
| :--- | :--- | :--- |
| Models | OpenAI-compatible, Anthropic, Gemini, host model callbacks, and `model.decide` | [Model Providers](./models) |
| Protocols | MCP, A2A, ACP, and AG-UI event streaming | [Protocol Stack](./protocols/) |
| Sandboxes | Local workspace sandboxes, kernel isolation, WASI, and path permissions | [Sandboxes](./sandboxes) |
| Persistence | SQLite WAL, execution logs, snapshots, and enterprise SQL | [Persistence](../persistence/) |
| HTTP server and Control Plane | Host-native agent HTTP adapters, shared policy validation, and the optional control plane (in-process `ControlPlaneServer` or `ish-server`) | [HTTP Server](./server), [Control Plane](./control-plane) |

## Unified runtime integration

Host SDKs provide ready-made sandbox tool descriptors that can be attached to an agent. In Go, C#, and Java those descriptors are bound to the sandbox handle, and Rust runs each tool's operation.

In Rust, constructing a sandbox by itself does not mount tools on an agent; use `AgentBuilder::sandbox` for that. The Rust example above instead passes a directory listing into the prompt directly.

Persistence is configured separately and can be attached to a run or a Rust runner configuration. See [Sandboxes](./sandboxes) and [SQLite WAL](../persistence/sqlite-wal) for full setup details.


