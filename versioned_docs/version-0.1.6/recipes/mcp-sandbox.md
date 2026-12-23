---
title: MCP & Sandboxed Tools
description: "End-to-end recipe: mount Rust-backed workspace sandbox tools on an agent with path containment and bounded execution across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 2: Workspace Sandbox & File Tools

> **Step 2 of 10** — Give your agent safe, path-contained file and search tools inside `root_dir`. Previous: [Step 1: Model Cascade & Cost Tracing](./model-cascade-tracing).

When an agent reads, edits, or searches files in a workspace, `ish-harness` keeps path canonicalization and tool descriptors inside Rust (the `Sandbox` class), preventing `..` traversal outside `root_dir`. You can compose those sandbox tools directly alongside **MCP** server tools.

```mermaid
flowchart LR
    Agent["Agent"] -->|"File & Search Tools"| Sandbox["Sandbox (Rust)"]
    Sandbox -->|"Canonicalized inside root_dir"| WS["./workspace"]
    Agent -->|"External Tools"| MCP["MCP Server (stdio / HTTP)"]
```

---

## Complete Example (All 6 Languages)

`Sandbox.create(client, request)` mounts the workspace. `agent_tools` answers the Rust tool descriptors of the sandbox, and Rust runs each tool's operation itself when the agent calls it. Python and TypeScript pass the descriptors straight into the agent request; Rust, Go, and C# convert them to the request's `ToolDescriptor` type with a JSON round trip, and Java wraps each descriptor with `withExtra`.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import os

from ish import (
    AgentHandlers,
    AgentRunRequest,
    ClientOptions,
    IshClient,
    ModelConfig,
    Sandbox,
    SandboxCreateRequest,
    SandboxReadFileRequest,
    SandboxToolsRequest,
    SandboxWriteFileRequest,
)

os.makedirs("./workspace/notes", exist_ok=True)
client = IshClient.open(ClientOptions())
sandbox = Sandbox.create(client, SandboxCreateRequest(root_dir="./workspace"))

sandbox.write_file(SandboxWriteFileRequest(
    path="notes/todo.txt",
    content="1. Add tests for path containment.\n2. Wire MCP server tools.\n",
))
preview = sandbox.read_file(SandboxReadFileRequest(path="notes/todo.txt", offset=1, limit=50))
print("Initial file:\n", preview.output)

request = AgentRunRequest(
    agent_name="workspace-coder",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    system_prompt="Use workspace tools to inspect notes/todo.txt and report the tasks.",
    user_prompt="Read notes/todo.txt and list the remaining tasks.",
    tools=sandbox.agent_tools(SandboxToolsRequest()).tools,  # Rust runs each tool's operation
    max_turns=6,
)
result = client.agent_run(request, AgentHandlers())
print("Agent summary:\n", result.content)

sandbox.close()
client.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import { IshClient, Sandbox } from "ish-harness";

fs.mkdirSync("./workspace/notes", { recursive: true });
const client = IshClient.open({});
const sandbox = Sandbox.create(
  client,
  { root_dir: "./workspace" },
);

sandbox.writeFile({
  path: "notes/todo.txt",
  content: "1. Add tests for path containment.\n2. Wire MCP server tools.\n",
});
const preview = sandbox.readFile({ path: "notes/todo.txt", offset: 1, limit: 50 });
console.log("Initial file:\n", preview.output);

const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };
const result = client.agentRun(
  {
    agent_name: "workspace-coder",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    system_prompt: "Use workspace tools to inspect notes/todo.txt and report the tasks.",
    user_prompt: "Read notes/todo.txt and list the remaining tasks.",
    tools: sandbox.agentTools({}).tools, // Rust runs each tool's operation
    max_turns: 6,
  },
  handlers,
);
console.log("Agent summary:\n", result.content);

sandbox.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;

