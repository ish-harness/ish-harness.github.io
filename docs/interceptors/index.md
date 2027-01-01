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

A callback is a plain function set as the `on_lifecycle` member of the `Agent`
(`OnLifecycle` in Go and C#, `withOnLifecycle(...)` in Java,
`.on_lifecycle(...)` in Rust). There is no wrapper type: the member holds the
function itself, and `agent.run(prompt)` (or `agent.stream(prompt)`) calls it.
The function receives a `types.LifecycleRequest` with the `event`, the
`context` and, for `model_chunk`, the `chunk`.

These callbacks are host functions invoked by Rust, not a language-side
interceptor registry.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent


def observe(request):
    if request.event == "after_model":
        print("Model finished:", request.context.entity_name, request.context.duration_ms)
    return None


agent = Agent(
    name="instrumented_assistant",
    model="openai:gpt-4o-mini",
    on_lifecycle=observe,
)
print(agent.run("Summarize system health.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  name: "instrumented_assistant",
  model: "openai:gpt-4o-mini",
  on_lifecycle: (request) => {
    if (request.event === "after_model") {
      console.log("Model finished:", request.context?.entity_name, request.context?.duration_ms);
    }
    return null;
  },
});
console.log(agent.run("Summarize system health.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{LifecycleEvent, LifecycleRequest};
use ish_harness::Agent;
use serde_json::Value;

fn observe(request: LifecycleRequest) -> Result<Value, Error> {
    if request.event == LifecycleEvent::AFTER_MODEL {
        println!("Model finished: {:?} {:?}", request.context.entity_name, request.context.duration_ms);
    }
    Ok(Value::Null)
}

fn main() -> Result<(), Error> {
    let agent = Agent::new()
        .name("instrumented_assistant")
        .model("openai:gpt-4o-mini")
        .on_lifecycle(observe);
    println!("{}", agent.run("Summarize system health.")?.content);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func observe(request types.LifecycleRequest) (any, error) {
	if request.Event == "after_model" && request.Context.DurationMs != nil {
		fmt.Println("Model finished:", request.Context.EntityName, *request.Context.DurationMs)
	}
	return nil, nil
}

func main() {
	agent := ish.Agent{
		Name:        new("instrumented_assistant"),
		Model:       "openai:gpt-4o-mini",
		OnLifecycle: observe,
	}
	fmt.Println(must(agent.Run("Summarize system health.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var agent = new Agent
{
    Name = "instrumented_assistant",
    Model = "openai:gpt-4o-mini",
    OnLifecycle = request =>
    {
        if (request.Event == LifecycleEvent.AfterModel)
        {
            Console.WriteLine($"Model finished: {request.Context?.EntityName} {request.Context?.DurationMs}");
        }
        return null!;
    },
};
Console.WriteLine(agent.Run("Summarize system health.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class Lifecycle {
    static Object observe(LifecycleRequest request) {
        if (LifecycleEvent.AFTER_MODEL.equals(request.getEvent())) {
            var context = request.getContext();
            System.out.println("Model finished: " + context.getEntityName() + " " + context.getDurationMs());
        }
        return null;
    }

    public static void main(String[] argv) throws Exception {
        var agent = new Agent()
            .withName("instrumented_assistant")
            .withModel("openai:gpt-4o-mini")
            .withOnLifecycle(request -> observe(request));
        System.out.println(agent.run("Summarize system health.").getContent());
    }
}
```

</TabItem>
</Tabs>

The function returns nothing (`None`, `null`, `Value::Null` or `nil`) to
leave the context unchanged. To change it, return an object that names only the
`LifecycleContext` members to replace; see
[Sanitize tool arguments](./guardrails#sanitize-tool-arguments). A function that
throws or returns an error fails the run with the `lifecycle_hook_failed` error.

All six SDKs expose lifecycle callbacks for model and tool events. The host
callback runs first. Built-in metrics and OpenTelemetry sinks can also be
composed on an agent; Rust applies their filters and forwards eligible
events to them after the host callback. The built-in sinks record `after_model`,
`after_tool`, `model_error`, and `tool_error` events.

### Compose Rust-managed observers

Build a `Metrics` or `OtelExporter` value, then put its `observer(...)` result,
with optional `events` and `entity_types` filters, in the agent's
`lifecycle_observers` member. `observer(...)` returns the `LifecycleObserver`
entry itself.

Rust owns observer ordering, filtering, and event delivery. Keep the objects
alive until the agent run has finished. The
[Observability](./observability) page shows each one on its own.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Metrics, OtelExporter

metrics = Metrics()
traces = OtelExporter(export_to_memory=True)

agent = Agent(
    name="observed_assistant",
    model="openai:gpt-4o-mini",
    lifecycle_observers=[
        metrics.observer(events=["after_model", "after_tool"], entity_types=["model", "tool"]),
        traces.observer(),
    ],
    on_lifecycle=lambda request: print(request.event),
)
print(agent.run("Summarize system health.").content)
print(metrics.snapshot())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Metrics, OtelExporter } from "ish-harness";

const metrics = new Metrics();
const traces = new OtelExporter({ export_to_memory: true });

const agent = new Agent({
  name: "observed_assistant",
  model: "openai:gpt-4o-mini",
  lifecycle_observers: [
    metrics.observer({ events: ["after_model", "after_tool"], entity_types: ["model", "tool"] }),
    traces.observer(),
  ],
  on_lifecycle: (request) => {
    console.log(request.event);
    return null;
  },
});
console.log(agent.run("Summarize system health.").content);
console.log(metrics.snapshot());
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{LifecycleRequest, MetricsObserverRequest, ObservedEntityType, ObservedEvent};
use ish_harness::{Agent, Metrics, OtelExporter, OtelExporterOptions};
use serde_json::Value;

fn main() -> Result<(), Error> {
    let metrics = Metrics::new()?;
    let traces = OtelExporter::new(OtelExporterOptions::new().export_to_memory(true))?;

    let metrics_observer = metrics.observer_with(
        MetricsObserverRequest::new()
            .events([ObservedEvent::AFTER_MODEL, ObservedEvent::AFTER_TOOL])
            .entity_types([ObservedEntityType::MODEL, ObservedEntityType::TOOL]),
    )?;
    let agent = Agent::new()
        .name("observed_assistant")
        .model("openai:gpt-4o-mini")
        .lifecycle_observers([metrics_observer, traces.observer()?])
        .on_lifecycle(|request: LifecycleRequest| -> Result<Value, Error> {
            println!("{:?}", request.event);
            Ok(Value::Null)
        });
    println!("{}", agent.run("Summarize system health.")?.content);
    println!("{:?}", metrics.snapshot()?);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	metrics := must(ish.NewMetrics())
	traces := must(ish.NewOtelExporter(ish.OtelExporterOptions{ExportToMemory: true}))

	agent := ish.Agent{
		Name:  new("observed_assistant"),
		Model: "openai:gpt-4o-mini",
		LifecycleObservers: []types.LifecycleObserver{
			must(metrics.ObserverWith(types.MetricsObserverRequest{
				Events:      []types.ObservedEvent{"after_model", "after_tool"},
				EntityTypes: []types.ObservedEntityType{"model", "tool"},
			})),
			must(traces.Observer()),
		},
		OnLifecycle: func(request types.LifecycleRequest) (any, error) {
			fmt.Println(request.Event)
			return nil, nil
		},
	}
	fmt.Println(must(agent.Run("Summarize system health.")).Content)
	fmt.Println(must(metrics.Snapshot()))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var metrics = new Metrics();
var traces = new OtelExporter(exportToMemory: true);

var agent = new Agent
{
    Name = "observed_assistant",
    Model = "openai:gpt-4o-mini",
    LifecycleObservers =
    [
        metrics.Observer(
            events: [ObservedEvent.AfterModel, ObservedEvent.AfterTool],
            entityTypes: [ObservedEntityType.Model, ObservedEntityType.Tool]),
        traces.Observer(),
    ],
    OnLifecycle = request =>
    {
        Console.WriteLine(request.Event);
        return null!;
    },
};
Console.WriteLine(agent.Run("Summarize system health.").Content);
Console.WriteLine(metrics.Snapshot());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;

public final class Observers {
    public static void main(String[] argv) throws Exception {
        var metrics = new Metrics();
        var traces = new OtelExporter(new OtelExporterOptions().withExportToMemory(true));

        var agent = new Agent()
            .withName("observed_assistant")
            .withModel("openai:gpt-4o-mini")
            .withLifecycleObservers(List.of(
                metrics.observer(new MetricsObserverRequest()
                    .withEvents(List.of(ObservedEvent.AFTER_MODEL, ObservedEvent.AFTER_TOOL))
                    .withEntityTypes(List.of(ObservedEntityType.MODEL, ObservedEntityType.TOOL))),
                traces.observer()))
            .withOnLifecycle(request -> {
                System.out.println(request.getEvent());
                return null;
            });
        System.out.println(agent.run("Summarize system health.").getContent());
        System.out.println(metrics.snapshot());
    }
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

Lifecycle events are selected and dispatched by the Rust runner. An
`on_lifecycle` function can observe the event or return the `LifecycleContext`
members it wants to replace where the callback contract permits mutation. Use
the Rust-backed `Guardrail` and `Permissions` classes for their shared
decisions. Metrics and OpenTelemetry sinks are attached with the agent's
`lifecycle_observers` member; application callbacks are plain functions set on
the agent (`on_lifecycle`, and `policy_handler` for policy decisions).

---

## Core topics

1. **[Safety checks](./guardrails)**: Review prompts, tool arguments, and results; limit access to sensitive files and commands; and protect credentials.
2. **[Monitoring](./observability)**: Measure model and tool use, follow a run across services, and optionally send trace records to an observability service.
