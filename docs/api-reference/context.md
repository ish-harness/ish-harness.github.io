---
id: context
title: Context API
description: "Reference for shared context values, searchable documents, and workspace files in ISH."
slug: /api-reference/context
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Context API

`ContextStore` is the shared state API for:

- namespaced JSON values with optimistic concurrency;
- searchable documents;
- files confined to a configured directory.

Every SDK is generated from the same description of the Rust operations, so
`ContextStore` has the same operations everywhere. Each operation takes one typed
request object and returns one typed response, with a blocking form and an async
form (`set` / `set_async`, `set` / `setAsync`, `Set` / `SetAsync`). The store is
created with `ContextStore.create(client, ContextCreateRequest)` (`ish.ContextStore{}.Create(client, request)`
in Go, `ContextStore::create(&client, request)` in Rust), adopts an existing handle
with `ContextStore.attach(client, handle)`, and is released with `close()`. The
same operations are also available directly on `IshClient` as `context_set`,
`context_get`, and so on, taking the store's `handle` in the request.

See [Context storage](../context) for the database-backed constructor and
[SQLite WAL](../persistence/sqlite-wal) for the tables used when persistence is
enabled.

Each example writes `"case_status"` as `"under_review"`, attributed to
`"coordinator"`, and reads it back:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import ContextCreateRequest, ContextGetRequest, ContextSetRequest, ContextStore

with ContextStore.create(client, ContextCreateRequest()) as context:
    stored = context.set(ContextSetRequest(key="case_status", value="under_review", author="coordinator"))
    entry = context.get(ContextGetRequest(key="case_status")).entry
    print(stored.revision, entry.value if entry else None)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient } from "ish-harness";

const client = IshClient.open({});
const context = ContextStore.create(client, {});
const stored = context.set({ key: "case_status", value: "under_review", author: "coordinator" });
const { entry } = context.get({ key: "case_status" });
console.log(stored.revision, entry?.value);

context.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{ContextCreateRequest, ContextGetRequest, ContextSetRequest, ContextStore};

let context = ContextStore::create(&client, ContextCreateRequest::default())?;
let stored = context.set(ContextSetRequest {
    key: Some("case_status".into()),
    value: Some(serde_json::json!("under_review")),
    author: Some("coordinator".into()),
    ..Default::default()
})?;
let entry = context.get(ContextGetRequest { key: Some("case_status".into()), ..Default::default() })?.entry;
println!("{:?} {:?}", stored.revision, entry.map(|e| e.value));
context.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.ContextStore{}.Create(client, ish.ContextCreateRequest{})
if err != nil {
	panic(err)
}
defer store.Close()

