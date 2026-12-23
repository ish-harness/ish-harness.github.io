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

from ish import Agent, AgentRequest, ContextStore


async def main() -> None:
    context = ContextStore()
    rev = context.set("case_status", "under_review", author="coordinator")
    context.set("invoice_total", 1250.00, author="coordinator")

    # Only update if the value has not changed since it was read.
    rev = context.set("case_status", "ready_for_audit", author="coordinator", expected_rev=rev)

    agent = Agent(
        request=AgentRequest(
            agent_name="reviewer",
            model="gpt-4o-mini",
            instructions="Use the context tools to check the case status and invoice total.",
            context=context,
        ),
    )
    result = await agent.run_async("Summarize the current case information.")
    print(result.content)


asyncio.run(main())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, ContextStore, IshClient } from "ish-harness";

const client = new IshClient();
const context = new ContextStore(client);
let rev = context.set({ key: "case_status", value: "under_review", author: "coordinator" });
context.set({ key: "invoice_total", value: 1250.0, author: "coordinator" });

// Only update if the value has not changed since it was read.
rev = context.set({
  key: "case_status",
  value: "ready_for_audit",
  author: "coordinator",
  expectedRev: rev,
});

const agent = new Agent(client, {
  agent_name: "reviewer",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions:
    "Use the context tools to check the case status and invoice total.",
  context,
});
const result = await agent.runAsync("Summarize the current case information.");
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

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.NewClient("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	store, err := ish.NewContextStore(client, ish.ContextCreateRequest{}, nil)
	if err != nil {
		panic(err)
	}
	defer store.Close()

	rev, err := store.Set(ish.ContextSetRequest{Key: "case_status", Value: "under_review", Author: new("coordinator")})
	if err != nil {
		panic(err)
	}
	_, _ = store.Set(ish.ContextSetRequest{Key: "invoice_total", Value: 1250.0, Author: new("coordinator")})

	// Only update if the value has not changed since it was read.
	_, err = store.Set(ish.ContextSetRequest{Key: "case_status", Value: "ready_for_audit", ExpectedRev: &rev, Author: new("coordinator")})
	if err != nil {
		panic(err)
	}

	result, err := client.Run(context.Background(), ish.AgentRequest{
		Context: store,
			AgentName:    new("reviewer"),
			Model:        &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Use the context tools to check the case status and invoice total."),
			UserPrompt:   new("Summarize the current case information."),
	})
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var context = new ContextStore(client, new ContextCreateRequest(), null);
var rev = context.Set(new ContextSetRequest { Key = "case_status", Value = "under_review", Author = "coordinator" });
context.Set(new ContextSetRequest { Key = "invoice_total", Value = 1250.0, Author = "coordinator" });

// Only update if the value has not changed since it was read.
context.Set(new ContextSetRequest
{
    Key = "case_status",
    Value = "ready_for_audit",
    Author = "coordinator",
    ExpectedRev = rev,
});

var result = client.Run(new AgentRequest
{
    AgentName = "reviewer",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Use the context tools to check the case status and invoice total.",
    UserPrompt = "Summarize the current case information.",
    Context = context,
});
Console.WriteLine(result.GetProperty("content").GetString());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ContextSetRequest;
import io.github.ishharness.ContextStore;
import io.github.ishharness.IshClient;

try (var client = new IshClient();
     var context = new ContextStore(client)) {
  long rev = context.set(ContextSetRequest.builder()
      .key("case_status").value("under_review").author("coordinator").build());
  context.set(ContextSetRequest.builder()
      .key("invoice_total").value(1250.0).author("coordinator").build());

  // Only update if the value has not changed since it was read.
  context.set(ContextSetRequest.builder()
      .key("case_status").value("ready_for_audit").author("coordinator").expectedRev(rev).build());

  var request = new IshClient.AgentRequest(
          "gpt-4o-mini",
          "Use the context tools to check the case status and invoice total.",
          "Summarize the current case information.")
          .agentName("reviewer")
          .context(context);
  var result = client.run(request);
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
signatures and return shapes vary by language (Python has only
`ContextStore`; there is no `Context` alias). Go, C#, and Java take typed request objects,
such as `ContextSetRequest`, for each operation.

When a `ContextStore` is attached to an agent, it exposes tools for searching,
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
lives in a `ContextStore`, its `inspect_document`, `search_document`,
`compare_document`, and `read_document` methods (`document_inspect` and so on in Rust) reuse an index keyed by that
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

context = ContextStore()
context.set("config", source)
print(context.inspect_document("config"))
print(context.search_document("config", "ledger retry", limit=4))
print(context.compare_document("config", [("service", "ledger"), ("errors", "503")]))
print(context.read_document("config", path="$.service.retries"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, DocumentIndex, IshClient } from "ish-harness";

const client = new IshClient();
const source = '{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}';

const index = new DocumentIndex(client, { source });
console.log(index.inspect());
console.log(index.search({ query: "ledger retry", limit: 4 }));
console.log(index.compare({
  queries: [
    { label: "service", query: "ledger" },
    { label: "errors", query: "503" },
  ],
  limitEach: 1,
}));
console.log(index.read({ path: "$.service.retries" }));
console.log(index.stats());
index.close();

const store = new ContextStore(client);
store.set({ key: "config", value: source });
console.log(store.inspectDocument({ key: "config" }));
console.log(store.searchDocument({ key: "config", query: "ledger retry", limit: 4 }));
console.log(store.compareDocument({
  key: "config",
  queries: [
    { label: "service", query: "ledger" },
    { label: "errors", query: "503" },
  ],
}));
console.log(store.readDocument({ key: "config", path: "$.service.retries" }));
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

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.NewClient("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	source := `{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}`
	index, err := ish.NewDocumentIndex(client, ish.DocumentIndexCreateRequest{Source: source})
	if err != nil {
		panic(err)
	}
	fmt.Println(index.Inspect())
	if value, err := index.Search(ish.DocumentIndexSearchRequest{Query: "ledger retry", Limit: new(int64(4))}); err == nil {
		fmt.Println(value)
	}
	if value, err := index.Compare(ish.DocumentIndexCompareRequest{
		Queries:   []ish.DocumentIndexCompareRequestQueriesItem{{Label: "service", Query: "ledger"}, {Label: "errors", Query: "503"}},
		LimitEach: new(int64(1)),
	}); err == nil {
		fmt.Println(value)
	}
	if value, err := index.Read(ish.DocumentIndexReadRequest{Path: new("$.service.retries")}); err == nil {
		fmt.Println(value)
	}
	if err := index.Close(); err != nil {
		panic(err)
	}

	store, err := ish.NewContextStore(client, ish.ContextCreateRequest{}, nil)
	if err != nil {
		panic(err)
	}
	defer store.Close()
	if _, err := store.Set(ish.ContextSetRequest{Key: "config", Value: source}); err != nil {
		panic(err)
	}
	if output, err := store.InspectDocument(ish.ContextDocumentInspectRequest{Key: "config"}); err == nil {
		fmt.Println(output)
	}
	if output, err := store.SearchDocument(ish.ContextDocumentSearchRequest{Key: "config", Query: "ledger retry", Limit: new(int64(4))}); err == nil {
		fmt.Println(output)
	}
	if output, err := store.CompareDocument(ish.ContextDocumentCompareRequest{
		Key:     "config",
		Queries: []ish.ContextDocumentCompareRequestQueriesItem{{Label: new("service"), Query: "ledger"}, {Label: new("errors"), Query: "503"}},
	}); err == nil {
		fmt.Println(output)
	}
	if output, err := store.ReadDocument(ish.ContextDocumentReadRequest{Key: "config", Path: new("$.service.retries")}); err == nil {
		fmt.Println(output)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
const string source = """{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}""";

using (var index = new DocumentIndex(client, new DocumentIndexCreateRequest { Source = source }))
{
    Console.WriteLine(index.Inspect());
    Console.WriteLine(index.Search(new DocumentIndexSearchRequest { Query = "ledger retry", Limit = 4 }));
    Console.WriteLine(index.Compare(new DocumentIndexCompareRequest
    {
        Queries =
        [
            new DocumentIndexCompareRequestQueriesItem { Label = "service", Query = "ledger" },
            new DocumentIndexCompareRequestQueriesItem { Label = "errors", Query = "503" },
        ],
        LimitEach = 1,
    }));
    Console.WriteLine(index.Read(new DocumentIndexReadRequest { Path = "$.service.retries" }));
}

using var store = new ContextStore(client, new ContextCreateRequest(), null);
store.Set(new ContextSetRequest { Key = "config", Value = source });
Console.WriteLine(store.InspectDocument(new ContextDocumentInspectRequest { Key = "config" }));
Console.WriteLine(store.SearchDocument(new ContextDocumentSearchRequest { Key = "config", Query = "ledger retry", Limit = 4 }));
Console.WriteLine(store.CompareDocument(new ContextDocumentCompareRequest
{
    Key = "config",
    Queries =
    [
        new ContextDocumentCompareRequestQueriesItem { Label = "service", Query = "ledger" },
        new ContextDocumentCompareRequestQueriesItem { Label = "errors", Query = "503" },
    ],
}));
Console.WriteLine(store.ReadDocument(new ContextDocumentReadRequest { Key = "config", Path = "$.service.retries" }));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ContextDocumentCompareRequest;
import io.github.ishharness.ContextDocumentCompareRequestQueriesItem;
import io.github.ishharness.ContextDocumentInspectRequest;
import io.github.ishharness.ContextDocumentReadRequest;
import io.github.ishharness.ContextDocumentSearchRequest;
import io.github.ishharness.ContextSetRequest;
import io.github.ishharness.ContextStore;
import io.github.ishharness.DocumentIndex;
import io.github.ishharness.DocumentIndexCompareRequest;
import io.github.ishharness.DocumentIndexCompareRequestQueriesItem;
import io.github.ishharness.DocumentIndexCreateRequest;
import io.github.ishharness.DocumentIndexReadRequest;
import io.github.ishharness.DocumentIndexSearchRequest;
import io.github.ishharness.IshClient;
import java.util.List;

try (var client = new IshClient()) {
  String source = "{\"service\":{\"name\":\"ledger\",\"retries\":4},\"notes\":\"Retry on 503.\"}";
  try (var index = new DocumentIndex(client, DocumentIndexCreateRequest.builder().source(source).build())) {
    System.out.println(index.inspect());
    System.out.println(index.search(DocumentIndexSearchRequest.builder().query("ledger retry").limit(4L).build()));
    System.out.println(index.compare(DocumentIndexCompareRequest.builder()
        .queries(List.of(
            DocumentIndexCompareRequestQueriesItem.builder().label("service").query("ledger").build(),
            DocumentIndexCompareRequestQueriesItem.builder().label("errors").query("503").build()))
        .limitEach(1L)
        .build()));
    System.out.println(index.read(DocumentIndexReadRequest.builder().path("$.service.retries").build()));
    System.out.println(index.stats());
  }
  try (var store = new ContextStore(client)) {
    store.set(ContextSetRequest.builder().key("config").value(source).build());
    System.out.println(store.inspectDocument(ContextDocumentInspectRequest.builder().key("config").build()));
    System.out.println(store.searchDocument(ContextDocumentSearchRequest.builder()
        .key("config").query("ledger retry").limit(4L).build()));
    System.out.println(store.compareDocument(ContextDocumentCompareRequest.builder()
        .key("config")
        .queries(List.of(
            ContextDocumentCompareRequestQueriesItem.builder().label("service").query("ledger").build(),
            ContextDocumentCompareRequestQueriesItem.builder().label("errors").query("503").build()))
        .build()));
    System.out.println(store.readDocument(ContextDocumentReadRequest.builder()
        .key("config").path("$.service.retries").build()));
  }
}
```

  </TabItem>
</Tabs>

## Portable behavior, host-local values

Values stored in `ContextStore` must be finite JSON (up to `10 MiB` per key).
TypeScript, Go, C#, and Java send every value to Rust as JSON.

Python's `ContextStore` can also hold non-JSON objects, such as database
connections, in the current process. Those objects are not saved, shared with
subagents, or available to other processes.

Next: [Context concepts](./),
[Scratchpad & Artifact Storage](./scratchpad-and-storage), and the
[Context API reference](../api-reference/context).
