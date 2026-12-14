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

`PermissionsManager` separately controls which paths and operations are allowed.

The per-language `LocalSandbox`, `KernelSandbox`, and `Sandbox` classes are wrappers over shared Rust filesystem and process operations. They expose familiar constructors and result types; they do not implement separate sandbox engines.

```mermaid
flowchart LR
    Agent -->|"Tool Call"| Guard["PermissionsManager"]
    Guard -->|"Allow"| FS["LocalSandbox / Sandbox"]
    Agent -->|"Shell Command"| Kernel["Kernel isolation"]
    Agent -->|"Untrusted Module"| Wasm["WASI runtime"]
```

## Isolation options

- **`LocalSandbox` / `Sandbox`**: Canonicalizes paths against the root directory to block `..` traversal. It exposes read, write, edit, delete, list, glob, grep, and bounded process helpers. The process-sandbox mode defaults to 15 CPU seconds and 512 MiB unless overridden.
- **Kernel isolation**: Runs commands inside macOS Seatbelt (`sandbox-exec`) or Linux Bubblewrap (`bwrap`) when available on the host. It **fails closed** (refuses execution) if no kernel isolation backend is detected. Python uses `KernelSandbox`, TypeScript `executeProcess` with `kernelIsolation: true`, Rust `LocalSandbox::execute_kernel_process`, and Go, C#, and Java the sandbox's process call with the `KernelIsolation` / `kernelIsolation` request field set.
- **WASI execution**: Runs WASI Preview 1 modules (WAT text or compiled `.wasm` bytes) inside Wasmtime with capability profiles (`assess_sandbox_profile` / `assessProfile`) and deterministic `fuel_limit` instruction budgets. If the caller omits a profile, Rust defaults `required_isolation` to `runtime`; SDKs do not inject this policy themselves.
- **`PermissionsManager`**: Enforces glob-based `allow` / `deny` rules across filesystem operations (`read`, `write`, `delete`, `list`) and file tools before execution.

## Process environment and network access

Shell commands start with a reduced environment. ISH does not directly inherit arbitrary parent-process variables; it preserves ordinary process lookup, locale, and temporary-directory settings. MCP stdio children receive that same reduced environment plus variables explicitly configured for the MCP server.

A shell command that needs a non-secret variable can set it in the command (for example, `MODE=check tool`) or use an application-owned tool. The SDK does not expose a separate secure environment-injection parameter for shell commands.

This reduces direct environment exposure, but it is not a complete secret boundary: a host shell can inspect other host resources. Do not run untrusted model-generated commands on a credentialed host; use a container or VM with minimal mounts for that case.

