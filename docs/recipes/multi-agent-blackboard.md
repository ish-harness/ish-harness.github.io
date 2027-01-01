---
title: Multi-Agent Team with Blackboard
description: "End-to-end recipe: coordinate multiple agents and subagents using Context (Blackboard) with optimistic concurrency, document search, and isolated turns across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 7: Multi-Agent Team with Blackboard

> **Step 7 of 10** — Scale from one agent to a coordinator and specialist subagents sharing large documents via `Context` without prompt bloat. Previous: [Step 6: Scoped Memory & Skills](./skills-and-memory).

In `ish-harness`, **subagent contexts are isolated by default** so a child agent does not inherit noisy parent history. When multiple agents collaborate on a shared case, incident, or codebase:

1. Store shared facts and large documents in **`Context` (Blackboard)** instead of pasting them into prompts.
2. Use **optimistic concurrency (the `expected_rev` option of `Context.set`)** so concurrent writers never silently overwrite each other.
3. Let agents pull only the relevant lines or sections via Rust's progressive retrieval tools (`search_document`, `get`), which an agent gets when the `Context` is one of its members.

```mermaid
flowchart TB
    Coord["Coordinator / App"] -->|"1. Set + OCC Write"| BB["Context (Blackboard)"]
    BB -->|"2. Progressive Retrieval"| Researcher["Researcher Agent"]
    BB -->|"3. Read Findings"| Writer["Reviewer / Writer Agent"]
    Researcher -->|"Write Analysis (rev N+1)"| BB
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Context

INCIDENT_LOG = (
    "# Incident 402\n\n"
    "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n"
    "09:04 UTC - Retries succeeded after failover to secondary pool.\n"
    "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n"
)

context = Context()

# 1. Seed shared structured state and a large incident log document.
rev = context.set("case_status", "triage", author="coordinator").revision
context.set("invoice_total", 1250.00, author="coordinator")
context.set("incident_log", INCIDENT_LOG, author="coordinator")

# 2. Optimistic concurrency update: fails if another agent updated case_status.
rev = context.set("case_status", "ready_for_audit", author="coordinator", expected_rev=rev).revision

# 3. Run a specialist reviewer agent that queries the Blackboard on demand.
reviewer = Agent(
    name="audit-reviewer",
    model="openai:gpt-4o-mini",
    instructions=(
        "Use the Blackboard context tools to inspect case_status, "
        "invoice_total, and search incident_log for the root cause. "
        "Write a concise audit brief."
    ),
    context=context,
    max_turns=6,
)
response = reviewer.run("Produce an audit summary for the current case.")
print("Audit Summary:\n", response.content)
context.set("audit_summary", response.content, author="audit-reviewer")

print("Final case_status rev:", rev)
stored = context.get("audit_summary")
print("Stored audit_summary:", stored and stored.value)
context.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Context } from "ish-harness";

const INCIDENT_LOG =
  "# Incident 402\n\n" +
  "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n" +
  "09:04 UTC - Retries succeeded after failover to secondary pool.\n" +
  "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n";

const context = new Context();

// 1. Seed shared structured state and a large incident log document.
let { revision } = context.set("case_status", "triage", { author: "coordinator" });
context.set("invoice_total", 1250.0, { author: "coordinator" });
context.set("incident_log", INCIDENT_LOG, { author: "coordinator" });

// 2. Optimistic concurrency update: fails if another agent updated case_status.
({ revision } = context.set("case_status", "ready_for_audit", { author: "coordinator", expected_rev: revision }));

// 3. Run a specialist reviewer agent that queries the Blackboard on demand.
const reviewer = new Agent({
  name: "audit-reviewer",
  model: "openai:gpt-4o-mini",
  instructions:
    "Use the Blackboard context tools to inspect case_status, invoice_total, " +
    "and search incident_log for the root cause. Write a concise audit brief.",
  context,
  max_turns: 6,
});
const response = reviewer.run("Produce an audit summary for the current case.");
console.log("Audit Summary:\n", response.content);
context.set("audit_summary", response.content, { author: "audit-reviewer" });

console.log("Final case_status rev:", revision);
console.log("Stored audit_summary:", context.get("audit_summary")?.value);
context.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ContextSetRequest;
use ish_harness::{Agent, Context, ContextOptions};
use serde_json::json;

const INCIDENT_LOG: &str = "# Incident 402\n\n\
    09:01 UTC - Payment gateway timeout spike on eu-west-1.\n\
    09:04 UTC - Retries succeeded after failover to secondary pool.\n\
    09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n";

fn main() -> Result<(), Error> {
    let context = Context::new(ContextOptions::new())?;
    let coordinator = || ContextSetRequest::new().author("coordinator");

    // 1. Seed shared structured state and a large incident log document.
    let seeded = context.set_with("case_status", json!("triage"), coordinator())?;
    context.set_with("invoice_total", json!(1250.0), coordinator())?;
    context.set_with("incident_log", json!(INCIDENT_LOG), coordinator())?;

    // 2. Optimistic concurrency update: fails if another agent updated case_status.
    let next = context.set_with("case_status", json!("ready_for_audit"), coordinator().expected_rev(seeded.revision))?;

    // 3. Run a specialist reviewer agent that queries the Blackboard on demand.
    let reviewer = Agent::new()
        .name("audit-reviewer")
        .model("openai:gpt-4o-mini")
        .instructions(
            "Use the Blackboard context tools to inspect case_status, invoice_total, \
             and search incident_log for the root cause. Write a concise audit brief.",
        )
        .context(&context)
        .max_turns(6);
    let response = reviewer.run("Produce an audit summary for the current case.")?;
    println!("Audit Summary:\n{}", response.content);
    context.set_with("audit_summary", json!(response.content), ContextSetRequest::new().author("audit-reviewer"))?;

    println!("Final case_status rev: {:?}", next.revision);
    let stored = context.get("audit_summary")?;
    println!("Stored audit_summary: {:?}", stored.map(|entry| entry.value));
    context.close()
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

const incidentLog = "# Incident 402\n\n" +
	"09:01 UTC - Payment gateway timeout spike on eu-west-1.\n" +
	"09:04 UTC - Retries succeeded after failover to secondary pool.\n" +
	"09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n"

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	context := must(ish.NewContext(ish.ContextOptions{}))
	defer context.Close()
	coordinator := types.ContextSetRequest{Author: new("coordinator")}

	// 1. Seed shared structured state and a large incident log document.
	seeded := must(context.SetWith("case_status", "triage", coordinator))
	must(context.SetWith("invoice_total", 1250.0, coordinator))
	must(context.SetWith("incident_log", incidentLog, coordinator))

	// 2. Optimistic concurrency update: fails if another agent updated case_status.
	next := must(context.SetWith("case_status", "ready_for_audit",
		types.ContextSetRequest{Author: new("coordinator"), ExpectedRev: new(seeded.Revision)}))

	// 3. Run a specialist reviewer agent that queries the Blackboard on demand.
	reviewer := ish.Agent{
		Name:  new("audit-reviewer"),
		Model: "openai:gpt-4o-mini",
		Instructions: new("Use the Blackboard context tools to inspect case_status, invoice_total, " +
			"and search incident_log for the root cause. Write a concise audit brief."),
		Context:  context,
		MaxTurns: new(6),
	}
	response := must(reviewer.Run("Produce an audit summary for the current case."))
	fmt.Println("Audit Summary:\n", response.Content)
	must(context.SetWith("audit_summary", response.Content, types.ContextSetRequest{Author: new("audit-reviewer")}))

	fmt.Println("Final case_status rev:", next.Revision)
	if stored := must(context.Get("audit_summary")); stored != nil {
		fmt.Println("Stored audit_summary:", stored.Value)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

const string incidentLog =
    "# Incident 402\n\n" +
    "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n" +
    "09:04 UTC - Retries succeeded after failover to secondary pool.\n" +
    "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n";

var context = new Context();

// 1. Seed shared structured state and a large incident log document.
var seeded = context.Set("case_status", "triage", author: "coordinator");
context.Set("invoice_total", 1250.0, author: "coordinator");
context.Set("incident_log", incidentLog, author: "coordinator");

// 2. Optimistic concurrency update: fails if another agent updated case_status.
var next = context.Set("case_status", "ready_for_audit", author: "coordinator", expectedRev: seeded.Revision);

// 3. Run a specialist reviewer agent that queries the Blackboard on demand.
var reviewer = new Agent
{
    Name = "audit-reviewer",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use the Blackboard context tools to inspect case_status, invoice_total, " +
        "and search incident_log for the root cause. Write a concise audit brief.",
    Context = context,
    MaxTurns = 6,
};
var response = reviewer.Run("Produce an audit summary for the current case.");
Console.WriteLine($"Audit Summary:\n{response.Content}");
context.Set("audit_summary", response.Content, author: "audit-reviewer");

Console.WriteLine($"Final case_status rev: {next.Revision}");
Console.WriteLine($"Stored audit_summary: {context.Get("audit_summary")?.Value}");
context.Close();
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

var incidentLog =
    "# Incident 402\n\n"
        + "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n"
        + "09:04 UTC - Retries succeeded after failover to secondary pool.\n"
        + "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n";

var context = new Context(new ContextOptions());

// 1. Seed shared structured state and a large incident log document.
var seeded = context.set("case_status", "triage", new ContextSetRequest().withAuthor("coordinator"));
context.set("invoice_total", 1250.0, new ContextSetRequest().withAuthor("coordinator"));
context.set("incident_log", incidentLog, new ContextSetRequest().withAuthor("coordinator"));

// 2. Optimistic concurrency update: fails if another agent updated case_status.
var next = context.set("case_status", "ready_for_audit",
    new ContextSetRequest().withAuthor("coordinator").withExpectedRev(seeded.getRevision()));

// 3. Run a specialist reviewer agent that queries the Blackboard on demand.
var reviewer = new Agent()
    .withName("audit-reviewer")
    .withModel("openai:gpt-4o-mini")
    .withInstructions("Use the Blackboard context tools to inspect case_status, invoice_total, "
        + "and search incident_log for the root cause. Write a concise audit brief.")
    .withContext(context)
    .withMaxTurns(6);
var response = reviewer.run("Produce an audit summary for the current case.");
System.out.println("Audit Summary:\n" + response.getContent());
context.set("audit_summary", response.getContent(), new ContextSetRequest().withAuthor("audit-reviewer"));

System.out.println("Final case_status rev: " + next.getRevision());
var stored = context.get("audit_summary");
System.out.println("Stored audit_summary: " + (stored == null ? null : stored.getValue()));
context.close();
```

  </TabItem>
</Tabs>

---

## Related Docs

- [Blackboard Document Retrieval](../context/blackboard)
- [Tool Output Offloading](../context/tool-output-management)
- [Subagents](../primitives/subagents)
- **Next step:** [Step 8: EventBus Pub/Sub & Agent Messaging →](./event-bus-messaging)
