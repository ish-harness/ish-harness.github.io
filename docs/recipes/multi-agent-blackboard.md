---
title: Multi-Agent Team with Blackboard
description: "End-to-end recipe: coordinate multiple agents and subagents using ContextStore (Blackboard) with optimistic concurrency, document search, and isolated turns across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 7: Multi-Agent Team with Blackboard

> **Step 7 of 10** — Scale from one agent to a coordinator and specialist subagents sharing large documents via `ContextStore` without prompt bloat. Previous: [Step 6: Scoped Memory & Skills](./skills-and-memory).

In `ish-harness`, **subagent contexts are isolated by default** so a child agent does not inherit noisy parent history. When multiple agents collaborate on a shared case, incident, or codebase:

1. Store shared facts and large documents in **`ContextStore` (Blackboard)** instead of pasting them into prompts.
2. Use **optimistic concurrency (`expected_rev` / `expectedRev`)** so concurrent writers never silently overwrite each other.
3. Let agents pull only the relevant lines or sections via Rust's progressive retrieval tools (`search_document`, `get`).

```mermaid
flowchart TB
    Coord["Coordinator / App"] -->|"1. Set + OCC Write"| BB["ContextStore (Blackboard)"]
    BB -->|"2. Progressive Retrieval"| Researcher["Researcher Agent"]
    BB -->|"3. Read Findings"| Writer["Reviewer / Writer Agent"]
    Researcher -->|"Write Analysis (rev N+1)"| BB
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, ContextStore


async def main() -> None:
    context = ContextStore()

    # 1. Seed shared structured state and a large incident log document.
    rev = context.set("case_status", "triage", author="coordinator")
    context.set("invoice_total", 1250.00, author="coordinator")
    context.set(
        "incident_log",
        "# Incident 402\n\n"
        "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n"
        "09:04 UTC - Retries succeeded after failover to secondary pool.\n"
        "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n",
        author="coordinator",
    )

    # 2. Optimistic concurrency update: fails if another agent updated case_status.
    rev = context.set(
        "case_status",
        "ready_for_audit",
        author="coordinator",
        expected_rev=rev,
    )

    # 3. Run a specialist reviewer agent that queries the Blackboard on demand.
    reviewer = Agent(
        name="audit-reviewer",
        model="gpt-4o-mini",
        instructions=(
            "Use the Blackboard context tools to inspect case_status, "
            "invoice_total, and search incident_log for the root cause. "
            "Write a concise audit brief."
        ),
        context=context,
        max_turns=6,
    )
    try:
        result = await reviewer.run_async("Produce an audit summary for the current case.")
        print("Audit Summary:\n", result.content)
        context.set("audit_summary", result.content, author="audit-reviewer")
    finally:
        reviewer.close()

    print("Final case_status rev:", rev)
    print("Stored audit_summary:", context.get("audit_summary")["value"])


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, ContextStore, IshClient } from "ish-harness";

async function main(): Promise<void> {
  const client = new IshClient();
  const context = new ContextStore(client);
  const reviewer = new Agent();

  try {
    let rev = context.set({ key: "case_status", value: "triage", author: "coordinator" });
    context.set({ key: "invoice_total", value: 1250.0, author: "coordinator" });
    context.set({
      key: "incident_log",
      value:
        "# Incident 402\n\n" +
        "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n" +
        "09:04 UTC - Retries succeeded after failover to secondary pool.\n" +
        "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n",
      author: "coordinator",
    });

    // Optimistic concurrency: fails if another writer changed case_status.
    rev = context.set({
      key: "case_status",
      value: "ready_for_audit",
      author: "coordinator",
      expectedRev: rev,
    });

    const result = await reviewer.runAsync(
      "Produce an audit summary for the current case.",
      {
        name: "audit-reviewer",
        model: { provider: "openai_chat", name: "gpt-4o-mini" },
        instructions:
          "Use Blackboard context tools to inspect case_status, invoice_total, " +
          "and search incident_log for the root cause.",
        context,
        max_turns: 6,
      },
    );
    console.log("Audit Summary:\n", result.content);
    context.set({ key: "audit_summary", value: result.content, author: "audit-reviewer" });

    console.log("Final case_status rev:", rev);
    console.log("Stored audit_summary:", context.get({ key: "audit_summary" })?.value);
  } finally {
    reviewer.close();
    context.close();
    client.close();
  }
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::{env, sync::Arc};
use ish_harness::{Agent, ContextStore, OpenAIModel};
use serde_json::json;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.2,
    );

    let context = ContextStore::new();
    let rev = context.set("case_status", json!("triage"), "coordinator", "", None);
    context.set("invoice_total", json!(1250.0), "coordinator", "", None);
    context.set(
        "incident_log",
        json!(
            "# Incident 402\n\n\
             09:01 UTC - Payment gateway timeout spike on eu-west-1.\n\
             09:04 UTC - Retries succeeded after failover to secondary pool.\n\
             09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n"
        ),
        "coordinator",
        "",
        None,
    );

    let next_rev = context.set_with_occ(
        "case_status",
        json!("ready_for_audit"),
        "coordinator",
        "",
        None,
        Some(rev),
    )?;

    let reviewer = Agent::builder(Arc::new(model))
        .name("audit-reviewer")
        .instructions(
            "Use the Blackboard context tools to inspect case_status, invoice_total, \
             and search incident_log for the root cause.",
        )
        .context(context.clone())
        .max_turns(6)
        .build()?;

    let result = reviewer
        .run("Produce an audit summary for the current case.")
        .await?;
    println!("Audit Summary:\n{}", result.content);

    context.set("audit_summary", json!(result.content), "audit-reviewer", "", None);
    println!("Final case_status rev: {next_rev}");
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"
	"log"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	store, err := ish.NewContextStore(client, ish.ContextCreateRequest{}, nil)
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	rev, err := store.Set(ish.ContextSetRequest{Key: "case_status", Value: "triage", Author: new("coordinator")})
	if err != nil {
		log.Fatal(err)
	}
	_, _ = store.Set(ish.ContextSetRequest{Key: "invoice_total", Value: 1250.0, Author: new("coordinator")})
	_, _ = store.Set(ish.ContextSetRequest{
		Key:    "incident_log",
		Value:  "# Incident 402\n\n09:01 UTC - Timeout spike.\n09:10 UTC - Root cause: expired TLS leaf.\n",
		Author: new("coordinator"),
	})

	// Optimistic concurrency: fails if another writer changed case_status.
	nextRev, err := store.Set(ish.ContextSetRequest{
		Key: "case_status", Value: "ready_for_audit", ExpectedRev: &rev, Author: new("coordinator"),
	})
	if err != nil {
		log.Fatal(err)
	}

	result, err := client.Run(context.Background(), ish.AgentRequest{
		Context: store,
		Request: ish.AgentRunRequest{
			AgentName:    new("audit-reviewer"),
			Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Use Blackboard context tools to inspect case_status, invoice_total, and incident_log."),
			UserPrompt:   new("Produce an audit summary for the current case."),
			MaxTurns:     new(int64(6)),
		},
	})
	if err != nil {
		log.Fatal(err)
	}

	summary := result.Content
	fmt.Println("Audit Summary:\n", summary)
	_, _ = store.Set(ish.ContextSetRequest{Key: "audit_summary", Value: summary, Author: new("audit-reviewer")})
	fmt.Println("Final case_status rev:", nextRev)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var client = new IshClient();
using var context = new ContextStore(client, new ContextCreateRequest(), null);

var rev = context.Set(new ContextSetRequest { Key = "case_status", Value = "triage", Author = "coordinator" });
context.Set(new ContextSetRequest { Key = "invoice_total", Value = 1250.0, Author = "coordinator" });
context.Set(new ContextSetRequest
{
    Key = "incident_log",
    Value = "# Incident 402\n\n09:01 UTC - Timeout spike.\n09:10 UTC - Root cause: expired TLS leaf.\n",
    Author = "coordinator",
});

// Optimistic concurrency: fails if another writer changed case_status.
var nextRev = context.Set(new ContextSetRequest
{
    Key = "case_status",
    Value = "ready_for_audit",
    ExpectedRev = rev,
    Author = "coordinator",
});

var result = client.Run(new AgentRunRequest
{
    AgentName = "audit-reviewer",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Use Blackboard context tools to inspect case_status, invoice_total, and incident_log.",
    UserPrompt = "Produce an audit summary for the current case.",
    Context = context,
    MaxTurns = 6,
});

var summary = result.GetProperty("content").GetString() ?? "";
Console.WriteLine($"Audit Summary:\n{summary}");
context.Set(new ContextSetRequest { Key = "audit_summary", Value = summary, Author = "audit-reviewer" });
Console.WriteLine($"Final case_status rev: {nextRev}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.ContextSetRequest;
import io.github.ishharness.ContextStore;
import io.github.ishharness.IshClient;

public class MultiAgentBlackboardRecipe {
  static ContextSetRequest.Builder set(String key, Object value, String author) {
    return ContextSetRequest.builder().key(key).value(value).author(author);
  }

  public static void main(String[] args) {
    try (var client = IshClient.load();
         var context = new ContextStore(client.ops())) {
      long rev = context.set(set("case_status", "triage", "coordinator").build());
      context.set(set("invoice_total", 1250.0, "coordinator").build());
      context.set(set(
          "incident_log",
          "# Incident 402\n\n09:01 UTC - Timeout spike.\n09:10 UTC - Root cause: expired TLS leaf.\n",
          "coordinator").build());

      // Optimistic concurrency: fails if another writer changed case_status.
      long nextRev = context.set(
          set("case_status", "ready_for_audit", "coordinator").expectedRev(rev).build());

      try (var request = new IshClient.AgentRequest(
              "gpt-4o-mini",
              "Use Blackboard context tools to inspect case_status, invoice_total, and incident_log.",
              "Produce an audit summary for the current case.")
          .agentName("audit-reviewer")
          .provider("openai_chat")
          .context(context)
          .maxTurns(6)) {
        var result = client.run(request);
        String summary = result.path("content").asText();
        System.out.println("Audit Summary:\n" + summary);
        context.set(set("audit_summary", summary, "audit-reviewer").build());
        System.out.println("Final case_status rev: " + nextRev);
      }
    }
  }
}
```

</TabItem>
</Tabs>

---

## Related Docs

- [Blackboard Document Retrieval](../context/blackboard)
- [Tool Output Offloading](../context/tool-output-management)
- [Subagents](../primitives/subagents)
- **Next step:** [Step 8: EventBus Pub/Sub & Agent Messaging →](./event-bus-messaging)
