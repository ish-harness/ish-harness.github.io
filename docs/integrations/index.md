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
from ish import AgentHandlers, AgentRunRequest, ModelConfig, PersistenceCreateRequest, PersistenceStore
from ish import Sandbox, SandboxCreateRequest, SandboxToolsRequest

sandbox = Sandbox.create(client, SandboxCreateRequest(root_dir="./workspace"))
store = PersistenceStore.create(client, PersistenceCreateRequest(path="./data/traces.db", mode="DiskSync"))
request = AgentRunRequest(
    agent_name="workspace_assistant",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Inspect workspace files and summarize changes.",
    user_prompt="List files in the workspace.",
    tools=sandbox.agent_tools(SandboxToolsRequest()).tools,
    persistence_handle=store.handle_id(),
    max_turns=4,
)
response = client.agent_run(request, AgentHandlers())
print(response.content)
store.close()
sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { PersistenceStore, Sandbox } from "ish-harness";

const sandbox = Sandbox.create(
  client,
  { root_dir: "./workspace" },
);
const store = PersistenceStore.create(
  client,
  { path: "./data/traces.db", mode: "DiskSync" },
);
const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };
const response = client.agentRun({
  agent_name: "workspace_assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Inspect workspace files and summarize changes.",
  user_prompt: "List files in the workspace.",
  tools: sandbox.agentTools({}).tools,
  persistence_handle: store.handleId(),
  max_turns: 4,
}, handlers);
console.log(response.content);
store.close();
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, PersistenceCreateRequest, PersistenceStore};
use ish_harness::{Sandbox, SandboxCreateRequest, SandboxToolsRequest};

let sandbox = Sandbox::create(&client, SandboxCreateRequest { root_dir: Some("./workspace".into()), ..Default::default() })?;
let store = PersistenceStore::create(&client, PersistenceCreateRequest {
    path: Some("./data/traces.db".into()),
    mode: Some("DiskSync".into()),
    ..Default::default()
})?;
let tools = sandbox.agent_tools(SandboxToolsRequest::default())?.tools;
let request = AgentRunRequest {
    agent_name: Some("workspace_assistant".into()),
    model: Some(ModelConfig { provider: Some("openai_chat".into()), name: Some("gpt-4o-mini".into()), ..Default::default() }),
    instructions: Some("Inspect workspace files and summarize changes.".into()),
    user_prompt: Some("List files in the workspace.".into()),
    tools: Some(serde_json::from_value(serde_json::to_value(tools)?)?),
    persistence_handle: Some(store.handle_id()?.to_string()),
    max_turns: Some(4),
    ..Default::default()
};
let response = client.agent_run(request, AgentHandlers::default(), None)?;
println!("{}", response.content);
store.close()?;
sandbox.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

sandbox, err := ish.CreateSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
if err != nil {
	panic(err)
}
defer sandbox.Close()
store, err := ish.CreatePersistenceStore(client, ish.PersistenceCreateRequest{
	Path: new("./data/traces.db"),
	Mode: new(ish.PersistenceCreateRequestModeDiskSync),
})
if err != nil {
	panic(err)
}
defer store.Close()

listed, err := sandbox.AgentTools(ish.SandboxToolsRequest{})
if err != nil {
	panic(err)
}
raw, err := json.Marshal(listed.Tools)
if err != nil {
	panic(err)
}
var tools []ish.ToolDescriptor
if err := json.Unmarshal(raw, &tools); err != nil {
	panic(err)
}
handle, err := store.HandleID()
if err != nil {
	panic(err)
}
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:         new("workspace_assistant"),
	Model:             &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	Instructions:      new("Inspect workspace files and summarize changes."),
	UserPrompt:        new("List files in the workspace."),
	Tools:             tools,
	PersistenceHandle: &handle,
	MaxTurns:          new(int64(4)),
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var sandbox = Sandbox.Create(client, new SandboxCreateRequest { RootDir = "./workspace" });
using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./data/traces.db", Mode = "DiskSync" });
var listed = sandbox.AgentTools(new SandboxToolsRequest()).Tools;
var tools = JsonSerializer.Deserialize<List<ToolDescriptor>>(JsonSerializer.Serialize(listed))!;
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "workspace_assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Inspect workspace files and summarize changes.",
    UserPrompt = "List files in the workspace.",
    Tools = tools,
    PersistenceHandle = store.HandleId(),
    MaxTurns = 4,
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var sandbox = Sandbox.create(client, new SandboxCreateRequest().withRootDir("./workspace"));
     var store = PersistenceStore.create(client, new PersistenceCreateRequest()
         .withPath("./data/traces.db")
         .withMode(PersistenceCreateRequestMode.DISK_SYNC))) {
  List<ToolDescriptor> tools = sandbox.agentTools(new SandboxToolsRequest()).tools().stream()
      .map(tool -> new ToolDescriptor().withExtra(tool))
      .toList();
  var request = new AgentRunRequest()
      .withAgentName("workspace_assistant")
      .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withInstructions("Inspect workspace files and summarize changes.")
      .withUserPrompt("List files in the workspace.")
      .withTools(tools)
      .withPersistenceHandle(store.handleId())
      .withMaxTurns(4L);
  System.out.println(client.agentRun(request, new AgentHandlers(), null).content());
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

In every SDK, `Sandbox.agent_tools` returns ready-made tool descriptors bound to the sandbox handle, and Rust runs each tool's operation. The example above puts them in the run's `tools` and attaches the persistence store with `persistence_handle`.

Persistence is configured separately and attached to a run by its handle. See [Sandboxes](./sandboxes) and [SQLite WAL](../persistence/sqlite-wal) for full setup details.
