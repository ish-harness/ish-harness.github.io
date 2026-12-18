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

## Control repeated calls

Use repeated-call detection to stop a run that keeps making the same tool call. Use cost limits when the model or provider supplies enough pricing information to estimate spend; ISH rejects incomplete or invalid cost data rather than treating it as zero.

| Control | Purpose |
| --- | --- |
| `circuit_breaker_threshold` | Number of identical consecutive tool calls that trip the circuit breaker (Rust default 3) |
| `CycleDetector` | Rust-backed repeated-call detector you call explicitly (`record_event`, `before_tool`, `history`) |
| `max_cost_usd` | Caps estimated model cost for a run |
| `max_total_tokens` | Caps token use across model calls |

## Measure latency

All six SDKs provide a shared metrics collector, `MetricsInterceptor`. It
records model and tool calls, errors, usage, and elapsed time. Create it with
`MetricsInterceptor.create(client, request)`, pass `observer(...).observer` in the
run request's `lifecycle_observers`, and read the totals with `snapshot(...)`.
Set the optional `events` and `entity_types` members of the observer request to
filter which events it receives. To feed events from your own host code, the
collector also has `on_lifecycle`, `record_call`, and `record_error`.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, MetricsCreateRequest, MetricsInterceptor, MetricsObserverRequest, ProviderKind
from ish import MetricsSnapshotRequest, ModelConfig

metrics = MetricsInterceptor.create(client, MetricsCreateRequest())
observer = metrics.observer(MetricsObserverRequest()).observer
assert observer is not None

request = AgentRunRequest(
    agent_name="profiled_assistant",
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    user_prompt="Check workspace status.",
    lifecycle_observers=[observer],
)
response = client.agent_run(request, AgentHandlers())

snapshot = metrics.snapshot(MetricsSnapshotRequest())
print(response.content, snapshot.calls, snapshot.errors, snapshot.total_duration_ms)
metrics.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, MetricsInterceptor } from "ish-harness";

const client = IshClient.open({});
const metrics = MetricsInterceptor.create(client, {});
const observer = metrics.observer({}).observer!;

const response = client.agentRun(
  {
    agent_name: "profiled_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    user_prompt: "Check workspace status.",
    lifecycle_observers: [observer],
  },
  {},
);

const snapshot = metrics.snapshot({});
console.log(response.content, snapshot.calls, snapshot.errors, snapshot.total_duration_ms);
metrics.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, MetricsCreateRequest, MetricsInterceptor, MetricsObserverRequest};
use ish_harness::{MetricsSnapshotRequest, ModelConfig};

let metrics = MetricsInterceptor::create(&client, MetricsCreateRequest::default())?;
let observer = metrics.observer(MetricsObserverRequest::default())?.observer.ok_or("no metrics observer")?;

let request = AgentRunRequest {
    agent_name: Some("profiled_assistant".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Check workspace status.".into()),
    lifecycle_observers: Some(vec![observer]),
    ..Default::default()
};
let response = client.agent_run(request, AgentHandlers::default(), None)?;

let snapshot = metrics.snapshot(MetricsSnapshotRequest::default())?;
println!(
    "{:?} {:?} {:?} {:?}",
    response.content, snapshot.calls, snapshot.errors, snapshot.total_duration_ms
);
metrics.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
metrics, err := ish.MetricsInterceptor{}.Create(client, ish.MetricsCreateRequest{})
if err != nil {
	panic(err)
}
defer metrics.Close()
observer, err := metrics.Observer(ish.MetricsObserverRequest{})
if err != nil {
	panic(err)
}

response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:          new("profiled_assistant"),
	Model:              &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt:         new("Check workspace status."),
	LifecycleObservers: []ish.LifecycleObserver{*observer.Observer},
}, ish.AgentHandlers{}, nil)
if err != nil {
	panic(err)
}

snapshot, err := metrics.Snapshot(ish.MetricsSnapshotRequest{})
if err != nil {
	panic(err)
}
fmt.Println(*response.Content, snapshot.Calls, *snapshot.Errors, *snapshot.TotalDurationMs)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var metrics = MetricsInterceptor.Create(client, new MetricsCreateRequest());
var observer = metrics.Observer(new MetricsObserverRequest()).Observer!;

