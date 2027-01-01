---
id: sandboxing-and-safety
title: Sandboxing and safety
description: "What the workspace boundary of ish code covers and what it does not: permission modes, the shell, network access and secrets."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Sandboxing and safety

Session commands use the configured sandbox when available. This page describes what each control covers.

## Permission modes

| Mode | What it does |
| :--- | :--- |
| `readonly` | Mounts only `read`, `grep` and `glob`. There is no `bash`, `edit`, `write` or `delete`. |
| `ask` | Interactive sessions ask before `bash`, `write`, `edit`, `delete` and any host or MCP tool not marked read-only. |
| `plan` | Read-only tools are available; an interactive agent can present a plan for approval. |
| `auto` | Every tool runs without asking. |

`readonly` is the only ish setting that keeps the agent from changing files, because a shell can change files. Host and
MCP tools are mounted in `readonly` only when they declare themselves read-only. That declaration is the host's
promise; ish cannot look inside such a tool, so it trusts it. ish's own tools are the only ones it guarantees.

## Local and container boundaries

For sessions, `workspace` confines commands to workspace writes without network access when the OS backend
is available. `workspace_network` allows network access. `off` disables confinement. Inspect
`sandbox_state` and `tool_start.confinement` to see what was enforced. Windows and Linux before 5.19
may run without this OS confinement.

Use `--sandbox container --sandbox-image IMAGE` to run commands and file tools in a local Docker or
Podman container. `container_network` enables its network. There is no ish cloud service. A failed
container start does not fall back to the host. See [sandboxes](../integrations/sandboxes) for
application-provided backends and workspace mounts.

Application tools, hooks and MCP servers run outside the session sandbox. The OS sandbox and container
options have not been tested against deliberate breakout attempts. Do not rely on them alone for untrusted code.

## Secrets

The shell does not inherit ish's model credentials. Before the environment is filtered, ish collects the values of the
configured key variable, any variable it reads a secret from and the standard provider key variables, then removes those
variables and every variable whose value holds a collected one, whatever its name. Values shorter than 16 characters are
treated as placeholders and match nothing. Other secrets in your
environment are yours to remove before you start ish; when the run is not isolated, the shell gets only an allowlist of
variables (`PATH`, `HOME`, `LANG`, `TERM` and toolchain variables; no proxy variables). See
[what a command sees](../coding/shell-and-jobs#what-a-command-sees).

## Network

ish itself opens no connection except to the model and to the MCP servers that your settings files name. The shell can reach whatever the host allows; the `coding`
prompt asks the model not to download upstream sources or answers for the task, but ish cannot enforce that, and the
[settings record](./headless-and-ci#settings-record) says so.

In an SDK, the sandbox's `read_only` and `isolated` members and a tool's `read_only` member set the same things:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox, Tool


def lookup(arguments, cancellation):
    return f"{arguments['key']}: 42"


# The host promises this tool changes nothing, so a readonly session keeps it mounted.
lookup_tool = Tool("lookup", "Look a value up.", "key: string", lookup, read_only=True)
# read_only mounts only read, grep and glob. isolated lifts the workspace boundary for a run in a container.
sandbox = Sandbox(root_dir=".", read_only=True, isolated=True)
agent = Agent(model="openai:gpt-4o-mini", preset="coding", tools=[lookup_tool], sandbox=sandbox)
print(agent.run("Look up the answer.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox, Tool } from "ish-harness";

// The host promises this tool changes nothing, so a readonly session keeps it mounted.
const lookupTool = new Tool("lookup", "Look a value up.", "key: string", (args: Record<string, unknown>) => `${args.key}: 42`, {
  read_only: true,
});
// read_only mounts only read, grep and glob. isolated lifts the workspace boundary for a run in a container.
const sandbox = new Sandbox({ root_dir: ".", read_only: true, isolated: true });
const agent = new Agent({ model: "openai:gpt-4o-mini", preset: "coding", tools: [lookupTool], sandbox });
console.log(agent.run("Look up the answer.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Sandbox, SandboxOptions, Tool};
use serde_json::{Map, Value};

fn main() -> Result<(), Error> {
    // The host promises this tool changes nothing, so a readonly session keeps it mounted.
    let lookup = Tool::new("lookup", "Look a value up.", "key: string", |args: Map<String, Value>, _: Cancellation| {
        Ok(format!("{}: 42", args["key"]))
    })
    .read_only(true);
    // read_only mounts only read, grep and glob. isolated lifts the workspace boundary for a run in a container.
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir(".").read_only(true).isolated(true))?;
    let agent = Agent::new().model("openai:gpt-4o-mini").preset("coding").tools([&lookup]).sandbox(&sandbox);
    println!("{}", agent.run("Look up the answer.")?.content);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func lookup(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("%v: 42", args["key"]), nil
}

func main() {
	// The host promises this tool changes nothing, so a readonly session keeps it mounted.
	lookupTool := ish.Tool{Name: "lookup", Description: "Look a value up.", Parameters: "key: string", Function: lookup, ReadOnly: new(true)}
	// read_only mounts only read, grep and glob. isolated lifts the workspace boundary for a run in a container.
	sandbox, err := ish.NewSandbox(ish.SandboxOptions{RootDir: new("."), ReadOnly: true, Isolated: true})
	if err != nil {
		panic(err)
	}
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Preset: "coding", Tools: []ish.Tool{lookupTool}, Sandbox: sandbox}
	result, err := agent.Run("Look up the answer.")
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object Lookup(JsonObject args, Cancellation c) => $"{args["key"]}: 42";

// The host promises this tool changes nothing, so a readonly session keeps it mounted.
var lookupTool = new Tool("lookup", "Look a value up.", "key: string", Lookup, readOnly: true);
// read_only mounts only read, grep and glob. isolated lifts the workspace boundary for a run in a container.
var sandbox = new Sandbox(rootDir: ".", readOnly: true, isolated: true);
var agent = new Agent { Model = "openai:gpt-4o-mini", Preset = "coding", Tools = [lookupTool], Sandbox = sandbox };
Console.WriteLine(agent.Run("Look up the answer.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxOptions;
import io.github.ishharness.Tool;
import java.util.List;

// The host promises this tool changes nothing, so a readonly session keeps it mounted.
var lookupTool = new Tool("lookup", "Look a value up.", "key: string", (args, c) -> args.get("key").asText() + ": 42").withReadOnly(true);
// read_only mounts only read, grep and glob. isolated lifts the workspace boundary for a run in a container.
var sandbox = new Sandbox(new SandboxOptions().withRootDir(".").withReadOnly(true).withIsolated(true));
var agent = new Agent().withModel("openai:gpt-4o-mini").withPreset("coding").withTools(List.of(lookupTool)).withSandbox(sandbox);
System.out.println(agent.run("Look up the answer.").getContent());
```

  </TabItem>
</Tabs>
