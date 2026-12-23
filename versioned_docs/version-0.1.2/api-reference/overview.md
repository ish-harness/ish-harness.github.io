---
id: overview
title: Native Interface (Advanced)
description: "Advanced reference for the ISH native interface, operation schemas, and language binding boundary."
slug: /api-reference/overview
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Native interface (advanced)

ISH has a Rust crate (`ish-harness`, re-exporting `ish-core`) and SDKs for
Python, TypeScript, Go, C#, and Java, plus a stable C ABI (`ish.h`). The SDKs
provide the same portable runtime capabilities through language-specific types
and callback conventions. Some conveniences are host-language adapters; the
conformance catalog documents which shared behaviors are directly exercised.


<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import abi_schema

print(abi_schema("agent.run"))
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

Use the language-specific API references for typed SDK entry points and host adapters.



## Reference sources

Use the README for the SDK you are using as the primary API reference:

- [Python](https://github.com/ish-harness/ish-harness/blob/main/sdks/python/README.md)
- [TypeScript](https://github.com/ish-harness/ish-harness/blob/main/sdks/typescript/README.md)
- [Rust quickstart and crate README](../getting-started/rust)
- [Go](https://github.com/ish-harness/ish-harness/blob/main/sdks/go/README.md)
- [C#](https://github.com/ish-harness/ish-harness/blob/main/sdks/csharp/README.md)
- [Java](https://github.com/ish-harness/ish-harness/blob/main/sdks/java/README.md)
- [C ABI](https://github.com/ish-harness/ish-harness/blob/main/sdks/c/README.md)

The example uses Python's public helper. The C ABI publishes the same operation
schemas for low-level native integrations. Most application code should use
the typed SDK methods; the raw C interface and operation catalog are optional
details for people building bindings or debugging integrations.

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

The declared matrix contains 150 shared cases across Rust, Python, TypeScript,
Go, C#, and Java (900 case-and-SDK evaluations). ABI 1.100 declares 372
operations and 219 published operation schemas. The regenerated inventories
contain 5,847 SDK API items and 2,333 Rust API items, all mapped with zero
unmapped items.
The StorageConnector case covers connector-backed traces, spans, session
messages, snapshot and approval-resume CAS transitions, checkpoint digest
tampering, and post-close rejection; unified durable workflow control flow is covered across all six SDKs. This matrix supports claims about its declared contracts, not
every possible input or external runtime environment.
