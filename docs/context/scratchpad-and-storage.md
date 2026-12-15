---
id: scratchpad-and-storage
title: Scratchpad Storage
description: "Choose where to keep shared facts, collaborative notes, large data values, and workspace files."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Scratchpad Storage

Use different storage tools for different kinds of task data: shared facts,
collaborative notes, large binary values, and workspace files. Each has a
different lifetime and access pattern.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import ContextCreateRequest, ContextFileReadRequest, ContextFileWriteRequest, ContextGetRequest, ContextSetRequest, ContextStore

with ContextStore.create(client, ContextCreateRequest(storage_dir="./artifacts")) as context:
    context.set(ContextSetRequest(key="q3_revenue", value=4_200_000, author="analyst"))
    entry = context.get(ContextGetRequest(key="q3_revenue")).entry
    print(entry.value if entry else None)

    context.write_file(ContextFileWriteRequest(filename="summary.txt", content="Q3 revenue: 4.2 million\n"))
    print(context.read_file(ContextFileReadRequest(filename="summary.txt")).content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient } from "ish-harness";

const client = IshClient.open({});
const context = ContextStore.create(client, { storage_dir: "./artifacts" });

context.set({ key: "q3_revenue", value: 4_200_000, author: "analyst" });
console.log(context.get({ key: "q3_revenue" }).entry?.value);

context.writeFile({ filename: "summary.txt", content: "Q3 revenue: 4.2 million\n" });
console.log(context.readFile({ filename: "summary.txt" }).content);

context.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use serde_json::json;
use ish_harness::{ContextCreateRequest, ContextFileReadRequest, ContextFileWriteRequest, ContextGetRequest, ContextSetRequest, ContextStore};

let context = ContextStore::create(
    &client,
    ContextCreateRequest { storage_dir: Some("./artifacts".into()), ..Default::default() },
)?;

context.set(ContextSetRequest {
    key: Some("q3_revenue".into()),
    value: Some(json!(4_200_000)),
    author: Some("analyst".into()),
    ..Default::default()
})?;
let entry = context.get(ContextGetRequest { key: Some("q3_revenue".into()), ..Default::default() })?.entry;
println!("{:?}", entry.map(|e| e.value));

context.write_file(ContextFileWriteRequest {
    filename: Some("summary.txt".into()),
    content: Some("Q3 revenue: 4.2 million\n".into()),
    ..Default::default()
})?;
let file = context.read_file(ContextFileReadRequest { filename: Some("summary.txt".into()), ..Default::default() })?;
println!("{}", file.content.unwrap_or_default());
context.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.ContextStore{}.Create(client, ish.ContextCreateRequest{StorageDir: new("./artifacts")})
if err != nil {
	panic(err)
}
defer store.Close()

if _, err := store.Set(ish.ContextSetRequest{Key: new("q3_revenue"), Value: 4_200_000, Author: new("analyst")}); err != nil {
	panic(err)
}
got, err := store.Get(ish.ContextGetRequest{Key: new("q3_revenue")})
if err != nil {
	panic(err)
}
fmt.Println(got.Entry.Value)

