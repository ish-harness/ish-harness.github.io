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

A callback is a `LifecycleHandler` set as the `lifecycle` member of
`AgentHandlers`, which you pass to `client.agent_run(request, handlers)` (or
`agent_stream`). Build one with `LifecycleHandler.blocking(function)` or
`LifecycleHandler.asynchronous(function)` (`ish.LifecycleHandler{}.Blocking` and
`ish.LifecycleHandler{}.Asynchronous` in Go, `LifecycleHandler::blocking` and
`LifecycleHandler::asynchronous` in Rust). A blocking call needs a blocking
handler. The handler receives a `LifecycleRequest` with the `event`, the
`context` and, for `model_chunk`, the `chunk`.

These callbacks are host functions invoked by Rust, not a language-side
interceptor registry.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, LifecycleEvent, LifecycleHandler, ModelConfig, ProviderKind


def observe(request, cancellation):
    context = request.context
    if request.event == LifecycleEvent.AFTER_MODEL:
        print("Model finished:", context.entity_name, context.duration_ms)
    return None


request = AgentRunRequest(
    agent_name="instrumented_assistant",
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    user_prompt="Summarize system health.",
)
handlers = AgentHandlers(lifecycle=LifecycleHandler.blocking(observe))
response = client.agent_run(request, handlers)
print(response.content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { LifecycleEvent, LifecycleHandler } from "ish-harness";

const lifecycle = LifecycleHandler.blocking((request) => {
  if (request.event === LifecycleEvent.AFTER_MODEL) {
    console.log("Model finished:", request.context?.entity_name, request.context?.duration_ms);
  }
  return null;
});
const response = client.agentRun(
  {
    agent_name: "instrumented_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    user_prompt: "Summarize system health.",
  },
  { lifecycle },
);
console.log(response.content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, LifecycleEvent, LifecycleHandler, ModelConfig};
use serde_json::Value;

let handlers = AgentHandlers {
    lifecycle: Some(LifecycleHandler::blocking(|request, _cancel| {
        if request.event == Some(LifecycleEvent::AFTER_MODEL) {
            let context = request.context.unwrap_or_default();
            println!("Model finished: {:?} {:?}", context.entity_name, context.duration_ms);
        }
        Ok(Value::Null)
    })),
    ..Default::default()
};
let request = AgentRunRequest {
    agent_name: Some("instrumented_assistant".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Summarize system health.".into()),
    ..Default::default()
};
let response = client.agent_run(request, handlers, None)?;
println!("{}", response.content.unwrap_or_default());
```

</TabItem>
<TabItem value="go" label="Go">

```go
lifecycle := ish.LifecycleHandler{}.Blocking(func(request ish.LifecycleRequest, cancellation *ish.Cancellation) (any, error) {
	if request.Event != nil && *request.Event == ish.LifecycleEventAfterModel && request.Context != nil {
		fmt.Println("Model finished:", *request.Context.EntityName, *request.Context.DurationMs)
	}
	return nil, nil
})
response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:  new("instrumented_assistant"),
	Model:      &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt: new("Summarize system health."),
}, ish.AgentHandlers{Lifecycle: &lifecycle}, nil)
if err != nil {
	panic(err)
}
fmt.Println(*response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var handlers = new AgentHandlers
{
    Lifecycle = LifecycleHandler.Blocking((request, cancellation) =>
    {
        if (request.Event == LifecycleEvent.AfterModel)
        {
            Console.WriteLine($"Model finished: {request.Context?.EntityName} {request.Context?.DurationMs}");
        }
        return default;
    }),
};
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "instrumented_assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Summarize system health.",
}, handlers);
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var handlers = new AgentHandlers().withLifecycle(LifecycleHandler.blocking((request, cancel) -> {
  if (LifecycleEvent.AFTER_MODEL.equals(request.getEvent())) {
    var context = request.getContext();
    System.out.println("Model finished: " + context.getEntityName() + " " + context.getDurationMs());
  }
  return null;
}));
var request = new AgentRunRequest()
    .withAgentName("instrumented_assistant")
    .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withUserPrompt("Summarize system health.");
