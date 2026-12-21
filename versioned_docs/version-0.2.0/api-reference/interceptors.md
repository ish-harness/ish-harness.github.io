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

These callbacks are plain host functions, not a language-side interceptor
registry. Every language sets the function as the `on_lifecycle` member of the
`Agent`, and `agent.run(prompt)` or `agent.stream(prompt)` calls it:

| Language | Where the callback goes |
| --- | --- |
| Python | `Agent(on_lifecycle=fn)` |
| TypeScript | `new Agent({ on_lifecycle: fn })` |
| Rust | `Agent::new().on_lifecycle(fn)` |
| Go | `ish.Agent{OnLifecycle: fn}` |
| C# | `new Agent { OnLifecycle = fn }` |
| Java | `new Agent().withOnLifecycle(fn)` |

Each callback receives a `types.LifecycleRequest`, which carries the `event`
name, a `context` (`LifecycleContext`), and the `chunk` text for `model_chunk`
events. It returns nothing to leave the context unchanged, or an object naming
the context members to replace.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent


def audit_tools(request):
    if request.event == "before_tool":
        print("Calling", request.context.entity_name)
    return None


agent = Agent(name="audited_agent", model="openai:gpt-4o-mini", on_lifecycle=audit_tools)
print(agent.run("Run diagnostics.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({
  name: "audited_agent",
  model: "openai:gpt-4o-mini",
  on_lifecycle: (request) => {
    if (request.event === "before_tool") {
      console.log("Calling", request.context?.entity_name);
    }
    return null;
  },
});
console.log(agent.run("Run diagnostics.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{LifecycleEvent, LifecycleRequest};
use ish_harness::Agent;
use serde_json::Value;

fn audit_tools(request: LifecycleRequest) -> Result<Value, Error> {
    if request.event == LifecycleEvent::BEFORE_TOOL {
        println!("Calling {:?}", request.context.entity_name);
    }
    Ok(Value::Null)
}

fn main() -> Result<(), Error> {
    let agent = Agent::new().name("audited_agent").model("openai:gpt-4o-mini").on_lifecycle(audit_tools);
    println!("{}", agent.run("Run diagnostics.")?.content);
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

func auditTools(request types.LifecycleRequest) (any, error) {
	if request.Event == "before_tool" {
		fmt.Println("Calling", request.Context.EntityName)
	}
	return nil, nil
}

func main() {
	agent := ish.Agent{Name: new("audited_agent"), Model: "openai:gpt-4o-mini", OnLifecycle: auditTools}
	fmt.Println(must(agent.Run("Run diagnostics.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var agent = new Agent
{
    Name = "audited_agent",
    Model = "openai:gpt-4o-mini",
    OnLifecycle = request =>
    {
        if (request.Event == LifecycleEvent.BeforeTool)
        {
            Console.WriteLine($"Calling {request.Context?.EntityName}");
        }
        return null!;
    },
};
Console.WriteLine(agent.Run("Run diagnostics.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class AuditTools {
    static Object auditTools(LifecycleRequest request) {
        if (LifecycleEvent.BEFORE_TOOL.equals(request.getEvent())) {
            System.out.println("Calling " + request.getContext().getEntityName());
        }
        return null;
    }

    public static void main(String[] argv) throws Exception {
        var agent = new Agent()
            .withName("audited_agent")
            .withModel("openai:gpt-4o-mini")
            .withOnLifecycle(request -> auditTools(request));
        System.out.println(agent.run("Run diagnostics.").getContent());
    }
}
```

</TabItem>
</Tabs>

Two other agent members take plain functions at interception points:
`policy_handler` receives policy decisions, and `on_tool_stage` receives tool
stage events. The agent's `on_event` member receives stream events.

## Rust-backed helpers

Metrics, guardrail checks, cycle detection, OpenTelemetry export and trace
context parsing are Rust-backed SDK classes. Each is built from its members
like `Agent`; `Trace` holds no state and is
called statically.

| Class | Methods |
| --- | --- |
| `Metrics` | `observer`, `record_call`, `record_error`, `snapshot` |
| `OtelExporter` | `observer`, `exported_spans`, `describe` |
| `Guardrail` | `check`, static `check_all` |
| `CycleDetector` | `record`, `before_tool`, `history` |
| `Trace` | static `parse`, `parse_headers`, `child`, `format` |

Method names are snake_case in Python and Rust, camelCase in TypeScript and
Java, and PascalCase in Go and C#. Required members are positional and optional
ones are named arguments.

- Metrics and OpenTelemetry objects attach to the Rust lifecycle chain through
  the agent's `lifecycle_observers` member: `observer(...)` returns the
  `LifecycleObserver` entry, including event and entity filters.
- The optional `on_lifecycle` function runs before those built-in sinks.
- Other helpers, such as a guardrail or cycle detector, remain explicit calls
  unless mounted through an agent member documented for that capability (the
  `guardrails` member configures the run's guardrail stages).

See [Lifecycle hooks](../interceptors), [Guardrails](../interceptors/guardrails),
and [Observability](../interceptors/observability) for full examples across all
six languages.
