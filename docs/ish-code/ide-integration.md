---
id: ide-integration
title: Editors, ACP and MCP
description: "Connect editors to ish code through the Agent Client Protocol (ish code serve-acp) and expose it to MCP clients (ish code serve-mcp)."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Editors, ACP and MCP

## ACP: `ish code serve-acp`

`ish code serve-acp` runs the **Agent Client Protocol** (ACP) server over standard input and output. An editor or
desktop coding app starts it as a child process and speaks newline-delimited JSON-RPC to it.

```sh
ish code serve-acp --workspace . --model my-model
```

`--mode auto`, `--mode ask`, `--mode readonly` or `--mode plan` sets the initial
session mode. The default is `auto`. A client can change the mode later.

It is the same ACP server every SDK exposes as `agent.serve_acp()`, not a separate loop: protocol version 1, a
`session/prompt` turn that streams `session/update` messages while it runs, `session/cancel` that stops only the
running turn, permission requests during a turn, modes, session load with replay, and `session/close` and
`session/delete`. See
[ACP](../integrations/protocols/acp) for the protocol mapping and [events and sessions](../ui/events-and-sessions)
for the event model behind it.

Sessions stay in the store, which grows until the editor deletes them with `session/delete`; closing one keeps it. See
[sessions and replay](../ui/events-and-sessions#sessions-and-replay).

What the editor can lend `ish code` when it advertises the capability in `initialize`:

- **`fs`:** `read`, `write` and `edit` of workspace files go through the editor's `fs/read_text_file` and
  `fs/write_text_file`, so the agent sees unsaved buffers. Without the capability the local workspace is used.
- **`terminal`:** `bash` runs through the editor's `terminal/*` methods, and the tool call shows the live terminal.
  Background jobs started this way end with the call, because ACP's `terminal/release` ends editor-owned commands.

When the editor disconnects, `ish code serve-acp` closes its sessions before it exits, as `session/close` does: it
cancels running turns, ends background jobs (unless the run is isolated) and stops MCP servers. The stored sessions stay
and can be loaded again.

The server takes the key from the provider's variable, else from what `ish code login` stored; a login made while
the server runs is found by the next turn. `initialize` lists one method per key variable (id `env_var:NAME`;
`authenticate` checks that a key is there). Without a key, a session still opens and its prompt fails with error
-32000.

When the client advertises terminal authentication, `authMethods` can offer the
`ish-code-login` terminal method. The client runs the provided command and arguments to
sign in. Use `auth/status` to inspect the key source and `logout` to remove the stored
key. From a terminal, use `ish code login`, `ish code status` and `ish code logout`. On Linux the stored key is in
`credentials.json`, a file only its owner can read; see [sign in](../ish-code#sign-in).

## MCP: `ish code serve-mcp`

`ish code serve-mcp` runs an MCP server over stdio that exposes a `run` tool, so another agent or an IDE with MCP
support can hand ish a task. A client that closes its input still gets its answers; SIGINT or SIGTERM cancels the
running call and ends the server.

```sh
ish code serve-mcp --workspace . --model my-model
```

An SDK agent serves the same protocol with `serve_acp`, which is how an editor extension embeds ish. It reads the editor's
JSON-RPC from standard input, so run it as the editor's child process:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```python
from ish import Agent, Sandbox

agent = Agent(
    name="assistant",
    model="openai:gpt-4o-mini",
    instructions="You are a coding assistant inside the user's editor.",
    sandbox=Sandbox(root_dir="."),
)
agent.serve_acp()  # newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```typescript
import { Agent, Sandbox } from "ish-harness";

const agent = new Agent({
  name: "assistant",
  model: "openai:gpt-4o-mini",
  instructions: "You are a coding assistant inside the user's editor.",
  sandbox: new Sandbox({ root_dir: "." }),
});
agent.serveAcp(); // newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
```

  </TabItem>
  <TabItem value="rust" label="Rust">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir("."))?;
    let agent = Agent::new()
        .name("assistant")
        .model("openai:gpt-4o-mini")
        .instructions("You are a coding assistant inside the user's editor.")
        .sandbox(&sandbox);
    agent.serve_acp()?; // newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```go
package main

import "github.com/ish-harness/ish-harness/sdks/go/ish"

func main() {
	sandbox, err := ish.NewSandbox(ish.SandboxOptions{RootDir: new(".")})
	if err != nil {
		panic(err)
	}
	agent := ish.Agent{
		Name:         new("assistant"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("You are a coding assistant inside the user's editor."),
		Sandbox:      sandbox,
	}
	// Newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects.
	if err := agent.ServeAcp(); err != nil {
		panic(err)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```csharp
using Ish.Harness;

var agent = new Agent
{
    Name = "assistant",
    Model = "openai:gpt-4o-mini",
    Instructions = "You are a coding assistant inside the user's editor.",
    Sandbox = new Sandbox(rootDir: "."),
};
agent.ServeAcp(); // newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
```

  </TabItem>
  <TabItem value="java" label="Java">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```java
import io.github.ishharness.Agent;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxOptions;

public final class EditorEntryPoint {
  public static void main(String[] args) throws Exception {
    var agent = new Agent()
        .withName("assistant")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("You are a coding assistant inside the user's editor.")
        .withSandbox(new Sandbox(new SandboxOptions().withRootDir(".")));
    agent.serveAcp(); // newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
  }
}
```

  </TabItem>
</Tabs>
