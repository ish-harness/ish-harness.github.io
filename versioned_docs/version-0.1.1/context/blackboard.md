---
id: blackboard
title: Blackboard Document Retrieval
description: "Use a shared context store for values and documents that an application, agent, and subagents need to access."
sidebar_position: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Blackboard Document Retrieval

Use `ContextStore` as a shared workspace for values and documents used by your
application, an agent, and its subagents. The model does not receive every value
automatically: it can search or read the parts it needs through context tools.
Each value has a version number. An update can require the version you last
read, so a newer change is not silently overwritten. Values are limited to
10 MiB per key.


<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio

from ish import Agent, ContextStore


async def main() -> None:
    context = ContextStore()
    rev = context.set("case_status", "under_review", author="coordinator")
    context.set("invoice_total", 1250.00, author="coordinator")

    # Only update if the value has not changed since it was read.
    rev = context.set("case_status", "ready_for_audit", author="coordinator", expected_rev=rev)

    agent = Agent(
        name="reviewer",
        model="gpt-4o-mini",
        instructions="Use the context tools to check the case status and invoice total.",
        context=context,
    )
    result = await agent.run("Summarize the current case information.")
    print(result.content)


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, ContextStore, IshClient } from "ish-harness";

const client = new IshClient();
const context = new ContextStore(client);
let rev = context.set("case_status", "under_review", { author: "coordinator" });
context.set("invoice_total", 1250.0, { author: "coordinator" });

rev = context.set("case_status", "ready_for_audit", {
  author: "coordinator",
  expectedRev: rev,
});

const agent = new Agent({
  name: "reviewer",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions:
    "Use the context tools to check the case status and invoice total.",
  context,
});
const result = await agent.run("Summarize the current case information.");
console.log(result.content);
context.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::sync::Arc;
use ish_harness::{Agent, ContextStore, OpenAIModel};
use serde_json::json;

let context = ContextStore::new();
let rev = context.set("case_status", json!("under_review"), "coordinator", "", None);
context.set("invoice_total", json!(1250.0), "coordinator", "", None);

let _next_rev = context.set_with_occ(
    "case_status",
    json!("ready_for_audit"),
    "coordinator",
    "",
    None,
    Some(rev),
)?;

let agent = Agent::builder(Arc::new(model))
    .name("reviewer")
    .instructions("Use the context tools to check the case status and invoice total.")
    .context(context)
    .build()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		panic(err)
	}
	defer client.Close()

	store, err := ish.NewContextStore(client, "")
	if err != nil {
		panic(err)
	}
	defer store.Close()

	rev, err := store.SetWithRevision("case_status", "under_review", nil, "coordinator", "", nil)
	if err != nil {
		panic(err)
	}
	_, _ = store.SetWithRevision("invoice_total", 1250.0, nil, "coordinator", "", nil)
	_, err = store.SetWithRevision("case_status", "ready_for_audit", &rev, "coordinator", "", nil)
	if err != nil {
		panic(err)
	}

	result, err := client.Run(context.Background(), ish.AgentRunRequest{
		AgentName:    "reviewer",
		Model:        &ish.AgentModel{Provider: "openai_chat", Name: "gpt-4o-mini"},
		SystemPrompt: ish.StringPtr("Use the context tools to check the case status and invoice total."),
		UserPrompt:   ish.StringPtr("Summarize the current case information."),
		Context:      store,
	})
	if err != nil {
		panic(err)
	}
	fmt.Println(result["content"])
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var context = new ContextStore(client);
var rev = context.SetWithRevision("case_status", "under_review", null, author: "coordinator");
context.Set("invoice_total", 1250.0, author: "coordinator");
_ = context.SetWithRevision("case_status", "ready_for_audit", expectedRevision: rev, author: "coordinator");

var result = client.Run(new AgentRunRequest
{
    AgentName = "reviewer",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Use the context tools to check the case status and invoice total.",
    UserPrompt = "Summarize the current case information.",
    Context = context,
});
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ContextStore;
import io.github.ishharness.IshClient;
import java.nio.file.Path;

