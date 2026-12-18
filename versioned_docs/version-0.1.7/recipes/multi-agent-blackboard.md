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
2. Use **optimistic concurrency (the `expected_rev` request member)** so concurrent writers never silently overwrite each other.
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
from ish import (
    ProviderKind,
    AgentHandlers,
    AgentRunRequest,
    ClientOptions,
    ContextCreateRequest,
    ContextGetRequest,
    ContextSetRequest,
    ContextStore,
    IshClient,
    ModelConfig,
)

INCIDENT_LOG = (
    "# Incident 402\n\n"
    "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n"
    "09:04 UTC - Retries succeeded after failover to secondary pool.\n"
    "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n"
)


def main() -> None:
    client = IshClient.open(ClientOptions())
    try:
        with ContextStore.create(client, ContextCreateRequest()) as context:
            # 1. Seed shared structured state and a large incident log document.
            rev = context.set(ContextSetRequest(key="case_status", value="triage", author="coordinator")).revision
            context.set(ContextSetRequest(key="invoice_total", value=1250.00, author="coordinator"))
            context.set(ContextSetRequest(key="incident_log", value=INCIDENT_LOG, author="coordinator"))

            # 2. Optimistic concurrency update: fails if another agent updated case_status.
            rev = context.set(
                ContextSetRequest(key="case_status", value="ready_for_audit", author="coordinator", expected_rev=rev)
            ).revision

            # 3. Run a specialist reviewer agent that queries the Blackboard on demand.
            response = client.agent_run(
                AgentRunRequest(
                    agent_name="audit-reviewer",
                    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
                    system_prompt=(
                        "Use the Blackboard context tools to inspect case_status, "
                        "invoice_total, and search incident_log for the root cause. "
                        "Write a concise audit brief."
                    ),
                    user_prompt="Produce an audit summary for the current case.",
                    context_handle=context.handle_id(),
                    max_turns=6,
                ),
                AgentHandlers(),
            )
            print("Audit Summary:\n", response.content)
            context.set(ContextSetRequest(key="audit_summary", value=response.content, author="audit-reviewer"))

            print("Final case_status rev:", rev)
            stored = context.get(ContextGetRequest(key="audit_summary")).entry
            print("Stored audit_summary:", stored and stored.value)
    finally:
        client.close()


main()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient } from "ish-harness";

const INCIDENT_LOG =
  "# Incident 402\n\n" +
  "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n" +
  "09:04 UTC - Retries succeeded after failover to secondary pool.\n" +
  "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n";

function main(): void {
  const client = IshClient.open({});
  try {
    const context = ContextStore.create(client, {});
    try {
      // 1. Seed shared structured state and a large incident log document.
      let { revision } = context.set({ key: "case_status", value: "triage", author: "coordinator" });
      context.set({ key: "invoice_total", value: 1250.0, author: "coordinator" });
      context.set({ key: "incident_log", value: INCIDENT_LOG, author: "coordinator" });

      // 2. Optimistic concurrency update: fails if another agent updated case_status.
      ({ revision } = context.set({
        key: "case_status",
        value: "ready_for_audit",
        author: "coordinator",
        expected_rev: revision,
      }));

      // 3. Run a specialist reviewer agent that queries the Blackboard on demand.
      const response = client.agentRun(
        {
          agent_name: "audit-reviewer",
          model: { provider: "openai_chat", name: "gpt-4o-mini" },
          system_prompt:
            "Use the Blackboard context tools to inspect case_status, invoice_total, " +
            "and search incident_log for the root cause. Write a concise audit brief.",
          user_prompt: "Produce an audit summary for the current case.",
          context_handle: context.handleId(),
          max_turns: 6,
        },
        {},
      );
      console.log("Audit Summary:\n", response.content);
      context.set({ key: "audit_summary", value: response.content, author: "audit-reviewer" });

      console.log("Final case_status rev:", revision);
      console.log("Stored audit_summary:", context.get({ key: "audit_summary" }).entry?.value);
    } finally {
      context.close();
    }
  } finally {
    client.close();
  }
}

main();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{
    AgentHandlers, AgentRunRequest, ClientOptions, ContextCreateRequest, ContextGetRequest, ContextSetRequest,
    ContextStore, Error, IshClient, ModelConfig, ProviderKind,
};
use serde_json::{json, Value};

