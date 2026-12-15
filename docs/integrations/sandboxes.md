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

The generated `Sandbox` class owns a Rust sandbox handle. Every SDK makes it the same way, `Sandbox.create(client, request)`, and calls the same Rust filesystem and process operations through one typed request and one typed response per method, each with a blocking and an async form. The SDKs do not implement separate sandbox engines.

```mermaid
flowchart LR
    Agent -->|"Tool Call"| Guard["PermissionsManager"]
    Guard -->|"Allow"| FS["Sandbox"]
    Agent -->|"Shell Command"| Kernel["Kernel isolation"]
    Agent -->|"Untrusted Module"| Wasm["WASI runtime"]
```

## Isolation options

- **`Sandbox`**: Canonicalizes paths against the root directory to block `..` traversal. It exposes read, write, edit, delete, list, glob, grep, and bounded process methods. The process-sandbox mode defaults to 15 CPU seconds and 512 MiB unless overridden.
- **Kernel isolation**: Runs commands inside macOS Seatbelt (`sandbox-exec`) or Linux Bubblewrap (`bwrap`) when available on the host. It **fails closed** (refuses execution) if no kernel isolation backend is detected. In every SDK it is the `Sandbox` process call (`execute_process` / `executeProcess` / `ExecuteProcess`) with the `kernel_isolation` request member set to true. `Sandbox.kernel_isolation_backend` names the backend the host provides, if any.
- **WASI execution**: Runs WASI Preview 1 modules (WAT text or compiled `.wasm` bytes) inside Wasmtime with capability profiles (`Sandbox.assess_profile` / `assessProfile`, or `client.sandbox_assess`) and deterministic `fuel_limit` instruction budgets. If the caller omits a profile, Rust defaults `required_isolation` to `runtime`; SDKs do not inject this policy themselves.
- **`PermissionsManager`**: Enforces glob-based `allow` / `deny` rules across filesystem operations (`read`, `write`, `delete`, `list`) and file tools before execution.

## Process environment and network access

Shell commands start with a reduced environment. ISH does not directly inherit arbitrary parent-process variables; it preserves ordinary process lookup, locale, and temporary-directory settings. MCP stdio children receive that same reduced environment plus variables explicitly configured for the MCP server.

A shell command that needs a non-secret variable can set it in the command (for example, `MODE=check tool`) or use an application-owned tool. The SDK does not expose a separate secure environment-injection parameter for shell commands.

This reduces direct environment exposure, but it is not a complete secret boundary: a host shell can inspect other host resources. Do not run untrusted model-generated commands on a credentialed host; use a container or VM with minimal mounts for that case.

