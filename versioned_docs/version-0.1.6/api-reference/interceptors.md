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
invocations. The Rust runner selects the lifecycle events and calls the host.

These callbacks are host handlers, not a Python-only interceptor registry. Every
language sets one `LifecycleHandler` as the `lifecycle` member of the
`AgentHandlers` passed to `agent_run` or `agent_stream`:

| Language | Where the callback goes |
| --- | --- |
| Python | `AgentHandlers(lifecycle=LifecycleHandler.blocking(fn))` (or `.asynchronous(fn)`) |
| TypeScript | `lifecycle: LifecycleHandler.blocking(fn)` in the handlers object (or `.asynchronous(fn)`) |
| Rust | `AgentHandlers { lifecycle: Some(LifecycleHandler::blocking(fn)), .. }` (or `::asynchronous(fn)`) |
| Go | `ish.AgentHandlers{Lifecycle: &handler}` with `ish.BlockingLifecycleHandler(fn)` (or `ish.AsynchronousLifecycleHandler(fn)`) |
| C# | `new AgentHandlers { Lifecycle = LifecycleHandler.Blocking(fn) }` (or `.Asynchronous(fn)`) |
| Java | `new AgentHandlers().withLifecycle(LifecycleHandler.blocking(fn))` (or `.asynchronous(fn)`) |

Each callback receives a `LifecycleRequest`, which carries the `event` name, a
`context` (`LifecycleContext`), and the `chunk` text for `model_chunk` events.
It returns nothing to leave the context unchanged, or an object naming the
context members to replace.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, LifecycleHandler, ModelConfig


def audit_tools(request, cancellation):
    if request.event == "before_tool":
        print("Calling", request.context.entity_name)
    return None


request = AgentRunRequest(
    agent_name="audited_agent",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    user_prompt="Run diagnostics.",
)
handlers = AgentHandlers(lifecycle=LifecycleHandler.blocking(audit_tools))
print(client.agent_run(request, handlers).content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { LifecycleHandler } from "ish-harness";

const auditTools = LifecycleHandler.blocking((request) => {
  if (request.event === "before_tool") {
    console.log("Calling", request.context?.entity_name);
  }
  return null;
});
const response = client.agentRun(
  {
    agent_name: "audited_agent",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    user_prompt: "Run diagnostics.",
  },
  { tools: [], workflows: [], hostSubagents: [], hostPersistence: {}, lifecycle: auditTools },
);
console.log(response.content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, Json, LifecycleHandler, ModelConfig};

let audit_tools = LifecycleHandler::blocking(|request, _cancel| {
    if request.event.as_ref().map(|e| e.as_str()) == Some("before_tool") {
        if let Some(context) = &request.context {
            println!("Calling {:?}", context.entity_name);
        }
    }
    Ok(Json::Null)
});
let request = AgentRunRequest {
    agent_name: Some("audited_agent".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Run diagnostics.".into()),
    ..Default::default()
};
let handlers = AgentHandlers { lifecycle: Some(audit_tools), ..Default::default() };
println!("{}", client.agent_run(request, handlers, None)?.content);
```

</TabItem>
<TabItem value="go" label="Go">

```go
auditTools := ish.BlockingLifecycleHandler(func(ctx context.Context, request ish.LifecycleRequest) (any, error) {
	if request.Event != nil && *request.Event == "before_tool" && request.Context != nil {
		fmt.Println("Calling", *request.Context.EntityName)
	}
	return nil, nil
})
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:  new("audited_agent"),
	Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt: new("Run diagnostics."),
}, ish.AgentHandlers{Lifecycle: &auditTools})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var auditTools = LifecycleHandler.Blocking((request, cancellationToken) =>
{
    if (request.Event == "before_tool")
    {
        Console.WriteLine($"Calling {request.Context?.EntityName}");
    }
    return default;
});
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "audited_agent",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Run diagnostics.",
}, new AgentHandlers { Lifecycle = auditTools });
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var auditTools = LifecycleHandler.blocking((request, cancel) -> {
  if (LifecycleEvent.BEFORE_TOOL.equals(request.event().orElse(null))) {
    System.out.println("Calling " + request.context().orElseThrow().entityName().orElse(""));
  }
  return null;
});
var request = new AgentRunRequest()
    .withAgentName("audited_agent")
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withUserPrompt("Run diagnostics.");
System.out.println(client.agentRun(request, new AgentHandlers().withLifecycle(auditTools), null).content());
```

</TabItem>
</Tabs>

## Rust-backed helpers

Metrics, guardrail checks, cycle detection, and OpenTelemetry exporter
operations are exposed through Rust-backed SDK classes. Each is created with
`create(client, request)` (or adopts an existing handle with `attach`) and
released with `close()`.

| Class | Methods |
| --- | --- |
| `MetricsInterceptor` | `observer`, `on_lifecycle`, `record_call`, `record_error`, `snapshot` |
| `OTelInterceptor` | `observer`, `on_lifecycle`, `exported_spans`, `describe` |
| `GuardrailChecker` | `check`, `check_all` |
| `CycleDetector` | `record`, `record_event`, `before_tool`, `history` |

Method names are snake_case in Python and Rust, camelCase in TypeScript and
Java, and PascalCase in Go and C#. Every method also has an asynchronous form.

- Metrics and OpenTelemetry handles attach to the Rust lifecycle chain through
  the agent request's `lifecycle_observers` field, including event and entity
  filters.
- The optional host lifecycle callback runs before those built-in sinks.
- Other helpers, such as a guardrail checker or cycle detector, remain explicit
  calls unless mounted through an agent option documented for that capability.

See [Lifecycle hooks](../interceptors), [Guardrails](../interceptors/guardrails),
and [Observability](../interceptors/observability) for full examples across all
six languages.
