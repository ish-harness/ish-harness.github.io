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
| Repeated-call detection | Stops identical tool calls from looping |
| `max_cost_usd` | Caps estimated model cost for a run |
| `max_total_tokens` | Caps token use across model calls |

## Measure latency

All six SDKs provide a shared metrics collector. It records model and tool
calls, errors, usage, and elapsed time.

- Python and TypeScript forward events to it from a lifecycle callback, which
  can also print custom per-event timing.
- Go, C#, and Java attach the interceptor's `observer()` as a Rust-managed lifecycle
  observer (`kind: "metrics"`). Python can do this too, with
  `lifecycle_observers=[metrics.observer()]`.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent, MetricsInterceptor

metrics = MetricsInterceptor()


def record_lifecycle(request: dict) -> None:
    metrics.on_lifecycle(request)
    context = request["context"]
    if request["event"] == "after_tool" and context.get("duration_ms") is not None:
        print(f"Tool '{context['entity_name']}' executed in {context['duration_ms']:.2f} ms")


agent = Agent(
    name="profiled_assistant",
    model="gpt-4o-mini",
    lifecycle=record_lifecycle,
)

# After running the agent:
print(metrics.snapshot())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, type JsonObject, MetricsInterceptor } from "ish-harness";

const client = new IshClient();
const metrics = new MetricsInterceptor(client);

const agent = new Agent();
const result = await agent.runAsync("Check workspace status.", {
  name: "profiled_assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  lifecycle: (req) => {
    metrics.onLifecycle({ request: req as unknown as JsonObject });
    if (req.event === "after_tool" && req.context.duration_ms != null) {
      console.log(`Tool '${req.context.entity_name}' executed in ${req.context.duration_ms.toFixed(2)} ms`);
    }
  },
});
console.log(metrics.snapshot(), result.total_tokens);

agent.close();
metrics.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use async_trait::async_trait;
use ish_harness::interceptors::{LifecycleContext, LifecycleEvent, LifecycleObserver};
use ish_harness::MetricsAccumulator;

struct RustMetricsObserver(Arc<MetricsAccumulator>);

#[async_trait]
impl LifecycleObserver for RustMetricsObserver {
    async fn dispatch(
        &self,
        event: LifecycleEvent,
        context: &mut LifecycleContext,
        _chunk: Option<&str>,
    ) -> Result<(), String> {
        let acc = &self.0;
        match event {
            LifecycleEvent::AfterModel | LifecycleEvent::AfterTool => {
                let entity_type = format!("{:?}", context.entity_type).to_lowercase();
                acc.record_call(&entity_type, context.duration_ms);
                if event == LifecycleEvent::AfterTool {
                    if let Some(ms) = context.duration_ms {
                        println!("Tool '{}' executed in {:.2} ms", context.entity_name, ms);
                    }
                }
            }
            LifecycleEvent::ModelError | LifecycleEvent::ToolError => acc.record_error(),
            _ => {}
        }
        Ok(())
    }
}

let metrics = Arc::new(MetricsAccumulator::default());
let observer = Arc::new(RustMetricsObserver(metrics.clone()));
// Pass `observer` as `RunnerConfig.lifecycle_observer`, run the agent, then:
let snapshot = metrics.snapshot();
println!("Calls recorded: {:?}", snapshot.calls);
```

</TabItem>
<TabItem value="go" label="Go">

```go
metrics, err := ish.NewMetricsInterceptor(client)
if err != nil {
	panic(err)
}
defer metrics.Close()
metricsObserver, err := metrics.Observer(ish.MetricsObserverRequest{})
if err != nil {
	panic(err)
}

result, err := client.Run(context.Background(), ish.AgentRequest{
	Request: ish.AgentRunRequest{
		AgentName:  new("profiled_assistant"),
		Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		UserPrompt: new("Check workspace status."),
		LifecycleObservers: []ish.LifecycleObserver{metricsObserver},
	},
})
if err != nil {
	panic(err)
}

snapshot, err := metrics.Snapshot()
if err != nil {
	panic(err)
}
fmt.Println("Result:", result.Content, "Calls:", snapshot.Calls, "Errors:", snapshot.Errors)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var metrics = new MetricsInterceptor(client);

using var request = new AgentRunRequest
{
    AgentName = "profiled_assistant",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    UserPrompt = "Check workspace status.",
    LifecycleObservers = [metrics.Observer()],
};

var result = client.Run(request);
var snapshot = metrics.Snapshot();
Console.WriteLine($"Calls: {snapshot.Calls.Count} types, errors: {snapshot.Errors}");
Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.MetricsInterceptor;
import java.util.List;