try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
     var context = new ContextStore(client)) {
  long rev = context.setWithRevision("case_status", "under_review", "coordinator", "", null, null);
  context.set("invoice_total", 1250.0, "coordinator", "", null);
  context.setWithRevision("case_status", "ready_for_audit", "coordinator", "", null, rev);

  var request = new IshClient.AgentRequest(
          "gpt-4o-mini",
          "Use the context tools to check the case status and invoice total.",
          "Summarize the current case information.")
          .agentName("reviewer")
          .provider("openai_chat")
          .context(context);
  var result = client.runAgent(request);
  System.out.println(result.path("content").asText());
}
```

  </TabItem>
</Tabs>

## Avoid overwriting a newer update

When multiple agents or application tasks update the same Blackboard key at
once, an older write can overwrite a newer one. The optional `expected_rev`
argument makes an update conditional on the version you previously read. In
other words, the write succeeds only if nobody has changed the value since you
read it:

- When creating a new key, use version `0` so the write fails if that key
  already exists.
- When updating a value, pass the version you read. The write succeeds only if
  that version is still current, then advances the version by one.
- If the version no longer matches, the update is rejected and includes the
  current version and a short preview so your application can decide what to do.

The agent receives only key names and short previews automatically. It can read
the relevant portions on demand, instead of placing every large value in the
conversation.

```mermaid
sequenceDiagram
    participant App as Application
    participant Store as ContextStore
    participant Agent as Agent

    App->>Store: Write shared document
    Store-->>App: Revision
    Agent->>Store: Search or read a relevant section
    Store-->>Agent: Matching passages
    App->>Store: Update document
    Agent->>Store: Write with old revision
    Store-->>Agent: Conflict detected, reload and retry
```

## Attaching Blackboard context across the 6 SDKs

All six SDKs expose `ContextStore` through shared Rust operations; method
signatures and return shapes vary by language (`Context` remains a
backward-compatible alias in Python). The five host SDKs also provide
language-specific, process-local fallbacks for non-JSON host objects. When a
`ContextStore` is attached to an agent, it exposes tools for searching,
reading, and updating shared context. It can also save accepted tool results
under their tool names, so the agent and its subagents can reuse them.



## Search documents by relevant passages

Large JSON payloads, YAML configs, Markdown specifications, and source code
large files do not belong wholesale in the model prompt. The document search
helper, available in each SDK, detects common file formats and returns the
sections relevant to a query. You can use it directly or through the
multi-action `blackboard` tool:

| Source | Best for | Example task |
| --- | --- | --- |
| JSON or YAML | Looking up a field or comparing configuration values | Find the retry limit for a service |
| Markdown | Navigating a specification or runbook by heading | Read the deployment section |
| Source code | Locating declarations and relevant code sections | Find the handler for an endpoint |
| Plain text | Searching logs, notes, or unstructured documents | Find the entries around an error |

Use `DocumentIndex` when you have an immutable source string and want a
standalone, reusable retrieval handle. Rust owns the index, retrieval actions,
and handle lifetime; each SDK class forwards those calls. If the source already
lives in a `ContextStore`, its `document_inspect`, `document_search`,
`document_compare`, and `document_read` methods reuse an index keyed by that
entry. Large documents are returned in bounded pieces; the full text stays in
the store. See the [Context API reference](../api-reference/context) for
operation options and limits.


<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import ContextStore, DocumentIndex

source = '{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}'

with DocumentIndex(source) as index:
    print(index.inspect())
    print(index.search("ledger retry", limit=4))
    print(index.compare([("service", "ledger"), ("errors", "503")], limit_each=1))
    print(index.read(path="$.service.retries"))

with ContextStore() as context:
    context.set("config", source)
    print(context.document_inspect("config"))
    print(context.document_search("config", "ledger retry", limit=4))
    print(context.document_compare("config", [("service", "ledger"), ("errors", "503")]))
    print(context.document_read("config", path="$.service.retries"))
```

</TabItem>

  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, DocumentIndex, IshClient } from "ish-harness";

const client = new IshClient();
const source = '{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}';

const index = new DocumentIndex(client, source);
console.log(index.inspect());
console.log(index.search("ledger retry", 4));
console.log(index.compare([
  { label: "service", query: "ledger" },
  { label: "errors", query: "503" },
], 1));
console.log(index.read({ path: "$.service.retries" }));
console.log(index.stats());
index.close();

const store = new ContextStore(client);
store.set("config", source);
console.log(store.inspectDocument("config"));
console.log(store.searchDocument("config", "ledger retry", 4));
console.log(store.compareDocument("config", [
  { label: "service", query: "ledger" },
  { label: "errors", query: "503" },
]));
console.log(store.readDocument("config", { path: "$.service.retries" }));
store.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{context::DocumentIndex, ContextStore};
use serde_json::json;

let source = r#"{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}"#;

