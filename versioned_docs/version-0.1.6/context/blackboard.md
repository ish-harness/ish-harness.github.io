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
from ish import AgentHandlers, AgentRunRequest, ContextCreateRequest, ContextSetRequest, ContextStore, ModelConfig

with ContextStore.create(client, ContextCreateRequest()) as context:
    rev = context.set(ContextSetRequest(key="case_status", value="under_review", author="coordinator")).revision
    context.set(ContextSetRequest(key="invoice_total", value=1250.00, author="coordinator"))

    # Only update if the value has not changed since it was read.
    rev = context.set(
        ContextSetRequest(key="case_status", value="ready_for_audit", author="coordinator", expected_rev=rev)
    ).revision

    response = client.agent_run(
        AgentRunRequest(
            agent_name="reviewer",
            model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
            system_prompt="Use the context tools to check the case status and invoice total.",
            user_prompt="Summarize the current case information.",
            context_handle=context.handle_id(),
        ),
        AgentHandlers(),
    )
    print(response.content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient } from "ish-harness";

const client = IshClient.open({});
const context = ContextStore.create(client, {});
let { revision } = context.set({ key: "case_status", value: "under_review", author: "coordinator" });
context.set({ key: "invoice_total", value: 1250.0, author: "coordinator" });

// Only update if the value has not changed since it was read.
({ revision } = context.set({ key: "case_status", value: "ready_for_audit", author: "coordinator", expected_rev: revision }));

const response = client.agentRun(
  {
    agent_name: "reviewer",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    system_prompt: "Use the context tools to check the case status and invoice total.",
    user_prompt: "Summarize the current case information.",
    context_handle: context.handleId(),
  },
  { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} },
);
console.log(response.content);
context.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ContextCreateRequest, ContextSetRequest, ContextStore, Json, ModelConfig};

let context = ContextStore::create(&client, ContextCreateRequest::default())?;
let first = context.set(ContextSetRequest {
    key: Some("case_status".into()),
    value: Some(Json::String("under_review".into())),
    author: Some("coordinator".into()),
    ..Default::default()
})?;
context.set(ContextSetRequest {
    key: Some("invoice_total".into()),
    value: Some(Json::from(1250.0)),
    author: Some("coordinator".into()),
    ..Default::default()
})?;

// Only update if the value has not changed since it was read.
context.set(ContextSetRequest {
    key: Some("case_status".into()),
    value: Some(Json::String("ready_for_audit".into())),
    author: Some("coordinator".into()),
    expected_rev: Some(first.revision),
    ..Default::default()
})?;