const INCIDENT_LOG: &str = "# Incident 402\n\n\
    09:01 UTC - Payment gateway timeout spike on eu-west-1.\n\
    09:04 UTC - Retries succeeded after failover to secondary pool.\n\
    09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n";

fn set(key: &str, value: Value, author: &str, expected_rev: Option<i64>) -> ContextSetRequest {
    ContextSetRequest {
        key: Some(key.into()),
        value: Some(value),
        author: Some(author.into()),
        expected_rev,
        ..Default::default()
    }
}

fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let context = ContextStore::create(&client, ContextCreateRequest::default())?;

    // 1. Seed shared structured state and a large incident log document.
    let seeded = context.set(set("case_status", json!("triage"), "coordinator", None))?;
    context.set(set("invoice_total", json!(1250.0), "coordinator", None))?;
    context.set(set("incident_log", json!(INCIDENT_LOG), "coordinator", None))?;

    // 2. Optimistic concurrency update: fails if another agent updated case_status.
    let next = context.set(set("case_status", json!("ready_for_audit"), "coordinator", seeded.revision))?;

    // 3. Run a specialist reviewer agent that queries the Blackboard on demand.
    let response = client.agent_run(
        AgentRunRequest {
            agent_name: Some("audit-reviewer".into()),
            model: Some(ModelConfig {
                provider: Some(ProviderKind::OPENAI_CHAT),
                name: Some("gpt-4o-mini".into()),
                ..Default::default()
            }),
            system_prompt: Some(
                "Use the Blackboard context tools to inspect case_status, invoice_total, \
                 and search incident_log for the root cause. Write a concise audit brief."
                    .into(),
            ),
            user_prompt: Some("Produce an audit summary for the current case.".into()),
            context_handle: Some(context.handle_id()?.to_string()),
            max_turns: Some(6),
            ..Default::default()
        },
        AgentHandlers::default(),
        None,
    )?;
    let summary = response.content.unwrap_or_default();
    println!("Audit Summary:\n{summary}");
    context.set(set("audit_summary", json!(summary), "audit-reviewer", None))?;

    println!("Final case_status rev: {}", next.revision.unwrap_or_default());
    let stored = context.get(ContextGetRequest { key: Some("audit_summary".into()), ..Default::default() })?;
    println!("Stored audit_summary: {}", stored.entry.and_then(|entry| entry.value).unwrap_or_default());

    context.close()?;
    client.close()
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"
	"log"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

const incidentLog = "# Incident 402\n\n" +
	"09:01 UTC - Payment gateway timeout spike on eu-west-1.\n" +
	"09:04 UTC - Retries succeeded after failover to secondary pool.\n" +
	"09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n"

func set(key string, value any, author string, expectedRev *int64) ish.ContextSetRequest {
	return ish.ContextSetRequest{Key: &key, Value: value, Author: &author, ExpectedRev: expectedRev}
}

