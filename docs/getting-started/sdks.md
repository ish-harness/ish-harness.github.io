---
title: Language SDKs
sidebar_position: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Language SDKs

ISH provides a native Rust crate and SDKs for Python, TypeScript, Go, C#, and
Java. The language SDKs call the shared Rust runtime while exposing APIs that
fit their host language. Host callbacks—such as application tools—still run in
that language.


<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```bash
pip install ish-harness
# or with uv
uv add ish-harness
export OPENAI_API_KEY="your-api-key"
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```bash
cargo build -p ish-core --release --locked
cd sdks/typescript
npm install
npm run build:native
npm run build
export ISH_CORE_LIBRARY="$(pwd)/../../target/release/libish_core.dylib"
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```bash
# Run checked-in examples from the repository root (Rust 1.97+)
export OPENAI_API_KEY="your-api-key"
cargo run -p ish-core --example basic_agent
```

  </TabItem>
  <TabItem value="go" label="Go">

```bash
cargo build -p ish-core --release --locked
export ISH_NATIVE_LIBRARY="$(pwd)/target/release/libish_core.dylib"
go -C sdks/go test -v ./...
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```bash
cargo build -p ish-core --release --locked
export ISH_NATIVE_LIBRARY="$(pwd)/target/release/libish_core.dylib"
dotnet build sdks/csharp/Ish.csproj
```

  </TabItem>
  <TabItem value="java" label="Java">

```bash
cargo build -p ish-core --release --locked
export ISH_NATIVE_LIBRARY="$(pwd)/target/release/libish_core.dylib"
cd sdks/java && mvn test
```

  </TabItem>
</Tabs>

The bindings do not all use the same transport: Python uses PyO3, TypeScript
uses a Node addon and the C ABI, and Go, C#, and Java call the C ABI. The Rust
runtime owns shared execution and data operations; the SDKs provide
language-facing types, callbacks, and convenience APIs.

## Package requirements

| Language   | Package or project identifier                | Minimum runtime |
| ---------- | -------------------------------------------- | --------------- |
| Python     | `ish-harness`                                | Python 3.11     |
| TypeScript | `ish-harness`                                | Node.js 22      |
| Rust       | `ish-harness` (re-exports `ish-core`)        | Rust 1.97+      |
| Go         | `github.com/ish-harness/ish-harness/sdks/go` | Go 1.26         |
| C#         | `Ish.Harness`                                | .NET 10         |
| Java       | `io.github.ish-harness:ish-harness`          | JDK 25          |

The Rust crate is prepared for registry distribution, but has not been
released. See the [Rust quickstart](./rust) for the current source-build path.
The Python and TypeScript package names are defined by their package metadata.
The Go, C#, and Java identifiers above describe the projects in this repository;
check their SDK READMEs for current build and distribution instructions.

## Native runtime platforms

The CI matrix targets Linux x86-64, Linux ARM64 (AArch64), macOS ARM64, and
Windows x86-64. The runtime library must match the host operating system and
CPU architecture. Python wheels and the TypeScript npm package carry native
runtime artifacts for these targets; Go,
C#, and Java applications load the matching Rust shared library.

CI is configured to run the full mock-model conformance suite for all six SDKs
on each of these four targets, then compare normalized reports. Treat the
platform parity check as verified only after all four jobs and the comparison
gate pass.

## Setup

Choose your language below to install dependencies or build the shared native
runtime library from source:



On Linux replace `libish_core.dylib` with `libish_core.so`, and on Windows use
`ish_core.dll`.

## Verify runtime connectivity

Every SDK can invoke shared Rust runtime operations directly (such as
`crypto.sha256` without requiring an LLM API key):

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import crypto_info, sha256

print(crypto_info()["backend"])
print(sha256("hello"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { createClient, cryptoInfo, sha256 } from "ish-harness";

const ish = createClient();
try {
  console.log(cryptoInfo(ish).backend);
  console.log(sha256(ish, "hello"));
} finally {
  ish.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{active_backend_name, hash_sha256};

fn main() {
    println!("{}", active_backend_name());
    println!("{}", hash_sha256(b"hello"));
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	client, err := ish.NewClient()
	if err != nil {
		panic(err)
	}
	defer client.Close()

	info, err := ish.CryptoInfo(client)
	if err != nil {
		panic(err)
	}
	digest, err := ish.Sha256(client, "hello")
	if err != nil {
		panic(err)
	}
	fmt.Println(info["backend"], digest)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
Console.WriteLine(Crypto.Info(ish).GetProperty("backend").GetString());
Console.WriteLine(Crypto.Sha256(ish, "hello"));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Crypto;
import io.github.ishharness.IshClient;
import java.nio.file.Path;

public class Main {
  public static void main(String[] args) {
    try (var ish = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")))) {
      System.out.println(Crypto.info(ish).path("backend").asText());
      System.out.println(Crypto.sha256(ish, "hello"));
    }
  }
}
```

  </TabItem>
</Tabs>

### Python SDK

