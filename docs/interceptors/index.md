---
id: index
title: Lifecycle Hooks
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Lifecycle Hooks

Autonomous agent loops must enforce operational boundaries—input/output guardrails, fail-closed secret isolation, trace timing, cost budgets, and declarative permissions—without coupling policy logic to tool implementations.


<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent, BaseInterceptor, LifecycleContext


class CustomInterceptor(BaseInterceptor):
    async def before(self, ctx: LifecycleContext) -> None:
        """Called when the agent run begins."""

    async def before_llm(self, ctx: LifecycleContext) -> None:
        """Called before the model provider is invoked."""

    async def after_llm(self, ctx: LifecycleContext) -> None:
        """Called after the model provider returns messages or tool calls."""

    async def before_tool(self, ctx: LifecycleContext) -> None:
        """Called before a tool function executes. May mutate ctx.input_payload or raise."""

    async def after_tool(self, ctx: LifecycleContext) -> None:
        """Called after a tool function completes."""

    async def on_error(self, ctx: LifecycleContext) -> None:
        """Called if a model or tool invocation errors."""


agent = Agent(
    name="instrumented_assistant",
    model="gpt-4o-mini",
    interceptors=[CustomInterceptor()],
)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  name: "instrumented_assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  lifecycle: ({ event, context }) => {
    switch (event) {
      case "before_model":
      case "after_model":
      case "before_tool":
      case "after_tool":
        console.log(event, context.entity_name, context.duration_ms);
        break;
      case "model_error":
      case "tool_error":
        console.error(event, context.entity_name, context.error);
        break;
    }
  },
});
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::{env, io, sync::Arc};
use async_trait::async_trait;
use ish_harness::interceptors::{LifecycleContext, LifecycleEvent, LifecycleObserver};
use ish_harness::{Agent, OpenAIModel, RunnerConfig};

struct CustomObserver;

#[async_trait]
impl LifecycleObserver for CustomObserver {
    async fn dispatch(
        &self,
        event: LifecycleEvent,
        context: &mut LifecycleContext,
        _chunk: Option<&str>,
    ) -> Result<(), String> {
        match event {
            LifecycleEvent::BeforeModel
            | LifecycleEvent::AfterModel
            | LifecycleEvent::BeforeTool
            | LifecycleEvent::AfterTool => {
                println!("{:?}: {} ({:?} ms)", event, context.entity_name, context.duration_ms);
            }
            LifecycleEvent::ModelError | LifecycleEvent::ToolError => {
                eprintln!("{:?}: {:?} on {}", event, context.error, context.entity_name);
            }
            LifecycleEvent::ModelChunk => {}
        }
        Ok(())
    }
}

let model = OpenAIModel::new(
    "gpt-4o-mini".into(),
    "https://api.openai.com/v1".into(),
    env::var("OPENAI_API_KEY")?,
    0.2,
);
let config = RunnerConfig {
    lifecycle_observer: Some(Arc::new(CustomObserver)),
    ..RunnerConfig::default()
};
let agent = Agent::builder(Arc::new(model))
    .name("instrumented_assistant")
    .config(config)
    .build()
    .map_err(io::Error::other)?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