var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "profiled_assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Check workspace status.",
    LifecycleObservers = [observer],
}, new AgentHandlers());

var snapshot = metrics.Snapshot(new MetricsSnapshotRequest());
Console.WriteLine($"{response.Content} {snapshot.Calls} {snapshot.Errors} {snapshot.TotalDurationMs}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var metrics = MetricsInterceptor.create(client, new MetricsCreateRequest())) {
  var observer = metrics.observer(new MetricsObserverRequest()).getObserver();

  var request = new AgentRunRequest()
      .withAgentName("profiled_assistant")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withUserPrompt("Check workspace status.")
      .withLifecycleObservers(List.of(observer));
  var response = client.agentRun(request, new AgentHandlers());

  var snapshot = metrics.snapshot(new MetricsSnapshotRequest());
  System.out.println(response.getContent() + " " + snapshot.getCalls() + " " + snapshot.getErrors() + " "
      + snapshot.getTotalDurationMs());
}
```

</TabItem>
</Tabs>

---

## Set model call limits

Limit the number of agent turns with the Rust-owned `max_turns` option. This
caps turns; it is not an exact count of provider requests when retries or other
model behavior are involved. For a hard limit on model requests, count
`before_model` events in a lifecycle handler and throw when the budget is spent;
the run then fails with the `lifecycle_hook_failed` error.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, LifecycleEvent, LifecycleHandler, ModelConfig, ProviderKind


MAX_CALLS = 5
calls = 0


def enforce_budget(request, cancellation):
    global calls
    if request.event == LifecycleEvent.BEFORE_MODEL:
        calls += 1
        if calls > MAX_CALLS:
            raise RuntimeError(f"Execution aborted: exceeded model call budget of {MAX_CALLS}.")
    return None


request = AgentRunRequest(
    agent_name="bounded_assistant",
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    user_prompt="Analyze dependencies.",
    max_turns=5,
)
handlers = AgentHandlers(lifecycle=LifecycleHandler.blocking(enforce_budget))
print(client.agent_run(request, handlers).content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { LifecycleEvent, LifecycleHandler } from "ish-harness";

const maxCalls = 5;
let modelCalls = 0;

const budget = LifecycleHandler.blocking((request) => {
  if (request.event === LifecycleEvent.BEFORE_MODEL) {
    modelCalls += 1;
    if (modelCalls > maxCalls) {
      throw new Error(`Execution aborted: exceeded model call budget of ${maxCalls}.`);
    }
  }
  return null;
});
const response = client.agentRun(
  {
    agent_name: "bounded_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    user_prompt: "Analyze dependencies.",
    max_turns: 5,
  },
  { lifecycle: budget },
);
console.log(response.content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::sync::atomic::{AtomicUsize, Ordering};
use ish_harness::{AgentHandlers, AgentRunRequest, Error, LifecycleEvent, LifecycleHandler, ModelConfig};
use serde_json::Value;

const MAX_CALLS: usize = 5;
let calls = AtomicUsize::new(0);

let budget = LifecycleHandler::blocking(move |request, _cancel| {
    if request.event == Some(LifecycleEvent::BEFORE_MODEL)
        && calls.fetch_add(1, Ordering::SeqCst) + 1 > MAX_CALLS
    {
        return Err(Error::new(
            format!("Execution aborted: exceeded model call budget of {MAX_CALLS}."),
            None,
            None,
            None,
        ));
    }
    Ok(Value::Null)
});
let request = AgentRunRequest {
    agent_name: Some("bounded_assistant".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Analyze dependencies.".into()),
    max_turns: Some(5),
    ..Default::default()
};
let handlers = AgentHandlers { lifecycle: Some(budget), ..Default::default() };
println!("{}", client.agent_run(request, handlers, None)?.content.unwrap_or_default());
```

</TabItem>
<TabItem value="go" label="Go">