if _, err := store.WriteFile(ish.ContextFileWriteRequest{Filename: new("summary.txt"), Content: new("Q3 revenue: 4.2 million\n")}); err != nil {
	panic(err)
}
file, err := store.ReadFile(ish.ContextFileReadRequest{Filename: new("summary.txt")})
if err != nil {
	panic(err)
}
fmt.Println(*file.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var context = ContextStore.Create(client, new ContextCreateRequest { StorageDir = "./artifacts" });

context.Set(new ContextSetRequest { Key = "q3_revenue", Value = JsonSerializer.SerializeToElement(4_200_000), Author = "analyst" });
Console.WriteLine(context.Get(new ContextGetRequest { Key = "q3_revenue" }).Entry?.Value);

context.WriteFile(new ContextFileWriteRequest { Filename = "summary.txt", Content = "Q3 revenue: 4.2 million\n" });
Console.WriteLine(context.ReadFile(new ContextFileReadRequest { Filename = "summary.txt" }).Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.IntNode;
import io.github.ishharness.*;

try (var context = ContextStore.create(client, new ContextCreateRequest().withStorageDir("./artifacts"))) {
  context.set(new ContextSetRequest().withKey("q3_revenue").withValue(IntNode.valueOf(4_200_000)).withAuthor("analyst"));
  System.out.println(context.get(new ContextGetRequest().withKey("q3_revenue")).getEntry().getValue());

  context.writeFile(new ContextFileWriteRequest().withFilename("summary.txt").withContent("Q3 revenue: 4.2 million\n"));
  System.out.println(context.readFile(new ContextFileReadRequest().withFilename("summary.txt")).getContent());
}
```

  </TabItem>
</Tabs>

- **Shared values and rooted files (`ContextStore`)**: Share values up to
  `10 MiB` per key. An optional version check rejects an update if the value
  changed since it was read. File access can be confined to a chosen directory.
- **Worker update store** (`Scratchpad`): A small
  in-memory store for exchanging updates. If two workers change the same key,
  the most recent update wins; ties use a stable source name. Your application
  is responsible for sending updates between instances.
- **Large content storage** (`BlobTable` / `ObjectTable`): Keep large or binary
  results outside the conversation and pass a short reference to the stored
  value. Storage can use disk with a bounded memory cache.

```mermaid
flowchart LR
    App["Application or agent"] --> Small["Small shared values"]
    App --> Large["Large results or files"]
    App --> Multi["Concurrent writers"]
    Small --> Context["ContextStore"]
    Large --> Blob["Large content storage"]
    Multi --> Scratch["Worker update store"]
```

## Choose where to put a value

| Use | Good fit for | Shared with | Survives restart? |
| --- | --- | --- | --- |
| `ContextStore` | Named JSON values and searchable documents | Application, agent, and subagents | In memory by default; durable with a persistence store and namespace. `storage_dir` still stores files, not these values |
| `Scratchpad` | Small values updated by concurrent workers | Workers using the same scratchpad | In memory; export or synchronize state explicitly |
| Blob references | Large text or binary tool results | Tools that receive the reference | Can use disk-backed blob storage |

## Context values, rooted files

When created with `storage_dir`, `ContextStore` canonicalizes the root
and enforces Rust-owned lexical and symlink path
confinement (`context_check_storage_path`) on every `write_file` / `writeFile` /
`WriteFile` and `read_file` / `readFile` / `ReadFile` call. Absolute paths,
`..` traversal segments, and symlinks resolving outside `storage_dir` fail with
`"Access outside storage_dir is denied."`.

All six SDKs expose `ContextStore` through the shared Rust context operations as
a generated class: pass the root as the `storage_dir` member of the
`ContextCreateRequest` (`StorageDir` in Go and C#, `withStorageDir` in Java). The
same operations are also available on the client as `context_file_write` and
`context_file_read` (language-cased), taking the root in the request.

## Exchange worker updates

Use the `Scratchpad` class (the same name in all six SDKs) when your application
exchanges small updates among agents or workers.

Each instance keeps its own local copy; your application sends updates between
instances and asks each copy to merge them. The update with the later timestamp
wins. If timestamps match, a stable source name breaks the tie. Invalid JSON
values are rejected before they can change the saved state.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Scratchpad, ScratchpadCreateRequest, ScratchpadExportRequest, ScratchpadGetRequest, ScratchpadMergeRequest, ScratchpadSetRequest

with Scratchpad.create(client, ScratchpadCreateRequest(node_id="node-a")) as node_a, \
        Scratchpad.create(client, ScratchpadCreateRequest(node_id="node-b")) as node_b:
    node_a.set(ScratchpadSetRequest(key="phase", value="build", timestamp=100.0))
    node_b.set(ScratchpadSetRequest(key="phase", value="test", timestamp=105.0))

    node_a.merge(ScratchpadMergeRequest(entries=node_b.export(ScratchpadExportRequest()).extra))
    print(node_a.get(ScratchpadGetRequest(key="phase")).value)  # test
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, Scratchpad } from "ish-harness";

const client = IshClient.open({});
const nodeA = Scratchpad.create(client, { node_id: "node-a" });
const nodeB = Scratchpad.create(client, { node_id: "node-b" });

nodeA.set({ key: "phase", value: "build", timestamp: 100.0 });
nodeB.set({ key: "phase", value: "test", timestamp: 105.0 });

nodeA.merge({ entries: nodeB.export({}).extra });
console.log(nodeA.get({ key: "phase" }).value); // test

nodeA.close();
nodeB.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use serde_json::json;
use ish_harness::{Scratchpad, ScratchpadCreateRequest, ScratchpadExportRequest, ScratchpadGetRequest, ScratchpadMergeRequest, ScratchpadSetRequest};

let node_a = Scratchpad::create(&client, ScratchpadCreateRequest { node_id: Some("node-a".into()), ..Default::default() })?;
let node_b = Scratchpad::create(&client, ScratchpadCreateRequest { node_id: Some("node-b".into()), ..Default::default() })?;

node_a.set(ScratchpadSetRequest {
    key: Some("phase".into()),
    value: Some(json!("build")),
    timestamp: Some(100.0),
    ..Default::default()
})?;
node_b.set(ScratchpadSetRequest {
    key: Some("phase".into()),
    value: Some(json!("test")),
    timestamp: Some(105.0),
    ..Default::default()
})?;

let exported = node_b.export(ScratchpadExportRequest::default())?;
node_a.merge(ScratchpadMergeRequest { entries: Some(exported.extra.into_iter().collect()), ..Default::default() })?;
println!("{}", node_a.get(ScratchpadGetRequest { key: Some("phase".into()), ..Default::default() })?.value.unwrap_or_default()); // test

node_a.close()?;
node_b.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
nodeA, err := ish.Scratchpad{}.Create(client, ish.ScratchpadCreateRequest{NodeId: new("node-a")})
if err != nil {
	panic(err)
}
defer nodeA.Close()
nodeB, err := ish.Scratchpad{}.Create(client, ish.ScratchpadCreateRequest{NodeId: new("node-b")})
if err != nil {
	panic(err)
}
defer nodeB.Close()

if err := nodeA.Set(ish.ScratchpadSetRequest{Key: new("phase"), Value: "build", Timestamp: new(100.0)}); err != nil {
	panic(err)
}
if err := nodeB.Set(ish.ScratchpadSetRequest{Key: new("phase"), Value: "test", Timestamp: new(105.0)}); err != nil {
	panic(err)
}

exported, err := nodeB.Export(ish.ScratchpadExportRequest{})
if err != nil {
	panic(err)
}
if _, err := nodeA.Merge(ish.ScratchpadMergeRequest{Entries: exported.Extra}); err != nil {
	panic(err)
}
phase, err := nodeA.Get(ish.ScratchpadGetRequest{Key: new("phase")})
if err != nil {
	panic(err)
}
fmt.Println(phase.Value) // test
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var nodeA = Scratchpad.Create(client, new ScratchpadCreateRequest { NodeId = "node-a" });
using var nodeB = Scratchpad.Create(client, new ScratchpadCreateRequest { NodeId = "node-b" });

nodeA.Set(new ScratchpadSetRequest { Key = "phase", Value = JsonSerializer.SerializeToElement("build"), Timestamp = 100.0 });
nodeB.Set(new ScratchpadSetRequest { Key = "phase", Value = JsonSerializer.SerializeToElement("test"), Timestamp = 105.0 });

nodeA.Merge(new ScratchpadMergeRequest { Entries = JsonSerializer.SerializeToElement(nodeB.Export(new ScratchpadExportRequest()).Extra) });
Console.WriteLine(nodeA.Get(new ScratchpadGetRequest { Key = "phase" }).Value); // test
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.TextNode;
import io.github.ishharness.*;

try (var nodeA = Scratchpad.create(client, new ScratchpadCreateRequest().withNodeId("node-a"));
     var nodeB = Scratchpad.create(client, new ScratchpadCreateRequest().withNodeId("node-b"))) {
  nodeA.set(new ScratchpadSetRequest().withKey("phase").withValue(TextNode.valueOf("build")).withTimestamp(100.0));
  nodeB.set(new ScratchpadSetRequest().withKey("phase").withValue(TextNode.valueOf("test")).withTimestamp(105.0));

  var exported = nodeB.export(new ScratchpadExportRequest());
  nodeA.merge(new ScratchpadMergeRequest().withEntries(new ObjectMapper().valueToTree(exported.getExtra())));
  System.out.println(nodeA.get(new ScratchpadGetRequest().withKey("phase")).getValue()); // test
}
```

  </TabItem>
</Tabs>

## Store large values as blobs

Large binary values can be kept outside the prompt in a `BlobTable` (or `ObjectTable` for opaque byte objects) and passed as short references. ISH checks that a retrieved value matches the saved value. Set `directory` in the `DataBlobCreateRequest` when blobs must survive process restarts; see the [Context API reference](../api-reference/context) for limits and methods.

## Cross-SDK behavior

| Need | Shared capability | SDK notes |
| --- | --- | --- |
| Shared values and document search | Available in all six SDKs | The class is `ContextStore` in every language |
| Workspace files | `ContextStore` can read and write files under its configured root | Path checks prevent escaping that root |
| Collaborative notes | The worker update store merges updates by timestamp | Available across all six SDKs |
| Large values | Stored separately and passed between tools as short references | Available across all six SDKs |

Every `ContextStore` value is JSON held by Rust, so it can be shared with
subagents. Attaching a
`ContextStore` with `storage_dir` to an agent mounts artifact tools
(`write_artifact`, `read_artifact`, `list_artifacts`), but does not inject file
bodies into model prompts automatically. See the
[Context API reference](../api-reference/context) for full signatures.