req := ish.AgentRunRequest{
	AgentName:  "instrumented_assistant",
	Model:      &ish.AgentModel{Provider: "openai_chat", Name: "gpt-4o-mini"},
	UserPrompt: ish.StringPtr("Summarize system health."),
	Lifecycle: func(request map[string]any) (any, bool, error) {
		event, _ := request["event"].(string)
		ctxMap, _ := request["context"].(map[string]any)
		fmt.Printf("[%s] entity=%v duration_ms=%v\n",
			event, ctxMap["entity_name"], ctxMap["duration_ms"])
		return nil, false, nil
	},
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var request = new AgentRunRequest
{
    AgentName = "instrumented_assistant",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Summarize system health.",
    Lifecycle = req =>
    {
        var eventName = req.GetProperty("event").GetString();
        var entity = req.GetProperty("context").GetProperty("entity_name").GetString();
        Console.WriteLine($"[{eventName}] entity={entity}");
        return null;
    },
};
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;

var request = new IshClient.AgentRequest(
        "gpt-4o-mini",
        "Answer clearly.",
        "Summarize system health.")
    .provider("openai_chat")
    .agentName("instrumented_assistant")
    .lifecycle(req -> {
        String event = req.path("event").asText();
        String entity = req.path("context").path("entity_name").asText();
        System.out.println("[" + event + "] entity=" + entity);
        return null;
    });
```

</TabItem>
</Tabs>

All six SDKs expose lifecycle hooks for model calls, tool calls, and agent runs. Hooks receive a shared event context. When hooks are enabled, the runtime runs relevant tool calls in sequence so policy and observer callbacks see a predictable order.

## Where lifecycle hooks run

```mermaid
flowchart LR
    Request["User request"] --> BeforeModel["Before model hooks"]
    BeforeModel --> Model["Model call"]
    Model --> AfterModel["After model hooks"]
    AfterModel --> Choice{"Tool call?"}
    Choice -->|No| Done["Return answer"]
    Choice -->|Yes| BeforeTool["Policy and before-tool"]
    BeforeTool --> Tool["Run tool"]
    Tool --> AfterTool["After-tool checks"]
    AfterTool --> Model
```

## Lifecycle events

| Event (`as_str()`) | Primary `LifecycleEntity` | Dispatch Semantics | Mutation & Failure Invariant |
| --- | --- | --- | --- |
| `before_model` | `Model` | Awaited synchronously before model invocation | Runs prior to rate-limited/metered inference request |
| `model_chunk` | `Model` | Dispatched non-blocking (`dispatch_chunk`) per streamed delta | Best-effort observer notification; never mutates immutable accounting fields |
| `after_model` | `Model` | Awaited after inference returns | Observer may mutate `content` and `tool_calls` only; original usage, timing, provider, and provenance stay immutable |
| `model_error` | `Model` | Invoked on model call failure | Captures normalized `error` and `duration_ms` in `LifecycleContext` |
| `before_tool` | `Tool` | Awaited after raw `tool_input` guardrail check and before secret dereferencing | Guaranteed serial ordering across tool calls whenever `lifecycle_observer` is present |
| `after_tool` | `Tool` | Invoked after `SecretMasker::mask_with_provenance` masks returned credentials | Precedes `tool_output` guardrail check and `ContextStore` publication |
| `tool_error` | `Tool` | Invoked if tool invocation or policy gate raises an error | Records `error` and elapsed `duration_ms` on the tool span context |

## Data available to a hook

Every lifecycle invocation passes a serialized `LifecycleContext` structure whose span timing is initialized via `LifecycleContext::new` (`span_` + 12 hex characters) and finalized by `LifecycleContext::complete`:

| Field | Type | Semantics |
| --- | --- | --- |
| Trace identifiers | Text values | Connects model and tool spans to the same run |
| Source | Name and type | Identifies the agent, model, tool, subagent, or workflow |
| Input and output | Optional JSON | Carries redacted or structured data for inspection |
| Error | Optional text | Describes a failed model or tool call |
| Timing | Milliseconds | Shows start, end, and elapsed time |
| `metadata` | `Value` | Extensible observer metadata map propagated alongside the span |

---

## Choose a hook

### When to Use Interceptors

- **Security & Content Moderation**: Inspecting prompts or tool arguments for dangerous commands (e.g. `rm -rf`, SQL injections, prompt injections) before tool execution.
- **Latency & Cost Monitoring**: Measuring exact millisecond durations and token counts of LLM calls and tool operations.
- **Rate Limiting & Governance**: Enforcing maximum model-call quotas or budgets before the agent runs away with expensive recursive calls.

### Hooks, tool wrappers

| Dimension                  | Ad-Hoc Tool Wrappers                             | Lifecycle Interceptors                                                                                                         |
| :------------------------- | :----------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| **Separation of Concerns** | Security and telemetry mixed with business logic | Pure decoupling; tools remain clean domain code                                                                                |
| **Lifecycle Granularity**  | Only intercepts tool calls                       | Intercepts runs, model calls, streaming chunks, tools, and errors (`before_model`/`before_llm`, `after_model`/`after_llm`, `before_tool`, `after_tool`) |
| **Composability**          | Complex nested decorator pyramids                | Declarative pipeline via `interceptors=[...]` in Python or composed `lifecycle` observers across SDKs                          |

---

## Lifecycle Hooks Interface



---

## Core Topics

1. **[Guardrails & Security Policies](./guardrails)**: Four-stage `GuardrailChecker` hooks, the eight-criteria fail-closed `SecretMasker` credential pipeline, `x-ish-secret-input` schema gating, `DataPlanePolicy`, and first-match `PermissionsManager` rules.
2. **[Observability & Rate Limiting](./observability)**: W3C `TraceContext` validation, privacy-projected OTLP span export (`none` / `digest` / `full`), `MetricsAccumulator`, loop detection / 3-call circuit breaker, and fail-closed `CostRateProvenance` monetary budgets.