```go
import (
	"fmt"
	"sync/atomic"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

const maxCalls = 5

var calls atomic.Int32

budget := ish.LifecycleHandler{}.Blocking(func(request ish.LifecycleRequest, cancellation *ish.Cancellation) (any, error) {
	if request.Event != nil && *request.Event == ish.LifecycleEventBeforeModel && calls.Add(1) > maxCalls {
		return nil, fmt.Errorf("Execution aborted: exceeded model call budget of %d.", maxCalls)
	}
	return nil, nil
})
response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:  new("bounded_assistant"),
	Model:      &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt: new("Analyze dependencies."),
	MaxTurns:   new(int64(5)),
}, ish.AgentHandlers{Lifecycle: &budget}, nil)
if err != nil {
	panic(err)
}
fmt.Println(*response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

const int maxCalls = 5;
var calls = 0;

var budget = LifecycleHandler.Blocking((request, cancellation) =>
{
    if (request.Event == LifecycleEvent.BeforeModel && Interlocked.Increment(ref calls) > maxCalls)
    {
        throw new InvalidOperationException($"Execution aborted: exceeded model call budget of {maxCalls}.");
    }
    return default;
});
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "bounded_assistant",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Analyze dependencies.",
    MaxTurns = 5,
}, new AgentHandlers { Lifecycle = budget });
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.concurrent.atomic.AtomicInteger;

final int maxCalls = 5;
var calls = new AtomicInteger();

var budget = LifecycleHandler.blocking((request, cancel) -> {
  if (LifecycleEvent.BEFORE_MODEL.equals(request.getEvent()) && calls.incrementAndGet() > maxCalls) {
    throw new IllegalStateException("Execution aborted: exceeded model call budget of " + maxCalls + ".");
  }
  return null;
});
var request = new AgentRunRequest()
    .withAgentName("bounded_assistant")
    .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withUserPrompt("Analyze dependencies.")
    .withMaxTurns(5L);
System.out.println(client.agentRun(request, new AgentHandlers().withLifecycle(budget)).getContent());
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

Set your Langfuse project credentials and host in the environment, create an
`OTelInterceptor` with the `langfuse` preset, and pass its `observer(...).observer`
in the run request's `lifecycle_observers`.

```bash
export LANGFUSE_PUBLIC_KEY="pk-lf-..."
export LANGFUSE_SECRET_KEY="sk-lf-..."
export LANGFUSE_HOST="https://cloud.langfuse.com"
```

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig, OTelInterceptor, OtelExporterCreateRequest, ProviderKind
from ish import OtelExporterObserverRequest

traces = OTelInterceptor.create(
    client,
    OtelExporterCreateRequest(
        preset="langfuse",
        service_name="finance-workflow",
        trace_export_data="digest",
        genai=True,
    ),
)
observer = traces.observer(OtelExporterObserverRequest()).observer
assert observer is not None

request = AgentRunRequest(
    agent_name="financial_analyst",
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o"),
    user_prompt="Analyze Q4 performance and save key metrics.",
    lifecycle_observers=[observer],
)
print(client.agent_run(request, AgentHandlers()).content)
traces.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```typescript
import { IshClient, OTelInterceptor } from "ish-harness";

const client = IshClient.open({});
const traces = OTelInterceptor.create(client, {
  preset: "langfuse",
  service_name: "finance-workflow",
  trace_export_data: "digest",
  genai: true,
});
const observer = traces.observer({}).observer!;

const response = client.agentRun(
  {
    agent_name: "financial_analyst",
    model: { provider: "openai_chat", name: "gpt-4o" },
    user_prompt: "Analyze Q4 performance and save key metrics.",
    lifecycle_observers: [observer],
  },
  {},
);
console.log(response.content);
traces.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, OTelInterceptor, OtelExporterCreateRequest};
use ish_harness::OtelExporterObserverRequest;

let traces = OTelInterceptor::create(
    &client,
    OtelExporterCreateRequest {
        preset: Some("langfuse".into()),
        service_name: Some("finance-workflow".into()),
        trace_export_data: Some("digest".into()),
        genai: Some(true),
        ..Default::default()
    },
)?;
let observer = traces.observer(OtelExporterObserverRequest::default())?.observer.ok_or("no trace observer")?;