try (var client = IshClient.load();
     var metrics = new MetricsInterceptor(client.ops());
     var request = new IshClient.AgentRequest(
             "gpt-4o-mini",
             "Report concise status.",
             "Check workspace status.")
         .provider("openai_chat")
         .agentName("profiled_assistant")
         .lifecycleObservers(List.of(metrics.observer()))) {
    var result = client.run(request);
    var snapshot = metrics.snapshot();
    System.out.println("Calls: " + snapshot.calls() + ", errors: " + snapshot.errors());
    System.out.println(result.path("content").asText());
}
```

</TabItem>
</Tabs>

---

## Set model call limits

Limit the number of agent turns with the Rust-owned `max_turns` option. This
caps turns; it is not an exact count of provider requests when retries or other
model behavior are involved.

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(
    name="bounded_assistant",
    model="gpt-4o-mini",
    max_turns=5,
)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, type AgentOptions } from "ish-harness";

let modelCalls = 0;
const maxCalls = 5;

const options: AgentOptions = {
  name: "bounded_assistant",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  max_turns: 5,
  lifecycle: ({ event }) => {
    if (event === "before_model") {
      modelCalls += 1;
      if (modelCalls > maxCalls) {
        throw new Error(`Execution aborted: exceeded model call budget of ${maxCalls}.`);
      }
    }
  },
};

const agent = new Agent();
const result = await agent.runAsync("Analyze dependencies.", options);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::sync::atomic::{AtomicUsize, Ordering};
use async_trait::async_trait;
use ish_harness::interceptors::{LifecycleContext, LifecycleEvent, LifecycleObserver};

struct ModelCallBudgetGuardrail {
    max_calls: usize,
    calls: AtomicUsize,
}

#[async_trait]
impl LifecycleObserver for ModelCallBudgetGuardrail {
    async fn dispatch(
        &self,
        event: LifecycleEvent,
        _context: &mut LifecycleContext,
        _chunk: Option<&str>,
    ) -> Result<(), String> {
        if event == LifecycleEvent::BeforeModel {
            let count = self.calls.fetch_add(1, Ordering::SeqCst) + 1;
            if count > self.max_calls {
                return Err(format!(
                    "Execution aborted: exceeded model call budget of {}.",
                    self.max_calls
                ));
            }
        }
        Ok(())
    }
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
calls := 0
const maxCalls = 5

req := ish.AgentRequest{
	Request: ish.AgentRunRequest{
		AgentName:  new("bounded_assistant"),
		Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
		MaxTurns:   new(int64(5)),
		UserPrompt: new("Analyze dependencies."),
	},
	Lifecycle: func(_ context.Context, request map[string]any) (any, bool, error) {
		if request["event"] == "before_model" {
			calls++
			if calls > maxCalls {
				return nil, false, fmt.Errorf("exceeded model call budget of %d", maxCalls)
			}
		}
		return nil, false, nil
	},
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

int calls = 0;
const int maxCalls = 5;

using var request = new AgentRunRequest
{
    AgentName = "bounded_assistant",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    MaxTurns = 5,
    UserPrompt = "Analyze dependencies.",
    Lifecycle = req =>
    {
        if (req.GetProperty("event").GetString() == "before_model" && ++calls > maxCalls)
        {
            throw new InvalidOperationException($"Exceeded model call budget of {maxCalls}.");
        }
        return null;
    },
};
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import java.util.concurrent.atomic.AtomicInteger;

var calls = new AtomicInteger();
final int maxCalls = 5;

try (var client = IshClient.load();
     var request = new IshClient.AgentRequest(
             "gpt-4o-mini",
             "Answer concisely.",
             "Analyze dependencies.")
         .provider("openai_chat")
         .agentName("bounded_assistant")
         .maxTurns(5)
         .lifecycle(req -> {
             if ("before_model".equals(req.path("event").asText())
                     && calls.incrementAndGet() > maxCalls) {
                 throw new IllegalStateException("Exceeded model call budget of " + maxCalls);
             }
             return null;
         })) {
    var result = client.run(request);
    System.out.println(result.path("content").asText());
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

Set your Langfuse project credentials and host in the environment. Python and
TypeScript forward lifecycle events to the exporter from a callback; Go, C#, and
Java attach the exporter's `observer()` as a lifecycle observer (`kind: "otel_exporter"`).

```bash
export LANGFUSE_PUBLIC_KEY="pk-lf-..."
export LANGFUSE_SECRET_KEY="sk-lf-..."
export LANGFUSE_HOST="https://cloud.langfuse.com"
```

<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio

from ish import Agent, OTelInterceptor


async def main() -> None:
    interceptor = OTelInterceptor(
        preset="langfuse",
        service_name="finance-workflow",
        trace_export_data="digest",
    )
    agent = Agent(
        name="financial_analyst",
        model="gpt-4o",
        lifecycle=interceptor.on_lifecycle,
    )
    result = await agent.run_async("Analyze Q4 performance and save key metrics.")
    print(result.content)


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, IshClient, type JsonObject, OTelInterceptor } from "ish-harness";

const client = new IshClient();
const interceptor = new OTelInterceptor(client, {
  preset: "langfuse",
  serviceName: "finance-workflow",
  traceExportData: "digest",
  genai: true,
});

const agent = new Agent();
const result = await agent.runAsync("Analyze Q4 performance and save key metrics.", {
  name: "financial_analyst",
  model: { provider: "openai_chat", name: "gpt-4o" },
  lifecycle: (req) => interceptor.onLifecycle({ request: req as unknown as JsonObject }),
});
console.log(result.content);

agent.close();
interceptor.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

Rust applications can configure the same metrics and monitoring behavior. See
the [Rust API reference](../api-reference/interceptors) for the exact types and
method signatures.

</TabItem>
<TabItem value="go" label="Go">

```go
otel, err := ish.NewOTelInterceptor(client, ish.OtelExporterCreateRequest{
	ServiceName:     new("finance-workflow"),
	TraceExportData: new("digest"),
	Genai:           new(true),       // enable GenAI span attributes
	Preset:          new("langfuse"), // reads LANGFUSE_PUBLIC_KEY / LANGFUSE_SECRET_KEY
})
if err != nil {
	panic(err)
}
defer otel.Close()
otelObserver, err := otel.Observer(ish.OtelExporterObserverRequest{})
if err != nil {
	panic(err)
}

