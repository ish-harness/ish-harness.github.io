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
from ish import Context

context = Context(storage_dir="./artifacts")
context.set("q3_revenue", 4_200_000, author="analyst")
entry = context.get("q3_revenue")
print(entry.value if entry else None)

context.write_file("summary.txt", "Q3 revenue: 4.2 million\n")
print(context.read_file("summary.txt").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Context } from "ish-harness";

const context = new Context({ storage_dir: "./artifacts" });

context.set("q3_revenue", 4_200_000, { author: "analyst" });
console.log(context.get("q3_revenue")?.value);

context.writeFile("summary.txt", "Q3 revenue: 4.2 million\n");
console.log(context.readFile("summary.txt").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ContextSetRequest;
use ish_harness::{Context, ContextOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let context = Context::new(ContextOptions::new().storage_dir("./artifacts"))?;

    context.set_with("q3_revenue", json!(4_200_000), ContextSetRequest::new().author("analyst"))?;
    println!("{:?}", context.get("q3_revenue")?.map(|e| e.value));

    context.write_file("summary.txt", "Q3 revenue: 4.2 million\n")?;
    println!("{:?}", context.read_file("summary.txt")?.content);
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
	context := must(ish.NewContext(ish.ContextOptions{StorageDir: "./artifacts"}))

	must(context.SetWith("q3_revenue", 4_200_000, types.ContextSetRequest{Author: new("analyst")}))
	fmt.Println(must(context.Get("q3_revenue")).Value)

	must(context.WriteFile("summary.txt", "Q3 revenue: 4.2 million\n"))
	fmt.Println(must(context.ReadFile("summary.txt")).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var context = new Context(storageDir: "./artifacts");

context.Set("q3_revenue", 4_200_000, author: "analyst");
Console.WriteLine(context.Get("q3_revenue")?.Value);

context.WriteFile("summary.txt", "Q3 revenue: 4.2 million\n");
Console.WriteLine(context.ReadFile("summary.txt").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class RevenueFiles {
  public static void main(String[] args) throws Exception {
    var context = new Context(new ContextOptions().withStorageDir("./artifacts"));

    context.set("q3_revenue", 4_200_000, new ContextSetRequest().withAuthor("analyst"));
    System.out.println(context.get("q3_revenue").getValue());

    context.writeFile("summary.txt", "Q3 revenue: 4.2 million\n");
    System.out.println(context.readFile("summary.txt").getContent());
  }
}
```

  </TabItem>
</Tabs>

- **Shared values and rooted files (`Context`)**: Share values up to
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
    Small --> Context["Context"]
    Large --> Blob["Large content storage"]
    Multi --> Scratch["Worker update store"]
```

## Choose where to put a value

| Use | Good fit for | Shared with | Survives restart? |
| --- | --- | --- | --- |
| `Context` | Named JSON values and searchable documents | Application, agent, and subagents | In memory by default; durable with a `Persistence` object and namespace. `storage_dir` still stores files, not these values |
| `Scratchpad` | Small values updated by concurrent workers | Workers using the same scratchpad | In memory; export or synchronize state explicitly |
| Blob references | Large text or binary tool results | Tools that receive the reference | Can use disk-backed blob storage |

## Context values, rooted files

When built with `storage_dir`, `Context` canonicalizes the root
and enforces Rust-owned lexical and symlink path
confinement (`check_storage_path`) on every `write_file` / `writeFile` /
`WriteFile` and `read_file` / `readFile` / `ReadFile` call. Absolute paths,
`..` traversal segments, and symlinks resolving outside `storage_dir` fail with
`"Access outside storage_dir is denied."`.

All six SDKs expose `Context` through the shared Rust context operations as
a generated class: pass the root as its `storage_dir` member (`StorageDir` in
Go, `.storage_dir(...)` of `ContextOptions` in Rust, `withStorageDir` of
`ContextOptions` in Java, the `storageDir` argument in C#). The file
methods take the file name (and, for writes, the content) as positional
parameters. `check_storage_path(filename)` runs the same check without reading
or writing, and returns the resolved path.

## Exchange worker updates

Use the `Scratchpad` class (the same name in all six SDKs) when your application
exchanges small updates among agents or workers.

Each instance keeps its own local copy; your application sends updates between
instances and asks each copy to merge them. The update with the later timestamp
wins. If timestamps match, a stable source name breaks the tie. Invalid JSON
values are rejected before they can change the saved state. `entries()` returns
a copy's current state, and `merge` takes the entries of another copy.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Scratchpad

node_a = Scratchpad(node_id="node-a")
node_b = Scratchpad(node_id="node-b")
node_a.set("phase", "build", timestamp=100.0)
node_b.set("phase", "test", timestamp=105.0)

node_a.merge(node_b.entries())
print(node_a.get("phase").value)  # test
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Scratchpad } from "ish-harness";

const nodeA = new Scratchpad({ node_id: "node-a" });
const nodeB = new Scratchpad({ node_id: "node-b" });

nodeA.set("phase", "build", { timestamp: 100.0 });
nodeB.set("phase", "test", { timestamp: 105.0 });

nodeA.merge(nodeB.entries());
console.log(nodeA.get("phase").value); // test
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ScratchpadSetRequest;
use ish_harness::{Scratchpad, ScratchpadOptions};

fn main() -> Result<(), Error> {
    let node_a = Scratchpad::new(ScratchpadOptions::new().node_id("node-a"))?;
    let node_b = Scratchpad::new(ScratchpadOptions::new().node_id("node-b"))?;

    node_a.set_with("phase", "build", ScratchpadSetRequest::new().timestamp(100.0))?;
    node_b.set_with("phase", "test", ScratchpadSetRequest::new().timestamp(105.0))?;

    node_a.merge(node_b.entries()?)?;
    println!("{:?}", node_a.get("phase")?.value); // test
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

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	nodeA := must(ish.NewScratchpad(ish.ScratchpadOptions{NodeID: "node-a"}))
	nodeB := must(ish.NewScratchpad(ish.ScratchpadOptions{NodeID: "node-b"}))

	check(nodeA.SetWith("phase", "build", types.ScratchpadSetRequest{Timestamp: new(100.0)}))
	check(nodeB.SetWith("phase", "test", types.ScratchpadSetRequest{Timestamp: new(105.0)}))

	must(nodeA.Merge(must(nodeB.Entries())))
	fmt.Println(must(nodeA.Get("phase")).Value) // test
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var nodeA = new Scratchpad(nodeId: "node-a");
var nodeB = new Scratchpad(nodeId: "node-b");

nodeA.Set("phase", "build", timestamp: 100.0);
nodeB.Set("phase", "test", timestamp: 105.0);

nodeA.Merge(nodeB.Entries());
Console.WriteLine(nodeA.Get("phase").Value); // test
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

public final class WorkerUpdates {
  public static void main(String[] args) throws Exception {
    var nodeA = new Scratchpad(new ScratchpadOptions().withNodeId("node-a"));
    var nodeB = new Scratchpad(new ScratchpadOptions().withNodeId("node-b"));

    nodeA.set("phase", "build", new ScratchpadSetRequest().withTimestamp(100.0));
    nodeB.set("phase", "test", new ScratchpadSetRequest().withTimestamp(105.0));

    nodeA.merge(nodeB.entries());
    System.out.println(nodeA.get("phase").getValue()); // test
  }
}
```

  </TabItem>
</Tabs>

## Store large values as blobs

Large binary values can be kept outside the prompt in a `BlobTable` (or an `ObjectTable`, which holds large text values in memory) and passed as short references: `store` returns the reference, and `get`, `has`, and `delete` take it (on a `BlobTable` also `metadata`). ISH checks that a retrieved value matches the saved value. Set the `directory` member when you build the `BlobTable` if blobs must survive process restarts. An `ObjectTable` does not survive one, and it drops its oldest values once they pass `capacity_bytes` (64 MiB by default, 0 for no limit). To let an agent's tools use the same tables, pass them as the agent's `blob_table` and `object_table` members. See the [Context API reference](../api-reference/context) for limits and methods.

## Cross-SDK behavior

| Need | Shared capability | SDK notes |
| --- | --- | --- |
| Shared values and document search | Available in all six SDKs | The class is `Context` in every language |
| Workspace files | `Context` can read and write files under its configured root | Path checks prevent escaping that root |
| Collaborative notes | The worker update store merges updates by timestamp | Available across all six SDKs |
| Large values | Stored separately and passed between tools as short references | Available across all six SDKs |

Every `Context` value is JSON held by Rust, so it can be shared with
subagents. Giving an agent a `Context` with `storage_dir` (its `context`
member) mounts artifact tools (`write_artifact`, `read_artifact`,
`list_artifacts`), but does not inject file bodies into model prompts
automatically. See the [Context API reference](../api-reference/context) for
full signatures.