let response = client.agent_run(
    AgentRunRequest {
        agent_name: Some("reviewer".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        system_prompt: Some("Use the context tools to check the case status and invoice total.".into()),
        user_prompt: Some("Summarize the current case information.".into()),
        context_handle: Some(context.handle_id()?.to_string()),
        ..Default::default()
    },
    AgentHandlers::default(),
    None,
)?;
println!("{}", response.content);
context.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.CreateContextStore(client, ish.ContextCreateRequest{})
if err != nil {
	panic(err)
}
defer store.Close()

key, author := "case_status", "coordinator"
first, err := store.Set(ish.ContextSetRequest{Key: &key, Value: "under_review", Author: &author})
if err != nil {
	panic(err)
}
if _, err := store.Set(ish.ContextSetRequest{Key: new("invoice_total"), Value: 1250.0, Author: &author}); err != nil {
	panic(err)
}

// Only update if the value has not changed since it was read.
if _, err := store.Set(ish.ContextSetRequest{Key: &key, Value: "ready_for_audit", Author: &author, ExpectedRev: &first.Revision}); err != nil {
	panic(err)
}

handle, err := store.HandleID()
if err != nil {
	panic(err)
}
provider := ish.ModelConfigProviderOpenaiChat
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:     new("reviewer"),
	Model:         &ish.ModelConfig{Provider: &provider, Name: new("gpt-4o-mini")},
	SystemPrompt:  new("Use the context tools to check the case status and invoice total."),
	UserPrompt:    new("Summarize the current case information."),
	ContextHandle: &handle,
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var context = ContextStore.Create(client, new ContextCreateRequest());
var first = context.Set(new ContextSetRequest { Key = "case_status", Value = JsonSerializer.SerializeToElement("under_review"), Author = "coordinator" });
context.Set(new ContextSetRequest { Key = "invoice_total", Value = JsonSerializer.SerializeToElement(1250.0), Author = "coordinator" });

// Only update if the value has not changed since it was read.
context.Set(new ContextSetRequest
{
    Key = "case_status",
    Value = JsonSerializer.SerializeToElement("ready_for_audit"),
    Author = "coordinator",
    ExpectedRev = first.Revision,
});

var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "reviewer",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Use the context tools to check the case status and invoice total.",
    UserPrompt = "Summarize the current case information.",
    ContextHandle = context.HandleId(),
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.DoubleNode;
import com.fasterxml.jackson.databind.node.TextNode;
import io.github.ishharness.*;

try (var context = ContextStore.create(client, new ContextCreateRequest())) {
  var first = context.set(new ContextSetRequest().withKey("case_status").withValue(TextNode.valueOf("under_review")).withAuthor("coordinator"));
  context.set(new ContextSetRequest().withKey("invoice_total").withValue(DoubleNode.valueOf(1250.0)).withAuthor("coordinator"));

  // Only update if the value has not changed since it was read.
  context.set(new ContextSetRequest()
      .withKey("case_status")
      .withValue(TextNode.valueOf("ready_for_audit"))
      .withAuthor("coordinator")
      .withExpectedRev(first.revision()));

  var response = client.agentRun(new AgentRunRequest()
      .withAgentName("reviewer")
      .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withSystemPrompt("Use the context tools to check the case status and invoice total.")
      .withUserPrompt("Summarize the current case information.")
      .withContextHandle(context.handleId()), new AgentHandlers(), null);
  System.out.println(response.content());
}
```

  </TabItem>
</Tabs>

## Avoid overwriting a newer update

When multiple agents or application tasks update the same Blackboard key at
once, an older write can overwrite a newer one. The optional `expected_rev`
request member makes an update conditional on the version you previously read. In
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

All six SDKs expose `ContextStore` as a generated class made with
`ContextStore.create(client, request)` (`ContextStore.attach(client, handle)`
adopts a handle you already hold) and released with `close()`. Every operation
takes one typed request object and returns one typed response, with a blocking
form and an async form (`set` / `set_async`, `set` / `setAsync`, `Set` /
`SetAsync`). The store fills in its own `handle`, so a request only names the
key and value members.

To attach a store to an agent run, pass its handle as the `context_handle` request
member (`ContextHandle` in Go and C#, `withContextHandle` in Java). The agent
then has tools for searching, reading, and updating shared context. It can also
save accepted tool results under their tool names, so the agent and its
subagents can reuse them.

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
`compare_document`, and `read_document` methods reuse an index keyed by that
entry. Large documents are returned in bounded pieces; the full text stays in
the store. See the [Context API reference](../api-reference/context) for
operation options and limits.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    ContextCreateRequest,
    ContextDocumentCompareRequest,
    ContextDocumentCompareRequestQueriesItem,
    ContextDocumentInspectRequest,
    ContextDocumentReadRequest,
    ContextDocumentSearchRequest,
    ContextSetRequest,
    ContextStore,
    DocumentIndex,
    DocumentIndexCompareRequest,
    DocumentIndexCompareRequestQueriesItem,
    DocumentIndexCreateRequest,
    DocumentIndexInspectRequest,
    DocumentIndexReadRequest,
    DocumentIndexSearchRequest,
    DocumentIndexStatsRequest,
)

source = '{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}'

with DocumentIndex.create(client, DocumentIndexCreateRequest(source=source)) as index:
    print(index.inspect(DocumentIndexInspectRequest()).output)
    print(index.search(DocumentIndexSearchRequest(query="ledger retry", limit=4)).output)
    queries = [
        DocumentIndexCompareRequestQueriesItem(label="service", query="ledger"),
        DocumentIndexCompareRequestQueriesItem(label="errors", query="503"),
    ]
    print(index.compare(DocumentIndexCompareRequest(queries=queries, limit_each=1)).output)
    print(index.read(DocumentIndexReadRequest(path="$.service.retries")).output)
    print(index.stats(DocumentIndexStatsRequest()))

with ContextStore.create(client, ContextCreateRequest()) as context:
    context.set(ContextSetRequest(key="config", value=source))
    print(context.inspect_document(ContextDocumentInspectRequest(key="config")).output)
    print(context.search_document(ContextDocumentSearchRequest(key="config", query="ledger retry", limit=4)).output)
    queries = [
        ContextDocumentCompareRequestQueriesItem(label="service", query="ledger"),
        ContextDocumentCompareRequestQueriesItem(label="errors", query="503"),
    ]
    print(context.compare_document(ContextDocumentCompareRequest(key="config", queries=queries)).output)
    print(context.read_document(ContextDocumentReadRequest(key="config", path="$.service.retries")).output)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, DocumentIndex, IshClient } from "ish-harness";

const client = IshClient.open({});
const source = '{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}';
const queries = [
  { label: "service", query: "ledger" },
  { label: "errors", query: "503" },
];

const index = DocumentIndex.create(client, { source });
console.log(index.inspect({}).output);
console.log(index.search({ query: "ledger retry", limit: 4 }).output);
console.log(index.compare({ queries, limit_each: 1 }).output);
console.log(index.read({ path: "$.service.retries" }).output);
console.log(index.stats({}));
index.close();

const context = ContextStore.create(client, {});
context.set({ key: "config", value: source });
console.log(context.inspectDocument({ key: "config" }).output);
console.log(context.searchDocument({ key: "config", query: "ledger retry", limit: 4 }).output);
console.log(context.compareDocument({ key: "config", queries }).output);
console.log(context.readDocument({ key: "config", path: "$.service.retries" }).output);
context.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{ContextCreateRequest, ContextDocumentCompareRequest, ContextDocumentCompareRequestQueriesItem, ContextDocumentInspectRequest, ContextDocumentReadRequest};
use ish_harness::{ContextDocumentSearchRequest, ContextSetRequest, ContextStore, DocumentIndex, DocumentIndexCompareRequest, DocumentIndexCompareRequestQueriesItem};
use ish_harness::{DocumentIndexCreateRequest, DocumentIndexInspectRequest, DocumentIndexReadRequest, DocumentIndexSearchRequest, DocumentIndexStatsRequest, Json};

let source = r#"{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}"#;

let index = DocumentIndex::create(
    &client,
    DocumentIndexCreateRequest { source: Some(source.into()), ..Default::default() },
)?;
println!("{}", index.inspect(DocumentIndexInspectRequest::default())?.output);
println!(
    "{}",
    index.search(DocumentIndexSearchRequest { query: Some("ledger retry".into()), limit: Some(4), ..Default::default() })?.output
);
let queries = vec![
    DocumentIndexCompareRequestQueriesItem { label: Some("service".into()), query: Some("ledger".into()) },
    DocumentIndexCompareRequestQueriesItem { label: Some("errors".into()), query: Some("503".into()) },
];
println!(
    "{}",
    index.compare(DocumentIndexCompareRequest { queries: Some(queries), limit_each: Some(1), ..Default::default() })?.output
);
println!(
    "{}",
    index.read(DocumentIndexReadRequest { path: Some("$.service.retries".into()), ..Default::default() })?.output
);
println!("{:?}", index.stats(DocumentIndexStatsRequest::default())?);
index.close()?;

let context = ContextStore::create(&client, ContextCreateRequest::default())?;
context.set(ContextSetRequest {
    key: Some("config".into()),
    value: Some(Json::String(source.into())),
    ..Default::default()
})?;
println!(
    "{}",
    context.inspect_document(ContextDocumentInspectRequest { key: Some("config".into()), ..Default::default() })?.output
);
println!(
    "{}",
    context.search_document(ContextDocumentSearchRequest {
        key: Some("config".into()),
        query: Some("ledger retry".into()),
        limit: Some(4),
        ..Default::default()
    })?.output
);
let queries = vec![
    ContextDocumentCompareRequestQueriesItem { label: Some("service".into()), query: Some("ledger".into()) },
    ContextDocumentCompareRequestQueriesItem { label: Some("errors".into()), query: Some("503".into()) },
];
println!(
    "{}",
    context.compare_document(ContextDocumentCompareRequest {
        key: Some("config".into()),
        queries: Some(queries),
        ..Default::default()
    })?.output
);
println!(
    "{}",
    context.read_document(ContextDocumentReadRequest {
        key: Some("config".into()),
        path: Some("$.service.retries".into()),
        ..Default::default()
    })?.output
);
context.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
source := `{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}`
index, err := ish.CreateDocumentIndex(client, ish.DocumentIndexCreateRequest{Source: &source})
if err != nil {
	panic(err)
}
defer index.Close()

inspected, err := index.Inspect(ish.DocumentIndexInspectRequest{})
if err != nil {
	panic(err)
}
fmt.Println(inspected.Output)
searched, err := index.Search(ish.DocumentIndexSearchRequest{Query: new("ledger retry"), Limit: new(int64(4))})
if err != nil {
	panic(err)
}
fmt.Println(searched.Output)
compared, err := index.Compare(ish.DocumentIndexCompareRequest{
	Queries: []ish.DocumentIndexCompareRequestQueriesItem{
		{Label: new("service"), Query: new("ledger")},
		{Label: new("errors"), Query: new("503")},
	},
	LimitEach: new(int64(1)),
})
if err != nil {
	panic(err)
}
fmt.Println(compared.Output)
read, err := index.Read(ish.DocumentIndexReadRequest{Path: new("$.service.retries")})
if err != nil {
	panic(err)
}
fmt.Println(read.Output)
stats, err := index.Stats(ish.DocumentIndexStatsRequest{})
if err != nil {
	panic(err)
}
fmt.Println(stats)

store, err := ish.CreateContextStore(client, ish.ContextCreateRequest{})
if err != nil {
	panic(err)
}
defer store.Close()
if _, err := store.Set(ish.ContextSetRequest{Key: new("config"), Value: source}); err != nil {
	panic(err)
}
document, err := store.InspectDocument(ish.ContextDocumentInspectRequest{Key: new("config")})
if err != nil {
	panic(err)
}
fmt.Println(document.Output)
found, err := store.SearchDocument(ish.ContextDocumentSearchRequest{Key: new("config"), Query: new("ledger retry"), Limit: new(int64(4))})
if err != nil {
	panic(err)
}
fmt.Println(found.Output)
across, err := store.CompareDocument(ish.ContextDocumentCompareRequest{
	Key: new("config"),
	Queries: []ish.ContextDocumentCompareRequestQueriesItem{
		{Label: new("service"), Query: new("ledger")},
		{Label: new("errors"), Query: new("503")},
	},
})
if err != nil {
	panic(err)
}
fmt.Println(across.Output)
retries, err := store.ReadDocument(ish.ContextDocumentReadRequest{Key: new("config"), Path: new("$.service.retries")})
if err != nil {
	panic(err)
}
fmt.Println(retries.Output)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

const string source = """{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}""";

using (var index = DocumentIndex.Create(client, new DocumentIndexCreateRequest { Source = source }))
{
    Console.WriteLine(index.Inspect(new DocumentIndexInspectRequest()).Output);
    Console.WriteLine(index.Search(new DocumentIndexSearchRequest { Query = "ledger retry", Limit = 4 }).Output);
    Console.WriteLine(index.Compare(new DocumentIndexCompareRequest
    {
        Queries =
        [
            new DocumentIndexCompareRequestQueriesItem { Label = "service", Query = "ledger" },
            new DocumentIndexCompareRequestQueriesItem { Label = "errors", Query = "503" },
        ],
        LimitEach = 1,
    }).Output);
    Console.WriteLine(index.Read(new DocumentIndexReadRequest { Path = "$.service.retries" }).Output);
    Console.WriteLine(index.Stats(new DocumentIndexStatsRequest()));
}

using var context = ContextStore.Create(client, new ContextCreateRequest());
context.Set(new ContextSetRequest { Key = "config", Value = JsonSerializer.SerializeToElement(source) });
Console.WriteLine(context.InspectDocument(new ContextDocumentInspectRequest { Key = "config" }).Output);
Console.WriteLine(context.SearchDocument(new ContextDocumentSearchRequest { Key = "config", Query = "ledger retry", Limit = 4 }).Output);
Console.WriteLine(context.CompareDocument(new ContextDocumentCompareRequest
{
    Key = "config",
    Queries =
    [
        new ContextDocumentCompareRequestQueriesItem { Label = "service", Query = "ledger" },
        new ContextDocumentCompareRequestQueriesItem { Label = "errors", Query = "503" },
    ],
}).Output);
Console.WriteLine(context.ReadDocument(new ContextDocumentReadRequest { Key = "config", Path = "$.service.retries" }).Output);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.TextNode;
import io.github.ishharness.*;
import java.util.List;

String source = "{\"service\":{\"name\":\"ledger\",\"retries\":4},\"notes\":\"Retry on 503.\"}";

try (var index = DocumentIndex.create(client, new DocumentIndexCreateRequest().withSource(source))) {
  System.out.println(index.inspect(new DocumentIndexInspectRequest()).output());
  System.out.println(index.search(new DocumentIndexSearchRequest().withQuery("ledger retry").withLimit(4L)).output());
  System.out.println(index.compare(new DocumentIndexCompareRequest()
      .withQueries(List.of(
          new DocumentIndexCompareRequestQueriesItem().withLabel("service").withQuery("ledger"),
          new DocumentIndexCompareRequestQueriesItem().withLabel("errors").withQuery("503")))
      .withLimitEach(1L)).output());
  System.out.println(index.read(new DocumentIndexReadRequest().withPath("$.service.retries")).output());
  System.out.println(index.stats(new DocumentIndexStatsRequest()));
}

try (var context = ContextStore.create(client, new ContextCreateRequest())) {
  context.set(new ContextSetRequest().withKey("config").withValue(TextNode.valueOf(source)));
  System.out.println(context.inspectDocument(new ContextDocumentInspectRequest().withKey("config")).output());
  System.out.println(context.searchDocument(new ContextDocumentSearchRequest().withKey("config").withQuery("ledger retry").withLimit(4L)).output());
  System.out.println(context.compareDocument(new ContextDocumentCompareRequest()
      .withKey("config")
      .withQueries(List.of(
          new ContextDocumentCompareRequestQueriesItem().withLabel("service").withQuery("ledger"),
          new ContextDocumentCompareRequestQueriesItem().withLabel("errors").withQuery("503")))).output());
  System.out.println(context.readDocument(new ContextDocumentReadRequest().withKey("config").withPath("$.service.retries")).output());
}
```

  </TabItem>
</Tabs>

## Portable behavior

Values stored in `ContextStore` must be finite JSON (up to `10 MiB` per key).
Every SDK sends each value to Rust as JSON, and Rust rejects a value that is
not JSON-serializable (or contains NaN or Infinity) with its `invalid_argument`
error. There is no host-object side channel: every value is held by Rust, so it
can be shared with subagents and persisted.

Next: [Context concepts](./),
[Scratchpad & Artifact Storage](./scratchpad-and-storage), and the
[Context API reference](../api-reference/context).
