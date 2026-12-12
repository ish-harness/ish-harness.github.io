---
id: sandboxes
title: Sandbox Filesystem Tools
description: "Reference for workspace file tools, process execution, kernel isolation, and sandbox options."
slug: /api-reference/sandboxes
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Sandbox Filesystem Tools

Every SDK exposes three sandbox capabilities:

| Capability | Python | TypeScript | Rust | Go / C# / Java |
| --- | --- | --- | --- | --- |
| Workspace filesystem tools | `LocalSandbox`, `filesystem_tools` | `Sandbox.agentTools()` | `LocalSandbox` with `AgentBuilder::sandbox` | `Sandbox.AgentTools` / `agentTools()` |
| OS-level process isolation | `KernelSandbox` | `Sandbox.executeProcess` with `kernelIsolation: true` | `LocalSandbox::execute_kernel_process` | `Sandbox.ExecuteProcess` / `executeProcess` with kernel isolation |
| Bounded WASI WebAssembly | `run_wasi_module` | `Sandbox.runWasiModule` | `ish_harness::sandbox_wasm` | `Sandbox.RunWasiModule` / `runWasiModule` |

These primitives have different isolation properties:

- The workspace sandbox canonicalizes file operations relative to a workspace
  root.
- Kernel isolation refuses command execution unless an OS isolation backend
  (`sandbox-exec` or `bwrap`) is available.

For WASI execution, omitting the profile uses Rust's default profile with
`required_isolation: "runtime"`. The SDK adapters pass an explicitly supplied
profile through and do not create the default themselves.

## Workspace filesystem tools

Expose root-relative file operations to an agent:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, filesystem_tools

agent = Agent(
    name="repository_helper",
    model="gpt-4o-mini",
    tools=filesystem_tools(root_dir="./my-repo"),
)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, Sandbox, type AgentOptions } from "ish-harness";

const client = new IshClient();
const sandbox = new Sandbox(client, { rootDir: "./my-repo" });

// Pass these options to agent.runAsync(prompt, options).
const options: AgentOptions = {
  name: "repository_helper",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  tools: sandbox.agentTools(),
};
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::{env, sync::Arc};
use ish_harness::{Agent, OpenAIModel};
use ish_harness::sandbox::LocalSandbox;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let sandbox = LocalSandbox::new("./my-repo");
    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.0,
    );
    let agent = Agent::builder(Arc::new(model)).sandbox(&sandbox).build()?;
    let result = agent.run("List files in the repository.").await?;
    println!("{}", result.content);
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
sandbox, err := ish.NewSandbox(client, ish.SandboxCreateRequest{RootDir: new("./my-repo")})
if err != nil {
	panic(err)
}
defer sandbox.Close()

descriptors, err := sandbox.AgentTools(ish.SandboxToolsRequest{})
if err != nil {
	panic(err)
}
raw, _ := json.Marshal(descriptors)
var tools []ish.AgentRunRequestToolsItem
if err := json.Unmarshal(raw, &tools); err != nil {
	panic(err)
}

result, err := client.Run(context.Background(), ish.AgentRequest{Request: ish.AgentRunRequest{
	AgentName:  new("repository_helper"),
	Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt: new("List files in the repository."),
	Tools:      tools,
}})
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

`Sandbox.AgentTools` returns tool descriptors, not `[]ish.AgentTool`. Convert
them to `[]ish.AgentRunRequestToolsItem` and put them on `Request.Tools`; Rust
runs each tool's operation against the sandbox.

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var sandbox = new Sandbox(ish, new SandboxCreateRequest { RootDir = "./my-repo" });

var result = ish.Run(new AgentRunRequest
{
    AgentName = "repository_helper",
    Model = new ModelProviders(ish).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    UserPrompt = "List files in the repository.",
    Tools = AgentTool.FromDescriptors(sandbox.AgentTools()),
});
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.IshJson;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxCreateRequest;

