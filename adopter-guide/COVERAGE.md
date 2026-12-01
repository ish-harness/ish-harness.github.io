# Coverage record

Live documentation crawl: 112 exact URL variants, including slash aliases; 57 canonical routes. Every listed URL returned HTTP 200 and its page body was saved and read. The crawl followed internal links recursively until no new internal URL appeared. A local source audit then compared those pages with the current SDK READMEs, examples, and implementation.

“Read” means the response body was fetched and included in the inspected crawl corpus; “not-readable” would indicate an HTTP or fetch failure. There were no not-readable URLs in this crawl.

| URL | Status |
| --- | --- |
| [https://ish-harness.github.io/](https://ish-harness.github.io/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/intro](https://ish-harness.github.io/docs/intro) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/getting-started/quickstart](https://ish-harness.github.io/docs/getting-started/quickstart) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/getting-started/sdks](https://ish-harness.github.io/docs/getting-started/sdks) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/getting-started/rust](https://ish-harness.github.io/docs/getting-started/rust) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/primitives](https://ish-harness.github.io/docs/primitives) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/primitives/agents](https://ish-harness.github.io/docs/primitives/agents) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/primitives/tools](https://ish-harness.github.io/docs/primitives/tools) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/primitives/subagents](https://ish-harness.github.io/docs/primitives/subagents) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/models](https://ish-harness.github.io/docs/integrations/models) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/sandboxes](https://ish-harness.github.io/docs/integrations/sandboxes) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/server](https://ish-harness.github.io/docs/integrations/server) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/control-plane](https://ish-harness.github.io/docs/integrations/control-plane) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/index](https://ish-harness.github.io/docs/integrations/protocols/index) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/mcp](https://ish-harness.github.io/docs/integrations/protocols/mcp) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/a2a](https://ish-harness.github.io/docs/integrations/protocols/a2a) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/acp](https://ish-harness.github.io/docs/integrations/protocols/acp) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/a2ui-and-agui](https://ish-harness.github.io/docs/integrations/protocols/a2ui-and-agui) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/skills](https://ish-harness.github.io/docs/skills) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/skills/authoring-skills](https://ish-harness.github.io/docs/skills/authoring-skills) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/skills/agent-integration](https://ish-harness.github.io/docs/skills/agent-integration) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context](https://ish-harness.github.io/docs/context) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context/blackboard](https://ish-harness.github.io/docs/context/blackboard) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context/tool-output-management](https://ish-harness.github.io/docs/context/tool-output-management) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context/scratchpad-and-storage](https://ish-harness.github.io/docs/context/scratchpad-and-storage) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context/conversation-compaction](https://ish-harness.github.io/docs/context/conversation-compaction) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/events](https://ish-harness.github.io/docs/events) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/events/event-bus](https://ish-harness.github.io/docs/events/event-bus) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/memory](https://ish-harness.github.io/docs/memory) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/memory/conversation-history](https://ish-harness.github.io/docs/memory/conversation-history) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/memory/scoped-memory](https://ish-harness.github.io/docs/memory/scoped-memory) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/memory/repository-memory](https://ish-harness.github.io/docs/memory/repository-memory) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/persistence](https://ish-harness.github.io/docs/persistence) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/persistence/sqlite-wal](https://ish-harness.github.io/docs/persistence/sqlite-wal) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/persistence/enterprise-sql](https://ish-harness.github.io/docs/persistence/enterprise-sql) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/persistence/state-snapshots](https://ish-harness.github.io/docs/persistence/state-snapshots) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/workflows](https://ish-harness.github.io/docs/workflows) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/workflows/control-flow](https://ish-harness.github.io/docs/workflows/control-flow) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/workflows/steps](https://ish-harness.github.io/docs/workflows/steps) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/workflows/durable-replay](https://ish-harness.github.io/docs/workflows/durable-replay) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/interceptors](https://ish-harness.github.io/docs/interceptors) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/interceptors/guardrails](https://ish-harness.github.io/docs/interceptors/guardrails) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/interceptors/observability](https://ish-harness.github.io/docs/interceptors/observability) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/overview](https://ish-harness.github.io/docs/api-reference/overview) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/agent](https://ish-harness.github.io/docs/api-reference/agent) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/primitives](https://ish-harness.github.io/docs/api-reference/primitives) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/context](https://ish-harness.github.io/docs/api-reference/context) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/models](https://ish-harness.github.io/docs/api-reference/models) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/interceptors](https://ish-harness.github.io/docs/api-reference/interceptors) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/permissions](https://ish-harness.github.io/docs/api-reference/permissions) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/sandboxes](https://ish-harness.github.io/docs/api-reference/sandboxes) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/events](https://ish-harness.github.io/docs/api-reference/events) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/types](https://ish-harness.github.io/docs/api-reference/types) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/ish-code](https://ish-harness.github.io/docs/ish-code) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/ish-studio](https://ish-harness.github.io/docs/ish-studio) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/intro/](https://ish-harness.github.io/docs/intro/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations](https://ish-harness.github.io/docs/integrations) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols](https://ish-harness.github.io/docs/integrations/protocols) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/primitives/](https://ish-harness.github.io/docs/primitives/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context/](https://ish-harness.github.io/docs/context/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/memory/](https://ish-harness.github.io/docs/memory/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/persistence/](https://ish-harness.github.io/docs/persistence/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/workflows/](https://ish-harness.github.io/docs/workflows/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/interceptors/](https://ish-harness.github.io/docs/interceptors/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/](https://ish-harness.github.io/docs/integrations/protocols/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/getting-started/quickstart/](https://ish-harness.github.io/docs/getting-started/quickstart/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/getting-started/sdks/](https://ish-harness.github.io/docs/getting-started/sdks/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/getting-started/rust/](https://ish-harness.github.io/docs/getting-started/rust/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/skills/](https://ish-harness.github.io/docs/skills/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/](https://ish-harness.github.io/docs/integrations/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/primitives/agents/](https://ish-harness.github.io/docs/primitives/agents/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/primitives/tools/](https://ish-harness.github.io/docs/primitives/tools/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/primitives/subagents/](https://ish-harness.github.io/docs/primitives/subagents/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/models/](https://ish-harness.github.io/docs/integrations/models/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/sandboxes/](https://ish-harness.github.io/docs/integrations/sandboxes/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/server/](https://ish-harness.github.io/docs/integrations/server/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/control-plane/](https://ish-harness.github.io/docs/integrations/control-plane/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/mcp/](https://ish-harness.github.io/docs/integrations/protocols/mcp/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/a2a/](https://ish-harness.github.io/docs/integrations/protocols/a2a/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/acp/](https://ish-harness.github.io/docs/integrations/protocols/acp/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/integrations/protocols/a2ui-and-agui/](https://ish-harness.github.io/docs/integrations/protocols/a2ui-and-agui/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/skills/authoring-skills/](https://ish-harness.github.io/docs/skills/authoring-skills/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/skills/agent-integration/](https://ish-harness.github.io/docs/skills/agent-integration/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/events/](https://ish-harness.github.io/docs/events/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context/blackboard/](https://ish-harness.github.io/docs/context/blackboard/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context/tool-output-management/](https://ish-harness.github.io/docs/context/tool-output-management/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context/scratchpad-and-storage/](https://ish-harness.github.io/docs/context/scratchpad-and-storage/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/context/conversation-compaction/](https://ish-harness.github.io/docs/context/conversation-compaction/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/events/event-bus/](https://ish-harness.github.io/docs/events/event-bus/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/memory/conversation-history/](https://ish-harness.github.io/docs/memory/conversation-history/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/memory/scoped-memory/](https://ish-harness.github.io/docs/memory/scoped-memory/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/memory/repository-memory/](https://ish-harness.github.io/docs/memory/repository-memory/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/persistence/sqlite-wal/](https://ish-harness.github.io/docs/persistence/sqlite-wal/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/persistence/enterprise-sql/](https://ish-harness.github.io/docs/persistence/enterprise-sql/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/persistence/state-snapshots/](https://ish-harness.github.io/docs/persistence/state-snapshots/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/workflows/control-flow/](https://ish-harness.github.io/docs/workflows/control-flow/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/workflows/steps/](https://ish-harness.github.io/docs/workflows/steps/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/workflows/durable-replay/](https://ish-harness.github.io/docs/workflows/durable-replay/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/interceptors/guardrails/](https://ish-harness.github.io/docs/interceptors/guardrails/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/interceptors/observability/](https://ish-harness.github.io/docs/interceptors/observability/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/overview/](https://ish-harness.github.io/docs/api-reference/overview/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/agent/](https://ish-harness.github.io/docs/api-reference/agent/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/primitives/](https://ish-harness.github.io/docs/api-reference/primitives/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/context/](https://ish-harness.github.io/docs/api-reference/context/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/models/](https://ish-harness.github.io/docs/api-reference/models/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/interceptors/](https://ish-harness.github.io/docs/api-reference/interceptors/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/permissions/](https://ish-harness.github.io/docs/api-reference/permissions/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/sandboxes/](https://ish-harness.github.io/docs/api-reference/sandboxes/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/events/](https://ish-harness.github.io/docs/api-reference/events/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/api-reference/types/](https://ish-harness.github.io/docs/api-reference/types/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/ish-code/](https://ish-harness.github.io/docs/ish-code/) | read (HTTP 200) |
| [https://ish-harness.github.io/docs/ish-studio/](https://ish-harness.github.io/docs/ish-studio/) | read (HTTP 200) |

## Local source material read

All seven requested SDK README files were read in full:
- `ish-harness/sdks/python/README.md` — read
- `ish-harness/sdks/typescript/README.md` — read
- `ish-harness/sdks/go/README.md` — read
- `ish-harness/sdks/csharp/README.md` — read
- `ish-harness/sdks/java/README.md` — read
- `ish-harness/sdks/c/README.md` — read
- `ish-harness/crates/ish-harness/README.md` — read

The examples repository README and language example trees were inspected: Python, TypeScript, Go, Rust, C#, and Java examples; package/build manifests; and the shared skill fixture. The complete license and generated build outputs were excluded as non-example content. Key implementation checks included `AgentResult`, memory-store method order, provider IDs, Python/TypeScript agent constructors, durable workflow callbacks and persistence wiring, and package registry metadata.

## New local guide

`docs/adopter-guide.md` was authored in this pass. It is local source and has not yet been deployed at a live URL. In the documentation repository, `npm run typecheck && npm run build` completed successfully; Docusaurus generated the production site in `build/` with no broken-link or MDX errors.

## Newcomer verification

Platform used: macOS ARM64. Tool versions: Python selected by `uv` 3.14.0 (system `python3` is 3.12.13), `uv` 0.11.28, Node.js 22.23.2, npm 10.9.8, Rust/Cargo 1.99.1. Python dependencies were synced into `/tmp/ish-adopter-env`, outside the repositories.

Python environment setup:

```sh
UV_PROJECT_ENVIRONMENT=/tmp/ish-adopter-env uv sync --locked --directory ish-harness/sdks/python --extra all --extra dev
```

No API key was used. The newcomer smoke script exercised a mock-model agent call, a custom `add_one` tool, conversation messages saved under a stable session ID in a temporary SQLite file, namespaced memory and context, a two-step durable workflow, and replay using the same workflow ID. It passed:

```sh
UV_PROJECT_ENVIRONMENT=/tmp/ish-adopter-env uv run --locked --directory ish-harness/sdks/python --extra all --extra dev python /tmp/ish_adopter_smoke.py
```

Output:

```text
agent/custom tool: The answer is 42. session messages: 4
persistent long-term memory namespace: concise
persistent context namespace: {'status': 'open'}
durable workflow first run/replay: {'answer': 42, 'value': 21} callback executions on replay: 0
```

TypeScript source-checkout smoke test used a local mock OpenAI-compatible HTTP server, not an external provider or registry package:

```sh
node /tmp/ish-ts-smoke.mjs
```

Output:

```json
{"content":"The answer is 42.","toolCalls":1,"requests":2}
```

The first draft of the Python workflow smoke test omitted an explicit terminal edge and failed with `RuntimeError: workflow graph node 'second' has no outgoing edge`. Adding `.add_edge('second', 'END')` fixed the validation failure; the checked-in adopter-guide example includes that edge. Go, C#, and Java newcomer runs were not attempted in this verification pass.
