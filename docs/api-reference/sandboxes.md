---
id: sandboxes
title: Sandbox Filesystem Tools
description: "Reference for workspace file tools, process execution, kernel isolation, and sandbox options."
slug: /api-reference/sandboxes
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Sandbox Filesystem Tools

Every SDK exposes the same three sandbox capabilities as methods of the generated `Sandbox` class, made with `Sandbox.create(client, request)`. Each method takes one typed request and returns one typed response, and has a blocking form and an async form (`write_file` / `write_file_async` in Python and Rust, `writeFile` / `writeFileAsync` in TypeScript and Java, `WriteFile` / `WriteFileAsync` in Go and C#).

| Capability | Python / Rust | TypeScript / Java | Go / C# |
| --- | --- | --- | --- |
| Workspace filesystem tools | `Sandbox.agent_tools` | `Sandbox.agentTools` | `Sandbox.AgentTools` |
| OS-level process isolation | `Sandbox.execute_process` with `kernel_isolation` true | `Sandbox.executeProcess` with `kernel_isolation` true | `Sandbox.ExecuteProcess` with `KernelIsolation` true |
| Bounded WASI WebAssembly | `Sandbox.run_wasi_module` | `Sandbox.runWasiModule` | `Sandbox.RunWasiModule` |

These primitives have different isolation properties:

- The workspace sandbox canonicalizes file operations relative to a workspace
  root.
- Kernel isolation refuses command execution unless an OS isolation backend
  (`sandbox-exec` or `bwrap`) is available.

For WASI execution, omitting the profile uses Rust's default profile with
`required_isolation: "runtime"`. The SDK adapters pass an explicitly supplied
profile through and do not create the default themselves.

## Workspace filesystem tools

Expose root-relative file operations to an agent. `Sandbox.agent_tools` returns the tool descriptors bound to the sandbox's handle; put them in `AgentRunRequest.tools`, and Rust runs each tool's operation against the sandbox. Python and TypeScript pass the `tools` list as it is, Rust, Go, and C# convert it to `ToolDescriptor` values with a JSON round trip, and Java wraps each map with `new ToolDescriptor().withExtra(tool)`.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig, Sandbox, SandboxCreateRequest, SandboxToolsRequest

sandbox = Sandbox.create(client, SandboxCreateRequest(root_dir="./my-repo"))
request = AgentRunRequest(
    agent_name="repository_helper",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    user_prompt="List files in the repository.",
    tools=sandbox.agent_tools(SandboxToolsRequest()).tools,
)
print(client.agent_run(request, AgentHandlers()).content)
sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Sandbox } from "ish-harness";

const sandbox = Sandbox.create(
  client,
  { root_dir: "./my-repo" },
);
const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };
const response = client.agentRun({
  agent_name: "repository_helper",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  user_prompt: "List files in the repository.",
  tools: sandbox.agentTools({}).tools,
}, handlers);
console.log(response.content);
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, Sandbox, SandboxCreateRequest, SandboxToolsRequest};

let sandbox = Sandbox::create(&client, SandboxCreateRequest { root_dir: Some("./my-repo".into()), ..Default::default() })?;
let tools = sandbox.agent_tools(SandboxToolsRequest::default())?.tools;
let request = AgentRunRequest {
    agent_name: Some("repository_helper".into()),
    model: Some(ModelConfig { provider: Some("openai_chat".into()), name: Some("gpt-4o-mini".into()), ..Default::default() }),
    user_prompt: Some("List files in the repository.".into()),
    tools: Some(serde_json::from_value(serde_json::to_value(tools)?)?),
    ..Default::default()
};
let response = client.agent_run(request, AgentHandlers::default(), None)?;
println!("{}", response.content);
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

sandbox, err := ish.CreateSandbox(client, ish.SandboxCreateRequest{RootDir: new("./my-repo")})
if err != nil {
	panic(err)
}
defer sandbox.Close()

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
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:  new("repository_helper"),
	Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt: new("List files in the repository."),
	Tools:      tools,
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

