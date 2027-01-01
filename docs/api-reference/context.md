---
id: context
title: Context API
description: "Reference for shared context values, searchable documents, and workspace files in ISH."
slug: /api-reference/context
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Context API

`Context` is the shared state API for:

- namespaced JSON values with optimistic concurrency;
- searchable documents;
- files confined to a configured directory.

Every SDK is generated from the same description of the Rust operations, so
`Context` has the same methods everywhere. Required values are positional
(`set(key, value)`, `get(key)`), optional ones are named arguments
(`author="coordinator"`; an object literal in TypeScript, the `With` form in
Go, a request built with `with` setters in Java, the `_with` form in Rust), and
each method returns its result directly. Each method also has an async form
(`set` / `set_async`, `set` / `setAsync`, `Set` / `SetAsync`). The object is
built by its constructor, which creates the Rust handle and can fail: `Context()`
(`ish.NewContext(ish.ContextOptions{})` in Go, `Context::new(ContextOptions::new())?`
in Rust), and released with `close()`. To give an agent the
store, pass it as the agent's `context` member; the agent uses it but never
closes it.

See [Context storage](../context) for the database-backed constructor and
[SQLite WAL](../persistence/sqlite-wal) for the tables used when persistence is
enabled.

Each example writes `"case_status"` as `"under_review"`, attributed to
`"coordinator"`, and reads it back:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Context

context = Context()
stored = context.set("case_status", "under_review", author="coordinator")
entry = context.get("case_status")
print(stored.revision, entry.value if entry else None)
context.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Context } from "ish-harness";