var response = client.agentRun(request, handlers);
System.out.println(response.getContent());
```

</TabItem>
</Tabs>

The handler returns nothing (`None`, `null`, `Value::Null`, `nil` or `default`) to
leave the context unchanged. To change it, return an object that names only the
`LifecycleContext` members to replace; see
[Sanitize tool arguments](./guardrails#sanitize-tool-arguments). A handler that
throws or returns an error fails the run with the `lifecycle_hook_failed` error.

All six SDKs expose lifecycle callbacks for model and tool events. The host
callback runs first. Built-in metrics and OpenTelemetry sinks can also be
composed on an agent request; Rust applies their filters and forwards eligible
events to them after the host callback. The built-in sinks record `after_model`,
`after_tool`, `model_error`, and `tool_error` events.

### Compose Rust-managed observers

Create a `MetricsInterceptor` or `OTelInterceptor` with `create(client, request)`
(`ish.MetricsInterceptor{}.Create(client, request)` in Go), then pass its observer, with optional `events` and `entity_types` filters, in the
`lifecycle_observers` member of the run request. Each interceptor's
`observer(...)` method answers with a response whose `observer` member is the
`LifecycleObserver` entry to add to that list.

Rust owns observer ordering, filtering, and event delivery. Keep the handles
alive until the agent run has finished, then release them with `close()`. The
[Observability](./observability) page shows each interceptor on its own.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    LifecycleHandler,
    MetricsCreateRequest,
    MetricsInterceptor,
    MetricsObserverRequest,
    MetricsSnapshotRequest,
    ModelConfig,
    ObservedEntityType,
    ObservedEvent,
    OTelInterceptor,
    OtelExporterCreateRequest,
    OtelExporterObserverRequest,
    ProviderKind,
)

metrics = MetricsInterceptor.create(client, MetricsCreateRequest())
traces = OTelInterceptor.create(client, OtelExporterCreateRequest(export_to_memory=True))

metrics_observer = metrics.observer(
    MetricsObserverRequest(
        events=[ObservedEvent(ObservedEvent.AFTER_MODEL), ObservedEvent(ObservedEvent.AFTER_TOOL)],
        entity_types=[ObservedEntityType(ObservedEntityType.MODEL), ObservedEntityType(ObservedEntityType.TOOL)],
    )
).observer
traces_observer = traces.observer(OtelExporterObserverRequest()).observer
assert metrics_observer is not None and traces_observer is not None

request = AgentRunRequest(
    agent_name="observed_assistant",
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    user_prompt="Summarize system health.",
    lifecycle_observers=[metrics_observer, traces_observer],
)
handlers = AgentHandlers(lifecycle=LifecycleHandler.blocking(lambda event, cancellation: print(event.event)))
response = client.agent_run(request, handlers)
print(response.content, metrics.snapshot(MetricsSnapshotRequest()).calls)

metrics.close()
traces.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import {
  IshClient,
  LifecycleHandler,
  MetricsInterceptor,
  ObservedEntityType,
  ObservedEvent,
  OTelInterceptor,
} from "ish-harness";

const client = IshClient.open({});
const metrics = MetricsInterceptor.create(client, {});
const traces = OTelInterceptor.create(client, { export_to_memory: true });

const metricsObserver = metrics.observer({
  events: [ObservedEvent.AFTER_MODEL, ObservedEvent.AFTER_TOOL],
  entity_types: [ObservedEntityType.MODEL, ObservedEntityType.TOOL],
}).observer!;
const tracesObserver = traces.observer({}).observer!;

const response = client.agentRun(
  {
    agent_name: "observed_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    user_prompt: "Summarize system health.",
    lifecycle_observers: [metricsObserver, tracesObserver],
  },
  {
    lifecycle: LifecycleHandler.blocking((request) => {
      console.log(request.event);
      return null;
    }),
  },
);
console.log(response.content, metrics.snapshot({}).calls);

metrics.close();
traces.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, LifecycleHandler, ModelConfig};
use ish_harness::{MetricsCreateRequest, MetricsInterceptor, MetricsObserverRequest, MetricsSnapshotRequest};
use ish_harness::{ObservedEntityType, ObservedEvent};
use ish_harness::{OTelInterceptor, OtelExporterCreateRequest, OtelExporterObserverRequest};
use serde_json::Value;

let metrics = MetricsInterceptor::create(&client, MetricsCreateRequest::default())?;
let traces = OTelInterceptor::create(
    &client,
    OtelExporterCreateRequest { export_to_memory: Some(true), ..Default::default() },
)?;

let metrics_observer = metrics
    .observer(MetricsObserverRequest {
        events: Some(vec![ObservedEvent::AFTER_MODEL, ObservedEvent::AFTER_TOOL]),
        entity_types: Some(vec![ObservedEntityType::MODEL, ObservedEntityType::TOOL]),
        ..Default::default()
    })?
    .observer
    .ok_or("no metrics observer")?;
let traces_observer = traces
    .observer(OtelExporterObserverRequest::default())?
    .observer
    .ok_or("no trace observer")?;

let request = AgentRunRequest {
    agent_name: Some("observed_assistant".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Summarize system health.".into()),
    lifecycle_observers: Some(vec![metrics_observer, traces_observer]),
    ..Default::default()
};
let handlers = AgentHandlers {
    lifecycle: Some(LifecycleHandler::blocking(|request, _cancel| {
        println!("{:?}", request.event);
        Ok(Value::Null)
    })),
    ..Default::default()
};
let response = client.agent_run(request, handlers, None)?;
let calls = metrics.snapshot(MetricsSnapshotRequest::default())?.calls;
println!("{} {:?}", response.content.unwrap_or_default(), calls);

metrics.close()?;
traces.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
metrics, err := ish.MetricsInterceptor{}.Create(client, ish.MetricsCreateRequest{})
if err != nil {
	panic(err)
}
defer metrics.Close()
traces, err := ish.OTelInterceptor{}.Create(client, ish.OtelExporterCreateRequest{ExportToMemory: new(true)})
if err != nil {
	panic(err)
}
defer traces.Close()

metricsObserver, err := metrics.Observer(ish.MetricsObserverRequest{
	Events:      []ish.ObservedEvent{ish.ObservedEventAfterModel, ish.ObservedEventAfterTool},
	EntityTypes: []ish.ObservedEntityType{ish.ObservedEntityTypeModel, ish.ObservedEntityTypeTool},
})
if err != nil {
	panic(err)
}
tracesObserver, err := traces.Observer(ish.OtelExporterObserverRequest{})
if err != nil {
	panic(err)
}

lifecycle := ish.LifecycleHandler{}.Blocking(func(request ish.LifecycleRequest, cancellation *ish.Cancellation) (any, error) {
	fmt.Println(*request.Event)
	return nil, nil
})
response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:          new("observed_assistant"),
	Model:              &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt:         new("Summarize system health."),
	LifecycleObservers: []ish.LifecycleObserver{*metricsObserver.Observer, *tracesObserver.Observer},
}, ish.AgentHandlers{Lifecycle: &lifecycle}, nil)
if err != nil {
	panic(err)
}
snapshot, err := metrics.Snapshot(ish.MetricsSnapshotRequest{})
if err != nil {
	panic(err)
}
fmt.Println(*response.Content, snapshot.Calls)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var metrics = MetricsInterceptor.Create(client, new MetricsCreateRequest());
using var traces = OTelInterceptor.Create(client, new OtelExporterCreateRequest { ExportToMemory = true });

var metricsObserver = metrics.Observer(new MetricsObserverRequest
{
    Events = [ObservedEvent.AfterModel, ObservedEvent.AfterTool],
    EntityTypes = [ObservedEntityType.Model, ObservedEntityType.Tool],
}).Observer!;
var tracesObserver = traces.Observer(new OtelExporterObserverRequest()).Observer!;

var handlers = new AgentHandlers
{
    Lifecycle = LifecycleHandler.Blocking((request, cancellation) =>
    {
        Console.WriteLine(request.Event);
        return default;
    }),
};
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "observed_assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Summarize system health.",
    LifecycleObservers = [metricsObserver, tracesObserver],
}, handlers);
Console.WriteLine($"{response.Content} {metrics.Snapshot(new MetricsSnapshotRequest()).Calls}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var metrics = MetricsInterceptor.create(client, new MetricsCreateRequest());
     var traces = OTelInterceptor.create(client, new OtelExporterCreateRequest().withExportToMemory(true))) {
  var metricsObserver = metrics.observer(new MetricsObserverRequest()
      .withEvents(List.of(ObservedEvent.AFTER_MODEL, ObservedEvent.AFTER_TOOL))
      .withEntityTypes(List.of(ObservedEntityType.MODEL, ObservedEntityType.TOOL))).getObserver();
  var tracesObserver = traces.observer(new OtelExporterObserverRequest()).getObserver();

  var handlers = new AgentHandlers().withLifecycle(LifecycleHandler.blocking((request, cancel) -> {
    System.out.println(request.getEvent());
    return null;
  }));
  var request = new AgentRunRequest()
      .withAgentName("observed_assistant")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withUserPrompt("Summarize system health.")
      .withLifecycleObservers(List.of(metricsObserver, tracesObserver));
  var response = client.agentRun(request, handlers);
  System.out.println(response.getContent() + " " + metrics.snapshot(new MetricsSnapshotRequest()).getCalls());
}
```

</TabItem>
</Tabs>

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
callback can observe the event or return the `LifecycleContext` members it wants
to replace where the callback contract permits mutation. Use Rust-backed
guardrail and permission operations for their shared decisions. Metrics and
OpenTelemetry sinks are attached with `lifecycle_observers`; arbitrary
application callbacks remain explicit host handlers.

---

## Core topics

1. **[Safety checks](./guardrails)**: Review prompts, tool arguments, and results; limit access to sensitive files and commands; and protect credentials.
2. **[Monitoring](./observability)**: Measure model and tool use, follow a run across services, and optionally send trace records to an observability service.
