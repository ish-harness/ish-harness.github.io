---
title: Changelog
description: "Release history for ish-harness (Rust, Python, TypeScript, Go, C#, Java) and ish-code."
---

# Release Changelog

Release notes for **`ish-harness`** (core Rust crates and six-language SDKs) and **`ish-code`**.

---

## `0.1.4` (Current)

### One generated SDK surface

- Python, TypeScript, Go, C#, and Java are generated from one canonical surface. A bare method name blocks and its `Async` / `_async` form is asynchronous in every SDK.
- The shared C ABI is now **2.0**, with **467 operations**. Named stream state lives in Rust through `agent.stream.advance`, `agent.stream.event`, and `agent.stream.result`; `agent.stream.next` was removed.
- Models accept a plain name for `model` and `speculative_draft_model`, either directly or through `ModelConfig.fromName` / the language-cased equivalent.
- Every host SDK has `HostModelProvider` and `ModelProvider`, including token-chunk streaming. Filesystem-tool factories return a `SandboxToolSet`, which owns the sandbox they opened.
- `DelegationScope` is available in every SDK. `HostHandlers` is a generated class rather than a dictionary or map.
- Tool execution metadata now represents `parallel_safe` as nullable. Workflows become tools through `tool.from_descriptors` / `Tool.FromDescriptors`.

### Removed APIs

- `Agent` and `AgentRequest` are values, not owned native handles. They are no longer closeable or disposable; keep only clients, streams, stores, sandboxes, and other handle-owning objects in `with`, `using`, or try-with-resources scopes.
- `agent.stream.next`, `data_policy.engine.decide`, and `policy_engine_not_configured` were removed.
- The C# and Java `RunWithPolicy(DataPlanePolicy)` overloads were removed. Pass a policy callback to `RunWithPolicy`, or attach an engine-backed policy handle to the request.

The differential conformance suite contains 228 cases and 1,354 case-and-SDK pairs across the six languages.

---

## `0.1.3`

### Generated SDKs over one C ABI

