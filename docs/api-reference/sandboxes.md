---
id: sandboxes
title: Sandbox Filesystem Tools
description: "Reference for workspace file tools, process execution, kernel isolation, and sandbox options."
slug: /api-reference/sandboxes
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Sandbox Filesystem Tools

Every SDK exposes the same three sandbox capabilities through the generated `Sandbox` class, built from its members with `Sandbox(root_dir=...)` (`must(ish.NewSandbox(ish.SandboxOptions{RootDir: ...}))` in Go, `Sandbox::new(SandboxOptions::new().root_dir(...))?` in Rust, `new Sandbox(rootDir: ...)` in C#, `new Sandbox(new SandboxOptions().withRootDir(...))` in Java). Required values are positional, optional ones are named arguments, and each method returns its result directly. Each method has a blocking form and an async form (`write_file` / `write_file_async` in Python and Rust, `writeFile` / `writeFileAsync` in TypeScript and Java, `WriteFile` / `WriteFileAsync` in Go and C#).

| Capability | Python / Rust | TypeScript / Java | Go / C# |
| --- | --- | --- | --- |
| Workspace filesystem tools | `Agent(sandbox=sandbox)` | `new Agent({ sandbox })` / `new Agent().withSandbox(sandbox)` | `ish.Agent{Sandbox: sandbox}` / `new Agent { Sandbox = sandbox }` |
| OS-level process isolation | `Sandbox(kernel_isolation=True)`, then `execute` | `kernel_isolation: true`, then `execute` / `withKernelIsolation(true)`, then `execute` | `KernelIsolation: true`, then `Execute` |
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

Expose root-relative file operations to an agent by passing the sandbox as the agent's `sandbox` member. Rust adds the sandbox's tools to the run and runs each tool call against the sandbox. The agent uses the sandbox but never closes it; your application does. The same operations are methods of `Sandbox` (`read_file(path)`, `write_file(path, content)`, `edit_file(path, target)`, `delete(path)`, `list()`, `glob()`, `grep(pattern)`, `execute(command)`) when your own code needs them.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

sandbox = Sandbox(root_dir=".")
agent = Agent(name="repository_helper", model="openai:gpt-4o-mini", sandbox=sandbox)
print(agent.run("List files in the repository.").content)
sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

const sandbox = new Sandbox({ root_dir: "." });
const agent = new Agent({ name: "repository_helper", model: "openai:gpt-4o-mini", sandbox });
console.log(agent.run("List files in the repository.").content);
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir("."))?;
    let agent = Agent::new().name("repository_helper").model("openai:gpt-4o-mini").sandbox(&sandbox);
    println!("{}", agent.run("List files in the repository.")?.content);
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

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new(".")}))
	defer sandbox.Close()

	agent := ish.Agent{Name: new("repository_helper"), Model: "openai:gpt-4o-mini", Sandbox: sandbox}
	fmt.Println(must(agent.Run("List files in the repository.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = new Sandbox(rootDir: ".");
var agent = new Agent { Name = "repository_helper", Model = "openai:gpt-4o-mini", Sandbox = sandbox };
Console.WriteLine(agent.Run("List files in the repository.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var sandbox = new Sandbox(new SandboxOptions().withRootDir("."))) {
  var agent = new Agent().withName("repository_helper").withModel("openai:gpt-4o-mini").withSandbox(sandbox);
  System.out.println(agent.run("List files in the repository.").getContent());
}
```

</TabItem>
</Tabs>

The agent gets the tools `bash`, `read`, `edit` and `write`. Its `tool_toggles`
member adds `grep`, `glob`, `ls`, `delete` and `eval_code`. On a sandbox created
with `read_only`, the agent gets `read`, `grep` and `glob` only, and the direct
calls that write or run a command fail with `permission_denied`. Review the exposed paths and
check them with `Permissions` before running against sensitive directories.

:::warning[Path confinement is not process isolation]
The workspace root limits ISH's filesystem tools; it does not restrict an
arbitrary shell command or other code running in your process. Use kernel
isolation for commands that need an OS boundary, and keep permissions and tool
exposure scoped to the task.
:::

## Kernel-backed process isolation

Execute commands with the available OS sandbox backend: build the sandbox with
its `kernel_isolation` member set to true, in every SDK, and its `execute`
method runs under that isolation. An agent's `bash` tool does not: it runs on the
host whatever `kernel_isolation` says.
`kernel_isolation_backend` in Python and TypeScript
(`KernelIsolationBackend()` in Go and C#, `kernelIsolationBackend()` in Java,
`kernel_isolation_backend()` in Rust) names the backend the host provides.

- The current backend restricts writes and defaults to no network, but permits
  reads from the host filesystem. It is not a secret-isolation boundary.
- Setting the `network` member (or the `network` option of one `execute` call)
  to true enables general network access. It does not apply a hostname
  allowlist; the domain check is only a separate decision helper.
- For untrusted code that needs restricted egress, use a container or VM
  network policy that blocks direct access and routes traffic through a
  controlled egress gateway. Use a minimal filesystem as well.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Sandbox

sandbox = Sandbox(root_dir=".", kernel_isolation=True)
print("Backend:", sandbox.kernel_isolation_backend)
print(sandbox.execute("ls -la", timeout=30.0))
sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Sandbox } from "ish-harness";

const sandbox = new Sandbox({ root_dir: ".", kernel_isolation: true });
console.log("Backend:", sandbox.kernel_isolation_backend);
console.log(sandbox.execute("ls -la", { timeout: 30 }));
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::SandboxExecuteRequest;
use ish_harness::{Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir(".").kernel_isolation(true))?;
    println!("Backend: {:?}", sandbox.kernel_isolation_backend());
    println!("{}", sandbox.execute_with("ls -la", SandboxExecuteRequest::new().timeout(30.0))?);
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
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new("."), KernelIsolation: true}))
	defer sandbox.Close()

	if backend := must(sandbox.KernelIsolationBackend()); backend != nil {
		fmt.Println("Backend:", *backend)
	}
	fmt.Println(must(sandbox.ExecuteWith("ls -la", types.SandboxExecuteRequest{Timeout: new(30.0)})))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = new Sandbox(rootDir: ".", kernelIsolation: true);
Console.WriteLine($"Backend: {sandbox.KernelIsolationBackend()}");
Console.WriteLine(sandbox.Execute("ls -la", timeout: 30));
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

try (var sandbox = new Sandbox(new SandboxOptions().withRootDir(".").withKernelIsolation(true))) {
  System.out.println("Backend: " + sandbox.kernelIsolationBackend());
  System.out.println(sandbox.execute("ls -la", new SandboxExecuteRequest().withTimeout(30.0)));
}
```

</TabItem>
</Tabs>

Availability and enforcement depend on the host operating system. Test on your
target deployment host and combine process sandboxing with explicit path rules
and authorization checks. See [Sandboxes](../integrations/sandboxes) for WASI
module execution and capability assessment.

## `CodeEvaluator.eval`

The shared deterministic evaluator is the static `CodeEvaluator.eval(code)`
(`CodeEvaluator.Eval` in Go and C#, `CodeEvaluator::eval` in Rust). It takes a
`code` string and returns the output string. An agent built with a `sandbox`
member gets it as the `eval_code` tool when its `tool_toggles` turn that on.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import CodeEvaluator

print(CodeEvaluator.eval("sum([x**2 for x in range(1, 11)])"))
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { CodeEvaluator } from "ish-harness";

console.log(CodeEvaluator.eval("sum([x**2 for x in range(1, 11)])"));
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::CodeEvaluator;

fn main() -> Result<(), Error> {
    println!("{}", CodeEvaluator::eval("sum([x**2 for x in range(1, 11)])")?);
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

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	fmt.Println(must(ish.CodeEvaluator.Eval("sum([x**2 for x in range(1, 11)])")))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

Console.WriteLine(CodeEvaluator.Eval("sum([x**2 for x in range(1, 11)])"));
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.CodeEvaluator;

System.out.println(CodeEvaluator.eval("sum([x**2 for x in range(1, 11)])"));
```

</TabItem>
</Tabs>

The Rust implementation owns parsing, the safe expression subset, and error
behavior. This is not an arbitrary-language execution environment.