using var sandbox = Sandbox.Create(client, new SandboxCreateRequest { RootDir = "./my-repo" });
var listed = sandbox.AgentTools(new SandboxToolsRequest()).Tools;
var tools = JsonSerializer.Deserialize<List<ToolDescriptor>>(JsonSerializer.Serialize(listed))!;
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "repository_helper",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "List files in the repository.",
    Tools = tools,
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var sandbox = Sandbox.create(client, new SandboxCreateRequest().withRootDir("./my-repo"))) {
  List<ToolDescriptor> tools = sandbox.agentTools(new SandboxToolsRequest()).tools().stream()
      .map(tool -> new ToolDescriptor().withExtra(tool))
      .toList();
  var request = new AgentRunRequest()
      .withAgentName("repository_helper")
      .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withUserPrompt("List files in the repository.")
      .withTools(tools);
  System.out.println(client.agentRun(request, new AgentHandlers(), null).content());
}
```

</TabItem>
</Tabs>

The filesystem tool catalog includes `read_file`, `write_file`, `edit_file`,
`delete`, `ls`, `glob`, `grep`, and `execute` operations. Review the exposed paths and
attach a `PermissionsManager` before running against sensitive directories.

:::warning[Path confinement is not process isolation]
The workspace root limits ISH's filesystem tools; it does not restrict an
arbitrary shell command or other code running in your process. Use the kernel
isolation helpers for commands that need an OS boundary, and keep permissions
and tool exposure scoped to the task.
:::

## Kernel-backed process isolation

Execute commands with the available OS sandbox backend: `Sandbox.execute_process`
(`executeProcess` / `ExecuteProcess`) with the `kernel_isolation` request member
set to true, in every SDK. `Sandbox.kernel_isolation_backend` names the backend
the host provides. Create the sandbox with `kernel_isolation` set to true to run
its `execute` command, and the `execute` tool, under the same isolation.

- The current backend restricts writes and defaults to no network, but permits
  reads from the host filesystem. It is not a secret-isolation boundary.
- Passing `network` true enables general network access for that command. It
  does not apply a hostname allowlist; the domain check is only a separate
  decision helper.
- For untrusted code that needs restricted egress, use a container or VM
  network policy that blocks direct access and routes traffic through a
  controlled egress gateway. Use a minimal filesystem as well.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Sandbox, SandboxCreateRequest, SandboxProcessExecuteRequest

sandbox = Sandbox.create(client, SandboxCreateRequest(root_dir="./workspace"))
print("Backend:", sandbox.kernel_isolation_backend)
execution = sandbox.execute_process(SandboxProcessExecuteRequest(
    command="ls -la",
    timeout_ms=30_000,
    network=False,
    kernel_isolation=True,
))
print(execution.stdout)
sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Sandbox } from "ish-harness";

const sandbox = Sandbox.create(
  client,
  { root_dir: "./workspace" },
);
console.log("Backend:", sandbox.kernelIsolationBackend);
const execution = sandbox.executeProcess({
  command: "ls -la",
  timeout_ms: 30_000,
  network: false,
  kernel_isolation: true,
});
console.log(execution.stdout);
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{Sandbox, SandboxCreateRequest, SandboxProcessExecuteRequest};

let sandbox = Sandbox::create(&client, SandboxCreateRequest { root_dir: Some("./workspace".into()), ..Default::default() })?;
println!("Backend: {:?}", sandbox.kernel_isolation_backend());
let execution = sandbox.execute_process(SandboxProcessExecuteRequest {
    command: Some("ls -la".into()),
    timeout_ms: Some(30_000),
    network: Some(false),
    kernel_isolation: Some(true),
    ..Default::default()
})?;
println!("{}", execution.stdout);
sandbox.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
sandbox, err := ish.CreateSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
if err != nil {
	panic(err)
}
defer sandbox.Close()

if backend := sandbox.KernelIsolationBackend(); backend != nil {
	fmt.Println("Backend:", *backend)
}
execution, err := sandbox.ExecuteProcess(ish.SandboxProcessExecuteRequest{
	Command:         new("ls -la"),
	TimeoutMs:       new(int64(30_000)),
	Network:         new(false),
	KernelIsolation: new(true),
})
if err != nil {
	panic(err)
}
fmt.Println(execution.Stdout)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = Sandbox.Create(client, new SandboxCreateRequest { RootDir = "./workspace" });
Console.WriteLine($"Backend: {sandbox.KernelIsolationBackend}");
var execution = sandbox.ExecuteProcess(new SandboxProcessExecuteRequest
{
    Command = "ls -la",
    TimeoutMs = 30_000,
    Network = false,
    KernelIsolation = true,
});
Console.WriteLine(execution.Stdout);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var sandbox = Sandbox.create(client, new SandboxCreateRequest().withRootDir("./workspace"))) {
  System.out.println("Backend: " + sandbox.kernelIsolationBackend().orElse("none"));
  var execution = sandbox.executeProcess(new SandboxProcessExecuteRequest()
      .withCommand("ls -la")
      .withTimeoutMs(30_000L)
      .withNetwork(false)
      .withKernelIsolation(true));
  System.out.println(execution.stdout());
}
```

</TabItem>
</Tabs>

Availability and enforcement depend on the host operating system. Test on your
target deployment host and combine process sandboxing with explicit path rules
and authorization checks. See [Sandboxes](../integrations/sandboxes) for WASI
module execution and capability assessment.

## `sandbox.eval_expression` (`eval_code`)

The shared deterministic evaluator is available as `client.sandbox_eval_expression`
(`sandboxEvalExpression` / `SandboxEvalExpression`), as `Sandbox.evaluate_expression`,
and as `CodeEvaluator.eval_code`. It accepts a `code` string and returns an
`output` string. An agent can call it as the `eval_code` tool from
`CodeEvaluator.agent_tools`.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import SandboxEvalExpressionRequest

result = client.sandbox_eval_expression(SandboxEvalExpressionRequest(code="sum([x**2 for x in range(1, 11)])"))
print(result.output)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
const result = client.sandboxEvalExpression({ code: "sum([x**2 for x in range(1, 11)])" });
console.log(result.output);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::SandboxEvalExpressionRequest;

let result = client.sandbox_eval_expression(SandboxEvalExpressionRequest {
    code: Some("sum([x**2 for x in range(1, 11)])".into()),
})?;
println!("{}", result.output);
```

</TabItem>
<TabItem value="go" label="Go">

```go
result, err := client.SandboxEvalExpression(ish.SandboxEvalExpressionRequest{Code: new("sum([x**2 for x in range(1, 11)])")})
if err != nil {
	panic(err)
}
fmt.Println(result.Output)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var result = client.SandboxEvalExpression(new SandboxEvalExpressionRequest { Code = "sum([x**2 for x in range(1, 11)])" });
Console.WriteLine(result.Output);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.SandboxEvalExpressionRequest;

var result = client.sandboxEvalExpression(new SandboxEvalExpressionRequest().withCode("sum([x**2 for x in range(1, 11)])"));
System.out.println(result.output());
```

</TabItem>
</Tabs>

The Rust implementation owns parsing, the safe expression subset, and error
behavior. This is not an arbitrary-language execution environment.