Kernel-isolated commands have network access disabled by default. Pass `network: true` (TypeScript), `network=True` (Python), `Network: new(true)` (Go), `Network = true` (C#), or `.network(true)` (Java) only when the task needs outbound access. This is a process-level toggle: opting in permits general outbound access. It does not apply a domain allowlist, and `checkDomain` / `check_network_domain` does not filter the command's traffic.

For page retrieval, the Rust `web.fetch_page` operation is a separate managed HTTP path:

- It resolves and pins each destination and rejects non-public addresses and reserved-use ranges by default.
- It disables automatic redirects and validates each redirect before following it.
- It bypasses environment-configured proxies, so the validated address is the address the client connects to.
- It accepts any valid destination port; it does not enforce an application domain or port allowlist.
- Direct operation callers can explicitly set `allow_private_hosts`; the agent-facing tool does not expose that option.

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

A capability profile lists `read_roots`, `write_roots`, `network`, `limits`, and `required_isolation`; its roots must be absolute paths. The host capabilities list the `isolation_level` it provides and which restrictions it can enforce (`read_roots`, `write_roots`, `deny_network`, and the time, memory, and output limits). The assessment rejects a profile that asks for a restriction the capabilities cannot enforce.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
import base64
from pathlib import Path
from ish import KernelSandbox, assess_sandbox_profile, run_wasi_module

async def main() -> None:
    workspace = Path("./workspace").resolve()  # profile roots must be absolute paths
    assessment = assess_sandbox_profile(
        profile={"read_roots": [str(workspace)], "write_roots": [], "required_isolation": "runtime"},
        capabilities={"isolation_level": "runtime", "read_roots": True, "write_roots": True, "deny_network": True},
    )
    print("Assessment:", assessment["accepted"], assessment["isolation_level"])

    sandbox = KernelSandbox(root_dir=workspace, network=False)
    output = await sandbox.execute("ls -la", timeout=5.0)
    print(output)

    # Run a WASI Preview 1 module (WAT text or compiled .wasm bytes). Without a
    # profile, Rust requires runtime isolation by default.
    wat_module = b'(module (func (export "_start")))'
    wasi = run_wasi_module(module_b64=base64.b64encode(wat_module).decode(), fuel_limit=100_000)
    print("WASI exit code:", wasi["exit_code"])

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { resolve } from "node:path";
import { IshClient, Sandbox } from "ish-harness";

const client = new IshClient();
const workspace = resolve("./workspace"); // profile roots must be absolute paths
const sandbox = new Sandbox(client, { rootDir: workspace });

try {
  const assessment = sandbox.assessProfile({
    profile: { read_roots: [workspace], write_roots: [], required_isolation: "runtime" },
    capabilities: { isolation_level: "runtime", read_roots: true, write_roots: true, deny_network: true },
  });
  console.log("Assessment:", assessment.accepted, assessment.isolation_level);

  const proc = sandbox.executeProcess({
    command: "ls -la",
    timeoutMs: 5000,
    kernelIsolation: true,
    network: false,
  });
  console.log(proc.stdout);

  const wat = Buffer.from('(module (func (export "_start")))');
  const wasi = sandbox.runWasiModule({ moduleB64: wat.toString("base64"), fuelLimit: 100_000 });
  console.log("WASI exit code:", wasi.exit_code);
} finally {
  sandbox.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::time::Duration;

use ish_harness::sandbox::{
    assess_sandbox_profile, LocalSandbox, ProcessLimits, SandboxCapabilities,
    SandboxIsolationLevel, SandboxProfile,
};
use ish_harness::sandbox_wasm::{execute_wasm, WasmExecutionRequest};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Profile roots must be absolute paths.
    let workspace = std::fs::canonicalize("./workspace")?.to_string_lossy().into_owned();
    let plan = assess_sandbox_profile(
        SandboxProfile {
            read_roots: vec![workspace.clone()],
            required_isolation: SandboxIsolationLevel::Runtime,
            ..Default::default()
        },
        &SandboxCapabilities {
            isolation_level: SandboxIsolationLevel::Runtime,
            read_roots: true,
            write_roots: true,
            deny_network: true,
            ..Default::default()
        },
    )?;
    println!("Assessment: {} {:?}", plan.accepted, plan.isolation_level);

    // Fails closed when no kernel isolation backend is available; `false` keeps the network off.
    let sandbox = LocalSandbox::new(&workspace);
    let output = sandbox.execute_kernel_process(
        "ls -la",
        Duration::from_secs(5),
        ProcessLimits::default(),
        false,
    )?;
    println!("{}", output.stdout);

    let wasi = execute_wasm(WasmExecutionRequest {
        profile: SandboxProfile {
            required_isolation: SandboxIsolationLevel::Runtime,
            ..Default::default()
        },
        module: br#"(module (func (export "_start")))"#.to_vec(), // WAT text or .wasm bytes
        args: Vec::new(),
        env: Default::default(),
        stdin: Vec::new(),
        fuel_limit: Some(100_000),
    })?;
    println!("WASI exit code: {:?}", wasi.exit_code);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"encoding/base64"
	"fmt"
	"path/filepath"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.NewClient("")
	if err != nil { panic(err) }
	defer client.Close()

	workspace, err := filepath.Abs("./workspace") // profile roots must be absolute paths
	if err != nil { panic(err) }
	sandbox, err := ish.NewSandbox(client, ish.SandboxCreateRequest{RootDir: new(workspace)})
	if err != nil { panic(err) }
	defer sandbox.Close()

	assessment, err := sandbox.AssessProfile(ish.SandboxAssessRequest{
		Profile:      map[string]any{"read_roots": []string{workspace}, "write_roots": []string{}, "required_isolation": "runtime"},
		Capabilities: map[string]any{"isolation_level": "runtime", "read_roots": true, "write_roots": true, "deny_network": true},
	})
	if err != nil { panic(err) }
	fmt.Println("Assessment:", assessment.Accepted, assessment.IsolationLevel)

	execRes, err := sandbox.ExecuteProcess(ish.SandboxProcessExecuteRequest{
		Command:         "ls -la",
		TimeoutMs:       new(int64(5_000)),
		KernelIsolation: new(true),
		Network:         new(false), // the default; network access is opt-in
	})
	if err != nil { panic(err) }
	fmt.Println(execRes.Stdout)

	req := ish.SandboxWasmExecuteRequest{
		ModuleB64: base64.StdEncoding.EncodeToString([]byte(`(module (func (export "_start")))`)), // WAT text or compiled .wasm bytes
		FuelLimit: new(int64(100_000)),
	}
	wasi, err := sandbox.RunWasiModule(req)
	if err != nil { panic(err) }
	if wasi.ExitCode != nil { fmt.Println("WASI exit code:", *wasi.ExitCode) }
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
var workspace = Path.GetFullPath("./workspace"); // profile roots must be absolute paths
using var sandbox = new Sandbox(ish, new SandboxCreateRequest { RootDir = workspace });

var assessment = sandbox.AssessProfile(new SandboxAssessRequest
{
    Profile = new Dictionary<string, object?>
    {
        ["read_roots"] = new[] { workspace },
        ["write_roots"] = Array.Empty<string>(),
        ["required_isolation"] = "runtime",
    },
    Capabilities = new Dictionary<string, object?>
    {
        ["isolation_level"] = "runtime",
        ["read_roots"] = true,
        ["write_roots"] = true,
        ["deny_network"] = true,
    },
});
Console.WriteLine($"Assessment: {assessment.Accepted} {assessment.IsolationLevel}");

var exec = sandbox.ExecuteProcess(new SandboxProcessExecuteRequest
{
    Command = "ls -la",
    TimeoutMs = 5_000,
    KernelIsolation = true,
    Network = false, // the default; network access is opt-in
});
Console.WriteLine(exec.Stdout);

var wasi = sandbox.RunWasiModule(new SandboxWasmExecuteRequest
{
    ModuleB64 = Convert.ToBase64String("(module (func (export \"_start\")))"u8), // WAT text or compiled .wasm bytes, base64-encoded
    FuelLimit = 100_000,
});
Console.WriteLine($"WASI exit code: {wasi.ExitCode}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxAssessRequest;
import io.github.ishharness.SandboxCreateRequest;
import io.github.ishharness.SandboxProcessExecuteRequest;
import io.github.ishharness.SandboxWasmExecuteRequest;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Base64;
import java.util.List;
import java.util.Map;

public class KernelAndWasiExample {
  public static void main(String[] args) {
    // Profile roots must be absolute paths.
    String workspace = Path.of("./workspace").toAbsolutePath().normalize().toString();
    try (var ish = new IshClient();
        var sandbox =
            new Sandbox(ish, SandboxCreateRequest.builder().rootDir(workspace).build())) {
      var assessment =
          sandbox.assessProfile(
              SandboxAssessRequest.builder()
                  .profile(
                      Map.of(
                          "read_roots", List.of(workspace),
                          "write_roots", List.of(),
                          "required_isolation", "runtime"))
                  .capabilities(
                      Map.of(
                          "isolation_level", "runtime",
                          "read_roots", true,
                          "write_roots", true,
                          "deny_network", true))
                  .build());
      System.out.println("Assessment: " + assessment.accepted() + " " + assessment.isolationLevel());

      var exec =
          sandbox.executeProcess(
              SandboxProcessExecuteRequest.builder()
                  .command("ls -la")
                  .timeoutMs(5_000L)
                  .kernelIsolation(true)
                  .network(false) // the default; network access is opt-in
                  .build());
      System.out.println(exec.stdout());

      byte[] wat = "(module (func (export \"_start\")))".getBytes(StandardCharsets.UTF_8);
      var wasi =
          sandbox.runWasiModule(
              SandboxWasmExecuteRequest.builder()
                  .moduleB64(Base64.getEncoder().encodeToString(wat))
                  .fuelLimit(100_000L)
                  .build());
      System.out.println("WASI exit code: " + wasi.exitCode());
    }
  }
}
```

</TabItem>
</Tabs>

An isolated process call does not automatically add an isolated shell tool to an agent. If a skill needs to run a bundled script, the application must expose a tool that runs the command with kernel isolation, and keep the skill files inside the sandbox root. `Sandbox.agentTools()` exposes the standard workspace tool catalog; its `execute` command is workspace-rooted but does not provide an OS isolation boundary.

## 2. Local Workspace Sandbox (`LocalSandbox` / `Sandbox`)

Use `LocalSandbox` (Python/Rust) or `Sandbox` (TypeScript/Go/C#/Java) to keep file reads, writes, edits, globs, and searches pinned inside a workspace directory. Each SDK can also expose the shared filesystem tool catalog to agents:

- **Python**: `filesystem_tools(...)` returns the tool list.
- **TypeScript**: `sandbox.agentTools()` returns tool definitions for `tools`.
- **Go, C#, and Java**: the sandbox's agent-tools call returns descriptors bound to that sandbox's handle. Rust runs each tool's operation. Go converts them to `[]ish.AgentRunRequestToolsItem` with a JSON round trip, C# wraps them with `Tool.FromDescriptors`, and Java adds them with `request.addTools(IshClient.Tool.fromDescriptors(...))`.
- **Rust**: `AgentBuilder::sandbox` mounts native tool backends; `AgentBuilder::sandbox_with_eval` also mounts the restricted deterministic expression evaluator.

All of them use the same Rust-defined descriptors and sandbox operations.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, AgentRequest, LocalSandbox, filesystem_tools

async def main() -> None:
    sandbox = LocalSandbox(root_dir="./workspace")
    await sandbox.write_file("notes/todo.txt", "Add tests for sandbox.\n")
    content = await sandbox.read_file("notes/todo.txt", offset=1, limit=50)
    print(content)

    agent = Agent(
        request=AgentRequest(
            agent_name="coder",
            model="gpt-4o-mini",
            tools=filesystem_tools(root_dir="./workspace").tools,
        ),
    )
    result = await agent.run_async("Read notes/todo.txt and summarize it.")
    print(result.content)

asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, Sandbox } from "ish-harness";

const client = new IshClient();
const sandbox = new Sandbox(client, { rootDir: "./workspace" });
const agent = new Agent(client, {
  agent_name: "coder",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  tools: sandbox.agentTools(),
  max_turns: 4,
});

try {
  sandbox.writeFile({ path: "notes/todo.txt", content: "Add tests for sandbox.\n" });
  console.log(sandbox.readFile({ path: "notes/todo.txt", offset: 1, limit: 50 }));

  const result = await agent.runAsync("Read notes/todo.txt and summarize it.");
  console.log(result.content);
} finally {
  sandbox.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::{env, sync::Arc};

use ish_harness::sandbox::LocalSandbox;
use ish_harness::{Agent, OpenAIModel};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let sandbox = LocalSandbox::new("./workspace");
    sandbox.write_file("notes/todo.txt", "Add tests for sandbox.\n")?;
    sandbox.edit_file("notes/todo.txt", "Add tests", "Write integration tests")?;
    println!("{}", sandbox.read_file("notes/todo.txt", 1, 50)?);

    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.0,
    );
    let agent = Agent::builder(Arc::new(model))
        .name("coder")
        .instructions("Use the workspace tools to inspect the requested files.")
        .sandbox(&sandbox) // mounts the workspace tool catalog
        .build()?;
    let result = agent.run("Read notes/todo.txt and summarize it.").await?;
    println!("{}", result.content);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.NewClient("")
	if err != nil { panic(err) }
	defer client.Close()

	sandbox, err := ish.NewSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
	if err != nil { panic(err) }
	defer sandbox.Close()

	_, _ = sandbox.WriteFile(ish.SandboxWriteFileRequest{Path: "notes/todo.txt", Content: new("Add tests for sandbox.\n")})
	text, _ := sandbox.ReadFile(ish.SandboxReadFileRequest{Path: "notes/todo.txt", Offset: new(int64(1)), Limit: new(int64(50))})
	fmt.Println(text)

	// The descriptors are bound to this sandbox; Rust runs each tool's operation.
	descriptors, err := sandbox.AgentTools(ish.SandboxToolsRequest{})
	if err != nil { panic(err) }
	tools, err := ish.ToolFromDescriptors(descriptors)
	if err != nil { panic(err) }

	res, err := client.Run(context.Background(), ish.AgentRequest{
		Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		UserPrompt: new("Read notes/todo.txt and summarize it."),
		Tools:      tools,
		MaxTurns:   new(int64(4)),
	})
	if err != nil { panic(err) }
	fmt.Println(res.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var sandbox = new Sandbox(ish, new SandboxCreateRequest { RootDir = "./workspace" });

sandbox.WriteFile(new SandboxWriteFileRequest { Path = "notes/todo.txt", Content = "Add tests for sandbox.\n" });
Console.WriteLine(sandbox.ReadFile(new SandboxReadFileRequest { Path = "notes/todo.txt", Offset = 1, Limit = 50 }));

var result = ish.Run(new AgentRequest
{
    Model = new ModelProviders(ish).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    UserPrompt = "Read notes/todo.txt and summarize it.",
    // The descriptors are bound to this sandbox; Rust runs each tool's operation.
    Tools = Tool.FromDescriptors(sandbox.AgentTools()),
    MaxTurns = 4,
});
Console.WriteLine(result.GetProperty("content").GetString());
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

public class WorkspaceSandboxExample {
  public static void main(String[] args) {
    var mapper = new ObjectMapper();
    try (var ish = new IshClient();
         var sandbox =
            new Sandbox(ish, SandboxCreateRequest.builder().rootDir("./workspace").build())) {
      var request = new IshClient.AgentRequest( "gpt-4o-mini", "Use workspace tools.", "Read notes/todo.txt and summarize it.") .maxTurns(4);
      sandbox.writeFile(
          SandboxWriteFileRequest.builder()
              .path("notes/todo.txt")
              .content("Add tests for sandbox.\n")
              .build());
      System.out.println(
          sandbox.readFile(
              SandboxReadFileRequest.builder().path("notes/todo.txt").offset(1L).limit(50L).build()));

      // The descriptors are bound to this sandbox; Rust runs each tool's operation.
      request.addTools(IshClient.Tool.fromDescriptors(mapper.valueToTree(sandbox.agentTools())));
      JsonNode result = ish.run(request);
      System.out.println(result.path("content").asText());
    }
  }
}
```

</TabItem>
</Tabs>

## Filesystem tools (`SandboxToolSet`)

`filesystem_tools` / `filesystemTools` returns a `SandboxToolSet`: Rust's eight filesystem tools bound to a sandbox. Pass a root directory and the set opens a `LocalSandbox` and owns it; closing the set closes that sandbox. A sandbox you pass in stays yours to close.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, AgentRequest, filesystem_tools

with filesystem_tools(root_dir="./workspace") as fs:
    agent = Agent(request=AgentRequest(agent_name="files", model="gpt-4o-mini", tools=fs.tools))
    print([tool.name for tool in fs.tools])
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, filesystemTools } from "ish-harness";

const ish = new IshClient();
const fs = filesystemTools(null, { rootDir: "./workspace" });
try {
  const agent = new Agent(ish, { agent_name: "files", model: "gpt-4o-mini", tools: [...fs.tools] });
  console.log(fs.tools.map((tool) => tool.name));
} finally {
  fs.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

Rust uses the `LocalSandbox` agent tools directly; the tool set wrapper is an SDK type.

  </TabItem>
  <TabItem value="go" label="Go">

```go
root := "./workspace"
fs, err := ish.FilesystemTools(nil, &root)
if err != nil {
	log.Fatal(err)
}
defer fs.Close()
tools, err := ish.ToolFromDescriptors(fs.Tools())
if err != nil {
	log.Fatal(err)
}
agent := ish.NewAgent(client, ish.AgentRequest{
	Model: ish.ModelConfigFromName("gpt-4o-mini"),
	Tools: tools,
})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using var fs = Functions.FilesystemTools(rootDir: "./workspace");
var agent = new Agent(ish, new AgentRequest
{
    Model = ModelConfig.FromName("gpt-4o-mini"),
    Tools = Tool.FromDescriptors(fs.Tools),
});
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
var mapper = new ObjectMapper();
try (var fs = Functions.filesystemTools(null, "./workspace")) {
  var request = new IshClient.AgentRequest("List the files.")
      .model("gpt-4o-mini")
      .addTools(IshClient.Tool.fromDescriptors(mapper.valueToTree(fs.tools())));
}
```

  </TabItem>
</Tabs>

## 3. Declarative Permission Rules (`PermissionsManager`)

Guard sensitive paths with glob-based allow/deny rules. Python and Rust use `PermissionRule`, TypeScript uses plain rule objects, and Go, C#, and Java use `PermissionRule` inside a `PermissionsCreateRequest`:

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import PermissionRule, PermissionsManager

permissions = PermissionsManager(
    rules=[
        PermissionRule(paths=["secrets/**", "*.env"], operations=["read", "write"], mode="deny"),
        PermissionRule(paths=["src/**"], operations=["read"], mode="allow"),
    ],
    default_mode="allow",
)

print("Read secrets/prod.env allowed:", permissions.check(operation="read", path="secrets/prod.env"))
print("Tool check:", permissions.explain_file_tool("read_file", "secrets/prod.env"))
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, PermissionsManager } from "ish-harness";

const client = new IshClient();
const permissions = new PermissionsManager(client, {
  rules: [
    { paths: ["secrets/**", "*.env"], operations: ["read", "write"], mode: "deny" },
    { paths: ["src/**"], operations: ["read"], mode: "allow" },
  ],
  defaultMode: "allow",
});

try {
  console.log("Allowed:", permissions.check({ operation: "read", path: "secrets/prod.env" }));
  console.log("Explain:", permissions.explain({ operation: "read", path: "secrets/prod.env" }));
} finally {
  permissions.close();
  client.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{PermissionRule, PermissionsManager};

fn main() {
    let permissions = PermissionsManager::new(
        vec![
            PermissionRule {
                paths: vec!["secrets/**".into(), "*.env".into()],
                operations: vec!["read".into(), "write".into()],
                mode: "deny".into(),
            },
            PermissionRule {
                paths: vec!["src/**".into()],
                operations: vec!["read".into()],
                mode: "allow".into(),
            },
        ],
        "allow",
    );

    println!("Allowed: {}", permissions.check("read", "secrets/prod.env"));
    println!("Decision: {:?}", permissions.explain("read", "secrets/prod.env"));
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

func main() {
	client, err := ish.NewClient("")
	if err != nil { panic(err) }
	defer client.Close()

	permissions, err := ish.NewPermissionsManager(client, ish.PermissionsCreateRequest{
		Rules: []ish.PermissionRule{
			{Paths: []string{"secrets/**", "*.env"}, Operations: []string{"read", "write"}, Mode: new("deny")},
			{Paths: []string{"src/**"}, Operations: []string{"read"}, Mode: new("allow")},
		},
		DefaultMode: new("allow"),
	})
	if err != nil { panic(err) }
	defer permissions.Close()

	allowed, err := permissions.Check(ish.PermissionsCheckRequest{Operation: new("read"), Path: new("secrets/prod.env")})
	if err != nil { panic(err) }
	fmt.Println("Allowed:", allowed)

	decision, err := permissions.Explain(ish.PermissionsCheckRequest{Operation: new("read"), Path: new("secrets/prod.env")})
	if err != nil { panic(err) }
	fmt.Println("Reason:", decision.Reason)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var permissions = new PermissionsManager(ish, new PermissionsCreateRequest
{
    Rules =
    [
        new PermissionRule { Paths = ["secrets/**", "*.env"], Operations = ["read", "write"], Mode = "deny" },
        new PermissionRule { Paths = ["src/**"], Operations = ["read"], Mode = "allow" },
    ],
    DefaultMode = "allow",
});

var request = new PermissionsCheckRequest { Operation = "read", Path = "secrets/prod.env" };
Console.WriteLine("Allowed: " + permissions.Check(request));
Console.WriteLine("Reason: " + permissions.Explain(request).Reason);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.PermissionsCheckRequest;
import io.github.ishharness.PermissionsCreateRequest;
import io.github.ishharness.PermissionRule;
import io.github.ishharness.PermissionsManager;
import java.util.List;

public class PermissionsExample {
  public static void main(String[] args) {
    try (var ish = new IshClient();
        var permissions =
            new PermissionsManager(
                ish,
                PermissionsCreateRequest.builder()
                    .rules(
                        List.of(
                            PermissionRule.builder()
                                .paths(List.of("secrets/**", "*.env"))
                                .operations(List.of("read", "write"))
                                .mode("deny")
                                .build(),
                            PermissionRule.builder()
                                .paths(List.of("src/**"))
                                .operations(List.of("read"))
                                .mode("allow")
                                .build()))
                    .defaultMode("allow")
                    .build())) {
      var request =
          PermissionsCheckRequest.builder().operation("read").path("secrets/prod.env").build();
      System.out.println("Allowed: " + permissions.check(request));
      System.out.println("Reason: " + permissions.explain(request).reason());
    }
  }
}
```

</TabItem>
</Tabs>

## Shared deterministic expression evaluation

`eval_code` is backed by Rust's `sandbox.eval_expression` operation and is exposed across SDKs. It evaluates a restricted deterministic expression subset for math, JSON, and collection transformations. It is separate from the filesystem and process sandbox and does not execute arbitrary Python.

