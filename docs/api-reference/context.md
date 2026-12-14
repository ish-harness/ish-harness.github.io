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

Every SDK calls the same Rust-backed operations for this state. Method names,
signatures, and return shapes differ by language, so this overview does not
claim complete parity across SDKs.

See [Context storage](../context) for the database-backed constructor and
[SQLite WAL](../persistence/sqlite-wal) for the tables used when persistence is
enabled.

Each example writes `"case_status"` as `"under_review"`, attributed to
`"coordinator"`, and reads it back:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import ContextStore

context = ContextStore()
rev = context.set("case_status", "under_review", author="coordinator")
print(rev, context.get("case_status")["value"])
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ContextStore, IshClient } from "ish-harness";

const client = new IshClient();
const context = new ContextStore(client);
const rev = context.set({ key: "case_status", value: "under_review", author: "coordinator" });
console.log(context.get({ key: "case_status" })?.value, rev);

context.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::ContextStore;
use serde_json::json;

let context = ContextStore::new();
context.set("case_status", json!("under_review"), "coordinator", "", None);
let entry = context.get("case_status").expect("entry was just written");
println!("{} (rev {})", entry.value, entry.revision);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.NewContextStore(client, ish.ContextCreateRequest{}, nil)
if err != nil {
	panic(err)
}
defer store.Close()

rev, err := store.Set(ish.ContextSetRequest{Key: "case_status", Value: "under_review", Author: new("coordinator")})
if err != nil {
	panic(err)
}
entry, err := store.Get(ish.ContextGetRequest{Key: "case_status"})
if err == nil && entry != nil {
	fmt.Printf("%v (rev %d)\n", entry.Value, rev)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var context = new ContextStore(ish, new ContextCreateRequest(), null);
long rev = context.Set(new ContextSetRequest { Key = "case_status", Value = "under_review", Author = "coordinator" });
var entry = context.Get(new ContextGetRequest { Key = "case_status" });
Console.WriteLine($"{entry?.Value} (rev {rev})");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ContextCreateRequest;
import io.github.ishharness.ContextGetRequest;
import io.github.ishharness.ContextSetRequest;
import io.github.ishharness.ContextStore;
import io.github.ishharness.IshClient;

try (var client = new IshClient();
     var context = new ContextStore(client, ContextCreateRequest.builder().build(), null)) {
  long rev = context.set(ContextSetRequest.builder()
      .key("case_status")
      .value("under_review")
      .author("coordinator")
      .build());
  var entry = context.get(ContextGetRequest.builder().key("case_status").build());
  System.out.println(entry.value() + " (rev " + rev + ")");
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

`set` returns the new revision. What `get` returns depends on the language:

- **Python** returns a `ContextEntry` (`value`, `revision`, `author`,
  `description`, `timestamp`, `key`), or `None` when the key is absent.
- **TypeScript** takes a `{ key }` request and returns the entry object with the
  same fields, or `null`. **Rust** returns the `ContextEntry` record.
- **Go, C#, and Java** take a `ContextGetRequest` and return the typed
  `ContextEntry` with the same fields. Go and C# return `nil` /
  `null` when the key is absent.

The Go, C#, and Java facades take request objects. In Java, pass
`client` to the facade constructor. Each SDK finds the bundled or
configured native library on its own; set `ISH_NATIVE_LIBRARY` to override it,
as described in the [SDK overview](../getting-started/sdks).

## Common operations

The table summarizes shared `ish_context::ContextStore` operations exposed by
the six SDKs. Method casing, signatures, and result types are language-specific:

| Category | Operation | Shared Semantics in `ish_context::ContextStore` |
| :--- | :--- | :--- |
| **KV & OCC** | `set` / `Set` (`expected_rev`) | Stores JSON up to `10 MiB` (`10,485,760` bytes) and returns the new `u64` revision. Passing `expected_rev` enforces CAS (`0` requires insert-only; mismatch raises a revision conflict). |
| **KV & OCC** | `get` / `Get` | Return the `ContextEntry` (`value`, `revision`, `author`, `description`, `timestamp`), or no entry when the key is absent. |
| **KV & OCC** | `has`, `delete`, `list`, `list_formatted`, `list_sections`, `clear` | Check presence, delete (optionally guarded by `expected_rev`), enumerate metadata with 120-char `preview` strings, or reset entries. |
| **Prompt Block** | `prompt` (Rust `system_prompt_block`) | Renders keys, authors, revisions, and single-line 120-char previews so models browse on demand instead of ingesting full values. |
| **Document Retrieval** | `inspect_document`, `search_document`, `compare_document`, `read_document`, `document_stats` (Rust `document_inspect`, `document_search`, `document_compare`, `document_read`), plus `section` and `project` | Modality-aware structural outlines (`json`, `yaml`, `markdown`, `code`, `text`), cached `Bm25Index` (`k1=1.5, b=0.75`) passage search, and bounded 80-line slices (`MAX_OUTPUT_CHARS = 9,000`). |
| **Slice & Patch** | `read_lines`, `read_bytes`, `read_formatted_slice`, `grep`, `append`, `replace_lines`, `patch` | Line-range, byte-offset, regex match, append, line-splice, and structural JSON merge-patch / code-anchor mutations. |
| **Rooted Artifacts** | `write_file`, `read_file`, `check_storage_path`, `storage_directory` | Writes and reads files confined lexically and via canonical symlink resolution inside the configured `storage_dir`. |
| **Agent Tools** | `agent_tools` / `agentTools` / `AgentTools` | Exposes the Rust-backed context tool descriptors (`context_get`, `context_set`, `context_patch`, `context_document_*`, and artifact tools when enabled) for an agent loop. |

## Portability

Store JSON-compatible payloads with `set`. Values cross the C ABI, pass between
agent languages, persist to WAL snapshots, and are read by Rust-side model
tools. Each key holds at most `10 MiB` of serialized JSON.

There is no host-object side channel on `ContextStore`: every value is JSON
held by Rust. For other kinds of state, use the dedicated stores:

- **Large or binary payloads.** [`BlobTable`](../context/scratchpad-and-storage)
  stores content-addressed bytes referenced by `$BLOB:<sha256>` handles. It is
  `BlobTable` in every SDK (`ish.NewBlobTable` in Go).
- **Opaque byte objects by reference.** The Rust-backed `ObjectTable` is
  available in every SDK (`ish.NewObjectTable` in Go).
- **Multi-writer state.** Use a last-writer-wins scratchpad when independent
  writers need `(timestamp, node_id)` convergence instead of strict revision
  checks: `Scratchpad` in every SDK (`ish.NewScratchpad` in Go) and
  `LwwScratchpad` in Rust.

See [context architecture](../context), [Blackboard and progressive retrieval](../context/blackboard),
[scratchpad and storage](../context/scratchpad-and-storage), and
[tool output management](../context/tool-output-management).