func main() {
	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	store, err := ish.ContextStore{}.Create(client, ish.ContextCreateRequest{})
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	// 1. Seed shared structured state and a large incident log document.
	seeded, err := store.Set(set("case_status", "triage", "coordinator", nil))
	if err != nil {
		log.Fatal(err)
	}
	if _, err := store.Set(set("invoice_total", 1250.0, "coordinator", nil)); err != nil {
		log.Fatal(err)
	}
	if _, err := store.Set(set("incident_log", incidentLog, "coordinator", nil)); err != nil {
		log.Fatal(err)
	}

	// 2. Optimistic concurrency update: fails if another agent updated case_status.
	next, err := store.Set(set("case_status", "ready_for_audit", "coordinator", seeded.Revision))
	if err != nil {
		log.Fatal(err)
	}

	// 3. Run a specialist reviewer agent that queries the Blackboard on demand.
	handle, err := store.HandleID()
	if err != nil {
		log.Fatal(err)
	}
	provider := ish.ProviderKindOpenaiChat
	response, err := client.AgentRun(ish.AgentRunRequest{
		AgentName: new("audit-reviewer"),
		Model:     &ish.ModelConfig{Provider: &provider, Name: new("gpt-4o-mini")},
		SystemPrompt: new("Use the Blackboard context tools to inspect case_status, invoice_total, " +
			"and search incident_log for the root cause. Write a concise audit brief."),
		UserPrompt:    new("Produce an audit summary for the current case."),
		ContextHandle: &handle,
		MaxTurns:      new(int64(6)),
	}, ish.AgentHandlers{}, nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Audit Summary:\n", *response.Content)
	if _, err := store.Set(set("audit_summary", *response.Content, "audit-reviewer", nil)); err != nil {
		log.Fatal(err)
	}

	fmt.Println("Final case_status rev:", *next.Revision)
	stored, err := store.Get(ish.ContextGetRequest{Key: new("audit_summary")})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Stored audit_summary:", stored.Entry.Value)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

const string incidentLog =
    "# Incident 402\n\n" +
    "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n" +
    "09:04 UTC - Retries succeeded after failover to secondary pool.\n" +
    "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n";

static ContextSetRequest Put(string key, object value, string author, long? expectedRev = null) => new()
{
    Key = key,
    Value = JsonSerializer.SerializeToElement(value),
    Author = author,
    ExpectedRev = expectedRev,
};

using var client = IshClient.Open(new ClientOptions());
using var context = ContextStore.Create(client, new ContextCreateRequest());

// 1. Seed shared structured state and a large incident log document.
var seeded = context.Set(Put("case_status", "triage", "coordinator"));
context.Set(Put("invoice_total", 1250.0, "coordinator"));
context.Set(Put("incident_log", incidentLog, "coordinator"));

// 2. Optimistic concurrency update: fails if another agent updated case_status.
var next = context.Set(Put("case_status", "ready_for_audit", "coordinator", seeded.Revision));

// 3. Run a specialist reviewer agent that queries the Blackboard on demand.
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "audit-reviewer",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Use the Blackboard context tools to inspect case_status, invoice_total, " +
        "and search incident_log for the root cause. Write a concise audit brief.",
    UserPrompt = "Produce an audit summary for the current case.",
    ContextHandle = context.HandleId(),
    MaxTurns = 6,
}, new AgentHandlers());
Console.WriteLine($"Audit Summary:\n{response.Content}");
context.Set(Put("audit_summary", response.Content ?? "", "audit-reviewer"));

Console.WriteLine($"Final case_status rev: {next.Revision}");
Console.WriteLine($"Stored audit_summary: {context.Get(new ContextGetRequest { Key = "audit_summary" }).Entry?.Value}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.DoubleNode;
import com.fasterxml.jackson.databind.node.TextNode;
import io.github.ishharness.*;

class Blackboard {
  static final String INCIDENT_LOG =
      "# Incident 402\n\n"
          + "09:01 UTC - Payment gateway timeout spike on eu-west-1.\n"
          + "09:04 UTC - Retries succeeded after failover to secondary pool.\n"
          + "09:10 UTC - Root cause: expired TLS leaf on edge proxy.\n";

  static ContextSetRequest put(String key, JsonNode value, String author) {
    return new ContextSetRequest().withKey(key).withValue(value).withAuthor(author);
  }
}

try (var client = IshClient.open(new ClientOptions());
    var context = ContextStore.create(client, new ContextCreateRequest())) {
  // 1. Seed shared structured state and a large incident log document.
  var seeded = context.set(Blackboard.put("case_status", TextNode.valueOf("triage"), "coordinator"));
  context.set(Blackboard.put("invoice_total", DoubleNode.valueOf(1250.0), "coordinator"));
  context.set(Blackboard.put("incident_log", TextNode.valueOf(Blackboard.INCIDENT_LOG), "coordinator"));

  // 2. Optimistic concurrency update: fails if another agent updated case_status.
  var next = context.set(Blackboard.put("case_status", TextNode.valueOf("ready_for_audit"), "coordinator")
      .withExpectedRev(seeded.getRevision()));

  // 3. Run a specialist reviewer agent that queries the Blackboard on demand.
  var response = client.agentRun(new AgentRunRequest()
      .withAgentName("audit-reviewer")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withSystemPrompt("Use the Blackboard context tools to inspect case_status, invoice_total, "
          + "and search incident_log for the root cause. Write a concise audit brief.")
      .withUserPrompt("Produce an audit summary for the current case.")
      .withContextHandle(context.handleId())
      .withMaxTurns(6L), new AgentHandlers(), null);
  System.out.println("Audit Summary:\n" + response.getContent());
  context.set(Blackboard.put("audit_summary", TextNode.valueOf(response.getContent()), "audit-reviewer"));

  System.out.println("Final case_status rev: " + next.getRevision());
  var stored = context.get(new ContextGetRequest().withKey("audit_summary"));
  System.out.println("Stored audit_summary: " + stored.getEntry().getValue());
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
