---
title: Rust Quickstart
description: "Install the Rust crate and build an ISH agent with a model, instructions, and tools."
sidebar_position: 3
---

# Rust quickstart

The `ish-harness` crate is a generated SDK with the same public API as the
Python, TypeScript, Go, C#, and Java SDKs. It links the `ish-core` runtime in
process, with no C ABI layer between them. You open an `IshClient`, call
operations on it with one typed request each, and read one typed response.
Every operation has a blocking method (`agent_run`) and an async method
(`agent_run_async`). Lower-level runtime controls are described in the
[advanced interface reference](../api-reference/overview).

The command-line tool `ish` is not part of the SDK crate. It is installed from
the separate `ish-cli` crate (see [Run a headless Rust task](#run-a-headless-rust-task)).

For the same example in the other five SDKs, see the [Quickstart](./quickstart).

## Install the crate

Install Rust 1.97 or newer using [rustup](https://rustup.rs/), then add the
crate. The async methods run on a Tokio runtime; the blocking methods need
none.

```bash
cargo add ish-harness@0.1.8
cargo add tokio --features macros,rt-multi-thread
```

The `ish-harness` SDK crate, the `ish-core` runtime, and the `ish-cli` tool are
published on crates.io. See [`ish-harness` on crates.io](https://crates.io/crates/ish-harness),
[`ish-core` on crates.io](https://crates.io/crates/ish-core), and
[`ish-cli` on crates.io](https://crates.io/crates/ish-cli).

## Call an operation

Any Rust operation is a typed method on the client. This one needs no model
provider:

```rust
use ish_harness::{ClientOptions, CryptoSha256Request, Error, IshClient};

fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let digest = client.crypto_sha256(CryptoSha256Request {
        text: Some("hello".into()),
        ..Default::default()
    })?;
    println!("{}", digest.sha256.unwrap_or_default());
    client.close()
}
```

Every request and response member is an `Option`; an unset member is not
sent, and Rust answers `invalid_argument` when a required one is missing.
Enums are open string-backed types: Rust validates the value. Every failure is
an `Error` that carries Rust's message and its stable code. The crate links the
runtime, so it loads no native library: a `native_library` path in
`ClientOptions` is refused, and `ISH_NATIVE_LIBRARY` is not read.

## Run an agent

Set an OpenAI API key before running the example:

```bash
export OPENAI_API_KEY="your-api-key"
```

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ClientOptions, Error, IshClient, ModelConfig};

#[tokio::main]
async fn main() -> Result<(), Error> {
    let client = IshClient::open(ClientOptions::default())?;
    let request = AgentRunRequest {
        agent_name: Some("assistant".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        instructions: Some("Answer clearly and briefly.".into()),
        max_turns: Some(8),
        user_prompt: Some("Explain the difference between a list and a tuple in Python.".into()),
        ..Default::default()
    };
    let response = client.agent_run_async(request, AgentHandlers::default(), None).await?;
    println!("{}", response.content.unwrap_or_default());
    client.close()
}
```

The call ends with the handlers and an optional `&Cancellation`; cancelling it
cancels the Rust call.

To run the checked-in `ish-core` examples from a source checkout of the runtime
repository:

```bash
cargo run -p ish-core --example basic_agent
```

## Tool implementations

A host tool is a `HostTool`: a `ToolDescriptor` (name, description, parameter
schema) paired with a `ToolHandler` that runs when the model selects it. Build
the handler with `ToolHandler::blocking(...)` or `ToolHandler::asynchronous(...)`
and pass the tools in `AgentHandlers`. The [Quickstart](./quickstart#add-a-tool)
has a complete Rust tool, and [Tools](../primitives/tools) covers callback
behavior.

Run the checked-in end-to-end example with:

```bash
cargo run -p ish-core --example tool_agent
```

## Cargo features

`ish-core` enables two features by default:

| Feature | What it adds |
| --- | --- |
| `wasm` | WASI execution in the sandbox. |
| `server` | The in-process control plane behind the `control_plane.start`, `control_plane.status`, and `control_plane.stop` operations. |

The `server` feature pulls in the `ish-server` library and serves plain HTTP,
so it adds no TLS stack. Every SDK, including this crate, wraps these
operations as `ControlPlaneServer`. See
[Control Plane](../integrations/control-plane) for how to start it.

To leave the control plane out, depend on `ish-harness` (or `ish-core`) with
`default-features = false` (add back `features = ["wasm"]` if you need WASI).
The `control_plane.*` operations then fail with the error code
`feature_disabled`. The `ish-harness` crate forwards both features to
`ish-core`, and both are on by default.

The standalone `ish-server` binary is optional. It runs the same control plane
as its own process, also over plain HTTP; put it behind a TLS-terminating
reverse proxy to expose it beyond the local machine.

## Run a headless Rust task

The separate `ish-cli` crate installs the `ish` command for one-shot tasks. It
is distinct from the SDK crate and from `ish-server`, which runs the Control
Plane service.

Install it with `cargo install ish-cli --version 0.1.8`, or run it from a
source checkout with `OPENAI_API_KEY` set:

```bash
cargo run --release -p ish-cli --bin ish -- run \
  --model gpt-4o-mini --workspace . --mode readonly \
  --task "Summarize the project's main components"
```

- **Task input:** Pass `--task "..."`, `--task-file PATH`, or `--task-file -` (standard input).
- **Model and endpoint:** Set `ISH_MODEL`, `OPENAI_MODEL`, or `AZURE_AI_MODEL` (overridden by `--model`). Use `OPENAI_BASE_URL` for OpenAI-compatible endpoints, or pair it with `AZURE_AI_API_KEY` for Azure-compatible deployments.
- **Modes:**
  - `readonly` *(default)*: Mounts read-only workspace tools.
  - `--mode auto`: Enables file edits and host-shell execution with the workspace as working directory. The shell still has host filesystem access; use a container or VM for OS-level isolation.
- **Scope:** Runs one task and prints the final response, with no interactive approval mode. Use the Rust SDK when you need custom loops, tools, streaming, approval callbacks, or persistence.

## Learn the shared concepts

- [Agents](../primitives/agents): run requests, handlers, and results.
- [Tools](../primitives/tools): expose application operations to the model.
- [Context API](../api-reference/context): read and write shared JSON state.
- [SDK overview](./sdks): package status, runtime boundaries, and all languages.