Kernel-isolated commands have network access disabled by default. Set the `network` member of `SandboxProcessExecuteRequest` to true (Python `network=True`, TypeScript `network: true`, Rust `network: Some(true)`, Go `Network: new(true)`, C# `Network = true`, Java `.withNetwork(true)`) only when the task needs outbound access. This is a process-level toggle: opting in permits general outbound access. It does not apply a domain allowlist, and `security.check_domain` (`SecurityClient.check_domain`) does not filter the command's traffic.

For page retrieval, the `web.fetch_page` operation (`client.web_fetch_page`, or `WebTools.fetch_page`) is a separate managed HTTP path:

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
import base64
from pathlib import Path

from ish import Sandbox, SandboxAssessRequest, SandboxCreateRequest, SandboxProcessExecuteRequest, SandboxWasmExecuteRequest

workspace = Path("./workspace").resolve()  # profile roots must be absolute paths
sandbox = Sandbox.create(client, SandboxCreateRequest(root_dir=str(workspace)))

assessment = sandbox.assess_profile(SandboxAssessRequest(
    profile={"read_roots": [str(workspace)], "write_roots": [], "required_isolation": "runtime"},
    capabilities={"isolation_level": "runtime", "read_roots": True, "write_roots": True, "deny_network": True},
))
print("Assessment:", assessment.accepted, assessment.isolation_level)

process = sandbox.execute_process(SandboxProcessExecuteRequest(command="ls -la", timeout_ms=5000, kernel_isolation=True, network=False))
print(process.stdout)

# Run a WASI Preview 1 module (WAT text or compiled .wasm bytes, base64-encoded).
wat = b'(module (func (export "_start")))'
wasi = sandbox.run_wasi_module(SandboxWasmExecuteRequest(module_b64=base64.b64encode(wat).decode(), fuel_limit=100_000))
print("WASI exit code:", wasi.exit_code)
sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { resolve } from "node:path";
import { Sandbox } from "ish-harness";

const workspace = resolve("./workspace"); // profile roots must be absolute paths
const sandbox = Sandbox.create(
  client,
  { root_dir: workspace },
);

const assessment = sandbox.assessProfile({
  profile: { read_roots: [workspace], write_roots: [], required_isolation: "runtime" },
  capabilities: { isolation_level: "runtime", read_roots: true, write_roots: true, deny_network: true },
});
console.log("Assessment:", assessment.accepted, assessment.isolation_level);

const listing = sandbox.executeProcess({ command: "ls -la", timeout_ms: 5000, kernel_isolation: true, network: false });
console.log(listing.stdout);

// Run a WASI Preview 1 module (WAT text or compiled .wasm bytes, base64-encoded).
const wat = Buffer.from('(module (func (export "_start")))');
const wasi = sandbox.runWasiModule({ module_b64: wat.toString("base64"), fuel_limit: 100_000 });
console.log("WASI exit code:", wasi.exit_code);
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;

use ish_harness::{Sandbox, SandboxAssessRequest, SandboxCreateRequest};
use ish_harness::{SandboxProcessExecuteRequest, SandboxWasmExecuteRequest};
use serde_json::json;

fs::create_dir_all("./workspace")?;
let workspace = fs::canonicalize("./workspace")?.to_string_lossy().into_owned(); // profile roots must be absolute paths
let sandbox = Sandbox::create(&client, SandboxCreateRequest { root_dir: Some(workspace.clone()), ..Default::default() })?;

let assessment = sandbox.assess_profile(SandboxAssessRequest {
    profile: Some(serde_json::from_value(json!({ "read_roots": [workspace], "write_roots": [], "required_isolation": "runtime" }))?),
    capabilities: Some(serde_json::from_value(json!({ "isolation_level": "runtime", "read_roots": true, "write_roots": true, "deny_network": true }))?),
})?;
println!("Assessment: {} {}", assessment.accepted, assessment.isolation_level);

let listing = sandbox.execute_process(SandboxProcessExecuteRequest {
    command: Some("ls -la".into()),
    timeout_ms: Some(5000),
    kernel_isolation: Some(true),
    network: Some(false),
    ..Default::default()
})?;
println!("{}", listing.stdout);

// Run a WASI Preview 1 module (WAT text or compiled .wasm bytes, base64-encoded).
// This is the base64 of the WAT text `(module (func (export "_start")))`.
let wasi = sandbox.run_wasi_module(SandboxWasmExecuteRequest {
    module_b64: Some("KG1vZHVsZSAoZnVuYyAoZXhwb3J0ICJfc3RhcnQiKSkp".into()),
    fuel_limit: Some(100_000),
    ..Default::default()
})?;
println!("WASI exit code: {:?}", wasi.exit_code);
sandbox.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"encoding/base64"
	"fmt"
	"os"
	"path/filepath"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

if err := os.MkdirAll("./workspace", 0o755); err != nil {
	panic(err)
}
workspace, err := filepath.Abs("./workspace") // profile roots must be absolute paths
if err != nil {
	panic(err)
}
sandbox, err := ish.CreateSandbox(client, ish.SandboxCreateRequest{RootDir: &workspace})
if err != nil {
	panic(err)
}
defer sandbox.Close()

assessment, err := sandbox.AssessProfile(ish.SandboxAssessRequest{
	Profile:      map[string]any{"read_roots": []string{workspace}, "write_roots": []string{}, "required_isolation": "runtime"},
	Capabilities: map[string]any{"isolation_level": "runtime", "read_roots": true, "write_roots": true, "deny_network": true},
})
if err != nil {
	panic(err)
}
fmt.Println("Assessment:", assessment.Accepted, assessment.IsolationLevel)

listing, err := sandbox.ExecuteProcess(ish.SandboxProcessExecuteRequest{
	Command:         new("ls -la"),
	TimeoutMs:       new(int64(5000)),
	KernelIsolation: new(true),
	Network:         new(false),
})
if err != nil {
	panic(err)
}
fmt.Println(listing.Stdout)

// Run a WASI Preview 1 module (WAT text or compiled .wasm bytes, base64-encoded).
wat := base64.StdEncoding.EncodeToString([]byte(`(module (func (export "_start")))`))
wasi, err := sandbox.RunWasiModule(ish.SandboxWasmExecuteRequest{ModuleB64: &wat, FuelLimit: new(int64(100_000))})
if err != nil {
	panic(err)
}
if wasi.ExitCode != nil {
	fmt.Println("WASI exit code:", *wasi.ExitCode)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

Directory.CreateDirectory("./workspace");
var workspace = Path.GetFullPath("./workspace"); // profile roots must be absolute paths
using var sandbox = Sandbox.Create(client, new SandboxCreateRequest { RootDir = workspace });

var assessment = sandbox.AssessProfile(new SandboxAssessRequest
{
    Profile = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(
        JsonSerializer.Serialize(new { read_roots = new[] { workspace }, write_roots = Array.Empty<string>(), required_isolation = "runtime" })),
    Capabilities = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(
        JsonSerializer.Serialize(new { isolation_level = "runtime", read_roots = true, write_roots = true, deny_network = true })),
});
Console.WriteLine($"Assessment: {assessment.Accepted} {assessment.IsolationLevel}");

var listing = sandbox.ExecuteProcess(new SandboxProcessExecuteRequest
{
    Command = "ls -la",
    TimeoutMs = 5_000,
    KernelIsolation = true,
    Network = false,
});
Console.WriteLine(listing.Stdout);

// Run a WASI Preview 1 module (WAT text or compiled .wasm bytes, base64-encoded).
var wasi = sandbox.RunWasiModule(new SandboxWasmExecuteRequest
{
    ModuleB64 = Convert.ToBase64String("(module (func (export \"_start\")))"u8),
    FuelLimit = 100_000,
});
Console.WriteLine($"WASI exit code: {wasi.ExitCode}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.List;
import java.util.Map;

Path directory = Files.createDirectories(Path.of("./workspace").toAbsolutePath().normalize());
String workspace = directory.toString(); // profile roots must be absolute paths
var mapper = new ObjectMapper();
try (var sandbox = Sandbox.create(client, new SandboxCreateRequest().withRootDir(workspace))) {
  var assessment = sandbox.assessProfile(new SandboxAssessRequest()
      .withProfile(Map.<String, JsonNode>of(
          "read_roots", mapper.valueToTree(List.of(workspace)),
          "write_roots", mapper.valueToTree(List.of()),
          "required_isolation", mapper.valueToTree("runtime")))
      .withCapabilities(Map.<String, JsonNode>of(
          "isolation_level", mapper.valueToTree("runtime"),
          "read_roots", mapper.valueToTree(true),
          "write_roots", mapper.valueToTree(true),
          "deny_network", mapper.valueToTree(true))));
  System.out.println("Assessment: " + assessment.accepted() + " " + assessment.isolationLevel());

  var listing = sandbox.executeProcess(new SandboxProcessExecuteRequest()
      .withCommand("ls -la")
      .withTimeoutMs(5000L)
      .withKernelIsolation(true)
      .withNetwork(false));
  System.out.println(listing.stdout());

  // Run a WASI Preview 1 module (WAT text or compiled .wasm bytes, base64-encoded).
  byte[] wat = "(module (func (export \"_start\")))".getBytes(StandardCharsets.UTF_8);
  var wasi = sandbox.runWasiModule(new SandboxWasmExecuteRequest()
      .withModuleB64(Base64.getEncoder().encodeToString(wat))
      .withFuelLimit(100_000L));
  System.out.println("WASI exit code: " + wasi.exitCode());
}
```

</TabItem>
</Tabs>

A sandbox created with `kernel_isolation` set to true also runs its `execute` command under kernel isolation, and so does the `execute` tool of `agent_tools`. That command keeps the network off unless the sandbox is created with `network` set to true; a sandbox created without `kernel_isolation` runs it workspace-rooted but without an OS isolation boundary. A skill that runs a bundled script needs one of these paths, and its files must stay inside the sandbox root.

## 2. Workspace sandbox (`Sandbox`)

Use `Sandbox` to keep file reads, writes, edits, globs, and searches pinned inside a workspace directory. In every SDK, `sandbox.agent_tools(SandboxToolsRequest())` returns the shared Rust tool descriptors bound to that sandbox's handle, and an agent run takes them in `AgentRunRequest.tools`. Rust runs each tool's operation against the sandbox.

- **Python and TypeScript**: pass the response's `tools` list as it is.
- **Rust, Go, and C#**: convert the list to `ToolDescriptor` values with a JSON round trip (`serde_json`, `encoding/json`, `System.Text.Json`).
- **Java**: wrap each returned map with `new ToolDescriptor().withExtra(tool)`, which keeps the descriptor's members as Rust sent them.

Every call also has an async form: Python `write_file_async`, TypeScript `writeFileAsync`, Rust `write_file_async`, Go `WriteFileAsync` (returning `*ish.Future[T]`), C# `WriteFileAsync`, and Java `writeFileAsync`.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig, Sandbox, SandboxCreateRequest
from ish import SandboxEditFileRequest, SandboxReadFileRequest, SandboxToolsRequest, SandboxWriteFileRequest

sandbox = Sandbox.create(client, SandboxCreateRequest(root_dir="./workspace"))
sandbox.write_file(SandboxWriteFileRequest(path="notes/todo.txt", content="Add tests for sandbox.\n"))
sandbox.edit_file(SandboxEditFileRequest(path="notes/todo.txt", target="Add tests", replacement="Write integration tests"))
print(sandbox.read_file(SandboxReadFileRequest(path="notes/todo.txt", offset=1, limit=50)).output)

# The descriptors are bound to this sandbox's handle; Rust runs each tool's operation.
request = AgentRunRequest(
    agent_name="coder",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    system_prompt="Use the workspace tools to inspect the requested files.",
    user_prompt="Read notes/todo.txt and summarize it.",
    tools=sandbox.agent_tools(SandboxToolsRequest()).tools,
    max_turns=4,
)
response = client.agent_run(request, AgentHandlers())
print(response.content)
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
sandbox.writeFile({ path: "notes/todo.txt", content: "Add tests for sandbox.\n" });
sandbox.editFile({ path: "notes/todo.txt", target: "Add tests", replacement: "Write integration tests" });
console.log(sandbox.readFile({ path: "notes/todo.txt", offset: 1, limit: 50 }).output);

// The descriptors are bound to this sandbox's handle; Rust runs each tool's operation.
const handlers = { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} };
const response = client.agentRun({
  agent_name: "coder",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  system_prompt: "Use the workspace tools to inspect the requested files.",
  user_prompt: "Read notes/todo.txt and summarize it.",
  tools: sandbox.agentTools({}).tools,
  max_turns: 4,
}, handlers);
console.log(response.content);
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, Sandbox, SandboxCreateRequest};
use ish_harness::{SandboxEditFileRequest, SandboxReadFileRequest, SandboxToolsRequest, SandboxWriteFileRequest};

let sandbox = Sandbox::create(&client, SandboxCreateRequest { root_dir: Some("./workspace".into()), ..Default::default() })?;
sandbox.write_file(SandboxWriteFileRequest {
    path: Some("notes/todo.txt".into()),
    content: Some("Add tests for sandbox.\n".into()),
    ..Default::default()
})?;
sandbox.edit_file(SandboxEditFileRequest {
    path: Some("notes/todo.txt".into()),
    target: Some("Add tests".into()),
    replacement: Some("Write integration tests".into()),
    ..Default::default()
})?;
let read = sandbox.read_file(SandboxReadFileRequest {
    path: Some("notes/todo.txt".into()),
    offset: Some(1),
    limit: Some(50),
    ..Default::default()
})?;
println!("{}", read.output);

// The descriptors are bound to this sandbox's handle; Rust runs each tool's operation.
let tools = sandbox.agent_tools(SandboxToolsRequest::default())?.tools;
let request = AgentRunRequest {
    agent_name: Some("coder".into()),
    model: Some(ModelConfig { provider: Some("openai_chat".into()), name: Some("gpt-4o-mini".into()), ..Default::default() }),
    system_prompt: Some("Use the workspace tools to inspect the requested files.".into()),
    user_prompt: Some("Read notes/todo.txt and summarize it.".into()),
    tools: Some(serde_json::from_value(serde_json::to_value(tools)?)?),
    max_turns: Some(4),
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

sandbox, err := ish.CreateSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
if err != nil {
	panic(err)
}
defer sandbox.Close()

if _, err := sandbox.WriteFile(ish.SandboxWriteFileRequest{Path: new("notes/todo.txt"), Content: new("Add tests for sandbox.\n")}); err != nil {
	panic(err)
}
if _, err := sandbox.EditFile(ish.SandboxEditFileRequest{Path: new("notes/todo.txt"), Target: new("Add tests"), Replacement: new("Write integration tests")}); err != nil {
	panic(err)
}
read, err := sandbox.ReadFile(ish.SandboxReadFileRequest{Path: new("notes/todo.txt"), Offset: new(int64(1)), Limit: new(int64(50))})
if err != nil {
	panic(err)
}
fmt.Println(read.Output)

// The descriptors are bound to this sandbox's handle; Rust runs each tool's operation.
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
	AgentName:    new("coder"),
	Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	SystemPrompt: new("Use the workspace tools to inspect the requested files."),
	UserPrompt:   new("Read notes/todo.txt and summarize it."),
	Tools:        tools,
	MaxTurns:     new(int64(4)),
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

using var sandbox = Sandbox.Create(client, new SandboxCreateRequest { RootDir = "./workspace" });
sandbox.WriteFile(new SandboxWriteFileRequest { Path = "notes/todo.txt", Content = "Add tests for sandbox.\n" });
sandbox.EditFile(new SandboxEditFileRequest { Path = "notes/todo.txt", Target = "Add tests", Replacement = "Write integration tests" });
Console.WriteLine(sandbox.ReadFile(new SandboxReadFileRequest { Path = "notes/todo.txt", Offset = 1, Limit = 50 }).Output);

// The descriptors are bound to this sandbox's handle; Rust runs each tool's operation.
var listed = sandbox.AgentTools(new SandboxToolsRequest()).Tools;
var tools = JsonSerializer.Deserialize<List<ToolDescriptor>>(JsonSerializer.Serialize(listed))!;
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "coder",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Use the workspace tools to inspect the requested files.",
    UserPrompt = "Read notes/todo.txt and summarize it.",
    Tools = tools,
    MaxTurns = 4,
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var sandbox = Sandbox.create(client, new SandboxCreateRequest().withRootDir("./workspace"))) {
  sandbox.writeFile(new SandboxWriteFileRequest().withPath("notes/todo.txt").withContent("Add tests for sandbox.\n"));
  sandbox.editFile(new SandboxEditFileRequest().withPath("notes/todo.txt").withTarget("Add tests").withReplacement("Write integration tests"));
  System.out.println(sandbox.readFile(new SandboxReadFileRequest().withPath("notes/todo.txt").withOffset(1L).withLimit(50L)).output());

  // The descriptors are bound to this sandbox's handle; Rust runs each tool's operation.
  List<ToolDescriptor> tools = sandbox.agentTools(new SandboxToolsRequest()).tools().stream()
      .map(tool -> new ToolDescriptor().withExtra(tool))
      .toList();
  var request = new AgentRunRequest()
      .withAgentName("coder")
      .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withSystemPrompt("Use the workspace tools to inspect the requested files.")
      .withUserPrompt("Read notes/todo.txt and summarize it.")
      .withTools(tools)
      .withMaxTurns(4L);
  System.out.println(client.agentRun(request, new AgentHandlers(), null).content());
}
```

</TabItem>
</Tabs>

The tool catalog is `read_file`, `write_file`, `edit_file`, `delete`, `ls`, `glob`, `grep`, and `execute`.

## 3. Declarative Permission Rules (`PermissionsManager`)

Guard sensitive paths with glob-based allow/deny rules. `PermissionsManager.create(client, request)` takes a `PermissionsCreateRequest` of `PermissionRule` values in every SDK. `explain` returns the decision and the rule that made it; `check_file_tool` answers for a file tool name and a path.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import PermissionRule, PermissionsCheckFileToolRequest, PermissionsCheckRequest, PermissionsCreateRequest, PermissionsManager

permissions = PermissionsManager.create(client, PermissionsCreateRequest(
    rules=[
        PermissionRule(paths=["secrets/**", "*.env"], operations=["read", "write"], mode="deny"),
        PermissionRule(paths=["src/**"], operations=["read"], mode="allow"),
    ],
    default_mode="allow",
))

decision = permissions.explain(PermissionsCheckRequest(operation="read", path="secrets/prod.env"))
print("Read secrets/prod.env allowed:", decision.allowed)
print("Reason:", decision.reason)
print("Tool check:", permissions.check_file_tool(PermissionsCheckFileToolRequest(tool_name="read_file", path="secrets/prod.env")).allowed)
permissions.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { PermissionsManager } from "ish-harness";

const permissions = PermissionsManager.create(
  client,
  {
    rules: [
      { paths: ["secrets/**", "*.env"], operations: ["read", "write"], mode: "deny" },
      { paths: ["src/**"], operations: ["read"], mode: "allow" },
    ],
    default_mode: "allow",
  },
);

const decision = permissions.explain({ operation: "read", path: "secrets/prod.env" });
console.log("Read secrets/prod.env allowed:", decision.allowed);
console.log("Reason:", decision.reason);
console.log("Tool check:", permissions.checkFileTool({ tool_name: "read_file", path: "secrets/prod.env" }).allowed);
permissions.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{PermissionRule, PermissionsCheckFileToolRequest, PermissionsCheckRequest};
use ish_harness::{PermissionsCreateRequest, PermissionsManager};

let permissions = PermissionsManager::create(&client, PermissionsCreateRequest {
    rules: Some(vec![
        PermissionRule {
            paths: Some(vec!["secrets/**".into(), "*.env".into()]),
            operations: Some(vec!["read".into(), "write".into()]),
            mode: Some("deny".into()),
        },
        PermissionRule {
            paths: Some(vec!["src/**".into()]),
            operations: Some(vec!["read".into()]),
            mode: Some("allow".into()),
        },
    ]),
    default_mode: Some("allow".into()),
})?;

let decision = permissions.explain(PermissionsCheckRequest {
    operation: Some("read".into()),
    path: Some("secrets/prod.env".into()),
    ..Default::default()
})?;
println!("Read secrets/prod.env allowed: {}", decision.allowed);
println!("Reason: {}", decision.reason);
let tool = permissions.check_file_tool(PermissionsCheckFileToolRequest {
    tool_name: Some("read_file".into()),
    path: Some("secrets/prod.env".into()),
    ..Default::default()
})?;
println!("Tool check: {:?}", tool.allowed);
permissions.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
permissions, err := ish.CreatePermissionsManager(client, ish.PermissionsCreateRequest{
	Rules: []ish.PermissionRule{
		{Paths: []string{"secrets/**", "*.env"}, Operations: []string{"read", "write"}, Mode: new("deny")},
		{Paths: []string{"src/**"}, Operations: []string{"read"}, Mode: new("allow")},
	},
	DefaultMode: new("allow"),
})
if err != nil {
	panic(err)
}
defer permissions.Close()

decision, err := permissions.Explain(ish.PermissionsCheckRequest{Operation: new("read"), Path: new("secrets/prod.env")})
if err != nil {
	panic(err)
}
fmt.Println("Read secrets/prod.env allowed:", decision.Allowed)
fmt.Println("Reason:", decision.Reason)
tool, err := permissions.CheckFileTool(ish.PermissionsCheckFileToolRequest{ToolName: new("read_file"), Path: new("secrets/prod.env")})
if err != nil {
	panic(err)
}
fmt.Println("Tool check:", *tool.Allowed)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var permissions = PermissionsManager.Create(client, new PermissionsCreateRequest
{
    Rules =
    [
        new PermissionRule { Paths = ["secrets/**", "*.env"], Operations = ["read", "write"], Mode = "deny" },
        new PermissionRule { Paths = ["src/**"], Operations = ["read"], Mode = "allow" },
    ],
    DefaultMode = "allow",
});

var decision = permissions.Explain(new PermissionsCheckRequest { Operation = "read", Path = "secrets/prod.env" });
Console.WriteLine($"Read secrets/prod.env allowed: {decision.Allowed}");
Console.WriteLine($"Reason: {decision.Reason}");
var tool = permissions.CheckFileTool(new PermissionsCheckFileToolRequest { ToolName = "read_file", Path = "secrets/prod.env" });
Console.WriteLine($"Tool check: {tool.Allowed}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var permissions = PermissionsManager.create(client, new PermissionsCreateRequest()
    .withRules(List.of(
        new PermissionRule().withPaths(List.of("secrets/**", "*.env")).withOperations(List.of("read", "write")).withMode("deny"),
        new PermissionRule().withPaths(List.of("src/**")).withOperations(List.of("read")).withMode("allow")))
    .withDefaultMode("allow"))) {
  var decision = permissions.explain(new PermissionsCheckRequest().withOperation("read").withPath("secrets/prod.env"));
  System.out.println("Read secrets/prod.env allowed: " + decision.allowed());
  System.out.println("Reason: " + decision.reason());
  var tool = permissions.checkFileTool(new PermissionsCheckFileToolRequest().withToolName("read_file").withPath("secrets/prod.env"));
  System.out.println("Tool check: " + tool.allowed());
}
```

</TabItem>
</Tabs>

## Shared deterministic expression evaluation

`eval_code` is backed by Rust's `sandbox.eval_expression` operation and is exposed across SDKs (`client.sandbox_eval_expression`, `Sandbox.evaluate_expression`, and `CodeEvaluator.eval_code`). It evaluates a restricted deterministic expression subset for math, JSON, and collection transformations. It is separate from the filesystem and process sandbox and does not execute arbitrary Python.
