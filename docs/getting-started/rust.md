---
title: Rust Quickstart
description: "Install the Rust crate and build an ISH agent with a model, instructions, and tools."
sidebar_position: 3
---

# Rust quickstart

The `ish-harness` crate re-exports the `ish-core` runtime and provides an agent
builder. Configure a model, tools, and optional context, memory, or skills,
then call the agent's run method. Lower-level runtime controls are described
in the [advanced interface reference](../api-reference/overview).

The other five SDKs call this same runtime through its C ABI. For their
versions of this example, see the [Quickstart](./quickstart).

## Install the crate

Install Rust 1.97 or newer using [rustup](https://rustup.rs/), then add the
crate and an async runtime:

```bash
cargo add ish-harness@0.1.3
cargo add tokio --features macros,rt-multi-thread
```

The `ish-harness` facade and `ish-core` runtime crates are published on
crates.io. See [`ish-harness` on crates.io](https://crates.io/crates/ish-harness)
and [`ish-core` on crates.io](https://crates.io/crates/ish-core).

## Run an agent

Set an OpenAI API key before running the example:

```bash
export OPENAI_API_KEY="your-api-key"
```

```rust
use std::{env, io, sync::Arc};
use ish_harness::{Agent, OpenAIModel};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.2,
    );
    let agent = Agent::builder(Arc::new(model))
        .name("assistant")
        .instructions("Answer clearly and briefly.")
        .max_turns(8)
        .build()
        .map_err(io::Error::other)?;

    let result = agent
        .run("Explain the difference between a list and a tuple in Python.")
        .await
        .map_err(io::Error::other)?;
    println!("{}", result.content);
    Ok(())
}
```

The example uses the `OpenAIModel` adapter, creates an `Agent`, and prints the
final `AgentResult.content`.

To run the checked-in version from a source checkout of the runtime
repository:

```bash
cargo run -p ish-core --example basic_agent
```

## Tool implementations

Implement the `ToolBackend` trait to register a tool. A tool provides its
name, description, parameter schema, and the function that runs when the model
selects it. The [Quickstart](./quickstart#add-a-tool) has a complete Rust tool,
and [Tools](../primitives/tools) covers callback behavior.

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
so it adds no TLS stack. The Python, TypeScript, Go, C#, and Java SDKs wrap
these operations as `ControlPlaneServer`. See
[Control Plane](../integrations/control-plane) for how to start it.

To leave the control plane out, depend on `ish-core` directly with
`default-features = false` (add back `features = ["wasm"]` if you need WASI).
The `control_plane.*` operations then fail with the error code
`feature_disabled`. The `ish-harness` facade always uses the default features.

The standalone `ish-server` binary is optional. It runs the same control plane
as its own process, also over plain HTTP; put it behind a TLS-terminating
reverse proxy to expose it beyond the local machine.

## Run a headless Rust task

The `ish-harness` crate also builds a small Rust-only `ish` command for
one-shot tasks. It is distinct from `ish-server`, which runs the Control Plane
service.

Install it with `cargo install ish-harness --version 0.1.3`, or run it from a
source checkout with `OPENAI_API_KEY` set:

```bash
cargo run --release -p ish-harness --bin ish -- run \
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

- [Agents](../primitives/agents): runner setup and results.
- [Tools](../primitives/tools): expose application operations to the model.
- [Context API](../api-reference/context): read and write shared JSON state.
- [SDK overview](./sdks): package status, runtime boundaries, and all languages.
