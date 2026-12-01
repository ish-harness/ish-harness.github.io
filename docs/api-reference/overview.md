---
id: overview
title: API Reference Overview
slug: /api-reference/overview
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# API reference

ISH has a Rust crate (`ish-harness`, re-exporting `ish-core`) and SDKs for
Python, TypeScript, Go, C#, and Java, plus a stable C ABI (`ish.h`). The SDKs
provide the same portable runtime capabilities through language-specific types
and callback conventions. Some conveniences are host-language adapters; the
conformance catalog documents which shared behaviors are directly exercised.


<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import _ish_core

schema_json = _ish_core.ish_invoke_json_py("abi.schema", "{}")
print(schema_json)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient } from "ish-harness";

const client = new IshClient();
try {
  console.log("ABI:", client.abiVersion);
  const schema = client.schema("agent.run");
  console.log(schema);
} finally {
  client.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::ish_invoke_json;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let schema = ish_invoke_json("abi.schema", r#"{"operation":"agent.run"}"#)?;
    println!("{schema}");
    Ok(())
}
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

	schema, err := client.Schema("agent.run")
	if err != nil {
		panic(err)
	}
	fmt.Println(schema)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var client = new IshClient();
var schema = client.Schema("agent.run");
Console.WriteLine(schema);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshClient;
import java.nio.file.Path;

public class SchemaCheck {
  public static void main(String[] args) {
    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")))) {
      var schema = client.schema("agent.run");
      System.out.println(schema);
    }
  }
}
```

  </TabItem>
  <TabItem value="c" label="C">

```c
#include "ish.h"
#include <stdio.h>

int main(void) {
    uint32_t abi = ish_ffi_abi_version();
    printf("ABI version: %u.%u\n", abi >> 16, abi & 0xffffu);

    char *response = ish_ffi_call("abi.schema", "{\"operation\":\"agent.run\"}");
    if (response != NULL) {
        printf("%s\n", response);
        ish_ffi_free(response);
    }
    return 0;
}
```

  </TabItem>
</Tabs>

## Calling the shared runtime

All SDKs and C ABI consumers connect to the same Rust runtime operation catalog
(inspectable via `abi.schema` and validated via `abi.validate`):

This describes the shared operation surface, not proof that every public SDK
method delegates all portable behavior to Rust. A separate source-ownership
check links 2,014 portable callable declarations to SDK implementation bodies,
binding bridges, and Rust capability sources. Run it from the harness checkout
with `python3 sdks/conformance/check_source_ownership.py`. It catches stale
source links and validates supported direct and helper-call evidence, but it
does not prove every runtime branch or dynamic callback path. The broader audit
of local behavior is still in progress; conformance alone does not establish
wrapper-only implementation.



## Reference sources

Use the README for the SDK you are using as the primary API reference:

- [Python](https://github.com/ish-harness/ish-harness/blob/main/sdks/python/README.md)
- [TypeScript](https://github.com/ish-harness/ish-harness/blob/main/sdks/typescript/README.md)
- [Rust quickstart and crate README](../getting-started/rust)
- [Go](https://github.com/ish-harness/ish-harness/blob/main/sdks/go/README.md)
- [C#](https://github.com/ish-harness/ish-harness/blob/main/sdks/csharp/README.md)
- [Java](https://github.com/ish-harness/ish-harness/blob/main/sdks/java/README.md)
- [C ABI](https://github.com/ish-harness/ish-harness/blob/main/sdks/c/README.md)

The C ABI also publishes operation schemas through its schema catalog. Use the
SDK's schema or validation helpers when available, or inspect `sdks/c/include/ish.h`
and `crates/ish-core/schemas/operation-schemas.json` in the repository.

## API families

| API family                       | Guide                                                                               |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| Agent execution and tools        | [Agents](../primitives/agents) and [tools](../primitives/tools)                     |
| Context and documents            | [Context](../context)                                                               |
| Models and provider integrations | [Models](../integrations/models)                                                    |
| Skills                           | [Skills](../skills)                                                                 |
| Events and protocols             | [Events](../events) and [protocols](../integrations/protocols)                      |
| Persistence and workflows        | [Persistence](../persistence) and [workflows](../workflows)                         |
| Permissions and sandboxing       | [Permissions](./permissions) and [sandboxes](./sandboxes)                           |

## Conformance scope

The declared matrix contains 156 shared cases across Rust, Python, TypeScript,
Go, C#, and Java (936 case-and-SDK evaluations). ABI 1.98 declares 359
operations and 205 published operation schemas. The regenerated inventories
contain 6,488 SDK declarations and 2,354 Rust declarations, all mapped with
zero unmapped items.
The StorageConnector case covers connector-backed traces, spans, session
messages, snapshot and approval-resume CAS transitions, checkpoint digest
tampering, and post-close rejection; unified durable workflow control flow is covered across all six SDKs. This matrix supports claims about its declared contracts, not
every possible input or external runtime environment.
