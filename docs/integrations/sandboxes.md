---
id: sandboxes
title: Sandboxes
description: "Choose workspace file tools, host process execution, or kernel isolation for an ISH task."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Sandboxes

Choose the execution boundary that matches the work:

- **Workspace file tools** for reading and editing project files.
- **An OS sandbox** (kernel isolation) for shell commands.
- **WASI** for untrusted WebAssembly modules.

`Permissions` separately controls which paths and operations are allowed.

The generated `Sandbox` class owns a Rust sandbox handle. Every SDK builds it the same way, from its members (`Sandbox(root_dir="./workspace")` in Python), and calls the same Rust filesystem and process operations. Required members are positional, optional ones are named options, and a single-value result comes back bare: `read_file` returns the text. The SDKs do not implement separate sandbox engines.

```mermaid
flowchart LR
    Agent -->|"Tool Call"| Guard["Permissions"]
    Guard -->|"Allow"| FS["Sandbox"]
    Agent -->|"Shell Command"| Kernel["Kernel isolation"]
    Agent -->|"Untrusted Module"| Wasm["WASI runtime"]
```

## Isolation options

- **`Sandbox`**: Canonicalizes paths against the root directory to block `..` traversal. It exposes read, write, edit, delete, list, glob, grep, and bounded process methods. The process-sandbox mode defaults to 15 CPU seconds and 512 MiB unless overridden.
- **Kernel isolation**: Runs commands inside macOS Seatbelt (`sandbox-exec`) or Linux Bubblewrap (`bwrap`) when available on the host. It **fails closed** (refuses execution) if no kernel isolation backend is detected. In every SDK it is a `Sandbox` created with its `kernel_isolation` member set to true, whose `execute` method then runs each command under the backend. `Sandbox.kernel_isolation_backend()` names the backend the host provides, if any.
- **WASI execution**: Runs WASI Preview 1 modules (WAT text or compiled `.wasm` bytes, passed as the language's byte type) inside Wasmtime with capability profiles (`Sandbox.assess_profile` / `assessProfile`) and deterministic `fuel_limit` instruction budgets. If the caller omits a profile, Rust defaults `required_isolation` to `runtime`; SDKs do not inject this policy themselves.
- **`Permissions`**: Enforces glob-based `allow` / `deny` rules by operation (`read`, `write`, `execute`) and path, for you to check before a tool runs.

## Process environment and network access

Shell commands start with a reduced environment. ISH does not directly inherit arbitrary parent-process variables; it preserves ordinary process lookup, locale, and temporary-directory settings. MCP stdio servers get the environment of a [non-isolated shell](../coding/shell-and-jobs#what-a-command-sees), without ish's provider keys and proxy variables, plus the variables you configure for the server.

A shell command that needs a non-secret variable can set it in the command (for example, `MODE=check tool`) or use an application-owned tool. The SDK does not expose a separate secure environment-injection parameter for shell commands.

This reduces direct environment exposure, but it is not a complete secret boundary: a host shell can inspect other host resources. Do not run untrusted model-generated commands on a credentialed host; use a container or VM with minimal mounts for that case.

Kernel-isolated commands have network access disabled by default. Create the sandbox with its `network` member set to true (Python `network=True`, TypeScript `network: true`, Rust `.network(true)`, Go `Network: true`, C# `Network = true`, Java `.withNetwork(true)`) only when the task needs outbound access. This is a process-level toggle: opting in permits general outbound access. It does not apply a domain allowlist, and `Security.check_domain` does not filter the command's traffic.

For page retrieval, `Web.fetch_page` (the `web.fetch_page` operation, also the agent's page tool when it is created with `web` set to true) is a separate managed HTTP path:

- It resolves and pins each destination and rejects non-public addresses and reserved-use ranges by default.
- It disables automatic redirects and validates each redirect before following it.
- It bypasses environment-configured proxies, so the validated address is the address the client connects to.
- It accepts any valid destination port; it does not enforce an application domain or port allowlist.
- Cancelling the run ends the call at once.
- Direct `Web.fetch_page` callers can explicitly set the `allow_private_hosts` option; the agent-facing tool does not expose that option.

This protects against common server-side request forgery paths; it does not govern shell commands.

:::warning[Enforce egress outside the process]
If untrusted code needs network access restricted to approved services, run it
inside a container or VM whose network policy blocks direct egress and permits
only a controlled egress gateway. That gateway must resolve and validate the
destination addresses and re-check every requested host. A proxy setting alone
is insufficient if the process can connect directly around it.
:::

:::warning[Workspace roots do not isolate processes]
The workspace root confines ISH's filesystem tools. It does not restrict an
arbitrary shell command or other code running in your process. The kernel
backend restricts writes to the workspace and temporary paths and disables
network access by default, but currently permits reads from the host filesystem.
Do not use it to run untrusted code when host files may contain secrets. Use a
container or VM with a minimal mounted filesystem for that boundary.
:::

## 1. Kernel isolation and WASI execution

Evaluate sandbox capability profiles, run commands under OS kernel isolation, or run WASI modules with deterministic fuel budgets.

A capability profile lists `read_roots`, `write_roots`, `network`, `limits`, and `required_isolation`; its roots must be absolute paths. The host capabilities list the `isolation_level` it provides and which restrictions it can enforce (`read_roots`, `write_roots`, `deny_network`, and the time, memory, and output limits). The assessment rejects a profile that asks for a restriction the capabilities cannot enforce. `assess_profile` takes the profile and the capabilities as its two positional arguments.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from pathlib import Path

from ish import Sandbox

workspace = Path("./workspace").resolve()  # profile roots must be absolute paths
workspace.mkdir(parents=True, exist_ok=True)
sandbox = Sandbox(root_dir=str(workspace), kernel_isolation=True)

assessment = sandbox.assess_profile(
    {"read_roots": [str(workspace)], "write_roots": [], "required_isolation": "runtime"},
    {"isolation_level": "runtime", "read_roots": True, "write_roots": True, "deny_network": True},
)
print("Assessment:", assessment.accepted, assessment.isolation_level)

# The sandbox was created with kernel_isolation, so execute runs under the OS backend.
print(sandbox.execute("ls -la"))

# Run a WASI Preview 1 module (WAT text or compiled .wasm bytes).
wasi = sandbox.run_wasi_module(b'(module (func (export "_start")))', fuel_limit=100_000)
print("WASI exit code:", wasi.exit_code)
sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { Sandbox } from "ish-harness";

const workspace = resolve("./workspace"); // profile roots must be absolute paths
mkdirSync(workspace, { recursive: true });
const sandbox = new Sandbox({ root_dir: workspace, kernel_isolation: true });

const assessment = sandbox.assessProfile(
  { read_roots: [workspace], write_roots: [], required_isolation: "runtime" },
  { isolation_level: "runtime", read_roots: true, write_roots: true, deny_network: true },
);
console.log("Assessment:", assessment.accepted, assessment.isolation_level);

// The sandbox was created with kernel_isolation, so execute runs under the OS backend.
console.log(sandbox.execute("ls -la"));

// Run a WASI Preview 1 module (WAT text or compiled .wasm bytes).
const wat = new TextEncoder().encode('(module (func (export "_start")))');
const wasi = sandbox.runWasiModule(wat, { fuel_limit: 100_000 });
console.log("WASI exit code:", wasi.exit_code);
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;

use ish_harness::types::SandboxWasmExecuteRequest;
use ish_harness::{Sandbox, SandboxOptions};
use serde_json::json;

fs::create_dir_all("./workspace")?;
let workspace = fs::canonicalize("./workspace")?.to_string_lossy().into_owned(); // profile roots must be absolute paths
let sandbox = Sandbox::new(SandboxOptions::new().root_dir(&workspace).kernel_isolation(true))?;

let assessment = sandbox.assess_profile(
    json!({ "read_roots": [workspace], "write_roots": [], "required_isolation": "runtime" }),
    json!({ "isolation_level": "runtime", "read_roots": true, "write_roots": true, "deny_network": true }),
)?;
println!("Assessment: {:?} {:?}", assessment.accepted, assessment.isolation_level);

// The sandbox was created with kernel_isolation, so execute runs under the OS backend.
println!("{}", sandbox.execute("ls -la")?);

// Run a WASI Preview 1 module (WAT text or compiled .wasm bytes).
let wasi = sandbox.run_wasi_module_with(
    b"(module (func (export \"_start\")))",
    SandboxWasmExecuteRequest::new().fuel_limit(100_000),
)?;
println!("WASI exit code: {:?}", wasi.exit_code);
sandbox.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"fmt"
	"os"
	"path/filepath"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

if err := os.MkdirAll("./workspace", 0o755); err != nil {
	panic(err)
}
workspace, err := filepath.Abs("./workspace") // profile roots must be absolute paths
if err != nil {
	panic(err)
}
sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new(workspace), KernelIsolation: true}))
defer sandbox.Close()

assessment, err := sandbox.AssessProfile(
	map[string]any{"read_roots": []string{workspace}, "write_roots": []string{}, "required_isolation": "runtime"},
	map[string]any{"isolation_level": "runtime", "read_roots": true, "write_roots": true, "deny_network": true},
)
if err != nil {
	panic(err)
}
fmt.Println("Assessment:", assessment.Accepted, assessment.IsolationLevel)

// The sandbox was created with KernelIsolation, so Execute runs under the OS backend.
listing, err := sandbox.Execute("ls -la")
if err != nil {
	panic(err)
}
fmt.Println(listing)

// Run a WASI Preview 1 module (WAT text or compiled .wasm bytes).
wat := []byte(`(module (func (export "_start")))`)
wasi, err := sandbox.RunWasiModuleWith(wat, types.SandboxWasmExecuteRequest{FuelLimit: new(100_000)})
if err != nil {
	panic(err)
}
fmt.Println("WASI exit code:", wasi.ExitCode)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

Directory.CreateDirectory("./workspace");
var workspace = Path.GetFullPath("./workspace"); // profile roots must be absolute paths
using var sandbox = new Sandbox(rootDir: workspace, kernelIsolation: true);

var assessment = sandbox.AssessProfile(
    new { read_roots = new[] { workspace }, write_roots = Array.Empty<string>(), required_isolation = "runtime" },
    new { isolation_level = "runtime", read_roots = true, write_roots = true, deny_network = true });
Console.WriteLine($"Assessment: {assessment.Accepted} {assessment.IsolationLevel}");

// The sandbox was created with KernelIsolation, so Execute runs under the OS backend.
Console.WriteLine(sandbox.Execute("ls -la"));

// Run a WASI Preview 1 module (WAT text or compiled .wasm bytes).
var wasi = sandbox.RunWasiModule("(module (func (export \"_start\")))"u8.ToArray(), fuelLimit: 100_000);
Console.WriteLine($"WASI exit code: {wasi.ExitCode}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

Path directory = Files.createDirectories(Path.of("./workspace").toAbsolutePath().normalize());
String workspace = directory.toString(); // profile roots must be absolute paths
try (var sandbox = new Sandbox(new SandboxOptions().withRootDir(workspace).withKernelIsolation(true))) {
  var assessment = sandbox.assessProfile(
      Map.of("read_roots", List.of(workspace), "write_roots", List.of(), "required_isolation", "runtime"),
      Map.of("isolation_level", "runtime", "read_roots", true, "write_roots", true, "deny_network", true));
  System.out.println("Assessment: " + assessment.getAccepted() + " " + assessment.getIsolationLevel());

  // The sandbox was created with kernel isolation, so execute runs under the OS backend.
  System.out.println(sandbox.execute("ls -la"));

  // Run a WASI Preview 1 module (WAT text or compiled .wasm bytes).
  byte[] wat = "(module (func (export \"_start\")))".getBytes(StandardCharsets.UTF_8);
  var wasi = sandbox.runWasiModule(wat, new SandboxWasmExecuteRequest().withFuelLimit(100_000L));
  System.out.println("WASI exit code: " + wasi.getExitCode());
}
```

</TabItem>
</Tabs>

A sandbox created with `kernel_isolation` set to true runs both `execute` and the `bash`
tool of an agent using that sandbox under kernel isolation. The sandbox's `network` setting
controls access for those commands. Without kernel isolation, a local sandbox's root does
not confine shell commands to that directory.

## 2. Workspace sandbox (`Sandbox`)

Use `Sandbox` to keep file reads, writes, edits, globs, and searches pinned inside a workspace directory. In every SDK, an agent built with the sandbox as its `sandbox` member gets the shared Rust file tools bound to that sandbox, and Rust runs each tool's operation against it. There is no tool list to fetch or pass: the object is the member.

Every call also has an async form: Python `write_file_async`, TypeScript `writeFileAsync`, Rust `write_file_async`, Go `WriteFileAsync` (awaited with `Wait()`), C# `WriteFileAsync`, and Java `writeFileAsync`. How each SDK spells and awaits the async form is part of the [host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences).

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

sandbox = Sandbox(root_dir="./workspace")
sandbox.write_file("notes/todo.txt", "Add tests for sandbox.\n")
sandbox.edit_file("notes/todo.txt", "Add tests", replacement="Write integration tests")
print(sandbox.read_file("notes/todo.txt", offset=1, limit=50))

# The agent gets the sandbox's file tools; Rust runs each tool's operation.
agent = Agent(
    name="coder",
    model="openai:gpt-4o-mini",
    instructions="Use the workspace tools to inspect the requested files.",
    sandbox=sandbox,
    max_turns=4,
)
print(agent.run("Read notes/todo.txt and summarize it.").content)
sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

const sandbox = new Sandbox({ root_dir: "./workspace" });
sandbox.writeFile("notes/todo.txt", "Add tests for sandbox.\n");
sandbox.editFile("notes/todo.txt", "Add tests", { replacement: "Write integration tests" });
console.log(sandbox.readFile("notes/todo.txt", { offset: 1, limit: 50 }));

// The agent gets the sandbox's file tools; Rust runs each tool's operation.
const agent = new Agent({
  name: "coder",
  model: "openai:gpt-4o-mini",
  instructions: "Use the workspace tools to inspect the requested files.",
  sandbox,
  max_turns: 4,
});
console.log(agent.run("Read notes/todo.txt and summarize it.").content);
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::types::{SandboxEditFileRequest, SandboxReadFileRequest};
use ish_harness::{Agent, Sandbox, SandboxOptions};

let sandbox = Sandbox::new(SandboxOptions::new().root_dir("./workspace"))?;
sandbox.write_file("notes/todo.txt", "Add tests for sandbox.\n")?;
sandbox.edit_file_with("notes/todo.txt", "Add tests", SandboxEditFileRequest::new().replacement("Write integration tests"))?;
println!("{}", sandbox.read_file_with("notes/todo.txt", SandboxReadFileRequest::new().offset(1).limit(50))?);

// The agent gets the sandbox's file tools; Rust runs each tool's operation.
let agent = Agent::new()
    .name("coder")
    .model("openai:gpt-4o-mini")
    .instructions("Use the workspace tools to inspect the requested files.")
    .sandbox(&sandbox)
    .max_turns(4);
println!("{}", agent.run("Read notes/todo.txt and summarize it.")?.content);
sandbox.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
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

sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new("./workspace")}))
defer sandbox.Close()

if _, err := sandbox.WriteFile("notes/todo.txt", "Add tests for sandbox.\n"); err != nil {
	panic(err)
}
if _, err := sandbox.EditFileWith("notes/todo.txt", "Add tests", types.SandboxEditFileRequest{Replacement: "Write integration tests"}); err != nil {
	panic(err)
}
text, err := sandbox.ReadFileWith("notes/todo.txt", types.SandboxReadFileRequest{Offset: new(1), Limit: new(50)})
if err != nil {
	panic(err)
}
fmt.Println(text)

// The agent gets the sandbox's file tools; Rust runs each tool's operation.
agent := ish.Agent{
	Name:         new("coder"),
	Model:        "openai:gpt-4o-mini",
	Instructions: new("Use the workspace tools to inspect the requested files."),
	Sandbox:      sandbox,
	MaxTurns:     new(4),
}
result, err := agent.Run("Read notes/todo.txt and summarize it.")
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = new Sandbox(rootDir: "./workspace");
sandbox.WriteFile("notes/todo.txt", "Add tests for sandbox.\n");
sandbox.EditFile("notes/todo.txt", "Add tests", replacement: "Write integration tests");
Console.WriteLine(sandbox.ReadFile("notes/todo.txt", offset: 1, limit: 50));

// The agent gets the sandbox's file tools; Rust runs each tool's operation.
var agent = new Agent
{
    Name = "coder",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use the workspace tools to inspect the requested files.",
    Sandbox = sandbox,
    MaxTurns = 4,
};
Console.WriteLine(agent.Run("Read notes/todo.txt and summarize it.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

try (var sandbox = new Sandbox(new SandboxOptions().withRootDir("./workspace"))) {
  sandbox.writeFile("notes/todo.txt", "Add tests for sandbox.\n");
  sandbox.editFile("notes/todo.txt", "Add tests", new SandboxEditFileRequest().withReplacement("Write integration tests"));
  System.out.println(sandbox.readFile("notes/todo.txt", new SandboxReadFileRequest().withOffset(1L).withLimit(50L)));

  // The agent gets the sandbox's file tools; Rust runs each tool's operation.
  var agent = new Agent()
      .withName("coder")
      .withModel("openai:gpt-4o-mini")
      .withInstructions("Use the workspace tools to inspect the requested files.")
      .withSandbox(sandbox)
      .withMaxTurns(4);
  System.out.println(agent.run("Read notes/todo.txt and summarize it.").getContent());
}
```

</TabItem>
</Tabs>

An agent with the sandbox gets the tools `bash`, `read`, `edit` and `write`, and its `tool_toggles` member adds `grep`, `glob`, `ls`, `delete` and `eval_code`; the methods above are the direct calls. On a sandbox created with `read_only`, the agent gets `read`, `grep` and `glob` only, and a direct call that writes or runs a command fails with `permission_denied`. `Sandbox.close` also deletes the sandbox's [stored full outputs](../context/tool-output-management).

## 3. Declarative Permission Rules (`Permissions`)

Guard sensitive paths with glob-based allow/deny rules. In every SDK, `Permissions` is built from its `rules` (a list of permission rules, written as literals), `default_mode` and the workspace folder `root_dir`, which paths are compared relative to. `check(path)` returns the decision and the rule that made it for an operation on a path (`operation` is a named option and defaults to `read`); `check_file_tool(tool_name, path)` returns the decision for a tool name and a path (see [operations of the built-in tools](../api-reference/permissions#operations-of-the-built-in-tools)).

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Permissions

permissions = Permissions(
    rules=[
        {"paths": ["secrets/**", "*.env"], "operations": ["read", "write"], "mode": "deny"},
        {"paths": ["src/**"], "operations": ["read"], "mode": "allow"},
    ],
    default_mode="allow",
)

decision = permissions.check("secrets/prod.env", operation="read")
print("Read secrets/prod.env allowed:", decision.allowed)
print("Reason:", decision.reason)
print("Tool check:", permissions.check_file_tool("read", "secrets/prod.env"))
permissions.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Permissions } from "ish-harness";

const permissions = new Permissions({
  rules: [
    { paths: ["secrets/**", "*.env"], operations: ["read", "write"], mode: "deny" },
    { paths: ["src/**"], operations: ["read"], mode: "allow" },
  ],
  default_mode: "allow",
});

const decision = permissions.check("secrets/prod.env", { operation: "read" });
console.log("Read secrets/prod.env allowed:", decision.allowed);
console.log("Reason:", decision.reason);
console.log("Tool check:", permissions.checkFileTool("read", "secrets/prod.env"));
permissions.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::types::{PermissionRule, PermissionsCheckRequest};
use ish_harness::{Permissions, PermissionsOptions};

let permissions = Permissions::new(
    PermissionsOptions::new()
        .rules([
            PermissionRule::new().paths(["secrets/**", "*.env"]).operations(["read", "write"]).mode("deny"),
            PermissionRule::new().paths(["src/**"]).operations(["read"]).mode("allow"),
        ])
        .default_mode("allow"),
)?;

let decision = permissions.check_with("secrets/prod.env", PermissionsCheckRequest::new().operation("read"))?;
println!("Read secrets/prod.env allowed: {:?}", decision.allowed);
println!("Reason: {:?}", decision.reason);
println!("Tool check: {:?}", permissions.check_file_tool("read", "secrets/prod.env")?);
permissions.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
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

permissions := must(ish.NewPermissions(ish.PermissionsOptions{
	Rules: []types.PermissionRule{
		{Paths: new([]string{"secrets/**", "*.env"}), Operations: new([]string{"read", "write"}), Mode: new("deny")},
		{Paths: new([]string{"src/**"}), Operations: new([]string{"read"}), Mode: new("allow")},
	},
	DefaultMode: new("allow"),
}))
defer permissions.Close()

decision, err := permissions.CheckWith("secrets/prod.env", types.PermissionsCheckRequest{Operation: new("read")})
if err != nil {
	panic(err)
}
fmt.Println("Read secrets/prod.env allowed:", decision.Allowed)
fmt.Println("Reason:", decision.Reason)
tool, err := permissions.CheckFileTool("read", "secrets/prod.env")
if err != nil {
	panic(err)
}
fmt.Println("Tool check:", tool)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var permissions = new Permissions(
    rules:
    [
        new() { Paths = ["secrets/**", "*.env"], Operations = ["read", "write"], Mode = "deny" },
        new() { Paths = ["src/**"], Operations = ["read"], Mode = "allow" },
    ],
    defaultMode: "allow");

var decision = permissions.Check("secrets/prod.env", operation: "read");
Console.WriteLine($"Read secrets/prod.env allowed: {decision.Allowed}");
Console.WriteLine($"Reason: {decision.Reason}");
Console.WriteLine($"Tool check: {permissions.CheckFileTool("read", "secrets/prod.env")}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;

try (var permissions = new Permissions(new PermissionsOptions()
    .withRules(List.of(
        new PermissionRule().withPaths(List.of("secrets/**", "*.env")).withOperations(List.of("read", "write")).withMode("deny"),
        new PermissionRule().withPaths(List.of("src/**")).withOperations(List.of("read")).withMode("allow")))
    .withDefaultMode("allow"))) {
  var decision = permissions.check("secrets/prod.env", new PermissionsCheckRequest().withOperation("read"));
  System.out.println("Read secrets/prod.env allowed: " + decision.getAllowed());
  System.out.println("Reason: " + decision.getReason());
  System.out.println("Tool check: " + permissions.checkFileTool("read", "secrets/prod.env"));
}
```

</TabItem>
</Tabs>

## Shared deterministic expression evaluation

`CodeEvaluator.eval` is backed by Rust's `sandbox.eval_expression` operation and is the same static call in every SDK (`CodeEvaluator.eval("2 + 2")`; `CodeEvaluator.Eval` in Go and C#). An agent with a `sandbox` member also gets it as the `eval_code` tool when its `tool_toggles` turn that on. It evaluates a restricted deterministic expression subset for math, JSON, and collection transformations. It is separate from the filesystem and process sandbox and does not execute arbitrary Python.


## Local containers and application sandboxes

A container sandbox runs file tools and commands in a container on the machine running the SDK. It uses the
installed Docker or Podman engine. ish provides no cloud service. An application can instead supply a
`SandboxBackend` with its own file and command operations. Model calls and credentials remain in the
application process. A failed container start returns `sandbox_unavailable`; ish does not fall back to
the host filesystem. A sandbox that was lost with its files is `sandbox_gone`. A function of your backend that
reports `stream_cancelled` keeps that code: a call of the `Sandbox` fails with it, and a run whose tool call
gets it ends with it.

Set the required `image` in `ContainerOptions` and pass it as the sandbox's `container` option.
The image needs a POSIX shell and common utilities such as `cat`, `find` and `mkdir`. Network access
is off by default. Set `container.network` to true to enable it. The optional `mount_workspace` mounts
session workspace folders at their original paths; otherwise `cwd` refers to a path inside the container.
Avoid placing credentials in a mounted folder or passing them to a command.

The sandbox's top-level `network` option applies to local kernel isolation. Leave it out
for a container or application backend. An explicit `network=false` is refused with
`invalid_argument` when the backend may reach a network, including on `execute`.
To disable a container's network, leave `container.network` unset or set it to false.
Go and Rust request types represent the optional `network` member with a pointer or
`Option<bool>` respectively; preserve the distinction between omitted and false.

In a container or application sandbox, `edit` refuses a file that changed since it was read. The last check
and the write are two steps, so what another program writes between them, such as a background job or your
editor in a mounted workspace, is overwritten. A POSIX shell has no way to close this gap.

For a session using a container or application backend, inspect `info().sandbox` for the effective
mode, delegated limits and writable host roots. Workspace folders cannot be changed after a container
starts. A fork cannot copy an application or container sandbox. A stored session must be loaded with
a compatible sandbox location.

The local OS sandbox and container options limit accidental or simple changes. They have not been
tested against deliberate breakout attempts. Do not rely on them alone to run untrusted code.
Containers were tested with Docker and rootless Podman on Linux. Rootful Docker, SELinux hosts,
and Windows and macOS hosts were not covered.