key, author := "case_status", "coordinator"
stored, err := store.Set(ish.ContextSetRequest{Key: &key, Value: "under_review", Author: &author})
if err != nil {
	panic(err)
}
got, err := store.Get(ish.ContextGetRequest{Key: &key})
if err != nil {
	panic(err)
}
fmt.Println(*stored.Revision, got.Entry.Value)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var context = ContextStore.Create(client, new ContextCreateRequest());
var stored = context.Set(new ContextSetRequest { Key = "case_status", Value = JsonSerializer.SerializeToElement("under_review"), Author = "coordinator" });
var entry = context.Get(new ContextGetRequest { Key = "case_status" }).Entry;
Console.WriteLine($"{stored.Revision} {entry?.Value}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.TextNode;
import io.github.ishharness.*;

try (var context = ContextStore.create(client, new ContextCreateRequest())) {
  var stored = context.set(new ContextSetRequest().withKey("case_status").withValue(TextNode.valueOf("under_review")).withAuthor("coordinator"));
  var entry = context.get(new ContextGetRequest().withKey("case_status")).getEntry();
  System.out.println(stored.getRevision() + " " + entry.getValue());
}
```

  </TabItem>
</Tabs>

```mermaid
flowchart LR
    App["SDK application"] --> Core["Shared Rust ContextStore"]
    Core --> Values["JSON values and documents"]
    Core --> Files["Rooted files"]
    Core --> Tools["Context tools"]
```

`set` returns a `ContextSetResponse` with the new `revision`. `get` returns a
`ContextGetResponse` whose `entry` is a `ContextEntry` (`value`, `revision`,
`author`, `description`, `timestamp`, `key`), or no entry (`None`, `null`,
`nil`, `Option::None`, or an empty `Optional`) when the key is absent. This is
the same in every SDK; only the casing of the names follows the language.

The Python, TypeScript, Go, C#, and Java packages bundle the native library and
load it on their own; the Rust crate runs the core in process. See the
[SDK overview](../getting-started/sdks).

## Common operations

The table summarizes the shared `ContextStore` operations exposed by the six
SDKs. Method casing follows the language; the request and response types are the
same everywhere:

| Category | Operation | Shared semantics |
| :--- | :--- | :--- |
| **KV & OCC** | `set` (`expected_rev`) | Stores JSON up to `10 MiB` (`10,485,760` bytes) and returns the new revision. Passing `expected_rev` enforces CAS (`0` requires insert-only; a mismatch fails with the `revision_conflict` error). |
| **KV & OCC** | `get` | Returns the `ContextEntry` (`value`, `revision`, `author`, `description`, `timestamp`), or no entry when the key is absent. |
| **KV & OCC** | `has`, `delete`, `list`, `list_formatted`, `list_sections`, `clear` | Check presence, delete (optionally guarded by `expected_rev`), enumerate metadata with 120-char `preview` strings, or reset entries. |
| **Prompt Block** | `prompt` | Renders keys, authors, revisions, and single-line 120-char previews so models browse on demand instead of ingesting full values. |
| **Document Retrieval** | `inspect_document`, `search_document`, `compare_document`, `read_document`, `document_stats`, plus `section` and `project` | Modality-aware structural outlines (`json`, `yaml`, `markdown`, `code`, `text`), cached `Bm25Index` (`k1=1.5, b=0.75`) passage search, and bounded 80-line slices (`MAX_OUTPUT_CHARS = 9,000`). |
| **Slice & Patch** | `read_lines`, `read_bytes`, `read_formatted_slice`, `grep`, `append`, `replace_lines`, `patch` | Line-range, byte-offset, regex match, append, line-splice, and structural JSON merge-patch / code-anchor mutations. |
| **Rooted Artifacts** | `write_file`, `read_file`, `check_storage_path`, `storage_directory` | Writes and reads files confined lexically and via canonical symlink resolution inside the configured `storage_dir`. |
| **Agent Tools** | `agent_tools`, `tool_action`, `blackboard_action` | Exposes the Rust-backed context tool descriptors (`context_get`, `context_set`, `context_patch`, `context_document_*`, and artifact tools when enabled) for an agent loop and runs a tool call against the store. |

## Portability

Store JSON-compatible payloads with `set`. Values cross the C ABI, pass between
agent languages, persist to WAL snapshots, and are read by Rust-side model
tools. Each key holds at most `10 MiB` of serialized JSON. A value that is not
JSON (or contains NaN or Infinity) fails with Rust's `invalid_argument` error.

There is no host-object side channel on `ContextStore`: every value is JSON
held by Rust. For other kinds of state, use the dedicated stores:

- **Large or binary payloads.** [`BlobTable`](../context/scratchpad-and-storage)
  stores content-addressed bytes referenced by `$BLOB:<sha256>` handles. It is
  `BlobTable` in every SDK (`ish.BlobTable{}.Create` in Go).
- **Opaque byte objects by reference.** The Rust-backed `ObjectTable` is
  available in every SDK (`ish.ObjectTable{}.Create` in Go).
- **Multi-writer state.** Use a last-writer-wins scratchpad when independent
  writers need `(timestamp, node_id)` convergence instead of strict revision
  checks: `Scratchpad` in every SDK (`ish.Scratchpad{}.Create` in Go).

See [context architecture](../context), [Blackboard and progressive retrieval](../context/blackboard),
[scratchpad and storage](../context/scratchpad-and-storage), and
[tool output management](../context/tool-output-management).