- All five non-Rust SDKs (Python, TypeScript, Go, C#, Java) now have fully generated public APIs. They are generated from the Rust core's published specs: the operation manifest, operation and host-callback JSON Schemas, `ish.h`, and the facade spec.
- Every SDK calls the same stable C ABI (`sdks/c/include/ish.h`, ABI 1.118, 461 operations). Python moved off PyO3 to `ctypes`, and TypeScript moved off napi to a Node.js FFI. Each SDK keeps only a small hand-written kernel that loads the library and carries bytes.
- Validation, planning, defaults, and state machines that lived in host wrappers now run in the Rust core, so every language behaves the same.
- Python wheels are pure Python with a bundled `libish_core` per platform, so one wheel works on every supported Python version.

### Breaking changes: renamed and removed names

0.1.3 is a breaking release for every SDK and keeps no aliases: an old name fails to import or compile. This list is
the upgrade reference; the package READMEs show the current API.

**Every SDK**

- The bare name blocks and the `Async` form is asynchronous: Python `run` / `run_async` and `stream` / `stream_async`,
  TypeScript `run` / `runAsync`, Go `Run` / `RunAsync`, C# `Run` / `RunAsync`, Java `run` / `runAsync`. The same rule
  holds for every call, such as `run_host_step` / `runHostStepAsync` and `execute` / `executeAsync`.
- Each Rust operation has one typed request and one typed response, and facades take one request object instead of
  positional arguments. Facades fill in their own handle, and `FromHandle` / `from_handle` wraps a handle you hold.
- `DurableWorkflow`, `Scratchpad`, `ContextCompactor`, `RemoteAgent`, `EventBus`, `McpClient`, `McpToolSet`,
  `McpServer`, `AgentHttpServer` and `ControlPlaneServer` exist in every SDK. `AgentHttpServer` takes the client, an
  `HttpAgentAdapter` and `HttpServerOptions`.
- Approval pauses are typed errors: `ApprovalRequiredError` (Python, TypeScript, Go) and `ApprovalRequiredException`
  (C#, Java), with the action, reason and snapshot id.

**Python**

| 0.1.2 | 0.1.3 |
|---|---|
| `SQLiteLogger(db_path=...)` | `PersistenceStore(path=...)` (`close()` is synchronous; no `initialize()`) |
| `OpenAICompatibleModel(...)`, `AnthropicModel(...)`, `GeminiModel(...)` | a model string (`"gpt-4o-mini"`) or `ModelProviders().openai_chat(...)`, `.anthropic(...)`, `.gemini(...)` |
| `@step`, `DurableWorkflow([steps], persistence=...)` | `DurableWorkflow.with_persistence_store(store, workflow_id)` graph builder; `run_host_step` for one step |
| `ConnectorPersistence`, `WorkflowAdapterPersistence` | `open_storage_connector(...)`, `open_workflow_adapter(...)` |
| `SharedScratchpad` | `Scratchpad(node_id=...)` |
| `SkillRegistry` | `SkillCatalog` |
| `ApprovalRequired`, `ApprovalResumeSupport` | `ApprovalRequiredError`, `ApprovalResumeSession` |
| `Metrics`, `OTelGenAIInterceptor` | `MetricsInterceptor`, `OTelInterceptor(genai=True)` |
| `Agent(native_lifecycle=...)` | `Agent(lifecycle=..., lifecycle_observers=[metrics.observer()])` |
| `load_mcp_tools(url=...)`, `MCPClient`, `RemoteMCPClient`, `MCPServer` | `McpToolSet(url=...).tools()`, `McpClient`, `McpServer` |
| `serve(agent)`, `HTTPServer` | `AgentHttpServer(IshClient(), HttpAgentAdapter(run=..., stream=...), options)` |
| `eval_code(...)` | `CodeEvaluator().eval_code(...)` |
| `MemoryStore(scope=...)`, `store.get_tools()` | `MemoryStore(default_scope=...)`, `store.agent_tools()` |
| `Context` | `ContextStore` |

**TypeScript**

| 0.1.2 | 0.1.3 |
|---|---|
| positional facade arguments | one request object: `context.set({ key, value })`, `memory.store({ key, content, scope })`, `bus.publish({ topic, payload, source })`, `new Sandbox(client, { rootDir })` |
| `Metrics`, `OTelGenAIInterceptor` | `MetricsInterceptor`, `OTelInterceptor` |
| `LwwScratchpad` | `Scratchpad` |
| `ApprovalResumeSupport`, `TransactionalSideEffectSupport` | `ApprovalResumeSession`, `TransactionalSideEffect` |
| `PersistenceStore.fromConnector`, `fromWorkflowAdapter` | `openStorageConnector`, `openWorkflowAdapter` |
| `runHostStep(name, input, fn, options)` | `runHostStepAsync({ stepName, stepKey, input, ... }, fn)` (blocking: `runHostStep`) |
| `catalogPrompt`, `systemPromptBlock`, `activateCurrent` | `getCatalogPrompt`, `getSystemPromptBlock`, `activate` |

**Go**

| 0.1.2 | 0.1.3 |
|---|---|
| `import "github.com/ish-harness/ish-harness/sdks/go"` | `import "github.com/ish-harness/ish-harness/sdks/go/ish"` |
| `NewClient()`, `NewClientWithOptions(ClientOptions{LibraryPath: p})` | `ish.Open("")`, `ish.Open(p)` |
| `*IshClient`, `*IshError` | `*Client`, `*Error` (use `errors.As`) |
| `RunAgent(request)`, `StreamAgent(request, onEvent)` | `Client.Run(ctx, AgentRequest)`, `Client.Stream(ctx, AgentRequest, func(map[string]any) error)` |
| `NewCancellationToken()` | cancel the `context.Context` you pass |
| `StringPtr`, `IntPtr`, `BoolPtr`, ... | `new("x")`, `new(int64(8))`, `new(true)` (Go 1.26) |
| handle helper types (`EventBus`, `BM25Index`, `BlobTable`, ...) | `NewEventBus` and the generated handle types from `Client.XxxCreateHandle` |
| `AgentRunRequestModel*` | `ModelConfig*` |

**C#**

| 0.1.2 | 0.1.3 |
|---|---|
| `client.Call(op, payload)` | `client.Invoke(op, payload)`, or the typed method for the operation |
| `new PersistenceStore(client, path, mode: "DiskSync")` | `new PersistenceStore(client, new PersistenceCreateRequest { Path = path, Mode = PersistenceCreateRequestMode.DiskSync })` |
| `context.Set("k", "v")`, `memory.Store("k", "c")` | `context.Set(new ContextSetRequest { Key = "k", Value = "v" })`, `memory.Store(new MemoryStoreRequest { Key = "k", Content = "c" })` |
| `memory.AgentTools()` (and the other facades' tools) | `AgentTool.FromDescriptors(memory.AgentTools())` |
| `sandbox.ExecuteKernelProcess(cmd)` | `sandbox.ExecuteProcess(new SandboxProcessExecuteRequest { Command = cmd, KernelIsolation = true })` |
| `new ApprovalResumeSupport(client, handle).Begin(id)` | `new ApprovalResumeSession(client, new ApprovalResumeSessionBeginRequest { SnapshotId = id }, store)` |
| `AgentModel`, `ToAgentModel()` | `new ModelProviders(client).OpenaiChat(new ModelConfigRequest { ... })`, `ToModelConfig()` |
| `HttpServerOpenRequest` | `HttpServerOptions` |

**Java**

| 0.1.2 | 0.1.3 |
|---|---|
| positional facade arguments | `XxxRequest.builder()...build()`; responses are typed records; facades take `client.ops()` |
| `ish.runAgent(...)`, `streamAgent(...)` | `ish.run(...)`, `ish.stream(...)` (async: `runAsync`, `streamAsync`) |
| `runHostStep(...)` returning a future, `runHostStepSync(...)` | `runHostStepAsync(WorkflowCallbackStepRunRequest, ...)`, the blocking `runHostStep(...)` |
| `TransactionalSideEffectSupport.execute(...)` | `TransactionalSideEffect.execute(...)` (blocking) or `executeAsync(...)` |
| `AgentRunRequestModelProvidersItem*` | `ModelConfigProvidersItem*` |
| tool lists | `addTool(AgentTool.of(...))` or `addTools(List.of(...))` |
| `A2ARouter.sendMessage(...)` | `send(...)` / `sendAsync(...)`, returning the typed `A2aMessageSendResponse` |
| `HttpServerOpenRequest` | `HttpServerOptions` |

### Tools and control plane

- Plain-function tool schema inference is restored. Python plain functions get their name, description, and JSON Schema from the Rust `tool.schema_from_signature` operation, and TypeScript exports `toolSchemaFromSignature`.
- In-process control plane: `ControlPlaneServer` is available in the Python, TypeScript, Go, C#, and Java SDKs, backed by the new `control_plane.start`, `control_plane.status`, and `control_plane.stop` operations.
- `ish-core` gains a default-on `server` feature for the control plane. It serves plain HTTP and adds no TLS stack. Without the feature, the operations fail with `feature_disabled`. The standalone `ish-server` binary remains optional.

### Documentation

- The package READMEs (root, crates, C ABI, and all SDKs) were restructured for their registries, with a format check in CI.
- **`ish-code` `0.1.3`:** version aligned with `ish-harness` `0.1.3`.

---

## `0.1.2`

- **Complete 6-SDK Rust ABI parity & wrapper-only enforcement:**
  - Restored idiomatic `Agent` facades and `ApprovalRequiredException` across C# (`Ish.Harness`) and Java (`io.github.ish-harness:ish-harness`).
  - Expanded wrapper-only conformance gates across Python, TypeScript, Go, C#, and Java so orchestration, validation, and policy behavior remain owned by `ish-core`.
- **Coordinated 6-ecosystem publishing:**
  - Published `0.1.2` across PyPI (`ish-harness`), npm (`ish-harness`), crates.io (`ish-core`, `ish-harness`), Maven Central (`io.github.ish-harness:ish-harness`), NuGet (`Ish.Harness`, `Ish.Harness.AspNetCore`), and Go (`sdks/go/v0.1.2`).
- **`ish-code` `0.1.2`:**
  - Aligned `ish-code` crate version to `0.1.2` matching `ish-harness` `0.1.2`, with complete headless `ish-code run` documentation.

---

## `0.1.1`

- **Wrapper-only SDK enforcement & CI hardening:**
  - Added `check_wrapper_only.py` and source-ownership checks across all six SDKs.
  - Fixed npm OIDC trusted publishing and consolidated multi-platform artifact preparation behind a single coordinated release workflow (`release-all.yml`).
  - Updated SDK API references across all six languages.

---

## `0.1.0`

- **Initial public release:**
  - Core Rust agent runtime (`ish-core`, `ish-harness`), embedded SQLite WAL persistence, `DurableWorkflow`, `ContextStore` (Blackboard), `SkillCatalog`, `MemoryStore`, and protocol support (MCP, A2A, ACP, AG-UI).
  - Initial native SDK packages for Rust, Python, TypeScript, Go, C#, and Java.
