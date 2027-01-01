---
title: Rust Quickstart
description: "Install the Rust crate and build an ISH agent with a model, instructions, and tools."
sidebar_position: 3
---

# Rust quickstart

The `ish-harness` crate is a generated SDK with the same public API as the
Python, TypeScript, Go, C#, and Java SDKs. It links the `ish-core` runtime in
process, with no C ABI layer between them. There is no client to open: every
class is built from its members (`Agent::new().model("openai:gpt-4o-mini")`),
required members are positional arguments, optional ones are chained setters,
and every call returns a bare result. Blocking calls need no runtime; the async
form of a call (`run_async`) runs on a Tokio runtime. Lower-level runtime
controls are described in the
[advanced interface reference](../api-reference/overview).

The command-line tool `ish` is not part of the SDK crate. It is installed from
the separate `ish-cli` crate (see [Run a headless Rust task](#run-a-headless-rust-task)).

For the same example in the other five SDKs, see the [Quickstart](./quickstart).

## Install the crate

Install Rust 1.97 or newer using [rustup](https://rustup.rs/), then add the
crate. The async methods run on a Tokio runtime; the blocking methods need
none.

```bash
cargo add ish-harness@0.2.3
cargo add tokio --features macros,rt-multi-thread
```

The `ish-harness` SDK crate, the `ish-core` runtime, and the `ish-cli` tool are
published on crates.io. See [`ish-harness` on crates.io](https://crates.io/crates/ish-harness),
[`ish-core` on crates.io](https://crates.io/crates/ish-core), and
[`ish-cli` on crates.io](https://crates.io/crates/ish-cli).

## Call an operation

Any class method is a plain call. This one needs no model provider:

```rust
use ish_harness::errors::Error;
use ish_harness::CodeEvaluator;

fn main() -> Result<(), Error> {
    println!("{}", CodeEvaluator::eval("2 + 2")?);
    Ok(())
}
```

Optional members are chained setters, and an unset one is not sent. Rust
answers `invalid_argument` when a required member is missing, which the
positional arguments make impossible to forget. Enums are open string-backed
types: Rust validates the value. Every failure is an `Error` that carries Rust's
message and its stable code; the typed variants live in `ish_harness::errors`.
The crate links the runtime, so it loads no native library and
`ISH_NATIVE_LIBRARY` is not read.

## Run an agent

Set an OpenAI API key before running the example:

```bash
export OPENAI_API_KEY="your-api-key"
```

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

#[tokio::main]
async fn main() -> Result<(), Error> {
    let agent = Agent::new()
        .name("assistant")
        .model("openai:gpt-4o-mini")
        .instructions("Answer clearly and briefly.")
        .max_turns(8);
    let result = agent.run_async("Explain the difference between a list and a tuple in Python.").await?;
    println!("{}", result.content);
    Ok(())
}
```

Pass a `Cancellation` to cancel the Rust call: `agent.run_with(prompt,
AgentRunRequest::new().cancellation(&cancellation))`.

To run the checked-in `ish-core` examples from a source checkout of the runtime
repository:

```bash
cargo run -p ish-core --example basic_agent
```

## Tool implementations

A tool is a `Tool::new(name, description, parameters, function)` value, where
the function is a plain Rust function (`AsyncTool::new` for an `async fn`). Pass
the tools to the agent with `.tools([&tool])`. The
[Quickstart](./quickstart#add-a-tool) has a complete Rust tool, and
[Tools](../primitives/tools) covers callback behavior.

Run the checked-in end-to-end example with:

```bash
cargo run -p ish-core --example tool_agent
```

## Cargo features

The `ish-harness` crate forwards these features to `ish-core`; all but `rustls-tls` are on by default:

| Feature | What it adds |
| --- | --- |
| `wasm` | WASI execution in the sandbox. |
| `server` | The in-process control plane behind the `control_plane.start`, `control_plane.status`, and `control_plane.stop` operations. |
| `native-tls` | TLS for HTTPS calls (model providers, MCP over HTTP, webhooks) through the platform library. |
| `rustls-tls` | The same calls through rustls, compiled in. |

The `server` feature pulls in the `ish-server` library and serves plain HTTP,
so it adds no TLS stack. Every SDK, including this crate, wraps these
operations as `ControlPlaneServer`. See
[Control Plane](../integrations/control-plane) for how to start it.

To leave the control plane out, depend on `ish-harness` (or `ish-core`) with
`default-features = false` and name a TLS feature again, for example
`features = ["native-tls"]`, since a build with neither TLS feature makes no
HTTPS calls. Add `"wasm"` if you need WASI. The `control_plane.*` operations then
fail with the error code `feature_disabled`.

The standalone `ish-server` binary is optional. It runs the same control plane
as its own process, also over plain HTTP; put it behind a TLS-terminating
reverse proxy to expose it beyond the local machine.

## Run a headless Rust task

The separate `ish-cli` crate installs the `ish` command. `ish run` runs one task;
[`ish code`](../ish-code) is the coding agent in the same binary. The crate
is distinct from the SDK crate and from `ish-server`, which runs the Control
Plane service.

Install it with `cargo install ish-cli --version 0.2.3`, or run it from a
source checkout with `OPENAI_API_KEY` set:

```bash
cargo run --release -p ish-cli --bin ish -- run \
  --model gpt-4o-mini --workspace . --mode readonly \
  --task "Summarize the project's main components"
```

- **Task input:** Pass `--task "..."`, `--task-file PATH`, or `--task-file -` (standard input).
- **Model and endpoint:** Set `ISH_MODEL`, `OPENAI_MODEL`, or `AZURE_AI_MODEL` (overridden by `--model`). Use `OPENAI_BASE_URL` for OpenAI-compatible endpoints, or `AZURE_AI_ENDPOINT` with `AZURE_AI_KEY` for Azure-compatible deployments.
- **Modes:**
  - `readonly` *(default)*: Mounts only the `read`, `grep` and `glob` tools.
  - `--mode auto`: Enables file edits and host-shell execution with the workspace as working directory. The operating system does not restrict these commands to the workspace, so run it in a container or VM when that matters.
- **Exit status:** 0 when the run finished, 1 when it failed, 2 for a usage error, a missing or empty task included.
- **Scope:** Runs one task and prints the final response, with no interactive approval mode. Use the Rust SDK when you need custom loops, tools, streaming, approval callbacks, or persistence.

## Learn the shared concepts

- [Agents](../primitives/agents): runs, streaming, and results.
- [Tools](../primitives/tools): expose application operations to the model.
- [Context API](../api-reference/context): read and write shared JSON state.
- [SDK overview](./sdks): package status, runtime boundaries, and all languages.