use ish_harness::{
    AgentHandlers, AgentRunRequest, ClientOptions, IshClient, ModelConfig, ModelConfigProvider, Sandbox,
    SandboxCreateRequest, SandboxReadFileRequest, SandboxToolsRequest, SandboxWriteFileRequest, ToolDescriptor,
};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./workspace/notes")?;
    let client = IshClient::open(ClientOptions::default())?;
    let sandbox = Sandbox::create(
        &client,
        SandboxCreateRequest { root_dir: Some("./workspace".into()), ..Default::default() },
    )?;

    sandbox.write_file(SandboxWriteFileRequest {
        path: Some("notes/todo.txt".into()),
        content: Some("1. Add tests for path containment.\n2. Wire MCP server tools.\n".into()),
        ..Default::default()
    })?;
    let preview = sandbox.read_file(SandboxReadFileRequest {
        path: Some("notes/todo.txt".into()),
        offset: Some(1),
        limit: Some(50),
        ..Default::default()
    })?;
    println!("Initial file:\n{}", preview.output);

    // Rust runs each tool's operation; the descriptors are converted with a JSON round trip.
    let listed = sandbox.agent_tools(SandboxToolsRequest::default())?;
    let tools: Vec<ToolDescriptor> = serde_json::from_value(serde_json::to_value(listed.tools)?)?;
    let request = AgentRunRequest {
        agent_name: Some("workspace-coder".into()),
        model: Some(ModelConfig {
            provider: Some(ModelConfigProvider::OPENAI_CHAT),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        system_prompt: Some("Use workspace tools to inspect notes/todo.txt and report the tasks.".into()),
        user_prompt: Some("Read notes/todo.txt and list the remaining tasks.".into()),
        tools: Some(tools),
        max_turns: Some(6),
        ..Default::default()
    };
    let result = client.agent_run(request, AgentHandlers::default(), None)?;
    println!("Agent summary:\n{}", result.content);

    sandbox.close()?;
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
	"encoding/json"
	"fmt"
	"os"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	check(os.MkdirAll("./workspace/notes", 0o755))
	client, err := ish.OpenIshClient(ish.ClientOptions{})
	check(err)
	defer client.Close()

	sandbox, err := ish.CreateSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
	check(err)
	defer sandbox.Close()

	_, err = sandbox.WriteFile(ish.SandboxWriteFileRequest{
		Path:    new("notes/todo.txt"),
		Content: new("1. Add tests for path containment.\n2. Wire MCP server tools.\n"),
	})
	check(err)
	preview, err := sandbox.ReadFile(ish.SandboxReadFileRequest{
		Path:   new("notes/todo.txt"),
		Offset: new(int64(1)),
		Limit:  new(int64(50)),
	})
	check(err)
	fmt.Println("Initial file:\n", preview.Output)

	// Rust runs each tool's operation; the descriptors are converted with a JSON round trip.
	listed, err := sandbox.AgentTools(ish.SandboxToolsRequest{})
	check(err)
	encoded, err := json.Marshal(listed.Tools)
	check(err)
	var tools []ish.ToolDescriptor
	check(json.Unmarshal(encoded, &tools))

	result, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
		AgentName:    new("workspace-coder"),
		Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new("Use workspace tools to inspect notes/todo.txt and report the tasks."),
		UserPrompt:   new("Read notes/todo.txt and list the remaining tasks."),
		Tools:        tools,
		MaxTurns:     new(int64(6)),
	}, ish.AgentHandlers{})
	check(err)
	fmt.Println("Agent summary:\n", result.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using Ish.Harness;

Directory.CreateDirectory("./workspace/notes");
using var client = IshClient.Open(new ClientOptions());
using var sandbox = Sandbox.Create(client, new SandboxCreateRequest { RootDir = "./workspace" });

sandbox.WriteFile(new SandboxWriteFileRequest
{
    Path = "notes/todo.txt",
    Content = "1. Add tests for path containment.\n2. Wire MCP server tools.\n",
});
var preview = sandbox.ReadFile(new SandboxReadFileRequest { Path = "notes/todo.txt", Offset = 1, Limit = 50 });
Console.WriteLine("Initial file:\n" + preview.Output);

// Rust runs each tool's operation; the descriptors are converted with a JSON round trip.
var listed = sandbox.AgentTools(new SandboxToolsRequest());
var tools = JsonSerializer.Deserialize<List<ToolDescriptor>>(JsonSerializer.Serialize(listed.Tools))!;
var result = client.AgentRun(new AgentRunRequest
{
    AgentName = "workspace-coder",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Use workspace tools to inspect notes/todo.txt and report the tasks.",
    UserPrompt = "Read notes/todo.txt and list the remaining tasks.",
    Tools = tools,
    MaxTurns = 6,
}, new AgentHandlers());
Console.WriteLine("Agent summary:\n" + result.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ClientOptions;
import io.github.ishharness.IshClient;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxCreateRequest;
import io.github.ishharness.SandboxReadFileRequest;
import io.github.ishharness.SandboxToolsRequest;
import io.github.ishharness.SandboxWriteFileRequest;
import io.github.ishharness.ToolDescriptor;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

Files.createDirectories(Path.of("./workspace/notes"));
try (var client = IshClient.open(new ClientOptions());
    var sandbox = Sandbox.create(client, new SandboxCreateRequest().withRootDir("./workspace"))) {
  sandbox.writeFile(new SandboxWriteFileRequest()
      .withPath("notes/todo.txt")
      .withContent("1. Add tests for path containment.\n2. Wire MCP server tools.\n"));
  var preview = sandbox.readFile(new SandboxReadFileRequest().withPath("notes/todo.txt").withOffset(1L).withLimit(50L));
  System.out.println("Initial file:\n" + preview.output());

  // Rust runs each tool's operation; every member of the descriptor Rust answered travels in `extra`.
  var listed = sandbox.agentTools(new SandboxToolsRequest());
  List<ToolDescriptor> tools = listed.tools().stream().map(tool -> new ToolDescriptor().withExtra(tool)).toList();
  var request = new AgentRunRequest()
      .withAgentName("workspace-coder")
      .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withSystemPrompt("Use workspace tools to inspect notes/todo.txt and report the tasks.")
      .withUserPrompt("Read notes/todo.txt and list the remaining tasks.")
      .withTools(tools)
      .withMaxTurns(6L);
  var result = client.agentRun(request, new AgentHandlers(), null);
  System.out.println("Agent summary:\n" + result.content());
}
```

</TabItem>
</Tabs>

> For untrusted code execution, pair workspace tools with **WASI / Wasm** or **container/VM isolation**—see [Sandboxes](../integrations/sandboxes) for exact security boundaries.

---

## Related Docs

- [MCP Integration](../integrations/protocols/mcp)
- [Sandboxes](../integrations/sandboxes)
- [API Reference: Sandboxes](../api-reference/sandboxes)
- **Next step:** [Step 3: MCP Client & External Tools →](./mcp-client-tools)
