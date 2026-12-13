---
id: index
title: Agent Lifecycle
description: "Observe and respond to model and tool activity during an ISH agent run."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent lifecycle

Lifecycle callbacks let an application observe or update an agent run around a
model or tool call. Rust decides when each lifecycle event occurs.

- **Python** registers a callback with the `lifecycle` argument.
- **TypeScript** uses the `lifecycle` agent option.
- **Go** sets `Lifecycle` (a `func(ctx, request) (updated, mutated, err)`) on `ish.AgentRequest`.
- **C#** sets `Lifecycle` on `AgentRequest`; **Java** calls `AgentRequest.lifecycle(...)`.

These callbacks are host functions invoked by Rust, not a language-side
interceptor registry.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent, AgentRequest


def observe(request: dict) -> None:
    event = request["event"]
    context = request["context"]
    if event == "after_tool":
        print("Tool completed:", context["entity_name"])


agent = Agent(
    request=AgentRequest(
        agent_name="instrumented_assistant",
        model="gpt-4o-mini",
        lifecycle=observe,
    ),
)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, type AgentRequest, IshClient } from "ish-harness";

const ish = new IshClient();

const options: Partial<AgentRequest> = {
  agent_name: "instrumented_assistant",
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
};
const agent = new Agent(ish, options);

const result = await agent.runAsync("Summarize system health.");
console.log(result.content);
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
req := ish.AgentRequest{
		AgentName:  new("instrumented_assistant"),
		Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		UserPrompt: new("Summarize system health."),
	Lifecycle: func(_ context.Context, request map[string]any) (any, bool, error) {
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

var request = new AgentRequest
{
    AgentName = "instrumented_assistant",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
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

All six SDKs expose lifecycle callbacks for model and tool events. The host
callback runs first. Built-in metrics and OpenTelemetry sinks can also be
composed on an agent request; Rust applies their filters and forwards eligible
events to them after the host callback. The built-in sinks record `after_model`,
`after_tool`, `model_error`, and `tool_error` events.

### Compose Rust-managed observers

Create a `MetricsInterceptor` or `OTelInterceptor`, then pass its observer and optional
filters in `lifecycle_observers`. Each interceptor's `observer(...)` (`Observer`)
method returns that entry. The same fields are available on the Python
`Agent` constructor and on the TypeScript, Go, C#, and Java agent requests
(`lifecycle_observers` / `LifecycleObservers` / `lifecycleObservers`).

Rust owns observer ordering, filtering, and event delivery. Keep the handles
alive until the agent run has finished. The example below is Python; the
[Observability](./observability) page shows the Go, C#, and Java forms.

```python
from ish import Agent, AgentRequest, MetricsInterceptor, OTelInterceptor

metrics = MetricsInterceptor()
traces = OTelInterceptor(export_to_memory=True)

def observe(request: dict) -> None:
    print(request["event"])

agent = Agent(
    request=AgentRequest(
        agent_name="observed_assistant",
        model="gpt-4o-mini",
        lifecycle=observe,
        lifecycle_observers=[
            metrics.observer(
                events=["after_model", "after_tool"], entity_types=["model", "tool"]
            ),
            traces.observer(),
        ],
    ),
)

# Close these handles after agent.run(...) completes.
```

Rust applications can implement one custom observer through
`RunnerConfig.lifecycle_observer`. The built-in `lifecycle_observers` list is
currently configured through the shared agent request used by the language SDKs.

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

| Event | When it runs | What it can do |
| --- | --- | --- |
| `before_model` | Before a model request | Inspect or update the messages sent to the model. |
| `model_chunk` | As streamed text arrives | Observe partial output without blocking the run. |
| `after_model` | After a model reply | Inspect or update the reply and proposed tool calls. |
| `model_error` | If a model request fails | Read the error and elapsed time. |
| `before_tool` | Before a tool runs | Check its name and arguments; allow or reject the call. |
| `after_tool` | After a tool returns | Inspect the redacted result before it is added to context. |
| `tool_error` | If a tool or policy check fails | Read the error and elapsed time. |

## Data available to a hook

Each hook receives a shared event record with the information needed to inspect the run. The runtime records the event's timing and links related model and tool events to the same run.

| Field | Type | Semantics |
| --- | --- | --- |
| Run identifiers | Text values | Connects related model and tool events |
| Source | Name and type | Identifies the agent, model, tool, subagent, or workflow |
| Input and output | Optional JSON | Carries redacted or structured data for inspection |
| Error | Optional text | Describes a failed model or tool call |
| Timing | Milliseconds | Shows start, end, and elapsed time |
| `metadata` | JSON values | Extra information supplied by your application |

---

## What lifecycle callbacks can do

Lifecycle events are selected and dispatched by the Rust runner. A host
callback can observe the event or return an updated context where the callback
contract permits mutation. Use Rust-backed guardrail and permission operations
for their shared decisions. Metrics and OpenTelemetry sinks can be attached
with `lifecycle_observers`; arbitrary application callbacks remain explicit
host adapters.

---

## Core topics

1. **[Safety checks](./guardrails)**: Review prompts, tool arguments, and results; limit access to sensitive files and commands; and protect credentials.
2. **[Monitoring](./observability)**: Measure model and tool use, follow a run across services, and optionally send trace records to an observability service.
