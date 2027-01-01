---
title: MCP & Sandboxed Tools
description: "End-to-end recipe: mount Rust-backed workspace sandbox tools on an agent with path containment and bounded execution across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 2: Workspace Sandbox & File Tools

> **Step 2 of 10** — Give your agent safe, path-contained file and search tools inside `root_dir`. Previous: [Step 1: Model Cascade & Cost Tracing](./model-cascade-tracing).

When an agent reads, edits, or searches files in a workspace, `ish-harness` keeps path canonicalization and the sandbox tools inside Rust (the `Sandbox` class), preventing `..` traversal outside `root_dir`. An agent can use those sandbox tools directly alongside **MCP** server tools.

```mermaid
flowchart LR
    Agent["Agent"] -->|"File & Search Tools"| Sandbox["Sandbox (Rust)"]
    Sandbox -->|"Canonicalized inside root_dir"| WS["./workspace"]
    Agent -->|"External Tools"| MCP["MCP Server (stdio / HTTP)"]
```

---

## Complete Example (All 6 Languages)

`Sandbox(root_dir=...)` mounts the workspace. Pass the sandbox to the agent in its `sandbox` member: Rust adds the tools `bash`, `read`, `edit` and `write` to the agent and runs each tool's operation itself when the agent calls it. The agent's `tool_toggles` member adds the search tools `grep` and `glob`, and `ls` and `delete`. The workspace root does not confine a `bash` command; create the sandbox with `read_only` when the agent needs only to read and search. The same agent can take MCP servers in `mcp_servers` or `mcp_clients` next to the sandbox (see [Step 3](./mcp-client-tools)).

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import os

from ish import Agent, Sandbox

os.makedirs("./workspace/notes", exist_ok=True)
sandbox = Sandbox(root_dir="./workspace")

sandbox.write_file("notes/todo.txt", "1. Add tests for path containment.\n2. Wire MCP server tools.\n")
print("Initial file:\n", sandbox.read_file("notes/todo.txt", offset=1, limit=50))

agent = Agent(
    name="workspace-coder",
    model="openai:gpt-4o-mini",
    instructions="Use workspace tools to inspect notes/todo.txt and report the tasks.",
    sandbox=sandbox,  # Rust runs each tool's operation
    max_turns=6,
)
print("Agent summary:\n", agent.run("Read notes/todo.txt and list the remaining tasks.").content)

sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import { Agent, Sandbox } from "ish-harness";

fs.mkdirSync("./workspace/notes", { recursive: true });
const sandbox = new Sandbox({ root_dir: "./workspace" });

sandbox.writeFile("notes/todo.txt", "1. Add tests for path containment.\n2. Wire MCP server tools.\n");
console.log("Initial file:\n", sandbox.readFile("notes/todo.txt", { offset: 1, limit: 50 }));

const agent = new Agent({
  name: "workspace-coder",
  model: "openai:gpt-4o-mini",
  instructions: "Use workspace tools to inspect notes/todo.txt and report the tasks.",
  sandbox, // Rust runs each tool's operation
  max_turns: 6,
});
console.log("Agent summary:\n", agent.run("Read notes/todo.txt and list the remaining tasks.").content);

sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;

use ish_harness::types::SandboxReadFileRequest;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./workspace/notes")?;
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir("./workspace"))?;

    sandbox.write_file("notes/todo.txt", "1. Add tests for path containment.\n2. Wire MCP server tools.\n")?;
    let preview = sandbox.read_file_with("notes/todo.txt", SandboxReadFileRequest::new().offset(1).limit(50))?;
    println!("Initial file:\n{preview}");

    let agent = Agent::new()
        .name("workspace-coder")
        .model("openai:gpt-4o-mini")
        .instructions("Use workspace tools to inspect notes/todo.txt and report the tasks.")
        .sandbox(&sandbox) // Rust runs each tool's operation
        .max_turns(6);
    println!("Agent summary:\n{}", agent.run("Read notes/todo.txt and list the remaining tasks.")?.content);

    sandbox.close()?;
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"
	"os"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	if err := os.MkdirAll("./workspace/notes", 0o755); err != nil {
		panic(err)
	}
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new("./workspace")}))
	defer sandbox.Close()

	must(sandbox.WriteFile("notes/todo.txt", "1. Add tests for path containment.\n2. Wire MCP server tools.\n"))
	preview := must(sandbox.ReadFileWith("notes/todo.txt", types.SandboxReadFileRequest{Offset: new(1), Limit: new(50)}))
	fmt.Println("Initial file:\n", preview)

	agent := ish.Agent{
		Name:         new("workspace-coder"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Use workspace tools to inspect notes/todo.txt and report the tasks."),
		Sandbox:      sandbox, // Rust runs each tool's operation
		MaxTurns:     new(6),
	}
	fmt.Println("Agent summary:\n", must(agent.Run("Read notes/todo.txt and list the remaining tasks.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.IO;
using Ish.Harness;

Directory.CreateDirectory("./workspace/notes");
using var sandbox = new Sandbox(rootDir: "./workspace");

sandbox.WriteFile("notes/todo.txt", "1. Add tests for path containment.\n2. Wire MCP server tools.\n");
Console.WriteLine("Initial file:\n" + sandbox.ReadFile("notes/todo.txt", offset: 1, limit: 50));

var agent = new Agent
{
    Name = "workspace-coder",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use workspace tools to inspect notes/todo.txt and report the tasks.",
    Sandbox = sandbox, // Rust runs each tool's operation
    MaxTurns = 6,
};
Console.WriteLine("Agent summary:\n" + agent.Run("Read notes/todo.txt and list the remaining tasks.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.nio.file.Files;
import java.nio.file.Path;

public final class McpSandbox {
    public static void main(String[] argv) throws Exception {
        Files.createDirectories(Path.of("./workspace/notes"));
        try (var sandbox = new Sandbox(new SandboxOptions().withRootDir("./workspace"))) {
            sandbox.writeFile("notes/todo.txt", "1. Add tests for path containment.\n2. Wire MCP server tools.\n");
            System.out.println("Initial file:\n"
                + sandbox.readFile("notes/todo.txt", new SandboxReadFileRequest().withOffset(1).withLimit(50)));

            var agent = new Agent()
                .withName("workspace-coder")
                .withModel("openai:gpt-4o-mini")
                .withInstructions("Use workspace tools to inspect notes/todo.txt and report the tasks.")
                .withSandbox(sandbox) // Rust runs each tool's operation
                .withMaxTurns(6);
            System.out.println("Agent summary:\n" + agent.run("Read notes/todo.txt and list the remaining tasks.").getContent());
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
