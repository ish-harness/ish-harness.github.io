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
from ish import ContextStore

context = ContextStore(storage_dir="./artifacts")
context.set("project", "Revenue Forecast")
context.set("q3_revenue", 4_200_000, author="analyst")
print(context.get("q3_revenue"))

context.write_file("summary.txt", "Q3 revenue: 4.2 million\n")
print(context.read_file("summary.txt"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient } from "ish-harness";

const client = new IshClient();
const context = new ContextStore(client, { storageDir: "./artifacts" });

context.set({ key: "q3_revenue", value: 4_200_000, author: "analyst" });
console.log(context.get({ key: "q3_revenue" })?.value);

context.writeFile({ filename: "summary.txt", content: "Q3 revenue: 4.2 million\n" });
console.log(context.readFile({ filename: "summary.txt" }));

context.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::protocols::{context_read_file, context_write_file};
use ish_harness::{context_create_storage_dir, ContextStore};
use serde_json::json;

let context = ContextStore::new();
context.set("q3_revenue", json!(4_200_000), "analyst", "", None);
if let Some(entry) = context.get("q3_revenue") {
    println!("{}", entry.value);
}

let storage_dir = context_create_storage_dir("./artifacts")?;
let storage = storage_dir.to_string_lossy();
context_write_file(&storage, "summary.txt", "Q3 revenue: 4.2 million\n")?;
println!("{}", context_read_file(&storage, "summary.txt")?);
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
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	store, err := ish.NewContextStore(client, ish.ContextCreateRequest{StorageDir: new("./artifacts")}, nil)
	if err != nil {
		panic(err)
	}
	defer store.Close()

	_, _ = store.Set(ish.ContextSetRequest{Key: "q3_revenue", Value: 4_200_000, Author: new("analyst")})
	if entry, err := store.Get(ish.ContextGetRequest{Key: "q3_revenue"}); err == nil && entry != nil {
		fmt.Println(entry.Value)
	}

	if _, err := store.WriteFile(ish.ContextFileWriteRequest{Filename: "summary.txt", Content: "Q3 revenue: 4.2 million\n"}); err != nil {
		panic(err)
	}
	content, err := store.ReadFile(ish.ContextFileReadRequest{Filename: "summary.txt"})
	if err != nil {
		panic(err)
	}
	fmt.Println(content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var context = new ContextStore(client, new ContextCreateRequest { StorageDir = "./artifacts" }, null);

context.Set(new ContextSetRequest { Key = "q3_revenue", Value = 4_200_000, Author = "analyst" });
Console.WriteLine(context.Get(new ContextGetRequest { Key = "q3_revenue" })?.Value);

context.WriteFile(new ContextFileWriteRequest { Filename = "summary.txt", Content = "Q3 revenue: 4.2 million\n" });
Console.WriteLine(context.ReadFile(new ContextFileReadRequest { Filename = "summary.txt" }));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ContextCreateRequest;
import io.github.ishharness.ContextFileReadRequest;
import io.github.ishharness.ContextFileWriteRequest;
import io.github.ishharness.ContextGetRequest;
import io.github.ishharness.ContextSetRequest;
import io.github.ishharness.ContextStore;
import io.github.ishharness.IshClient;

try (var client = IshClient.load();
     var context = new ContextStore(client.ops(),
         ContextCreateRequest.builder().storageDir("./artifacts").build(), null)) {
  context.set(ContextSetRequest.builder().key("q3_revenue").value(4_200_000).author("analyst").build());
  System.out.println(context.get(ContextGetRequest.builder().key("q3_revenue").build()).value());

  context.writeFile(ContextFileWriteRequest.builder()
      .filename("summary.txt").content("Q3 revenue: 4.2 million\n").build());
  System.out.println(context.readFile(ContextFileReadRequest.builder().filename("summary.txt").build()));
}
```

  </TabItem>
</Tabs>

- **Shared values and rooted files (`ContextStore`)**: Share values up to
  `10 MiB` per key. An optional version check rejects an update if the value
  changed since it was read. File access can be confined to a chosen directory.
- **Worker update store** (`Scratchpad`; `LwwScratchpad` in Rust): A small
  in-memory store for exchanging updates. If two workers change the same key,
  the most recent update wins; ties use a stable source name. Your application
  is responsible for sending updates between instances.
- **Large content storage** (`BlobTable` / `ObjectTable`): Keep large or binary
  results outside the conversation and pass a short reference to the stored
  value. Storage can use disk with a bounded memory cache.
- **Objects kept in the current application process** (Python only): Python's
  `ContextStore` can hold values such as database connections that cannot be
  represented as JSON. They are available only to that running process and are
  lost when it exits.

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
| Python host objects | Non-JSON objects such as connection pools | Code in the same Python process | No; the object is process-local |

## Context values, rooted files

When constructed with `storage_dir`, `ContextStore` canonicalizes the root via
`context_create_storage_dir` and enforces Rust-owned lexical and symlink path
confinement (`context_check_storage_path`) on every `write_file` / `writeFile` /
`WriteFile` and `read_file` / `readFile` / `ReadFile` call. Absolute paths,
`..` traversal segments, and symlinks resolving outside `storage_dir` fail with
`"Access outside storage_dir is denied."`.

All six SDKs expose `ContextStore` through the shared Rust context operations;
method signatures and return shapes vary by language. In Go, C#, and Java, pass
`StorageDir` in the `ContextCreateRequest`; in TypeScript, pass `storageDir` in
the constructor's options object.

In Rust, `ContextStore` manages JSON entries, while
`ish_harness::context_create_storage_dir` and
`ish_harness::protocols::{context_write_file, context_read_file}` expose the
same rooted file routines.

## Exchange worker updates

Use a worker update store when your application exchanges small updates among
agents or workers:

| SDK | Worker update store |
| --- | --- |
| Python, TypeScript, Go, C#, Java | `Scratchpad` |
| Rust | `LwwScratchpad` |

Each instance keeps its own local copy; your application sends updates between
instances and asks each copy to merge them. The update with the later timestamp
wins. If timestamps match, a stable source name breaks the tie. Invalid JSON
values are rejected before they can change the saved state.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Scratchpad

node_a = Scratchpad(node_id="node-a")
node_b = Scratchpad(node_id="node-b")

node_a.set("phase", "build", timestamp=100.0)
node_b.set("phase", "test", timestamp=105.0)

node_a.merge(node_b.export())
print(node_a.get("phase"))  # "test"

node_a.close()
node_b.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, Scratchpad } from "ish-harness";

const client = new IshClient();
const nodeA = new Scratchpad(client, { nodeId: "node-a" });
const nodeB = new Scratchpad(client, { nodeId: "node-b" });

nodeA.set({ key: "phase", value: "build", timestamp: 100.0 });
nodeB.set({ key: "phase", value: "test", timestamp: 105.0 });

nodeA.merge({ entries: nodeB.export() });
console.log(nodeA.get({ key: "phase" })); // "test"

nodeA.close();
nodeB.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::LwwScratchpad;

let node_a = LwwScratchpad::new("node-a");
let node_b = LwwScratchpad::new("node-b");

node_a.set_json("phase", r#""build""#, 100.0)?;
node_b.set_json("phase", r#""test""#, 105.0)?;

for (key, (val, ts, node)) in node_b.export_entries() {
    node_a.merge_entry_json_if_newer(&key, &val, ts, &node)?;
}
println!("{:?}", node_a.get("phase"));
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
	client, err := ish.Open("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	nodeA, err := ish.NewScratchpad(client, ish.ScratchpadCreateRequest{NodeId: new("node-a")})
	if err != nil {
		panic(err)
	}
	defer nodeA.Close()

	nodeB, err := ish.NewScratchpad(client, ish.ScratchpadCreateRequest{NodeId: new("node-b")})
	if err != nil {
		panic(err)
	}
	defer nodeB.Close()

	_ = nodeA.Set(ish.ScratchpadSetRequest{Key: "phase", Value: "build", Timestamp: new(100.0)})
	_ = nodeB.Set(ish.ScratchpadSetRequest{Key: "phase", Value: "test", Timestamp: new(105.0)})

	exported, err := nodeB.Export()
	if err != nil {
		panic(err)
	}
	_, _ = nodeA.Merge(ish.ScratchpadMergeRequest{Entries: exported.Extra})
	if val, err := nodeA.Get(ish.ScratchpadGetRequest{Key: "phase"}); err == nil {
		fmt.Println(val) // test
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var nodeA = new Scratchpad(client, new ScratchpadCreateRequest { NodeId = "node-a" });
using var nodeB = new Scratchpad(client, new ScratchpadCreateRequest { NodeId = "node-b" });

nodeA.Set(new ScratchpadSetRequest { Key = "phase", Value = "build", Timestamp = 100.0 });
nodeB.Set(new ScratchpadSetRequest { Key = "phase", Value = "test", Timestamp = 105.0 });

var exported = nodeB.Export();
nodeA.Merge(new ScratchpadMergeRequest { Entries = exported.Extra });
Console.WriteLine(nodeA.Get(new ScratchpadGetRequest { Key = "phase" })); // test
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import io.github.ishharness.Scratchpad;
import io.github.ishharness.ScratchpadCreateRequest;
import io.github.ishharness.ScratchpadGetRequest;
import io.github.ishharness.ScratchpadMergeRequest;
import io.github.ishharness.ScratchpadSetRequest;

try (var client = IshClient.load();
     var nodeA = new Scratchpad(client.ops(), ScratchpadCreateRequest.builder().nodeId("node-a").build());
     var nodeB = new Scratchpad(client.ops(), ScratchpadCreateRequest.builder().nodeId("node-b").build())) {
  nodeA.set(ScratchpadSetRequest.builder().key("phase").value("build").timestamp(100.0).build());
  nodeB.set(ScratchpadSetRequest.builder().key("phase").value("test").timestamp(105.0).build());

  var exported = nodeB.export();
  nodeA.merge(ScratchpadMergeRequest.builder().entries(exported.extra()).build());
  System.out.println(nodeA.get(ScratchpadGetRequest.builder().key("phase").build())); // test
}
```

  </TabItem>
</Tabs>

## Store large values as blobs

Large binary values can be kept outside the prompt and passed as short references. ISH checks that a retrieved value matches the saved value. Configure `storage_dir` when files must survive process restarts; see the [Context API reference](../api-reference/context) for limits and methods.

## Cross-SDK behavior

| Need | Shared capability | SDK notes |
| --- | --- | --- |
| Shared values and document search | Available in all six SDKs | The class is `ContextStore` in every language |
| Workspace files | `ContextStore` can read and write files under its configured root | Path checks prevent escaping that root |
| Host objects | Python only: kept in process-local host memory | Not shared across processes |
| Collaborative notes | The worker update store merges updates by timestamp | Available across all six SDKs |
| Large values | Stored separately and passed between tools as short references | Available across all six SDKs |

Keep values shared between processes in JSON format; Python objects such as
connections stay local to the process. Attaching a
`ContextStore` with `storage_dir` to an agent mounts artifact tools
(`write_artifact`, `read_artifact`, `list_artifacts`), but does not inject file
bodies into model prompts automatically. See the
[Context API reference](../api-reference/context) for full signatures.