const context = new Context();
const stored = context.set("case_status", "under_review", { author: "coordinator" });
const entry = context.get("case_status");
console.log(stored.revision, entry?.value);
context.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ContextSetRequest;
use ish_harness::{Context, ContextOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let context = Context::new(ContextOptions::new())?;
    let stored = context.set_with("case_status", json!("under_review"), ContextSetRequest::new().author("coordinator"))?;
    let entry = context.get("case_status")?;
    println!("{:?} {:?}", stored.revision, entry.map(|e| e.value));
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
	store := must(ish.NewContext(ish.ContextOptions{}))
	defer store.Close()

	stored := must(store.SetWith("case_status", "under_review", types.ContextSetRequest{Author: new("coordinator")}))
	if entry := must(store.Get("case_status")); entry != nil {
		fmt.Println(stored.Revision, entry.Value)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var context = new Context();
var stored = context.Set("case_status", "under_review", author: "coordinator");
var entry = context.Get("case_status");
Console.WriteLine($"{stored.Revision} {entry?.Value}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

try (var context = new Context(new ContextOptions())) {
  var stored = context.set("case_status", "under_review", new ContextSetRequest().withAuthor("coordinator"));
  var entry = context.get("case_status");
  System.out.println(stored.getRevision() + " " + (entry != null ? entry.getValue() : null));
}
```

  </TabItem>
</Tabs>

```mermaid
flowchart LR
    App["SDK application"] --> Core["Shared Rust Context"]
    Core --> Values["JSON values and documents"]
    Core --> Files["Rooted files"]
    Core --> Tools["Context tools"]
```

`set` returns a `ContextSetResponse` with the new `revision`. `get` returns the
`ContextEntry` (`value`, `revision`, `author`, `description`, `timestamp`,
`key`) directly, or no entry (`None`, `undefined`, `nil`, `null`,
`Option::None`) when the key is absent. This is the same in every SDK; only the
casing of the names follows the language.

The Python, TypeScript, Go, C#, and Java packages bundle the native library and
load it on their own; the Rust crate runs the core in process. See the
[SDK overview](../getting-started/sdks).

## Common operations

The table summarizes the shared `Context` methods exposed by the six SDKs.
Method casing follows the language; the option and result types are the same
everywhere:

| Category | Method | Shared semantics |
| :--- | :--- | :--- |
| **KV & OCC** | `set(key, value)` (`expected_rev`) | Stores JSON up to `10 MiB` (`10,485,760` bytes) and returns the new revision. Passing `expected_rev` enforces CAS (`0` requires insert-only; a mismatch fails with the `revision_conflict` error). |
| **KV & OCC** | `get(key)` | Returns the `ContextEntry` (`value`, `revision`, `author`, `description`, `timestamp`), or no entry when the key is absent. |
| **KV & OCC** | `has`, `delete`, `list`, `list_text`, `sections`, `clear` | Check presence, delete (optionally guarded by `expected_rev`), enumerate metadata with 120-char `preview` strings, or reset entries. |
| **Prompt Block** | `prompt_text` | Renders keys, authors, revisions, and single-line 120-char previews so models browse on demand instead of ingesting full values. |
| **Document Retrieval** | `inspect_document`, `search_document`, `compare_document`, `read_document`, `document_stats`, plus `section` and `project` | Modality-aware structural outlines (`json`, `yaml`, `markdown`, `code`, `text`), cached BM25 (`k1=1.5, b=0.75`) passage search, and bounded 80-line slices (`MAX_OUTPUT_CHARS = 9,000`). |
| **Slice & Patch** | `read_lines`, `read_bytes`, `read_text`, `grep`, `append`, `replace_lines`, `patch` | Line-range, byte-offset, regex match, append, line-splice, and structural JSON merge-patch / code-anchor mutations. |
| **Rooted Artifacts** | `write_file`, `read_file`, `check_storage_path`, `storage_directory()` | Writes and reads files confined lexically and via canonical symlink resolution inside the configured `storage_dir`. |
| **Agent Tools** | `Agent(context=...)` | Passing the object as the agent's `context` member gives the run the Rust-backed context tools (`context_get`, `context_set`, `context_patch`, `context_document_*`, and artifact tools when enabled) and the context prompt block; Rust runs each tool call against the store. |

## Limits

- `grep` takes `context_lines` (default 2, at most 100 on each side) and `max_matches` (default 20, at most 1,000). A
  result over 4 MiB is refused with a message that says how to narrow the search.
- The `grep` of the model's `blackboard` and `grep_context` tools returns at most 64 KiB, says when it was cut and gives
  each context line once.
- Context tool calls may not make a store hold more than 1,000 keys or 64 MiB.
- `read_file` refuses a file over 10 MiB.
- `DocumentIndex.inspect` and the `inspect` of the `blackboard` tool keep to `max_output_chars`.

## Portability

Store JSON-compatible payloads with `set`. Values cross the C ABI, pass between
agent languages, persist to WAL snapshots, and are read by Rust-side model
tools. Each key holds at most `10 MiB` of serialized JSON. A value that is not
JSON (or contains NaN or Infinity) fails with Rust's `invalid_argument` error.

There is no host-object side channel on `Context`: every value is JSON
held by Rust. For other kinds of state, use the dedicated stores:

- **Large or binary payloads.** [`BlobTable`](../context/scratchpad-and-storage)
  stores content-addressed bytes referenced by `$BLOB:<sha256>` handles. It is
  `BlobTable` in every SDK (`ish.NewBlobTable(ish.BlobTableOptions{})` in Go).
- **Opaque byte objects by reference.** The Rust-backed `ObjectTable` is
  available in every SDK (`ish.NewObjectTable(ish.ObjectTableOptions{})` in Go).
- **Multi-writer state.** Use a last-writer-wins scratchpad when independent
  writers need `(timestamp, node_id)` convergence instead of strict revision
  checks: `Scratchpad` in every SDK (`ish.NewScratchpad(ish.ScratchpadOptions{})` in Go).

See [context architecture](../context), [Blackboard and progressive retrieval](../context/blackboard),
[scratchpad and storage](../context/scratchpad-and-storage), and
[tool output management](../context/tool-output-management).
