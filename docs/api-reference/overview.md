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
Python, TypeScript, Go, C#, and Java. All five non-Rust SDKs are generated from
the Rust core's published specs and call the same stable C ABI
(`sdks/c/include/ish.h`). The C ABI is also usable directly from C. In 0.1.5 it
is version 3.0 and registers 473 operations, each with a published request
schema.

Each SDK exposes the same runtime operations through language-specific types
and callback conventions. The conformance catalog documents which shared
behaviors are directly exercised.

The examples below ask the runtime for the ABI version and the published
schema of the `agent.run` operation. None of them needs a model provider.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import abi_schema

print(abi_schema(operation="agent.run"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient } from "ish-harness";

const client = new IshClient();
try {
  const { major, minor } = client.abiVersion;
  console.log(`ABI ${major}.${minor}`);
  console.log(client.abiSchema({ operation: "agent.run" }));
} finally {
  client.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::ish_invoke_json;

fn main() {
    let schema = ish_invoke_json("abi.schema", r#"{"operation":"agent.run"}"#);
    println!("{schema}");
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"encoding/json"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.NewClient("")
	if err != nil {
		panic(err)
	}
	defer client.Close()

	schema, err := client.AbiSchema(ish.AbiSchemaRequest{Operation: new("agent.run")})
	if err != nil {
		panic(err)
	}
	out, err := json.Marshal(schema.Schema)
	if err != nil {
		panic(err)
	}
	fmt.Println("ABI", schema.AbiVersion)
	fmt.Println(string(out))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var ish = new IshClient();
var schema = ish.AbiSchema(new AbiSchemaRequest { Operation = "agent.run" });
Console.WriteLine($"ABI {schema.AbiVersion}");
Console.WriteLine(JsonSerializer.Serialize(schema.Schema));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AbiSchemaRequest;
import io.github.ishharness.IshClient;

public class SchemaCheck {
  public static void main(String[] args) {
    try (IshClient ish = new IshClient()) {
      System.out.println(ish.abiSchema(AbiSchemaRequest.builder().operation("agent.run").build()).schema());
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

All SDKs and C ABI consumers connect to the same Rust runtime operation
catalog. Inspect it with `abi.schema` and validate payloads with
`abi.validate`. Every operation also has a typed method in each SDK, for
example `AbiSchema` in Go and C# or `ops().abiSchema` in Java.

Most application code should use the typed SDK methods. The raw C interface and
operation catalog are optional details for people building bindings or
debugging integrations.

## Host handler tables (`HostHandlers`)

An operation that calls back into your code, such as `a2a.message.send` or `acp.serve_rpc`, takes a `HostHandlers` table: one handler per name Rust dispatches to. `HostHandlers` is a generated class in every SDK (not a dictionary or map). Rust checks each name when you add it and never calls a name that is not in the table.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish.client import HostHandlers

handlers = HostHandlers()
handlers.add("echo", lambda payload: {"echo": payload})
print(handlers.names)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { HostHandlers } from "ish-harness";

const handlers = new HostHandlers().add("echo", (payload) => ({ echo: payload }));
console.log(handlers.names);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

Rust passes handler closures to the operation directly.

  </TabItem>
  <TabItem value="go" label="Go">

```go
handlers, err := ish.NewHostHandlers(nil)
if err != nil {
	log.Fatal(err)
}
err = handlers.Add("echo", ish.HostFunc(func(ctx context.Context, payload map[string]any) (any, error) {
	return map[string]any{"echo": payload}, nil
}))
fmt.Println(handlers.Names())
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
var handlers = new HostHandlers();
handlers.Add("echo", (payload, _) => new Dictionary<string, object?> { ["echo"] = payload });
Console.WriteLine(string.Join(", ", handlers.Names));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
var handlers = new HostHandlers()
    .add("echo", payload -> Map.of("echo", payload));
System.out.println(handlers.names());
```

  </TabItem>
</Tabs>

## Reference sources

Use the README for the SDK you are using as the primary API reference:

- [Python](https://github.com/ish-harness/ish-harness/blob/main/sdks/python/README.md)
- [TypeScript](https://github.com/ish-harness/ish-harness/blob/main/sdks/typescript/README.md)
- [Rust quickstart and crate README](../getting-started/rust)
- [Go](https://github.com/ish-harness/ish-harness/blob/main/sdks/go/README.md)
- [C#](https://github.com/ish-harness/ish-harness/blob/main/sdks/csharp/README.md)
- [Java](https://github.com/ish-harness/ish-harness/blob/main/sdks/java/README.md)
- [C ABI](https://github.com/ish-harness/ish-harness/blob/main/sdks/c/README.md)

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

- **ABI:** version 3.0, with 473 registered operations and 473 published
  request schemas.
- **Differential suite:** 232 shared cases across Rust, Python, TypeScript,
  Go, C#, and Java (1,378 case-and-SDK pairs; seven cases run on a subset of
  the SDKs).
- **API inventories:** 2,614 Rust declarations and 11,096 public SDK
  declarations (Python, TypeScript, Go, C#, and Java), all mapped with zero
  unmapped items.

The StorageConnector case covers connector-backed traces, spans, session
messages, snapshot and approval-resume CAS transitions, checkpoint digest
tampering, and post-close rejection. Unified durable workflow control flow is
covered across all six SDKs.

This matrix supports claims about its declared contracts, not every possible
input or external runtime environment.