The `ish-harness` Python package (`pip install ish-harness`, imported as `ish`)
uses PyO3 to connect Python APIs to the Rust runtime. See the
[Python README](https://github.com/ish-harness/ish-harness/blob/main/sdks/python/README.md)
for installation and API details.

### TypeScript SDK

The `ish-harness` npm package provides a Node.js interface (`Agent`, `IshClient`,
`Sandbox`, `ContextStore`, `DurableWorkflow`, and protocol helpers) using a
NAPI-RS addon and `koffi` over the shared runtime. See the
[TypeScript README](https://github.com/ish-harness/ish-harness/blob/main/sdks/typescript/README.md).

### Rust Crate

The `ish-harness` facade crate (re-exporting `ish-core`) exposes the native
`Agent::builder` over the shared runtime, with model adapters (`OpenAIModel`,
`MockModel`), tool implementations, and portable
runtime options. Read the [Rust quickstart](./rust) and the
[crate README](https://github.com/ish-harness/ish-harness/blob/main/crates/ish-harness/README.md).

### Go SDK

The Go module (`github.com/ish-harness/ish-harness/sdks/go`, `package ish`)
targets Go 1.26+ and uses `cgo` dynamic library loading over the C ABI
(`ISH_NATIVE_LIBRARY`). See the
[Go README](https://github.com/ish-harness/ish-harness/blob/main/sdks/go/README.md)
for setup and API details.

### C# / .NET SDK

The `Ish.Harness` project (`namespace Ish.Harness;`) targets .NET 10 and calls
the shared runtime through the C ABI. See the
[C# README](https://github.com/ish-harness/ish-harness/blob/main/sdks/csharp/README.md)
for build and usage instructions.

### Java SDK

The `io.github.ish-harness:ish-harness` project (`package io.github.ishharness;`)
targets JDK 25 and uses the Foreign Function & Memory API (Panama) to call the
C ABI. See the
[Java README](https://github.com/ish-harness/ish-harness/blob/main/sdks/java/README.md).

### C ABI / Native Bindings

The stable C ABI is the native boundary used directly by Go, C#, and Java and by
parts of the TypeScript SDK. Its header and usage notes are in the
[C SDK README](https://github.com/ish-harness/ish-harness/blob/main/sdks/c/README.md).

## Build from the repository

Build the native runtime first:

```bash
cargo build --release -p ish-core --locked
```

Then use the language-specific instructions:

- [Python SDK README](https://github.com/ish-harness/ish-harness/blob/main/sdks/python/README.md)
- [TypeScript SDK README](https://github.com/ish-harness/ish-harness/blob/main/sdks/typescript/README.md)
- [Rust quickstart](./rust) and [crate README](https://github.com/ish-harness/ish-harness/blob/main/crates/ish-harness/README.md)
- [Go SDK README](https://github.com/ish-harness/ish-harness/blob/main/sdks/go/README.md)
- [C# SDK README](https://github.com/ish-harness/ish-harness/blob/main/sdks/csharp/README.md)
- [Java SDK README](https://github.com/ish-harness/ish-harness/blob/main/sdks/java/README.md)

For local C-ABI bindings, set `ISH_NATIVE_LIBRARY` or `ISH_CORE_LIBRARY` to the
library built for the current operating system and CPU. The Python extension
is built with the Python package rather than loaded through that C ABI. Rust
applications link to `ish-harness` / `ish-core` directly.

## What cross-SDK validation means

The declared language SDK conformance suite has 156 cases against Rust, Python,
TypeScript, Go, C#, and Java, for 936 case-and-SDK pairs. ABI 1.98 has 359
operations and 205 published operation schemas. The declared matrix contains
the complete shared case catalog. Both generated public API inventories have
zero unmapped declarations. The StorageConnector case covers connector-backed
traces, spans, session messages, snapshot and approval-resume CAS transitions,
checkpoint digest tampering, and post-close rejection; unified durable workflow execution
is also exercised across all six SDKs. These cases exercise Rust through
`ish_invoke_json` and the C ABI callbacks (the idiomatic Rust `Agent` builder is
tested separately in `ish-core` and `ish-harness`). They cover selected agent settings,
operations, providers, context, skills, memory, workflows, events, persistence,
and related behaviors.

This is evidence for the contracts represented by those cases; it does not
prove that every public method or unlisted edge case has identical behavior. The public
API inventory separately records which members map to portable Rust contracts
and which are host-language-specific. Consult the SDK README before relying on
a particular operation. A separate method-level ownership audit is still in
progress; passing conformance alone does not establish that every portable
behavior is implemented in Rust rather than repeated in a language SDK.

## Choose an SDK

- **Python** is a convenient choice for scripting and `@tool` decorators.
- **TypeScript** provides asynchronous JavaScript/TypeScript tools and Node
  event streaming, alongside access to Rust operations.
- **Rust** is the native API; use it when you want direct control of the runner,
  model backend and tool implementations without FFI overhead.
- **Go** uses `cgo` dynamic library loading and requires Go 1.26 or newer.
- **C#** exposes typed .NET request models, async callbacks, and cancellation.
- **Java** uses the Foreign Function & Memory API and requires JDK 25 or newer.

For API details, use the README for the SDK you are building with. Start with
the [6-language quickstart](./quickstart) or the [Rust quickstart](./rust).
