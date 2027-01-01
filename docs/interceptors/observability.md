---
id: observability
title: Observability
description: "Inspect agent activity, timing, and model usage with ISH observability integrations."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Observability

Observability helps answer three questions: what did the agent do, how long did
each step take, and how much did model usage cost? ISH can record a timeline of
model and tool activity, collect usage and timing totals, send run details to a
monitoring service, and enforce configured limits. You can enable only the
pieces your application needs. A trace is the connected timeline for one run;
each timed item in that timeline is called a span by common monitoring tools.

## Trace privacy and run budgets

```mermaid
flowchart LR
    Request["Agent run"] --> Spans["Model and tool activity"]
    Spans --> Metrics["Latency and usage metrics"]
    Spans --> Privacy["Apply export privacy settings"]
    Privacy --> Export["Optional monitoring service"]
    Metrics --> Budget["Check configured limits"]
    Budget -->|Within limits| Continue["Continue the run"]
    Budget -->|Limit reached| Stop["Stop or summarize, as configured"]
```

## Warnings on stderr

What ish could not do and nobody was waiting for is written to stderr as one line, `ish: warning: ...`, with secrets
hidden. Examples are an approval webhook that was not sent, a failed OTel export, a rejected MCP tool, and a close or
release whose error no caller can read. A program that sets its own Rust `tracing` subscriber gets these there
instead.

A failure to close at the end of a scope or loop never replaces what the body raised. C# `Dispose`, a `using` block and
a stream loop left early report it as a warning; `Close` raises it. Python makes it the `__cause__` of what a `with`
block raised, Java adds it as suppressed, TypeScript's `using` throws a `SuppressedError`, and a loop left early
reports it as a warning in every SDK.

## Control repeated calls

A run that keeps making the same tool call with the same result is told so: the model gets one note in the tool result, and the run goes on. To stop such a run, call a `CycleDetector` in your own code or set `max_turns`. Use cost limits when the model or provider supplies enough pricing information to estimate spend; ISH rejects incomplete or invalid cost data rather than treating it as zero.

| Control | Purpose |
| --- | --- |
| `circuit_breaker_threshold` | Number of identical consecutive calls, with the same result, after which the model gets the note (default 3; a value under 2 counts as 2). It never stops the run; `enable_circuit_breaker` set to false turns it off |
| `CycleDetector` | Rust-backed repeated-call detector you call explicitly (`record`, `before_tool`, `history`) |
| `max_cost_usd` | Caps estimated model cost for a run |
| `max_total_tokens` | Caps token use across model calls |

## Measure latency

All six SDKs provide a shared metrics collector, `Metrics`. It records model
and tool calls, errors, usage, and elapsed time. Build it with `Metrics()`, add
the observer that `observer()` returns to the agent's `lifecycle_observers`,
and read the totals with `snapshot()`. Pass the optional `events` and
`entity_types` to `observer` to filter which events it receives. To feed
measurements from your own host code, the collector also has
`record_call(entity_type)` and `record_error()`.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Metrics

metrics = Metrics()
agent = Agent(
    name="profiled_assistant",
    model="openai:gpt-4o-mini",
    lifecycle_observers=[metrics.observer()],
)
result = agent.run("Check workspace status.")
print(result.content, metrics.snapshot())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Metrics } from "ish-harness";

const metrics = new Metrics();
const agent = new Agent({
  name: "profiled_assistant",
  model: "openai:gpt-4o-mini",
  lifecycle_observers: [metrics.observer()],
});
const result = agent.run("Check workspace status.");
console.log(result.content, metrics.snapshot());
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Metrics};