let request = AgentRunRequest {
    agent_name: Some("financial_analyst".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o".into()),
        ..Default::default()
    }),
    user_prompt: Some("Analyze Q4 performance and save key metrics.".into()),
    lifecycle_observers: Some(vec![observer]),
    ..Default::default()
};
println!("{}", client.agent_run(request, AgentHandlers::default(), None)?.content.unwrap_or_default());
traces.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```go
traces, err := ish.OTelInterceptor{}.Create(client, ish.OtelExporterCreateRequest{
	Preset:          new("langfuse"),
	ServiceName:     new("finance-workflow"),
	TraceExportData: new("digest"),
	Genai:           new(true),
})
if err != nil {
	panic(err)
}
defer traces.Close()
observer, err := traces.Observer(ish.OtelExporterObserverRequest{})
if err != nil {
	panic(err)
}

response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:          new("financial_analyst"),
	Model:              &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o")},
	UserPrompt:         new("Analyze Q4 performance and save key metrics."),
	LifecycleObservers: []ish.LifecycleObserver{*observer.Observer},
}, ish.AgentHandlers{}, nil)
if err != nil {
	panic(err)
}
fmt.Println(*response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```csharp
using Ish.Harness;

using var traces = OTelInterceptor.Create(client, new OtelExporterCreateRequest
{
    Preset = "langfuse",
    ServiceName = "finance-workflow",
    TraceExportData = "digest",
    Genai = true,
});
var observer = traces.Observer(new OtelExporterObserverRequest()).Observer!;

var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "financial_analyst",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o" },
    UserPrompt = "Analyze Q4 performance and save key metrics.",
    LifecycleObservers = [observer],
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

{/* ish:no-run: exports spans to a Langfuse server and needs its credentials */}
```java
import io.github.ishharness.*;
import java.util.List;

try (var traces = OTelInterceptor.create(client, new OtelExporterCreateRequest()
    .withPreset("langfuse")
    .withServiceName("finance-workflow")
    .withTraceExportData("digest")
    .withGenai(true))) {
  var observer = traces.observer(new OtelExporterObserverRequest()).getObserver();

  var request = new AgentRunRequest()
      .withAgentName("financial_analyst")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o"))
      .withUserPrompt("Analyze Q4 performance and save key metrics.")
      .withLifecycleObservers(List.of(observer));
  System.out.println(client.agentRun(request, new AgentHandlers()).getContent());
}
```

</TabItem>
</Tabs>

To inspect the spans without a monitoring service, set `export_to_memory` and
read them back with `exported_spans(...)`:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig, OTelInterceptor, OtelExporterCreateRequest, ProviderKind
from ish import OtelExporterObserverRequest, OtelExporterSpansRequest

traces = OTelInterceptor.create(
    client,
    OtelExporterCreateRequest(service_name="finance-workflow", trace_export_data="digest", export_to_memory=True),
)
observer = traces.observer(OtelExporterObserverRequest()).observer
assert observer is not None
request = AgentRunRequest(
    agent_name="financial_analyst",
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    user_prompt="Analyze Q4 performance and save key metrics.",
    lifecycle_observers=[observer],
)
client.agent_run(request, AgentHandlers())

spans = traces.exported_spans(OtelExporterSpansRequest())
print(len(spans.spans or []), "spans recorded")
traces.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, OTelInterceptor } from "ish-harness";

const client = IshClient.open({});
const traces = OTelInterceptor.create(client, {
  service_name: "finance-workflow",
  trace_export_data: "digest",
  export_to_memory: true,
});
client.agentRun(
  {
    agent_name: "financial_analyst",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    user_prompt: "Analyze Q4 performance and save key metrics.",
    lifecycle_observers: [traces.observer({}).observer!],
  },
  {},
);

const spans = traces.exportedSpans({});
console.log(spans.spans?.length ?? 0, "spans recorded");
traces.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, OTelInterceptor, OtelExporterCreateRequest};
use ish_harness::{OtelExporterObserverRequest, OtelExporterSpansRequest};

