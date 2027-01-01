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
process. The C ABI is also usable directly from C. Every operation has a
published request and response schema.

Each SDK exposes the same runtime operations, with the same results, error
codes, and messages. The only differences between SDKs form the
[host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences):
the async model, `Cancellation.wait` (a `Promise` in TypeScript), error
wrapper types, cleanup syntax, and how values, optional members, streams,
durations, and open enums are written in each language. These change how a
call is written, never what Rust does. The conformance catalog documents which
shared behaviors are directly exercised.

## The public surface

An SDK program never opens a runtime first. Each SDK's kernel loads the native
library on first use (from `ISH_NATIVE_LIBRARY` or the packaged copy) and
checks its ABI version itself. Every public class is a value built from its
members; constructing a handle class creates its native handle (and raises
Rust's error if it cannot), and each method is one Rust operation. Required members are positional, optional
members are named options, and a response with one member is returned bare.

The top level exports `Agent`, `Tool`, `AsyncTool`, `Subagent`,
`AsyncSubagent`, `Model`, `ModelConfig`, `ProviderKind`, `AgentRunResponse`,
`AgentStream`, `StreamEvent`, `Cancellation`, and the public classes such as
`Context`, `Memory`, `Sandbox`, and `Workflow`. Request, response, and data
types are in the `types` namespace and error classes in the `errors` namespace
(see [Types and errors](./types)). Operations that exist only for the SDKs'
own plumbing, such as the `abi.*` and `host.*` operations, are internal: the
kernels and the conformance runners use them, and they are not part of any
SDK's public API.

`close()` releases a native handle at once, and every later call on it fails
with `handle_closed`. A failed close is told once. An explicit close that fails
hands its failure to the
caller (an exception, or in Go the returned error, which you can join with the
body's using `errors.Join`). A close that the language runs for you where it
cannot hand on an error (C# `using` and `Dispose`, Rust `Drop`, a stream loop
that is left early) reports it as a
[warning of ish](../interceptors/observability#warnings-on-stderr). In Java,
cancelling the future of an asynchronous call that opens an object (`streamAsync`,
`startSessionAsync`, `serveHttpAsync` and the others) closes the object once it
is made. A handle you never close is released when its SDK object
is garbage-collected (dropped, in Rust), also a store or a
sandbox backend that has host functions, and not before: Rust keeps it alive
while a session, stream, eval run, fleet, server or call still uses it, so an
object you pass to an agent and stop referencing keeps working. Closing is
still the way to free a handle, or stop a stream's run, at a known moment; a
Java program in particular, whose collector may run much later, should close a
stream it leaves early with try-with-resources or `close()`.

When garbage collection releases a store, a session, an MCP client or a server, Rust
flushes and closes it on a thread of its own, so the collector does not wait for it.

The examples below write and read one entry of a `Context`. The constructor
creates the context's native handle, and each call is one Rust operation
(`context.set`, `context.get`). None of them needs a model provider.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Context

context = Context()
context.set("plan", {"steps": 3})
print(context.get("plan"))
context.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Context } from "ish-harness";

const context = new Context();
context.set("plan", { steps: 3 });
console.log(context.get("plan"));
context.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Context, ContextOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let context = Context::new(ContextOptions::new())?;
    context.set("plan", json!({ "steps": 3 }))?;
    println!("{:?}", context.get("plan")?);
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
)

func main() {
	store, err := ish.NewContext(ish.ContextOptions{})
	if err != nil {
		panic(err)
	}
	defer store.Close()
	if _, err := store.Set("plan", map[string]any{"steps": 3}); err != nil {
		panic(err)
	}
	entry, err := store.Get("plan")
	if err != nil {
		panic(err)
	}
	fmt.Println(entry)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var context = new Context();
context.Set("plan", new { steps = 3 });
Console.WriteLine(context.Get("plan"));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Context;
import io.github.ishharness.ContextOptions;
import java.util.Map;

try (var context = new Context(new ContextOptions())) {
    context.set("plan", Map.of("steps", 3));
    System.out.println(context.get("plan"));
}
```

  </TabItem>
</Tabs>

## Calling the shared runtime

All SDKs and C ABI consumers connect to the same Rust runtime operation
catalog. In the SDKs, every public operation is a method of exactly one class
(`Context.set`, `Agent.run`, `Model.generate`), with an async form of each;
the operation is not reachable a second way.

Most application code should use the SDK classes. The raw C interface and
operation catalog are optional details for people building bindings or
debugging integrations. From C, `ish_ffi_call` takes an operation name and a
JSON request and returns a JSON response, which the caller frees with
`ish_ffi_free`; the ABI version and the `abi.schema` operation describe the
catalog:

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

## Functions for callbacks

An operation that calls back into your code, such as `A2aRouter.send`,
`McpServer.handle`, `McpServer.serve_stdio`, or `HttpServer`, takes a list
of `Tool` values. The name is in each value, so there is no map of handlers:
Rust dispatches each call to the tool with that name, and only to the tools
you passed.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import McpServer, Tool


def echo(arguments, cancellation):
    return {"echo": arguments}


echo_tool = Tool("echo", "Echo the arguments.", "text: string", echo)
server = McpServer(server_name="example-mcp", server_version="1.0.0")
print(server.handle({"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, [echo_tool]))
server.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { McpServer, Tool } from "ish-harness";

const echoTool = new Tool("echo", "Echo the arguments.", "text: string", (args: Record<string, unknown>) => ({
  echo: args,
}));
const server = new McpServer({ server_name: "example-mcp", server_version: "1.0.0" });
console.log(server.handle({ jsonrpc: "2.0", id: 1, method: "tools/list" }, [echoTool]));
server.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Cancellation, McpServer, McpServerOptions, Tool};
use serde_json::{json, Map, Value};

fn echo(args: Map<String, Value>, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({ "echo": args }))
}

fn main() -> Result<(), Error> {
    let echo_tool = Tool::new("echo", "Echo the arguments.", "text: string", echo);
    let server = McpServer::new(McpServerOptions::new().server_name("example-mcp").server_version("1.0.0"))?;
    println!("{:?}", server.handle(json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/list" }), [&echo_tool])?);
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
)

func echo(args map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"echo": args}, nil
}

func main() {
	echoTool := ish.Tool{Name: "echo", Description: "Echo the arguments.", Parameters: "text: string", Function: echo}
	server, err := ish.NewMcpServer(ish.McpServerOptions{ServerName: "example-mcp", ServerVersion: "1.0.0"})
	if err != nil {
		panic(err)
	}
	defer server.Close()
	response, err := server.Handle(map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, []ish.Tool{echoTool})
	if err != nil {
		panic(err)
	}
	fmt.Println(response)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object Echo(JsonObject args, Cancellation c) => new { echo = args };

var echoTool = new Tool("echo", "Echo the arguments.", "text: string", Echo);
using var server = new McpServer(serverName: "example-mcp", serverVersion: "1.0.0");
Console.WriteLine(server.Handle(new { jsonrpc = "2.0", id = 1, method = "tools/list" }, [echoTool]));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.McpServer;
import io.github.ishharness.McpServerOptions;
import io.github.ishharness.Tool;
import java.util.List;
import java.util.Map;

var echoTool = new Tool("echo", "Echo the arguments.", "text: string", (args, cancellation) -> Map.of("echo", args));
try (var server = new McpServer(new McpServerOptions().withServerName("example-mcp").withServerVersion("1.0.0"))) {
    System.out.println(server.handle(Map.of("jsonrpc", "2.0", "id", 1, "method", "tools/list"), List.of(echoTool)));
}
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

- **ABI:** every operation has a request and a response schema; the kernels
  check the ABI version when they load the library.
- **Differential suite:** shared cases across Rust, Python, TypeScript, Go,
  C#, and Java, as declared in the conformance README.
- **API inventories:** the strict gate requires every Rust and SDK public
  declaration to map to a portable contract or an explicit host-specific
  contract, with zero unmapped items.

The StorageConnector case covers connector-backed traces, spans, session
messages, snapshot and approval-resume CAS transitions, checkpoint digest
tampering, and post-close rejection. Unified durable workflow control flow is
covered across all six SDKs.

This matrix supports claims about its declared contracts, not every possible
input or external runtime environment.