fn main() -> Result<(), Error> {
    let metrics = Metrics::new()?;
    let agent = Agent::new()
        .name("profiled_assistant")
        .model("openai:gpt-4o-mini")
        .lifecycle_observers([metrics.observer()?]);
    let result = agent.run("Check workspace status.")?;
    println!("{} {:?}", result.content, metrics.snapshot()?);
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
	agent := ish.Agent{
		Name:               new("profiled_assistant"),
		Model:              "openai:gpt-4o-mini",
		LifecycleObservers: []types.LifecycleObserver{must(metrics.Observer())},
	}
	result := must(agent.Run("Check workspace status."))
	fmt.Println(result.Content, must(metrics.Snapshot()))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var metrics = new Metrics();
var agent = new Agent
{
    Name = "profiled_assistant",
    Model = "openai:gpt-4o-mini",
    LifecycleObservers = [metrics.Observer()],
};
var result = agent.Run("Check workspace status.");
Console.WriteLine($"{result.Content} {metrics.Snapshot()}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

public final class MeasureLatency {
    public static void main(String[] argv) throws Exception {
        var metrics = new Metrics();
        var agent = new Agent()
            .withName("profiled_assistant")
            .withModel("openai:gpt-4o-mini")
            .withLifecycleObservers(List.of(metrics.observer()));
        var result = agent.run("Check workspace status.");
        System.out.println(result.getContent() + " " + metrics.snapshot());
    }
}
```

</TabItem>
</Tabs>

---

## Set model call limits

Limit the number of agent turns with the Rust-owned `max_turns` member. This
caps turns; it is not an exact count of provider requests when retries or other
model behavior are involved. For a hard limit on model requests, count
`before_model` events in the agent's `on_lifecycle` function and fail when the
budget is spent; the run then fails with the `lifecycle_hook_failed` error.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent

MAX_CALLS = 5
calls = 0


def enforce_budget(request):
    global calls
    if request.event == "before_model":
        calls += 1
        if calls > MAX_CALLS:
            raise RuntimeError(f"Execution aborted: exceeded model call budget of {MAX_CALLS}.")
    return None


agent = Agent(
    name="bounded_assistant",
    model="openai:gpt-4o-mini",
    max_turns=5,
    on_lifecycle=enforce_budget,
)
print(agent.run("Analyze dependencies.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const maxCalls = 5;
let modelCalls = 0;

const agent = new Agent({
  name: "bounded_assistant",
  model: "openai:gpt-4o-mini",
  max_turns: 5,
  on_lifecycle: (request) => {
    if (request.event === "before_model") {
      modelCalls += 1;
      if (modelCalls > maxCalls) {
        throw new Error(`Execution aborted: exceeded model call budget of ${maxCalls}.`);
      }
    }
    return null;
  },
});
console.log(agent.run("Analyze dependencies.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::sync::atomic::{AtomicUsize, Ordering};

use ish_harness::errors::Error;
use ish_harness::types::{LifecycleEvent, LifecycleRequest};
use ish_harness::Agent;
use serde_json::Value;

const MAX_CALLS: usize = 5;

fn main() -> Result<(), Error> {
    let calls = AtomicUsize::new(0);
    let agent = Agent::new()
        .name("bounded_assistant")
        .model("openai:gpt-4o-mini")
        .max_turns(5)
        .on_lifecycle(move |request: LifecycleRequest| -> Result<Value, Error> {
            if request.event == LifecycleEvent::BEFORE_MODEL && calls.fetch_add(1, Ordering::SeqCst) + 1 > MAX_CALLS {
                return Err(Error::new(
                    format!("Execution aborted: exceeded model call budget of {MAX_CALLS}."),
                    None,
                    Default::default(),
                    None,
                ));
            }
            Ok(Value::Null)
        });
    println!("{}", agent.run("Analyze dependencies.")?.content);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"
	"sync/atomic"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

const maxCalls = 5

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	var calls atomic.Int32
	agent := ish.Agent{
		Name:     new("bounded_assistant"),
		Model:    "openai:gpt-4o-mini",
		MaxTurns: new(5),
		OnLifecycle: func(request types.LifecycleRequest) (any, error) {
			if request.Event == "before_model" && calls.Add(1) > maxCalls {
				return nil, fmt.Errorf("Execution aborted: exceeded model call budget of %d.", maxCalls)
			}
			return nil, nil
		},
	}
	fmt.Println(must(agent.Run("Analyze dependencies.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

const int maxCalls = 5;
var calls = 0;

var agent = new Agent
{
    Name = "bounded_assistant",
    Model = "openai:gpt-4o-mini",
    MaxTurns = 5,
    OnLifecycle = request =>
    {
        if (request.Event == LifecycleEvent.BeforeModel && Interlocked.Increment(ref calls) > maxCalls)
        {
            throw new InvalidOperationException($"Execution aborted: exceeded model call budget of {maxCalls}.");
        }
        return null!;
    },
};
Console.WriteLine(agent.Run("Analyze dependencies.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.concurrent.atomic.AtomicInteger;

public final class ModelCallBudget {
    public static void main(String[] argv) throws Exception {
        final int maxCalls = 5;
        var calls = new AtomicInteger();
        var agent = new Agent()
            .withName("bounded_assistant")
            .withModel("openai:gpt-4o-mini")
            .withMaxTurns(5)
            .withOnLifecycle(request -> {
                if (LifecycleEvent.BEFORE_MODEL.equals(request.getEvent()) && calls.incrementAndGet() > maxCalls) {
                    throw new IllegalStateException("Execution aborted: exceeded model call budget of " + maxCalls + ".");
                }
                return null;
            });
        System.out.println(agent.run("Analyze dependencies.").getContent());
    }
}
```

</TabItem>
</Tabs>

---

## Send run details to monitoring tools

`ish` can send run timelines to Langfuse and other services that accept the
OpenTelemetry format, a common format for monitoring data. The monitoring
service stores and displays the run details it receives. You can inspect the
order and timing of model and tool activity without changing the agent's model
or tools.

```mermaid
flowchart LR
    Run["Agent run"] --> Model["Model activity"]
    Run --> Tools["Tool activity"]
    Model --> Export["Optional monitoring service"]
    Tools --> Export
```

| `trace_export_data` setting | What gets sent | When to use it |
| --- | --- | --- |
| `"none"` | Omits prompt, tool input, and result values from exported details | When those values may contain sensitive information |
| `"digest"` (default) | Sends short previews; long text and large lists are shortened | For routine troubleshooting with limited detail |
| `"full"` | Sends complete prompt, tool input, and result values | Only when full content is needed and the destination is trusted |

![Example Langfuse trace view from Langfuse's documentation. This is a generic Langfuse example, not a screenshot of an ISH run.](https://langfuse.com/images/docs/observability/first-trace-python.png)

_Example trace detail from the [Langfuse tracing guide](https://langfuse.com/docs/observability/get-started). The screenshot illustrates Langfuse's interface; data shown is not produced by ISH._

### Key capabilities

1. **Run order and timing:** exported records show the order and duration of model and tool activity.
2. **Input and output detail:** the `trace_export_data` setting controls how much prompt, tool input, and result content is sent.
3. **Context activity:** context tool calls can appear in the timeline when they emit activity events. The default `digest` mode may omit some stored values.

The default `trace_export_data="digest"` shortens long values but can still
send complete short values. It does not guarantee that sensitive information is
hidden. Choose `"none"` when exported prompt, tool input, and result content
must be excluded. Choose `"full"` only when the destination is trusted and you
need complete values for debugging.

### Configuration example

Set your Langfuse project credentials and host in the environment, build an
`OtelExporter` with the `langfuse` preset, and add the observer that its
`observer()` method returns to the agent's `lifecycle_observers`.

```bash
export LANGFUSE_PUBLIC_KEY="pk-lf-..."
export LANGFUSE_SECRET_KEY="sk-lf-..."
export LANGFUSE_HOST="https://cloud.langfuse.com"
```

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```python
from ish import Agent, OtelExporter

traces = OtelExporter(preset="langfuse", service_name="finance-workflow", trace_export_data="digest", genai=True)
agent = Agent(
    name="financial_analyst",
    model="openai:gpt-4o",
    lifecycle_observers=[traces.observer()],
)
print(agent.run("Analyze Q4 performance and save key metrics.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```typescript
import { Agent, OtelExporter } from "ish-harness";

const traces = new OtelExporter({
  preset: "langfuse",
  service_name: "finance-workflow",
  trace_export_data: "digest",
  genai: true,
});
const agent = new Agent({
  name: "financial_analyst",
  model: "openai:gpt-4o",
  lifecycle_observers: [traces.observer()],
});
console.log(agent.run("Analyze Q4 performance and save key metrics.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, OtelExporter, OtelExporterOptions};

fn main() -> Result<(), Error> {
    let traces = OtelExporter::new(OtelExporterOptions::new()
        .preset("langfuse")
        .service_name("finance-workflow")
        .trace_export_data("digest")
        .genai(true))?;
    let agent = Agent::new()
        .name("financial_analyst")
        .model("openai:gpt-4o")
        .lifecycle_observers([traces.observer()?]);
    println!("{}", agent.run("Analyze Q4 performance and save key metrics.")?.content);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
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
	traces := must(ish.NewOtelExporter(ish.OtelExporterOptions{Preset: "langfuse", ServiceName: new("finance-workflow"), TraceExportData: "digest", Genai: true}))
	agent := ish.Agent{
		Name:               new("financial_analyst"),
		Model:              "openai:gpt-4o",
		LifecycleObservers: []types.LifecycleObserver{must(traces.Observer())},
	}
	fmt.Println(must(agent.Run("Analyze Q4 performance and save key metrics.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```csharp
using Ish.Harness;

var traces = new OtelExporter(
    preset: "langfuse",
    serviceName: "finance-workflow",
    traceExportData: "digest",
    genai: true);
var agent = new Agent
{
    Name = "financial_analyst",
    Model = "openai:gpt-4o",
    LifecycleObservers = [traces.Observer()],
};
Console.WriteLine(agent.Run("Analyze Q4 performance and save key metrics.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```java
import io.github.ishharness.*;
import java.util.List;

public final class LangfuseExport {
    public static void main(String[] argv) throws Exception {
        var traces = new OtelExporter(new OtelExporterOptions()
            .withPreset("langfuse")
            .withServiceName("finance-workflow")
            .withTraceExportData("digest")
            .withGenai(true));
        var agent = new Agent()
            .withName("financial_analyst")
            .withModel("openai:gpt-4o")
            .withLifecycleObservers(List.of(traces.observer()));
        System.out.println(agent.run("Analyze Q4 performance and save key metrics.").getContent());
    }
}
```

</TabItem>
</Tabs>

To inspect the spans without a monitoring service, set `export_to_memory` and
read them back with `exported_spans()`:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, OtelExporter

traces = OtelExporter(service_name="finance-workflow", trace_export_data="digest", export_to_memory=True)
agent = Agent(
    name="financial_analyst",
    model="openai:gpt-4o-mini",
    lifecycle_observers=[traces.observer()],
)
agent.run("Analyze Q4 performance and save key metrics.")
print(traces.exported_spans())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, OtelExporter } from "ish-harness";

const traces = new OtelExporter({
  service_name: "finance-workflow",
  trace_export_data: "digest",
  export_to_memory: true,
});
const agent = new Agent({
  name: "financial_analyst",
  model: "openai:gpt-4o-mini",
  lifecycle_observers: [traces.observer()],
});
agent.run("Analyze Q4 performance and save key metrics.");
console.log(traces.exportedSpans());
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, OtelExporter, OtelExporterOptions};

fn main() -> Result<(), Error> {
    let traces = OtelExporter::new(OtelExporterOptions::new()
        .service_name("finance-workflow")
        .trace_export_data("digest")
        .export_to_memory(true))?;
    let agent = Agent::new()
        .name("financial_analyst")
        .model("openai:gpt-4o-mini")
        .lifecycle_observers([traces.observer()?]);
    agent.run("Analyze Q4 performance and save key metrics.")?;
    println!("{:?}", traces.exported_spans()?);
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
	traces := must(ish.NewOtelExporter(ish.OtelExporterOptions{ServiceName: new("finance-workflow"), TraceExportData: "digest", ExportToMemory: true}))
	agent := ish.Agent{
		Name:               new("financial_analyst"),
		Model:              "openai:gpt-4o-mini",
		LifecycleObservers: []types.LifecycleObserver{must(traces.Observer())},
	}
	must(agent.Run("Analyze Q4 performance and save key metrics."))
	fmt.Println(must(traces.ExportedSpans()))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var traces = new OtelExporter(
    serviceName: "finance-workflow",
    traceExportData: "digest",
    exportToMemory: true);
var agent = new Agent
{
    Name = "financial_analyst",
    Model = "openai:gpt-4o-mini",
    LifecycleObservers = [traces.Observer()],
};
agent.Run("Analyze Q4 performance and save key metrics.");
Console.WriteLine(traces.ExportedSpans());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

public final class InMemorySpans {
    public static void main(String[] argv) throws Exception {
        var traces = new OtelExporter(new OtelExporterOptions()
            .withServiceName("finance-workflow")
            .withTraceExportData("digest")
            .withExportToMemory(true));
        var agent = new Agent()
            .withName("financial_analyst")
            .withModel("openai:gpt-4o-mini")
            .withLifecycleObservers(List.of(traces.observer()));
        agent.run("Analyze Q4 performance and save key metrics.");
        System.out.println(traces.exportedSpans());
    }
}
```

</TabItem>
</Tabs>

### Exporter presets

Pass `preset` when you build the `OtelExporter`; its `describe()` method
returns the endpoint, headers, and export settings Rust resolved, and
`genai_enabled` reports whether GenAI span attributes are on.

| Preset | Default Endpoint | Authentication Header |
| --- | --- | --- |
| `"langfuse"` | `{LANGFUSE_HOST}/api/public/otel/v1/traces` (defaults `LANGFUSE_HOST` to `http://localhost:3000`) | HTTP Basic auth (`LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY`) |
| `"langtrace"` | `https://api.langtrace.ai/api/trace` | `x-api-key` |
| `"phoenix"` | `http://localhost:6006/v1/traces` | None by default |
| Default monitoring collector | `http://localhost:4318/v1/traces` | Custom headers if configured |

Set `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, and `LANGFUSE_HOST` in the environment before running the Langfuse example above. See [Langfuse's OpenTelemetry setup guide](https://langfuse.com/docs/observability/features/opentelemetry) for region endpoints and project-key details.