let index = DocumentIndex::new(source, None);
println!("{}", index.inspect());
println!("{}", index.search("ledger retry", 4));
println!("{}", index.compare(&[("service".into(), "ledger".into()), ("errors".into(), "503".into())], 1));
println!("{}", index.read(1, None, Some("$.service.retries"), false)?);

let store = ContextStore::new();
store.set("config", json!(source), "host", "", None);
println!("{}", store.document_inspect("config")?);
println!("{}", store.document_search("config", "ledger", 4)?);
let queries = vec![
    ("service".to_string(), "ledger".to_string()),
    ("errors".to_string(), "503".to_string()),
];
println!("{}", store.document_compare("config", &queries, 1)?);
println!("{}", store.document_read("config", 1, None, Some("$.service.retries"), false)?);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
    "fmt"

    ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		panic(err)
	}
	defer client.Close()

	source := `{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}`
	index, err := ish.NewDocumentIndex(client, source)
	if err != nil { panic(err) }
	fmt.Println(index.Inspect())
	if value, err := index.Search("ledger retry", nil); err != nil { panic(err) } else { fmt.Println(value) }
	if value, err := index.Compare([]ish.DocumentQuery{{Label: "service", Query: "ledger"}, {Label: "errors", Query: "503"}}, nil); err != nil { panic(err) } else { fmt.Println(value) }
	if value, err := index.Read(ish.DocumentReadOptions{Path: "$.service.retries"}); err != nil { panic(err) } else { fmt.Println(value) }
	if err := index.Close(); err != nil { panic(err) }

	store, err := ish.NewContextStore(client, "")
	if err != nil {
		panic(err)
	}
	defer store.Close()
	if _, err := store.Set("config", source); err != nil { panic(err) }
	if output, err := store.InspectDocument("config"); err != nil { panic(err) } else { fmt.Println(output) }
	if output, err := store.SearchDocument("config", "ledger retry", 4); err != nil { panic(err) } else { fmt.Println(output) }
	if output, err := store.CompareDocument("config", []ish.DocumentQuery{{Label: "service", Query: "ledger"}, {Label: "errors", Query: "503"}}, 1); err != nil { panic(err) } else { fmt.Println(output) }
	if output, err := store.ReadDocument("config", 1, nil, "$.service.retries", false); err != nil { panic(err) } else { fmt.Println(output) }
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
const string source = """{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}""";

using var index = new DocumentIndex(client, source);
Console.WriteLine(index.Inspect());
Console.WriteLine(index.Search("ledger retry", 4));
Console.WriteLine(index.Compare([("service", "ledger"), ("errors", "503")], 1));
Console.WriteLine(index.Read(path: "$.service.retries"));

using var store = new ContextStore(client);
store.Set("config", source);
Console.WriteLine(store.InspectDocument("config"));
Console.WriteLine(store.SearchDocument("config", "ledger retry", 4));
Console.WriteLine(store.CompareDocument("config", [("service", "ledger"), ("errors", "503")]));
Console.WriteLine(store.ReadDocument("config", path: "$.service.retries"));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ContextStore;
import io.github.ishharness.DocumentIndex;
import io.github.ishharness.IshClient;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")))) {
  String source = "{\"service\":{\"name\":\"ledger\",\"retries\":4},\"notes\":\"Retry on 503.\"}";
  try (var index = new DocumentIndex(client, source)) {
    System.out.println(index.inspect());
    System.out.println(index.search("ledger retry", 4));
    System.out.println(index.compare(List.of(
        Map.of("label", "service", "query", "ledger"),
        Map.of("label", "errors", "query", "503")), 1));
    System.out.println(index.read(null, null, "$.service.retries", false));
    System.out.println(index.stats());
  }
  try (var store = new ContextStore(client)) {
    store.set("config", source);
    System.out.println(store.inspectDocument("config"));
    System.out.println(store.searchDocument("config", "ledger retry", 4));
    System.out.println(store.compareDocument("config", List.of(
        Map.of("label", "service", "query", "ledger"),
        Map.of("label", "errors", "query", "503"))));
    System.out.println(store.readDocument("config", 1, null, "$.service.retries", false));
  }
}
```

  </TabItem>
</Tabs>

## Portable behavior, host-local values

Values stored in `ContextStore` must be finite JSON (up to
`10 MiB` per key). All five host SDKs (Python, TypeScript, Go, C#, and Java)
may keep non-JSON objects such as database connections in the current running
process. Those objects are not saved, shared with subagents, or available to
other processes.

Next: [Context concepts](./),
[Scratchpad & Artifact Storage](./scratchpad-and-storage), and the
[Context API reference](../api-reference/context).