result, err := client.Run(context.Background(), ish.AgentRequest{
	Request: ish.AgentRunRequest{
		AgentName:  new("financial_analyst"),
		Model:      &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o")},
		UserPrompt: new("Analyze Q4 performance and save key metrics."),
		LifecycleObservers: []ish.LifecycleObserver{otelObserver},
	},
})
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var otel = new OTelInterceptor(client, new OtelExporterCreateRequest
{
    ServiceName = "finance-workflow",
    TraceExportData = "digest",
    Genai = true,       // enable GenAI span attributes
    Preset = "langfuse", // reads LANGFUSE_PUBLIC_KEY / LANGFUSE_SECRET_KEY
});

using var request = new AgentRunRequest
{
    AgentName = "financial_analyst",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o" }),
    UserPrompt = "Analyze Q4 performance and save key metrics.",
    LifecycleObservers = [otel.Observer()],
};

var result = client.Run(request);
Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.OTelInterceptor;
import io.github.ishharness.OtelExporterCreateRequest;
import java.util.List;

try (var client = IshClient.load();
     var otel = new OTelInterceptor(client.ops(), OtelExporterCreateRequest.builder()
         .serviceName("finance-workflow")
         .traceExportData("digest")
         .genai(true)         // enable GenAI span attributes
         .preset("langfuse")  // reads LANGFUSE_PUBLIC_KEY / LANGFUSE_SECRET_KEY
         .build());
     var request = new IshClient.AgentRequest(
             "gpt-4o",
             "Analyze financial performance accurately.",
             "Analyze Q4 performance and save key metrics.")
         .provider("openai_chat")
         .agentName("financial_analyst")
         .lifecycleObservers(List.of(otel.observer()))) {
    var result = client.run(request);
    System.out.println(result.path("content").asText());
}
```

</TabItem>
</Tabs>

### Exporter presets (`otel.resolve_exporter`)

| Preset | Default Endpoint | Authentication Header |
| --- | --- | --- |
| `"langfuse"` | `{LANGFUSE_HOST}/api/public/otel/v1/traces` (defaults `LANGFUSE_HOST` to `http://localhost:3000`) | HTTP Basic auth (`LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY`) |
| `"langtrace"` | `https://api.langtrace.ai/api/trace` | `x-api-key` |
| `"phoenix"` | `http://localhost:6006/v1/traces` | None by default |
| Default monitoring collector | `http://localhost:4318/v1/traces` | Custom headers if configured |

Set `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, and `LANGFUSE_HOST` in the environment before running the Langfuse example above. See [Langfuse's OpenTelemetry setup guide](https://langfuse.com/docs/observability/features/opentelemetry) for region endpoints and project-key details.
