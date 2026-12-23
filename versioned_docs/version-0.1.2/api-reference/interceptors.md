---
id: interceptors
title: Interceptors Reference
description: "Reference for lifecycle hooks that observe model requests, tool calls, and agent-run outcomes."
slug: /api-reference/interceptors
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Interceptors

Lifecycle callbacks observe or update agent runs around model and tool
invocations. The Rust runner selects lifecycle events. Python registers a
`native_lifecycle` callback; TypeScript, Go, C#, and Java use a `lifecycle`
callback receiving the event request. These callbacks are host adapters, not a
Python-only interceptor registry.


<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent


def audit_tools(request: dict) -> None:
    if request["event"] == "before_tool":
        print("Calling", request["context"]["entity_name"])


agent = Agent(
    name="audited_agent",
    model="gpt-4o-mini",
    native_lifecycle=audit_tools,
)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  name: "audited_agent",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  lifecycle: ({ event, context }) => {
    if (event === "before_tool") {
      console.log(`Calling ${context.entity_name}`);
    }
  },
});
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use async_trait::async_trait;
use ish_harness::interceptors::{LifecycleContext, LifecycleEvent, LifecycleObserver};
use ish_harness::{Agent, OpenAIModel, RunnerConfig};

struct AuditTools;

#[async_trait]
impl LifecycleObserver for AuditTools {
    async fn dispatch(
        &self,
        event: LifecycleEvent,
        context: &mut LifecycleContext,
        _chunk: Option<&str>,
    ) -> Result<(), String> {
        if event == LifecycleEvent::BeforeTool {
            println!("Calling {}", context.entity_name);
        }
        Ok(())
    }
}

let config = RunnerConfig {
    lifecycle_observer: Some(Arc::new(AuditTools)),
    ..RunnerConfig::default()
};
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
agent := ish.NewAgent(client, ish.AgentRunRequest{
	AgentName: "audited_agent",
	Model:     &ish.AgentModel{Provider: "openai_chat", Name: "gpt-4o-mini"},
	Lifecycle: func(request map[string]any) (any, bool, error) {
		if request["event"] == "before_tool" {
			ctxMap, _ := request["context"].(map[string]any)
			fmt.Println("Calling", ctxMap["entity_name"])
		}
		return nil, false, nil
	},
})
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var request = new AgentRunRequest
{
    AgentName = "audited_agent",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Run diagnostics.",
    Lifecycle = req =>
    {
        if (req.GetProperty("event").GetString() == "before_tool")
        {
            var tool = req.GetProperty("context").GetProperty("entity_name").GetString();
            Console.WriteLine($"Calling {tool}");
        }
        return null;
    },
};
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;

var request = new IshClient.AgentRequest("gpt-4o-mini", "Assist concisely.", "Run diagnostics.")
    .provider("openai_chat")
    .agentName("audited_agent")
    .lifecycle(req -> {
      if ("before_tool".equals(req.path("event").asText())) {
        System.out.println("Calling " + req.path("context").path("entity_name").asText());
      }
      return null;
    });
```

  </TabItem>
</Tabs>

## Lifecycle hook registration



## Rust-backed helpers

Metrics, guardrail checks, cycle detection, and OpenTelemetry exporter
operations are exposed through Rust-backed SDK helpers. Metrics and
OpenTelemetry handles can be attached to the Rust lifecycle chain with the
agent request's `lifecycle_observers` field, including event and entity filters.
The optional host lifecycle callback runs before those built-in sinks. Other
helpers, such as a guardrail checker or cycle detector, remain explicit calls
unless mounted through an agent option documented for that capability.

See [Lifecycle hooks](../interceptors), [Guardrails](../interceptors/guardrails),
and [Observability](../interceptors/observability) for full examples across all
six languages.
