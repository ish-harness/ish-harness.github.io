# Adopter documentation audit findings


> **Status update:** This audit snapshot predates the current shared Rust-backed `DocumentIndex`, `AsyncDelegationFleet`, and `AGUIStream` APIs. Any removal or future-migration statements about those three names in this file are historical, not current product guidance. The active documentation describes their current Rust-backed APIs.
This is a source-checked audit of the live documentation on 2026-12-01. Each finding cites a docs URL or repository file. The guide work is in `ish-harness.github.io`; source-code checks used the sibling `ish-harness` and `ish-examples` repositories.

## Fixed in this pass

1. **Install availability was ambiguous.** The getting-started page mixed future-release language with instructions that implied registry installation. The six public registries were checked directly on 2026-12-01 and were not found. The SDK page now states that status and gives source-checkout instructions. See [SDK setup](https://ish-harness.github.io/docs/getting-started/sdks) and `docs/getting-started/sdks.md`.
2. **The Rust agent result type was described inconsistently.** The implementation defines `AgentResult.content` as `String`; two model pages treated it like an optional value. Those examples were corrected. See [Models integration](https://ish-harness.github.io/docs/integrations/models), [integration overview](https://ish-harness.github.io/docs/integrations), and `crates/ish-data-plane/src/types.rs`.
3. **The model page used a retired Claude example.** The stale Claude 3.5 Sonnet identifiers were replaced with `claude-sonnet-4-6`. Anthropic's current model deprecation page lists that model as active: [Anthropic model deprecations](https://docs.anthropic.com/en/docs/about-claude/model-deprecations). See `docs/integrations/models.md` and `docs/api-reference/models.md`.
4. **Provider identifiers were easy to confuse.** The agent provider identifier `openai_chat` and DecisionsClient's `openai` / `jev` identifiers refer to separate interfaces. The model page now explains that `jev` is the TypeSafe AI Jev decision provider, not an agent model. See `crates/ish-models/src/decisions.rs` and `docs/integrations/models.md`.
5. **A generic API reference page exposed a private Python import.** Its low-level scope is now explicit, and the example uses public `abi_schema` instead of `_ish_core`. See [Native interface reference](https://ish-harness.github.io/docs/api-reference/overview) and `docs/api-reference/overview.md`.
6. **Sidebar labels could mislead first-time readers.** The Safety Permissions link now targets the permissions page, and the API overview is labeled as an advanced native interface. See `sidebars.ts`.
7. **Lifecycle naming obscured the shared event names.** The interceptors landing page is now titled Agent Lifecycle and explains that Python's `before_llm` / `after_llm` compatibility methods map to shared `before_model` / `after_model` lifecycle events. See [Interceptors](https://ish-harness.github.io/docs/interceptors) and `docs/interceptors/index.md`.
8. **There was no single newcomer path through the state choices.** Added `docs/adopter-guide.md`, including runnable Python examples for a mock-model run, custom tool, persisted conversation, namespaced context and memory, and a two-step workflow replay; it also includes a four-state table and troubleshooting section.

## Confirmed against code or examples

- Rust `AgentResult.content` is a `String`: `ish-harness/crates/ish-data-plane/src/types.rs`.
- Rust memory writes order arguments as `(scope, key, content)`; host SDKs use `(key, value, scope)`. This is documented in `ish-harness/crates/ish-context/src/memory.rs` and called out in the new guide's cross-language table.
- Python and Rust provide `MockModel`; TypeScript's public SDK does not expose the same `MockModel` class. The guide avoids implying identical mock classes and uses a local compatible endpoint for the TypeScript smoke run.
- A multi-step example already exists in `ish-examples` (`02_workflows`); the gap was discoverability and newcomer-friendly explanation, not absence of any multi-step sample.
- The C# persistence example uses `Name =` correctly; the reported `Name:` syntax error was not reproduced in the current page.
- The “Operations” sidebar entry is a category; the messaging/event-bus content is intentionally under the context/event material, not a broken target.

## Remaining editorial work

1. **Rust examples still contain Rust API names by necessity.** Learn pages retain names such as `ToolBackend` in runnable Rust examples. Their surrounding explanations now describe the concept in plain language; exact signatures remain in the API reference.
2. **Some advanced sections remain intentionally technical.** Database connector recipes and SDK option names must use terms such as `expected_revision`, `put_if`, and `tombstone_observations`; nearby prose now explains what those options do.
3. **Examples have at least one language drift.** `ish-examples/typescript/01_quickstart.mjs` uses `systemPrompt`, while the TypeScript `AgentOptions` and current quickstart use `instructions`. The example repository was audited but not edited in this documentation pass.
4. **The package matrix remains source-build dependent until publication.** The guide records the actual registry check date and does not imply that a release has shipped. Recheck package availability before publishing this page or release announcements.

## Not reproduced from the audit prompt

- No current C# persistence snippet with `Name:` was found; the current code uses `Name =`.
- No broken meta-description sentence was found in the inspected documentation source.
- The previously suspected missing multi-step workflow example exists in the examples repository, though it is not prominent enough for a new adopter.


## First-pass jargon inventory (historical)

This inventory was collected before the plain-language edit pass. Some prose entries below have since been rewritten or removed; Rust API identifiers remain in code examples where they are required to compile. It is retained as an audit trail, not as a claim that every listed term is still unresolved.

### Path-qualified names in Rust code examples

| Page | Names found |
| --- | --- |
| `docs/context/blackboard.md` | `std::sync::Arc`, `serde_json::json`, `ContextStore::new`, `Agent::builder`, `Arc::new`, `context::DocumentIndex`, `DocumentIndex::new` |
| `docs/context/conversation-compaction.md` | `std::sync::Arc`, `RunnerConfig::default`, `Agent::builder`, `Arc::new`, `ish_harness::context::compact_messages`, `ish_harness::types::ChatMessage`, `ChatMessage::user`, `ChatMessage::assistant` |
| `docs/context/index.md` | `ish_harness::ContextStore`, `serde_json::json`, `ContextStore::new` |
| `docs/context/scratchpad-and-storage.md` | `ish_harness::protocols`, `serde_json::json`, `ContextStore::new`, `ish_harness::LwwScratchpad`, `LwwScratchpad::new` |
| `docs/context/tool-output-management.md` | `std::sync::Arc`, `runner::ContextOffloadConfig`, `BlobTable::new`, `RunnerConfig::default`, `Agent::builder`, `Arc::new` |
| `docs/events/event-bus.md` | `ish_harness::EventBus`, `EventBus::new` |
| `docs/events/index.md` | `ish_harness::EventBus`, `EventBus::new` |
| `docs/getting-started/quickstart.md` | `sync::Arc`, `tokio::main`, `std::error::Error`, `OpenAIModel::new`, `env::var`, `Agent::builder`, `Arc::new`, `io::Error::other`, `async_trait::async_trait`, `data_plane::tool_backend::ToolBackend` |
| `docs/getting-started/rust.md` | `sync::Arc`, `tokio::main`, `std::error::Error`, `OpenAIModel::new`, `env::var`, `Agent::builder`, `Arc::new`, `io::Error::other` |
| `docs/integrations/control-plane.md` | `std::io`, `std::net::TcpStream`, `std::io::Result`, `TcpStream::connect`, `String::new` |
| `docs/integrations/index.md` | `std::sync::Arc`, `ish_harness::persistence::SqliteWalLogger`, `ish_harness::sandbox::LocalSandbox`, `tokio::main`, `std::error::Error`, `std::env::var`, `Arc::new`, `OpenAIModel::new`, `LocalSandbox::new`, `SqliteWalLogger::new`, `RunnerConfig::default`, `Agent::builder` |
| `docs/integrations/models.md` | `ish_harness::models::model_backend_from_config`, `ish_harness::Agent`, `serde_json::json`, `tokio::main`, `std::error::Error`, `Agent::builder`, `std::sync::Arc`, `ish_harness::data_plane::types::ModelResponse`, `Arc::new`, `MockModel::new`, `ish_harness::models`, `DecisionsClient::new`, `std::env::var`, `DecisionQuestion::Predicate`, `DecisionQuestion::Choice`, `DecisionQuestion::Score` |
| `docs/integrations/protocols/a2a.md` | `ish_harness::data_plane::protocols::A2AMessageLog`, `serde_json::json`, `A2AMessageLog::with_limits` |
| `docs/integrations/protocols/a2ui-and-agui.md` | `ish_harness::ish_invoke_json`, `serde_json::json`, `std::error::Error` |
| `docs/integrations/protocols/acp.md` | `ish_harness::data_plane::protocols::AcpSessionManager`, `AcpSessionManager::new` |
| `docs/integrations/protocols/index.md` | `ish_harness::caps::mcp::transports::NativeMcpClient`, `ish_harness::data_plane::protocols`, `ish_harness::ish_invoke_json` |
| `docs/integrations/protocols/mcp.md` | `ish_harness::caps::mcp::transports::NativeMcpClient`, `serde_json::json`, `tokio::main`, `std::error::Error`, `NativeMcpClient::start_stdio`, `std::collections::HashMap`, `HashMap::new`, `NativeMcpClient::start_http`, `ish_harness::mcp` |
| `docs/integrations/sandboxes.md` | `sync::Arc`, `ish_harness::sandbox::LocalSandbox`, `tokio::main`, `std::error::Error`, `LocalSandbox::new`, `OpenAIModel::new`, `env::var`, `Agent::builder`, `Arc::new`, `PermissionsManager::new` |
| `docs/integrations/server.md` | `ish_harness::data_plane::protocols`, `ish_server::spawn_studio_server`, `std::error::Error` |
| `docs/interceptors/guardrails.md` | `async_trait::async_trait`, `ish_harness::interceptors`, `ish_harness::GuardrailChecker`, `LifecycleEvent::BeforeTool`, `GuardrailChecker::new`, `serde_json::Value::String`, `ish_harness::permissions`, `ish_harness::LocalSandbox`, `LocalSandbox::new`, `PermissionsManager::new` |
| `docs/interceptors/index.md` | `sync::Arc`, `async_trait::async_trait`, `ish_harness::interceptors`, `LifecycleEvent::BeforeModel`, `LifecycleEvent::AfterModel`, `LifecycleEvent::BeforeTool`, `LifecycleEvent::AfterTool`, `LifecycleEvent::ModelError`, `LifecycleEvent::ToolError`, `LifecycleEvent::ModelChunk`, `OpenAIModel::new`, `env::var`, `Arc::new`, `RunnerConfig::default`, `Agent::builder`, `io::Error::other` |
| `docs/interceptors/observability.md` | `std::sync`, `async_trait::async_trait`, `ish_harness::interceptors`, `ish_harness::MetricsAccumulator`, `LifecycleEvent::AfterModel`, `LifecycleEvent::AfterTool`, `LifecycleEvent::ModelError`, `LifecycleEvent::ToolError`, `Arc::new`, `Mutex::new`, `MetricsAccumulator::default`, `std::sync::atomic`, `LifecycleEvent::BeforeModel`, `Ordering::SeqCst`, `std::collections::HashMap`, `ish_harness::build_otlp_span_json`, `HashMap::new` |
| `docs/intro.md` | `sync::Arc`, `serde_json::json`, `tokio::main`, `std::error::Error`, `ContextStore::new`, `OpenAIModel::new`, `env::var`, `Agent::builder`, `Arc::new`, `io::Error::other` |
| `docs/memory/index.md` | `ish_harness::MemoryStore`, `MemoryStore::new` |
| `docs/memory/repository-memory.md` | `std::sync::Arc`, `AgentsMdMemory::new`, `Agent::builder`, `Arc::new` |
| `docs/memory/scoped-memory.md` | `ish_harness::MemoryStore`, `MemoryStore::new`, `error::Error`, `sync::Arc`, `tokio::main`, `OpenAIModel::new`, `env::var`, `Agent::builder`, `Arc::new` |
| `docs/persistence/enterprise-sql.md` | `SqliteWalLogger::from_connector`, `std::sync::Arc::new`, `WalMode::DiskSync`, `OverflowPolicy::Reject` |
| `docs/persistence/index.md` | `ish_harness::persistence::SqliteWalLogger`, `SqliteWalLogger::new` |
| `docs/persistence/sqlite-wal.md` | `ish_harness::persistence`, `SqliteWalLogger::new_with_mode`, `WalMode::DiskSync`, `OverflowPolicy::Block` |
| `docs/persistence/state-snapshots.md` | `ish_harness::engine::approval_resume::ApprovalResumeSession`, `ish_harness::persistence::SqliteWalLogger`, `SqliteWalLogger::new`, `ApprovalResumeSession::inspect`, `ApprovalResumeSession::begin` |
| `docs/primitives/agents.md` | `sync::Arc`, `async_trait::async_trait`, `data_plane::tool_backend::ToolBackend`, `tokio::main`, `std::error::Error`, `OpenAIModel::new`, `env::var`, `Agent::builder`, `Arc::new`, `io::Error::other` |
| `docs/primitives/index.md` | `sync::Arc`, `async_trait::async_trait`, `data_plane::tool_backend::ToolBackend`, `tokio::main`, `std::error::Error`, `OpenAIModel::new`, `env::var`, `Agent::builder`, `Arc::new`, `io::Error::other` |
| `docs/primitives/subagents.md` | `std::sync::Arc`, `data_plane::tool_backend::ToolBackend`, `subagents::build_dispatch_tool`, `serde_json::json`, `ish_harness::ModelBackend`, `RunnerConfig::default`, `Vec::new`, `Agent::builder`, `Arc::new`, `AsyncDelegationFleet::new` |
| `docs/primitives/tools.md` | `std::sync::Arc`, `async_trait::async_trait`, `data_plane::tool_backend::ToolBackend`, `Agent::builder`, `Arc::new` |
| `docs/skills/agent-integration.md` | `sync::Arc`, `SkillCatalog::new`, `OpenAIModel::new`, `env::var`, `Agent::builder`, `Arc::new`, `io::Error::other` |
| `docs/skills/authoring-skills.md` | `ish_harness::SkillCatalog`, `SkillCatalog::new` |
| `docs/skills/index.md` | `sync::Arc`, `SkillCatalog::new`, `OpenAIModel::new`, `env::var`, `Agent::builder`, `Arc::new`, `io::Error::other` |
| `docs/workflows/control-flow.md` | `Workflow::declarative`, `StateReducer::Append` |
| `docs/workflows/durable-replay.md` | `ish_harness::persistence::SqliteWalLogger`, `ish_harness::workflows`, `serde_json::json`, `SqliteWalLogger::new`, `DurableStepPreparation::Execute`, `ish_storage::SideEffectStatus::PendingIntent`, `CapabilityTier::StatusLookup` |
| `docs/workflows/index.md` | `async_trait::async_trait`, `ish_harness::persistence::SqliteWalLogger`, `ish_harness::workflows::run_durable_step`, `ish_harness::workflows::StepFn`, `SqliteWalLogger::new` |
| `docs/workflows/steps.md` | `async_trait::async_trait`, `ish_harness::persistence::SqliteWalLogger`, `ish_harness::workflows`, `SqliteWalLogger::new` |

### Named internals in prose and mixed examples

| Page | Terms requiring explanation or relocation |
| --- | --- |
| `docs/interceptors/index.md` | `as_str()`, `dispatch_chunk`, `SecretMasker::mask_with_provenance`, `LifecycleContext::new`, `LifecycleContext::complete`, `span_` identifier format, `x-ish-secret-input`, W3C TraceContext, OTLP, `CostRateProvenance`, `MetricsAccumulator` |
| `docs/interceptors/observability.md` | OTLP, OpenTelemetry, `build_otlp_span_json`, `Ordering::SeqCst`, GenAI |
| `docs/interceptors/guardrails.md` | `DataPlanePolicy`, `PermissionsManager`, `LifecycleEvent::BeforeTool`, `GuardrailChecker` |
| `docs/integrations/index.md` | `ToolBackend`, `LocalSandbox`, `SqliteWalLogger`, `RunnerConfig`, `model.decide` |
| `docs/getting-started/quickstart.md` | `ToolBackend`, `as_str()`, `async_trait`, `Agent::builder` |
| `docs/getting-started/rust.md` | `CoreRunner`, `ToolBackend`, `Agent::run`, FFI, PyO3, ABI |
| `docs/context/index.md` | `$DATA:<hash>`, `$SOURCE_DATA:<tool>`, `OCC`, `expected_rev`, CAS, CRDT, `DocumentIndex`, `BlobTable`, `LwwScratchpad`, `WAL` |
| `docs/context/blackboard.md` | CAS, `expected_rev`, Optimistic Concurrency Control (OCC) |
| `docs/context/scratchpad-and-storage.md` | `LwwScratchpad`, `(timestamp, node_id)` ordering, OCC |
| `docs/context/tool-output-management.md` | `ContextOffloadConfig`, `BlobTable` |
| `docs/memory/index.md` | OCC, versioned context |
| `docs/persistence/index.md` | WAL, CAS |
| `docs/persistence/sqlite-wal.md` | WAL, `await_durable_ack`, commit latency percentiles |
| `docs/persistence/enterprise-sql.md` | `put_if`, `expected_revision`, WAL |
| `docs/persistence/state-snapshots.md` | `ApprovalResumeSession`, SHA-256, claim leases, CAS, `approval_resume_claims`, `snapshots.revision` |
| `docs/workflows/index.md` | `run_durable_step`, `as_str()`, `unwrap_or_default()`, WAL |
| `docs/workflows/steps.md` | `run_durable_step` with positional arguments, `StepFn`, `as_str()`, `unwrap_or_default()` |
| `docs/workflows/durable-replay.md` | `DurableStepPreparation`, `CapabilityTier::StatusLookup`, WAL |
| `docs/workflows/control-flow.md` | `Workflow::declarative`, `StateReducer::Append`, WAL |
| `docs/getting-started/sdks.md` | ABI operation count, schema count, case count, pair count, SDK/Rust declaration counts were removed from this onboarding page in this pass |
| `docs/api-reference/overview.md` | Current advanced-reference counts: ABI 1.100, 372 operations, 219 schemas, 5,847 SDK declarations, and 2,330 Rust declarations (all mapped) |

Other cross-language protocol acronyms found in their protocol pages include MCP, A2A, ACP, AG-UI, and SSE; these are protocol names, not Rust internals. Their first-use explanations are in `docs/integrations/protocols/`.
