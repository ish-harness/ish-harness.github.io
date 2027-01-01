---
id: blackboard
title: Blackboard Document Retrieval
description: "Use a shared context store for values and documents that an application, agent, and subagents need to access."
sidebar_position: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Blackboard Document Retrieval

Use `Context` as a shared workspace for values and documents used by your
application, an agent, and its subagents. The model does not receive every value
automatically: it can search or read the parts it needs through context tools.
Each value has a version number. An update can require the version you last
read, so a newer change is not silently overwritten. Values are limited to
10 MiB per key.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Context

context = Context()
rev = context.set("case_status", "under_review", author="coordinator").revision
context.set("invoice_total", 1250.00, author="coordinator")

# Only update if the value has not changed since it was read.
rev = context.set("case_status", "ready_for_audit", author="coordinator", expected_rev=rev).revision

agent = Agent(
    name="reviewer",
    model="openai:gpt-4o-mini",
    instructions="Use the context tools to check the case status and invoice total.",
    context=context,
)
print(agent.run("Summarize the current case information.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Context } from "ish-harness";

const context = new Context();
let { revision } = context.set("case_status", "under_review", { author: "coordinator" });
context.set("invoice_total", 1250.0, { author: "coordinator" });

// Only update if the value has not changed since it was read.
({ revision } = context.set("case_status", "ready_for_audit", { author: "coordinator", expected_rev: revision }));

const agent = new Agent({
  name: "reviewer",
  model: "openai:gpt-4o-mini",
  instructions: "Use the context tools to check the case status and invoice total.",
  context,
});
console.log(agent.run("Summarize the current case information.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ContextSetRequest;
use ish_harness::{Agent, Context, ContextOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let context = Context::new(ContextOptions::new())?;
    let first = context.set_with("case_status", json!("under_review"), ContextSetRequest::new().author("coordinator"))?;
    context.set_with("invoice_total", json!(1250.0), ContextSetRequest::new().author("coordinator"))?;

    // Only update if the value has not changed since it was read.
    context.set_with(
        "case_status",
        json!("ready_for_audit"),
        ContextSetRequest::new().author("coordinator").expected_rev(first.revision),
    )?;

    let agent = Agent::new()
        .name("reviewer")
        .model("openai:gpt-4o-mini")
        .instructions("Use the context tools to check the case status and invoice total.")
        .context(&context);
    println!("{}", agent.run("Summarize the current case information.")?.content);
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
	context := must(ish.NewContext(ish.ContextOptions{}))
	first := must(context.SetWith("case_status", "under_review", types.ContextSetRequest{Author: new("coordinator")}))
	must(context.SetWith("invoice_total", 1250.0, types.ContextSetRequest{Author: new("coordinator")}))

	// Only update if the value has not changed since it was read.
	must(context.SetWith("case_status", "ready_for_audit",
		types.ContextSetRequest{Author: new("coordinator"), ExpectedRev: new(first.Revision)}))

	agent := ish.Agent{
		Name:         new("reviewer"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Use the context tools to check the case status and invoice total."),
		Context:      context,
	}
	fmt.Println(must(agent.Run("Summarize the current case information.")).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var context = new Context();
var first = context.Set("case_status", "under_review", author: "coordinator");
context.Set("invoice_total", 1250.0, author: "coordinator");

// Only update if the value has not changed since it was read.
context.Set("case_status", "ready_for_audit", author: "coordinator", expectedRev: first.Revision);

var agent = new Agent
{
    Name = "reviewer",
    Model = "openai:gpt-4o-mini",
    Instructions = "Use the context tools to check the case status and invoice total.",
    Context = context,
};
Console.WriteLine(agent.Run("Summarize the current case information.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class SharedCase {
  public static void main(String[] args) throws Exception {
    var context = new Context(new ContextOptions());
    var first = context.set("case_status", "under_review", new ContextSetRequest().withAuthor("coordinator"));
    context.set("invoice_total", 1250.0, new ContextSetRequest().withAuthor("coordinator"));

    // Only update if the value has not changed since it was read.
    context.set("case_status", "ready_for_audit",
        new ContextSetRequest().withAuthor("coordinator").withExpectedRev(first.getRevision()));

    var agent = new Agent()
        .withName("reviewer")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("Use the context tools to check the case status and invoice total.")
        .withContext(context);
    System.out.println(agent.run("Summarize the current case information.").getContent());
  }
}
```

  </TabItem>
</Tabs>

## Avoid overwriting a newer update

When multiple agents or application tasks update the same Blackboard key at
once, an older write can overwrite a newer one. The optional `expected_rev`
argument of `set` makes an update conditional on the version you previously read. In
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
    participant Store as Context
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

All six SDKs expose `Context` as a generated class. A `Context` is a value
built by its constructor (`Context()`, `new Context()`,
`ish.NewContext(ish.ContextOptions{})`, `Context::new(ContextOptions::new())?`), and `close()` releases it when you are done. Each method
takes its required members as positional parameters (`set(key, value)`,
`get(key)`) and its optional members as named arguments: keyword arguments in
Python, a trailing object in TypeScript, named arguments in C#, a request
object in Java, and the `With` form in Go and Rust (`SetWith`, `set_with`).
A method whose result has a single member returns it directly, so `get`
returns the entry and `has` returns a boolean. Only casing and the
[host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences)
(async model, error wrappers, cleanup syntax) differ between SDKs.

To give an agent the store, pass the object as the agent's `context` member
(`Context` in Go and C#, `withContext` in Java, `.context(&context)` in Rust).
The agent then has tools for searching, reading, and updating shared context. It
can also save accepted tool results under their tool names, so the agent and its
subagents can reuse them. The agent does not close the `Context`; you do, when you are done with it.

## Search documents by relevant passages

Large JSON payloads, YAML configs, Markdown specifications, and source code
large files do not belong wholesale in the model prompt. The document search
helper, available in each SDK, detects common file formats and returns the
sections relevant to a query. You can use it directly or through the
multi-action `blackboard` tool the agent receives:

| Source | Best for | Example task |
| --- | --- | --- |
| JSON or YAML | Looking up a field or comparing configuration values | Find the retry limit for a service |
| Markdown | Navigating a specification or runbook by heading | Read the deployment section |
| Source code | Locating declarations and relevant code sections | Find the declaration of an endpoint |
| Plain text | Searching logs, notes, or unstructured documents | Find the entries around an error |

Use `DocumentIndex` when you have an immutable source string and want a
standalone, reusable retrieval object. Rust owns the index, retrieval actions,
and its lifetime; each SDK class forwards those calls. If the source already
lives in a `Context`, its `inspect_document`, `search_document`,
`compare_document`, and `read_document` methods reuse an index keyed by that
entry. Large documents are returned in bounded pieces; the full text stays in
the store. See the [Context API reference](../api-reference/context) for
operation options and limits.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Context, DocumentIndex
from ish.types import DocumentQuery

source = '{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}'
queries: list[DocumentQuery] = [{"label": "service", "query": "ledger"}, {"label": "errors", "query": "503"}]

index = DocumentIndex(source)
print(index.inspect())
print(index.search("ledger retry", limit=4))
print(index.compare(queries, limit_each=1))
print(index.read(path="$.service.retries"))
print(index.stats())

context = Context()
context.set("config", source)
print(context.inspect_document("config"))
print(context.search_document("config", "ledger retry", limit=4))
print(context.compare_document("config", queries))
print(context.read_document("config", path="$.service.retries"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Context, DocumentIndex } from "ish-harness";

const source = '{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}';
const queries = [
  { label: "service", query: "ledger" },
  { label: "errors", query: "503" },
];

const index = new DocumentIndex(source);
console.log(index.inspect());
console.log(index.search("ledger retry", { limit: 4 }));
console.log(index.compare(queries, { limit_each: 1 }));
console.log(index.read({ path: "$.service.retries" }));
console.log(index.stats());

const context = new Context();
context.set("config", source);
console.log(context.inspectDocument("config"));
console.log(context.searchDocument("config", "ledger retry", { limit: 4 }));
console.log(context.compareDocument("config", queries));
console.log(context.readDocument("config", { path: "$.service.retries" }));
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{
    ContextDocumentReadRequest, ContextDocumentSearchRequest, DocumentIndexCompareRequest, DocumentIndexReadRequest,
    DocumentIndexSearchRequest, DocumentQuery,
};
use ish_harness::{Context, ContextOptions, DocumentIndex, DocumentIndexOptions};
use serde_json::json;

fn queries() -> [DocumentQuery; 2] {
    [
        DocumentQuery::new().label("service").query("ledger"),
        DocumentQuery::new().label("errors").query("503"),
    ]
}

fn main() -> Result<(), Error> {
    let source = r#"{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}"#;

    let index = DocumentIndex::new(source, DocumentIndexOptions::new())?;
    println!("{}", index.inspect()?);
    println!("{}", index.search_with("ledger retry", DocumentIndexSearchRequest::new().limit(4))?);
    println!("{}", index.compare_with(queries(), DocumentIndexCompareRequest::new().limit_each(1))?);
    println!("{}", index.read_with(DocumentIndexReadRequest::new().path("$.service.retries"))?);
    println!("{:?}", index.stats()?);

    let context = Context::new(ContextOptions::new())?;
    context.set("config", json!(source))?;
    println!("{}", context.inspect_document("config")?);
    println!("{}", context.search_document_with("config", "ledger retry", ContextDocumentSearchRequest::new().limit(4))?);
    println!("{}", context.compare_document("config", queries())?);
    println!("{}", context.read_document_with("config", ContextDocumentReadRequest::new().path("$.service.retries"))?);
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
	source := `{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}`
	queries := []types.DocumentQuery{
		{Label: new("service"), Query: "ledger"},
		{Label: new("errors"), Query: "503"},
	}

	index := must(ish.NewDocumentIndex(source, ish.DocumentIndexOptions{}))
	fmt.Println(must(index.Inspect()))
	fmt.Println(must(index.SearchWith("ledger retry", types.DocumentIndexSearchRequest{Limit: new(4)})))
	fmt.Println(must(index.CompareWith(queries, types.DocumentIndexCompareRequest{LimitEach: new(1)})))
	fmt.Println(must(index.ReadWith(types.DocumentIndexReadRequest{Path: "$.service.retries"})))
	fmt.Println(must(index.Stats()))

	context := must(ish.NewContext(ish.ContextOptions{}))
	must(context.Set("config", source))
	fmt.Println(must(context.InspectDocument("config")))
	fmt.Println(must(context.SearchDocumentWith("config", "ledger retry", types.ContextDocumentSearchRequest{Limit: new(4)})))
	fmt.Println(must(context.CompareDocument("config", queries)))
	fmt.Println(must(context.ReadDocumentWith("config", types.ContextDocumentReadRequest{Path: "$.service.retries"})))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

const string source = """{"service":{"name":"ledger","retries":4},"notes":"Retry on 503."}""";
List<DocumentQuery> queries =
[
    new() { Label = "service", Query = "ledger" },
    new() { Label = "errors", Query = "503" },
];

var index = new DocumentIndex(source);
Console.WriteLine(index.Inspect());
Console.WriteLine(index.Search("ledger retry", limit: 4));
Console.WriteLine(index.Compare(queries, limitEach: 1));
Console.WriteLine(index.Read(path: "$.service.retries"));
Console.WriteLine(index.Stats());

var context = new Context();
context.Set("config", source);
Console.WriteLine(context.InspectDocument("config"));
Console.WriteLine(context.SearchDocument("config", "ledger retry", limit: 4));
Console.WriteLine(context.CompareDocument("config", queries));
Console.WriteLine(context.ReadDocument("config", path: "$.service.retries"));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;

public final class DocumentSearch {
  public static void main(String[] args) throws Exception {
    String source = "{\"service\":{\"name\":\"ledger\",\"retries\":4},\"notes\":\"Retry on 503.\"}";
    var queries = List.of(
        new DocumentQuery().withLabel("service").withQuery("ledger"),
        new DocumentQuery().withLabel("errors").withQuery("503"));

    var index = new DocumentIndex(source, new DocumentIndexOptions());
    System.out.println(index.inspect());
    System.out.println(index.search("ledger retry", new DocumentIndexSearchRequest().withLimit(4L)));
    System.out.println(index.compare(queries, new DocumentIndexCompareRequest().withLimitEach(1L)));
    System.out.println(index.read(new DocumentIndexReadRequest().withPath("$.service.retries")));
    System.out.println(index.stats());

    var context = new Context(new ContextOptions());
    context.set("config", source);
    System.out.println(context.inspectDocument("config"));
    System.out.println(context.searchDocument("config", "ledger retry", new ContextDocumentSearchRequest().withLimit(4L)));
    System.out.println(context.compareDocument("config", queries));
    System.out.println(context.readDocument("config", new ContextDocumentReadRequest().withPath("$.service.retries")));
  }
}
```

  </TabItem>
</Tabs>

## Portable behavior

Values stored in `Context` must be finite JSON (up to `10 MiB` per key).
Every SDK sends each value to Rust as JSON, and Rust rejects a value that is
not JSON-serializable (or contains NaN or Infinity) with its `invalid_argument`
error. There is no host-object side channel: every value is held by Rust, so it
can be shared with subagents and persisted.

Next: [Context concepts](./),
[Scratchpad & Artifact Storage](./scratchpad-and-storage), and the
[Context API reference](../api-reference/context).