let traces = OTelInterceptor::create(
    &client,
    OtelExporterCreateRequest {
        service_name: Some("finance-workflow".into()),
        trace_export_data: Some("digest".into()),
        export_to_memory: Some(true),
        ..Default::default()
    },
)?;
let observer = traces.observer(OtelExporterObserverRequest::default())?.observer.ok_or("no trace observer")?;
let request = AgentRunRequest {
    agent_name: Some("financial_analyst".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Analyze Q4 performance and save key metrics.".into()),
    lifecycle_observers: Some(vec![observer]),
    ..Default::default()
};
client.agent_run(request, AgentHandlers::default(), None)?;

let spans = traces.exported_spans(OtelExporterSpansRequest::default())?;
println!("{} spans recorded", spans.spans.unwrap_or_default().len());
traces.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
traces, err := ish.OTelInterceptor{}.Create(client, ish.OtelExporterCreateRequest{
	ServiceName:     new("finance-workflow"),
	TraceExportData: new("digest"),
	ExportToMemory:  new(true),
})
if err != nil {
	panic(err)
}
defer traces.Close()
observer, err := traces.Observer(ish.OtelExporterObserverRequest{})
if err != nil {
	panic(err)
}
_, err = client.AgentRun(ish.AgentRunRequest{
	AgentName:          new("financial_analyst"),
	Model:              &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt:         new("Analyze Q4 performance and save key metrics."),
	LifecycleObservers: []ish.LifecycleObserver{*observer.Observer},
}, ish.AgentHandlers{}, nil)
if err != nil {
	panic(err)
}

spans, err := traces.ExportedSpans(ish.OtelExporterSpansRequest{})
if err != nil {
	panic(err)
}
fmt.Println(len(spans.Spans), "spans recorded")
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var traces = OTelInterceptor.Create(client, new OtelExporterCreateRequest
{
    ServiceName = "finance-workflow",
    TraceExportData = "digest",
    ExportToMemory = true,
});
client.AgentRun(new AgentRunRequest
{
    AgentName = "financial_analyst",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Analyze Q4 performance and save key metrics.",
    LifecycleObservers = [traces.Observer(new OtelExporterObserverRequest()).Observer!],
}, new AgentHandlers());

var spans = traces.ExportedSpans(new OtelExporterSpansRequest());
Console.WriteLine($"{spans.Spans?.Count ?? 0} spans recorded");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var traces = OTelInterceptor.create(client, new OtelExporterCreateRequest()
    .withServiceName("finance-workflow")
    .withTraceExportData("digest")
    .withExportToMemory(true))) {
  var request = new AgentRunRequest()
      .withAgentName("financial_analyst")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withUserPrompt("Analyze Q4 performance and save key metrics.")
      .withLifecycleObservers(List.of(traces.observer(new OtelExporterObserverRequest()).getObserver()));
  client.agentRun(request, new AgentHandlers());

  var spans = traces.exportedSpans(new OtelExporterSpansRequest());
  var recorded = spans.getSpans();
  System.out.println((recorded == null ? 0 : recorded.size()) + " spans recorded");
}
```

</TabItem>
</Tabs>

### Exporter presets

Pass `preset` to `OtelExporterCreateRequest`; `describe(...)` on the interceptor
returns the endpoint, headers, and export settings Rust resolved.

| Preset | Default Endpoint | Authentication Header |
| --- | --- | --- |
| `"langfuse"` | `{LANGFUSE_HOST}/api/public/otel/v1/traces` (defaults `LANGFUSE_HOST` to `http://localhost:3000`) | HTTP Basic auth (`LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY`) |
| `"langtrace"` | `https://api.langtrace.ai/api/trace` | `x-api-key` |
| `"phoenix"` | `http://localhost:6006/v1/traces` | None by default |
| Default monitoring collector | `http://localhost:4318/v1/traces` | Custom headers if configured |

Set `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, and `LANGFUSE_HOST` in the environment before running the Langfuse example above. See [Langfuse's OpenTelemetry setup guide](https://langfuse.com/docs/observability/features/opentelemetry) for region endpoints and project-key details.
