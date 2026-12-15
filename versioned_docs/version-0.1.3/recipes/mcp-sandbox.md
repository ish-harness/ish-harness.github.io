---
title: MCP & Sandboxed Tools
description: "End-to-end recipe: mount Rust-backed workspace sandbox tools on an agent with path containment and bounded execution across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 2: Workspace Sandbox & File Tools

> **Step 2 of 10** — Give your agent safe, path-contained file and search tools inside `root_dir`. Previous: [Step 1: Model Cascade & Cost Tracing](./model-cascade-tracing).

When an agent reads, edits, or searches files in a workspace, `ish-harness` keeps path canonicalization and tool descriptors inside Rust (`LocalSandbox` / `Sandbox`), preventing `..` traversal outside `root_dir`. You can compose those sandbox tools directly alongside **MCP** server tools.

```mermaid
flowchart LR
    Agent["Agent"] -->|"File & Search Tools"| Sandbox["LocalSandbox / Sandbox (Rust)"]
    Sandbox -->|"Canonicalized inside root_dir"| WS["./workspace"]
    Agent -->|"External Tools"| MCP["MCP Server (stdio / HTTP)"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import asyncio
import os
from ish import Agent, LocalSandbox, filesystem_tools


async def main() -> None:
    os.makedirs("./workspace/notes", exist_ok=True)
    sandbox = LocalSandbox(root_dir="./workspace")

    await sandbox.write_file(
        "notes/todo.txt",
        "1. Add tests for path containment.\n2. Wire MCP server tools.\n",
    )
    preview = await sandbox.read_file("notes/todo.txt", offset=1, limit=50)
    print("Initial file:\n", preview)

    agent = Agent(
        name="workspace-coder",
        model="gpt-4o-mini",
        instructions="Use workspace tools to inspect notes/todo.txt and report the tasks.",
        tools=filesystem_tools(root_dir="./workspace"),
        max_turns=6,
    )
    try:
        result = await agent.run_async("Read notes/todo.txt and list the remaining tasks.")
        print("Agent summary:\n", result.content)
    finally:
        agent.close()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import { Agent, IshClient, Sandbox } from "ish-harness";

async function main(): Promise<void> {
  fs.mkdirSync("./workspace/notes", { recursive: true });
  const client = new IshClient();
  const sandbox = new Sandbox(client, { rootDir: "./workspace" });
  const agent = new Agent();

  try {
    sandbox.writeFile({
      path: "notes/todo.txt",
      content: "1. Add tests for path containment.\n2. Wire MCP server tools.\n",
    });
    console.log("Initial file:\n", sandbox.readFile({ path: "notes/todo.txt", offset: 1, limit: 50 }));

    const result = await agent.runAsync(
      "Read notes/todo.txt and list the remaining tasks.",
      {
        name: "workspace-coder",
        model: { provider: "openai_chat", name: "gpt-4o-mini" },
        instructions:
          "Use workspace tools to inspect notes/todo.txt and report the tasks.",
        tools: sandbox.agentTools(),
        max_turns: 6,
      },
    );
    console.log("Agent summary:\n", result.content);
  } finally {
    agent.close();
    sandbox.close();
    client.close();
  }
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::{env, fs, sync::Arc};
use ish_harness::sandbox::LocalSandbox;
use ish_harness::{Agent, OpenAIModel};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./workspace/notes")?;
    let sandbox = LocalSandbox::new("./workspace");
    sandbox.write_file(
        "notes/todo.txt",
        "1. Add tests for path containment.\n2. Wire MCP server tools.\n",
    )?;
    let preview = sandbox.read_file("notes/todo.txt", 1, 50)?;
    println!("Initial file:\n{preview}");

    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.0,
    );

    let agent = Agent::builder(Arc::new(model))
        .name("workspace-coder")
        .instructions("Use workspace tools to inspect notes/todo.txt and report the tasks.")
        .sandbox(&sandbox)
        .max_turns(6)
        .build()?;

    let result = agent
        .run("Read notes/todo.txt and list the remaining tasks.")
        .await?;
    println!("Agent summary:\n{}", result.content);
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
	"log"
	"os"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	_ = os.MkdirAll("./workspace/notes", 0o755)
	client, err := ish.Open("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	sandbox, err := ish.NewSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
	if err != nil {
		log.Fatal(err)
	}
	defer sandbox.Close()

	_, _ = sandbox.WriteFile(ish.SandboxWriteFileRequest{
		Path:    "notes/todo.txt",
		Content: new("1. Add tests for path containment.\n2. Wire MCP server tools.\n"),
	})
	text, _ := sandbox.ReadFile(ish.SandboxReadFileRequest{
		Path: "notes/todo.txt", Offset: new(int64(1)), Limit: new(int64(50)),
	})
	fmt.Println("Initial file:\n", text)

	// AgentTools returns Rust tool descriptors; Rust runs each tool's operation.
	descriptors, err := sandbox.AgentTools(ish.SandboxToolsRequest{})
	if err != nil {
		log.Fatal(err)
	}
	raw, _ := json.Marshal(descriptors)
	var tools []ish.AgentRunRequestToolsItem
	if err := json.Unmarshal(raw, &tools); err != nil {
		log.Fatal(err)
	}

	res, err := client.Run(context.Background(), ish.AgentRequest{Request: ish.AgentRunRequest{
		AgentName:    new("workspace-coder"),
		Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		SystemPrompt: new("Use workspace tools to inspect notes/todo.txt and report the tasks."),
		UserPrompt:   new("Read notes/todo.txt and list the remaining tasks."),
		Tools:        tools,
		MaxTurns:     new(int64(6)),
	}})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Agent summary:\n", res.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.IO;
using Ish.Harness;

Directory.CreateDirectory("./workspace/notes");
using var client = new IshClient();
using var sandbox = new Sandbox(client, new SandboxCreateRequest { RootDir = "./workspace" });

sandbox.WriteFile(new SandboxWriteFileRequest
{
    Path = "notes/todo.txt",
    Content = "1. Add tests for path containment.\n2. Wire MCP server tools.\n",
});
Console.WriteLine("Initial file:\n" + sandbox.ReadFile(new SandboxReadFileRequest
{
    Path = "notes/todo.txt",
    Offset = 1,
    Limit = 50,
}));

var result = client.Run(new AgentRunRequest
{
    AgentName = "workspace-coder",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Use workspace tools to inspect notes/todo.txt and report the tasks.",
    UserPrompt = "Read notes/todo.txt and list the remaining tasks.",
    // Rust tool descriptors; Rust runs each tool's sandbox operation.
    Tools = AgentTool.FromDescriptors(sandbox.AgentTools()),
    MaxTurns = 6,
});
Console.WriteLine("Agent summary:\n" + result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.IshClient;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxCreateRequest;
import io.github.ishharness.SandboxReadFileRequest;
import io.github.ishharness.SandboxWriteFileRequest;
import java.nio.file.Files;
import java.nio.file.Path;

public class McpSandboxRecipe {
  public static void main(String[] args) throws Exception {
    Files.createDirectories(Path.of("./workspace/notes"));
    var mapper = new ObjectMapper();
    try (var client = IshClient.load();
         var sandbox = new Sandbox(client.ops(),
             SandboxCreateRequest.builder().rootDir("./workspace").build())) {
      sandbox.writeFile(SandboxWriteFileRequest.builder()
          .path("notes/todo.txt")
          .content("1. Add tests for path containment.\n2. Wire MCP server tools.\n")
          .build());
      System.out.println("Initial file:\n" + sandbox.readFile(SandboxReadFileRequest.builder()
          .path("notes/todo.txt").offset(1L).limit(50L).build()));

      try (var request = new IshClient.AgentRequest(
              "gpt-4o-mini",
              "Use workspace tools to inspect notes/todo.txt and report the tasks.",
              "Read notes/todo.txt and list the remaining tasks.")
          .agentName("workspace-coder")
          .provider("openai_chat")
          .maxTurns(6)) {
        // Rust tool descriptors; Rust runs each tool's sandbox operation.
        for (var tool : sandbox.agentTools()) {
          request.operationTool(mapper.<JsonNode>valueToTree(tool));
        }
        JsonNode result = client.run(request);
        System.out.println("Agent summary:\n" + result.path("content").asText());
      }
    }
  }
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
