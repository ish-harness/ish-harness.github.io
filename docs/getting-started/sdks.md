---
title: Language SDKs
sidebar_position: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Language SDKs

ISH provides packages for Python, TypeScript, Rust, Go, C#, and Java. Each
package lets you use the same agent and workflow features from your language.
Functions that you register as tools run in your application.

## Package availability

As checked on 2026-12-01, the Python package was not found on PyPI, the
TypeScript package was not found on npm, the Rust crates were not found on
crates.io, the Go module was not found on the Go proxy, the C# package was not
found on NuGet, and the Java coordinate was not found on Maven Central. Use a
source checkout for now. Recheck the relevant registry before publishing an
application because package status can change.

## Build from a source checkout

Run these commands from the runtime repository. On Linux, use
`libish_core.so` in place of `libish_core.dylib`. On Windows, use
`ish_core.dll` and set the environment variable in your shell.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```bash
uv sync --locked --directory sdks/python
uv run --locked --project sdks/python python
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```bash
cd sdks/typescript
npm ci
npm run build:native
npm run build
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

The packages use the same runtime while exposing familiar APIs for each
language. Application functions that you register, such as tools, still run in
your application.

## Package requirements

| Language   | Package or project identifier                | Minimum runtime |
| ---------- | -------------------------------------------- | --------------- |
| Python     | `ish-harness`                                | Python 3.11     |
| TypeScript | `ish-harness`                                | Node.js 22      |
| Rust       | `ish-harness`                                | Rust 1.97+      |
| Go         | `github.com/ish-harness/ish-harness/sdks/go` | Go 1.26         |
| C#         | `Ish.Harness`                                | .NET 10         |
| Java       | `io.github.ish-harness:ish-harness`          | JDK 25          |

The commands above describe source builds, not registry installations. The
[adopter guide](../adopter-guide) gives a no-key Python check and explains the
native-library requirement for Go, C#, and Java.

## Native runtime platforms

The runtime package includes compiled code. Use a build that matches your
operating system and CPU. Common targets include Linux x86-64, Linux ARM64,
macOS ARM64, and Windows x86-64. Python and TypeScript packages include
the matching runtime file; Go, C#, and Java need its path in
`ISH_NATIVE_LIBRARY`.

## Read the language guide

Each SDK README has the exact constructors, tool patterns, and native-runtime
setup for that language:

- [Python SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/python/README.md)
- [TypeScript SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/typescript/README.md)
- [Rust package](https://github.com/ish-harness/ish-harness/blob/main/crates/ish-harness/README.md)
- [Go SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/go/README.md)
- [C# SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/csharp/README.md)
- [Java SDK](https://github.com/ish-harness/ish-harness/blob/main/sdks/java/README.md)

## Advanced details

The [advanced reference](../api-reference/overview) covers low-level technical
details and SDK contracts. You can skip it when installing or using an SDK.