try (var client = IshClient.load();
     var sandbox = new Sandbox(client.ops(), SandboxCreateRequest.builder().rootDir("./my-repo").build());
     var request = new IshClient.AgentRequest("gpt-4o-mini", "Inspect repository files.", "List files.")
         .provider("openai_chat")
         .agentName("repository_helper")) {
  for (var tool : sandbox.agentTools()) {
    request.operationTool(IshJson.MAPPER.valueToTree(tool));
  }
  var result = client.run(request);
  System.out.println(result.path("content").asText());
}
```

  </TabItem>
</Tabs>

The filesystem tool catalog includes `read_file`, `write_file`, `edit_file`,
`delete`, `ls`, `glob`, and `grep` operations. Review the exposed paths and
attach a `PermissionsManager` before running against sensitive directories.

:::warning[Path confinement is not process isolation]
The workspace root limits ISH's filesystem tools; it does not restrict an
arbitrary shell command or other code running in your process. Use the kernel
isolation helpers for commands that need an OS boundary, and keep permissions
and tool exposure scoped to the task.
:::

## Kernel-backed process isolation

Execute commands with the available OS sandbox backend: `KernelSandbox` in
Python, `executeProcess` with `kernelIsolation: true` in TypeScript,
`execute_kernel_process` in Rust, and `ExecuteProcess` / `executeProcess` with
`KernelIsolation` set in Go, C#, and Java.

- The current backend restricts writes and defaults to no network, but permits
  reads from the host filesystem. It is not a secret-isolation boundary.
- Passing `network: true` enables general network access for that command. It
  does not apply a hostname allowlist; the domain check is only a separate
  decision helper.
- For untrusted code that needs restricted egress, use a container or VM
  network policy that blocks direct access and routes traffic through a
  controlled egress gateway. Use a minimal filesystem as well.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio
from ish import KernelSandbox


async def main() -> None:
    sandbox = KernelSandbox(
        root_dir="./workspace",
        network=False,
        default_timeout=30.0,
    )
    output = await sandbox.execute("ls -la")
    print(output)


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, Sandbox } from "ish-harness";

const client = new IshClient();
const sandbox = new Sandbox(client, { rootDir: "./workspace" });
const proc = sandbox.executeProcess({
  command: "ls -la",
  timeoutMs: 30_000,
  network: false,
  kernelIsolation: true,
});
console.log(proc.stdout);

sandbox.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::time::Duration;
use ish_harness::sandbox::{LocalSandbox, ProcessLimits};

let sandbox = LocalSandbox::new("./workspace");
let limits = ProcessLimits::default();
let exec = sandbox.execute_kernel_process("ls -la", Duration::from_secs(30), limits, false)?;
println!("{}", exec.stdout);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
sandbox, err := ish.NewSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
if err != nil {
	panic(err)
}
defer sandbox.Close()

execRes, err := sandbox.ExecuteProcess(ish.SandboxProcessExecuteRequest{
	Command:         "ls -la",
	TimeoutMs:       new(int64(30_000)),
	Network:         new(false),
	KernelIsolation: new(true),
})
if err != nil {
	panic(err)
}
fmt.Println(execRes.Stdout)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var sandbox = new Sandbox(ish, new SandboxCreateRequest { RootDir = "./workspace" });
var exec = sandbox.ExecuteProcess(new SandboxProcessExecuteRequest
{
    Command = "ls -la",
    TimeoutDuration = TimeSpan.FromSeconds(30),
    Network = false,
    KernelIsolation = true,
});
Console.WriteLine(exec.Stdout);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxCreateRequest;
import io.github.ishharness.SandboxProcessExecuteRequest;

try (var sandbox = new Sandbox(client.ops(), SandboxCreateRequest.builder().rootDir("./workspace").build())) {
  var exec = sandbox.executeProcess(SandboxProcessExecuteRequest.builder()
      .command("ls -la")
      .timeoutMs(30_000L)
      .network(false)
      .kernelIsolation(true)
      .build());
  System.out.println(exec.stdout());
}
```

  </TabItem>
</Tabs>

Availability and enforcement depend on the host operating system. Test on your
target deployment host and combine process sandboxing with explicit path rules
and authorization checks. See [Sandboxes](../integrations/sandboxes) for WASI
module execution and capability assessment.

## `sandbox.eval_expression` (`eval_code`)

The shared deterministic evaluator is available through each SDK's sandbox
helpers (`CodeEvaluator().eval_code(code)` or `Sandbox.evaluate_expression(code)`
in Python, `evaluateExpression` / `EvaluateExpression` on the sandbox
elsewhere). It accepts a `code` string and returns an `output` string. An agent
can call it as the `eval_code` tool from `CodeEvaluator().agent_tools()`.

The Rust implementation owns parsing, the safe expression subset, and error
behavior. This is not an arbitrary-language execution environment.
