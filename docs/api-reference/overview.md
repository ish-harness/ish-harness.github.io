---
id: overview
title: Native Interface (Advanced)
description: "Advanced reference for the ISH native interface, operation schemas, and language binding boundary."
slug: /api-reference/overview
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Native interface (advanced)

ISH has a Rust crate (`ish-harness`) and SDKs for Python, TypeScript, Go, C#,
and Java. All six SDKs are generated from the same description of the Rust
core's operations. The Python, TypeScript, Go, C#, and Java SDKs call the same
stable C ABI (`sdks/c/include/ish.h`); the Rust SDK calls `ish-core` in
process. The C ABI is also usable directly from C. In 0.1.8 it is version 4.0
and accepts 491 operations, each with a published request and response schema.

Each SDK exposes the same runtime operations, with the same results, error
codes, and messages. The only differences between SDKs form the
[host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences):
the async model, `Cancellation.wait` (a `Promise` in TypeScript), error
wrapper types, cleanup syntax, and how values, optional members, streams,
durations, and open enums are written in each language. These change how a
call is written, never what Rust does. The conformance catalog documents which
shared behaviors are directly exercised.

The examples below ask the runtime for the ABI version and the published
schema of the `agent.run` operation. None of them needs a model provider.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import AbiSchemaRequest

version = client.abi_version()
print(f"ABI {version.major}.{version.minor}")
schema = client.abi_schema(AbiSchemaRequest(operation="agent.run"))
print(schema.schema)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient } from "ish-harness";

const client = IshClient.open({});
try {
  const { major, minor } = client.abiVersion();
  console.log(`ABI ${major}.${minor}`);
  console.log(client.abiSchema({ operation: "agent.run" }).schema);
} finally {
  client.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AbiSchemaRequest, ClientOptions, IshClient};

fn main() -> Result<(), ish_harness::Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let version = client.abi_version()?;
    println!("ABI {}.{}", version.major.unwrap_or_default(), version.minor.unwrap_or_default());
    let schema = client.abi_schema(AbiSchemaRequest {
        operation: Some("agent.run".into()),
        ..Default::default()
    })?;
    println!("{:?}", schema.schema);
    client.close()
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
	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		panic(err)
	}
	defer client.Close()

	version, err := client.AbiVersion()
	if err != nil {
		panic(err)
	}
	fmt.Printf("ABI %d.%d\n", *version.Major, *version.Minor)
	schema, err := client.AbiSchema(ish.AbiSchemaRequest{Operation: new("agent.run")})
	if err != nil {
		panic(err)
	}
	out, err := json.Marshal(schema.Schema)
	if err != nil {
		panic(err)
	}
	fmt.Println(string(out))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var client = IshClient.Open(new ClientOptions());
var version = client.AbiVersion();
Console.WriteLine($"ABI {version.Major}.{version.Minor}");
var schema = client.AbiSchema(new AbiSchemaRequest { Operation = "agent.run" });
Console.WriteLine(JsonSerializer.Serialize(schema.Schema));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var client = IshClient.open(new ClientOptions())) {
  var version = client.abiVersion();
  System.out.println("ABI " + version.getMajor() + "." + version.getMinor());
  var schema = client.abiSchema(new AbiSchemaRequest().withOperation("agent.run"));
  System.out.println(schema.getSchema());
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
`abi.validate`. Every operation also has one typed method on `IshClient` in
each SDK, with one typed request and one typed response, for example
`abi_schema` (Python and Rust), `abiSchema` (TypeScript and Java), or
`AbiSchema` (Go and C#), and an async form of each.

Most application code should use the typed SDK methods. The raw C interface and
operation catalog are optional details for people building bindings or
debugging integrations.

## Host handler maps

An operation that calls back into your code, such as `a2a.message.send` or `acp.serve_rpc`, takes a map from handler name to `ToolHandler`: one handler per name Rust dispatches to (a `dict` in Python, an object in TypeScript, a `BTreeMap` in Rust, a `map` in Go, a `Dictionary` in C#, a `Map` in Java). Rust only dispatches to names you registered. The `host.handlers.add` operation (`host_handlers_add`) turns a list of names into the ordered table of handler names.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import HostHandlersAddRequest, ToolHandler

# One ToolHandler per name; the handler receives the name it was called by and the arguments.
handlers = {"echo": ToolHandler.blocking(lambda name, arguments, cancellation: {"echo": arguments})}
table = client.host_handlers_add(HostHandlersAddRequest(table=[], names=list(handlers)))
print(table.table)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ToolHandler } from "ish-harness";

// One ToolHandler per name; the handler receives the name it was called by and the arguments.
const handlers = { echo: ToolHandler.blocking((_name, args) => ({ echo: args })) };
const { table } = client.hostHandlersAdd({ table: [], names: Object.keys(handlers) });
console.log(table);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;
use ish_harness::{HostHandlersAddRequest, ToolHandler};

// One ToolHandler per name; the handler receives the name it was called by and the arguments.
let handlers = BTreeMap::from([(
    "echo".to_string(),
    ToolHandler::blocking(|_name, arguments, _cancel| Ok(serde_json::json!({ "echo": arguments }))),
)]);
let response = client.host_handlers_add(HostHandlersAddRequest {
    table: Some(vec![]),
    names: Some(handlers.keys().cloned().collect()),
})?;
println!("{:?}", response.table);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
// One ToolHandler per name; the handler receives the name it was called by and the arguments.
handlers := map[string]ish.ToolHandler{
	"echo": ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
		return map[string]any{"echo": arguments}, nil
	}),
}
names := make([]string, 0, len(handlers))
for name := range handlers {
	names = append(names, name)
}
response, err := client.HostHandlersAdd(ish.HostHandlersAddRequest{Table: []string{}, Names: names})
if err != nil {
	panic(err)
}
fmt.Println(response.Table)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

// One ToolHandler per name; the handler receives the name it was called by and the arguments.
var handlers = new Dictionary<string, ToolHandler>
{
    ["echo"] = ToolHandler.Blocking((name, arguments, cancel) => JsonSerializer.SerializeToElement(new { echo = arguments })),
};
var response = client.HostHandlersAdd(new HostHandlersAddRequest { Table = [], Names = handlers.Keys.ToList() });
Console.WriteLine(string.Join(", ", response.Table ?? []));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import io.github.ishharness.*;
import java.util.List;
import java.util.Map;

// One ToolHandler per name; the handler receives the name it was called by and the arguments.
var handlers = Map.of("echo", ToolHandler.blocking((name, arguments, cancel) -> JsonNodeFactory.instance.objectNode().set("echo", arguments)));
var response = client.hostHandlersAdd(new HostHandlersAddRequest()
    .withTable(List.of())
    .withNames(List.copyOf(handlers.keySet())));
System.out.println(response.getTable());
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

- **ABI:** version 4.0, with 491 operations, each with a request and a
  response schema.
- **Differential suite:** 172 shared cases across Rust, Python, TypeScript,
  Go, C#, and Java (1019 case-and-SDK pairs; five cases run on a subset of
  the SDKs), as declared in the conformance README.
- **API inventories:** the strict gate requires every Rust and SDK public
  declaration to map to a portable contract or an explicit host-specific
  contract, with zero unmapped items.

The StorageConnector case covers connector-backed traces, spans, session
messages, snapshot and approval-resume CAS transitions, checkpoint digest
tampering, and post-close rejection. Unified durable workflow control flow is
covered across all six SDKs.

This matrix supports claims about its declared contracts, not every possible
input or external runtime environment.
