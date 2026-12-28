---
title: Changelog
description: "Release history for ish-harness (Rust, Python, TypeScript, Go, C#, Java) and ish-code, from 0.1.0 to 0.2.1."
---

# Release Changelog

Release notes for **`ish-harness`** (core Rust crates and six-language SDKs) and **`ish-code`**.

---

## `0.2.1` (Current)

:::warning[Studio compatibility]
The current ish-studio chat does not work with ish-server 0.2.1 until Studio is updated. The old
`/api/chat/stream` route was removed. Use ish-server 0.2.0 with the current Studio chat.
The replacement session routes are documented in [events and sessions](./ui/events-and-sessions).
:::


A release about how an agent behaves by default, what a user interface can drive, and the coding CLI. All six SDKs get the same generated surface and the same defaults. See the [migration guide](./migration#021-changes) for what to change.

### Model wire and loop

- **Earlier reasoning is sent back** on every turn in the field and shape it came in (Chat Completions, Responses, Anthropic and Gemini), and the effort setting is sent on every call. See [reasoning and effort](./integrations/reasoning-and-effort).
- **No default temperature.** Nothing is sent unless you set it. Anthropic models that accept only 1 do not get another value; a warning says so.
- **Messy replies continue the run.** Empty and reasoning-only replies, malformed tool-call JSON, tool calls written as text, unknown tools and bad arguments each tell the model what was wrong. Argument-name variants such as `file_path` and `cmd` are accepted.
- **Every model call streams.** The 120 s total deadline is replaced by connect (30 s), headers (300 s) and idle (30 min) limits, and retries go to 5 with backoff, jitter and `Retry-After`. A `timeout` you set bounds the whole call. See [retries and timeouts](./integrations/retries-and-timeouts).
- **Redirects are not followed** by model, decision and MCP endpoints, and the Gemini key is sent in the `x-goog-api-key` header.
- **Compaction is on by default**, triggered by the model's window with a written summary of older turns. See [compaction](./context/conversation-compaction).
- **Concurrent tool calls** run together, including several calls to one tool; calls on the same path keep their order.
- **A stuck guard** sends one nudge when the same call returns the same result three times; it never stops the run.

### Tools and the `coding` preset

- **The `coding` preset:** `ish code` has a short prompt, four tools (`bash`, `read`, `edit`, `write`) and no turn cap. An SDK agent with a sandbox gets the same four tools, and `preset="coding"` removes its turn cap. See [the coding preset](./coding/preset).
- **A new shell:** `bash`, a 300 s default timeout, only the timed-out call's process group stopped, and tracked background jobs that outlive a run when the sandbox is `isolated`. See [shell, jobs and isolation](./coding/shell-and-jobs).
- **An output cap:** long output is shown as its head and tail and stored whole in a file the model can read. See [the output cap](./context/tool-output-management).
- **A new `edit`** with several edits per call, changed lines on success and the closest lines on failure, and a read-only mode that mounts only `read`, `grep` and `glob`.
- **Images** are decoded, converted and scaled before sending.
- **Safer file tools:** links that lead outside the workspace are refused, `read` opens regular files only and pages without loading the whole file, `write` and `edit` replace a file in one step, `edit` keeps CRLF line endings, and `delete` on a link removes the link. See [the workspace boundary](./coding/shell-and-jobs#the-workspace-boundary-covers-ishs-file-tools-not-the-shell).
- **Private files:** session stores and stored tool output (`<temp>/ish-<uid>/tool-output` on Unix) are readable by their owner only.
- **Background jobs** show their own command line, are found again after a restart, and a job that cannot be ended is the error `job_not_ended`.

- **`grep` and `glob`** search dotfiles, skip binary files, match by path segment and say where they stopped. `read` gives the model image files up to 20 MiB.
- **Permissions** name the built-in tools' operations `read`, `write` and `execute`. See [permission policies](./api-reference/permissions#operations-of-the-built-in-tools).
- **Tool parameters:** a model can set only the parameters a tool declares.
- **Path rules cover folders:** a deny rule on a path also stops searches and deletes that could reach it, and `Permissions` takes the workspace as `root_dir`. See [rules and whole folders](./api-reference/permissions#rules-and-whole-folders).
- **Read-only sandboxes** refuse direct calls that write or run a command, not only the tools.

### Public surface

- **History rules:** a cancelled run's history holds a result for every tool call, and a history that does not pair calls and results fails with `invalid_argument` before any request. A prompt image that cannot be decoded also fails before any request.
- **Typed `ModelUsage`:** all 11 fields, including cached, cache-write and reasoning tokens.
- **Typed content parts, warnings, `stop_reason` and `background_jobs`** on run results; cancelling a run returns a result.
- **Removed request options:** `compaction_turn_threshold`, `context_compaction`, `auto_virtualize`, `virtualize_threshold`, `tombstone_observations`, `tombstone_threshold`, `context_offload` and `model.supports_temperature`.
- **Handles are created eagerly** and `Context.storage_directory()` is a method in every SDK. A handle you do not close is released when its object is garbage-collected, never while something still uses it.
- **`McpClient.call_tool` returns a record** (`text`, `parts`) instead of a string; an `isError` result fails the call and images arrive as image parts.
- **Usage covers the whole run:** compaction, failed attempts, subagents and host subagents, and background jobs until the launching run returns count toward the totals and budgets. `AsyncJob.usage` reports a job's own usage; under `max_cost_usd` an unpriced call is an error.
- **Streams:** `StreamEvent.attempt` on token and reasoning chunks; `stream_retry` numbers attempts from 1, so the first retry is 2. Closing or dropping a stream cancels its run. Generated tool-call ids are `call_` and 24 hex digits, unique in the run.
- **New errors:** `job_not_ended` and `chunk_refused`. Failures of a run that were `unclassified_error` have [their own codes](./primitives/agents#error-codes-of-a-failed-run).
- **Approvals keep budgets:** `spent` carries what the paused run used into the run that resumes it.
- **`Fleet` jobs** that a run launches follow its depth limit and cycle rule.
- **Readable reasoning:** `reasoning_display` on the model configuration chooses between summaries and none.
- **Stores:** database paths and `file:` URIs follow one set of rules, session messages keep images and reasoning, and `store_not_private` reports files that could not be made private. 0.2.0 cannot use a store that 0.2.1 has opened. See [choose the database file](./persistence/sqlite-wal#choose-the-database-file).

### UI layer

- **One event and control model** with three adapters: the SDK stream (`AgentSession`), ACP and HTTP/SSE. Sessions are stored, replayed and resumed with `Last-Event-ID`. See [events and sessions](./ui/events-and-sessions).
- **ACP v1:** `agent.serve_acp()` replaces `AcpServer`, with streaming updates, cancel, permissions, modes, session load, and `fs` and `terminal` delegation. See [ACP](./integrations/protocols/acp).
- **HTTP:** `agent.serve_http()` and the `ish-server` binary share the `/api/sessions/*` routes, which replace `/api/chat/stream`, and twelve stable error codes. See [HTTP routes and error codes](./ui/http-routes-and-errors).
- **Browser requests refused:** `serve_http` and `HttpServer` refuse requests a web page of another site could send (a foreign `Host`, `Origin` or `Sec-Fetch-Site`) and bodies that are not `application/json`. `ish-server` gains `ISH_ALLOW_STDIO_MCP`, `ISH_ALLOW_PRIVATE_MCP_URLS` and `ISH_ALLOWED_BASE_URLS`.
- **HTTP requests are read strictly** by `serve_http` and `HttpServer`, with the same rules and the same limits. See [how requests are read](./integrations/server#how-requests-are-read).
- **`ish-server` roles and limits:** developer and auditor keys reach a fixed set of routes, `/api/decide` and trace ingest are bounded, and stopping the server closes its live sessions. See [the control plane](./integrations/control-plane#operational-api).
- **MCP over HTTP is Streamable HTTP** (revision 2025-11-25); the legacy `sse` transport is refused. Session MCP tool names are unique and at most 64 characters. MCP tools never replace another tool of an agent, an ended session is replaced once, and stdio servers get a fixed set of variables. Long results are stored whole for the model to read, each server can have its own `timeout`, and a session does not save the values of `env` and `headers`. See [MCP](./integrations/protocols/mcp).

### `ish code`

- **`ish-code` is now `ish code`,** a subcommand of the single `ish` binary in this workspace. Install with `cargo install ish-cli` or the release tarball. See [ish code](./ish-code).
- **Headless runs** are configured by flags and `ISH_*` variables, with exit statuses, a one-line JSON result, an ATIF trajectory and `ish code settings --format json`. See [headless runs and CI](./ish-code/headless-and-ci).
- **`ish code serve-acp`** is the core ACP server. It takes `--mode`, supports `session/close` and `session/delete`, and lends `edit` as well as `read` and `write` to the editor. See [ACP](./integrations/protocols/acp).
- **Stored tool outputs** of a headless run are kept beside its log folder, trajectory or database. See [headless runs](./ish-code/headless-and-ci#trajectory).
- **Install script and tarball:** `scripts/install_ish.sh` downloads, checks and installs the binary; the tarball unpacks to one folder, `ish-<version>-<target>/`.

### Packages

- **Linux libraries** bundled in the SDK packages need glibc 2.28 or newer and use rustls with the system's root certificates instead of OpenSSL. Java and Go extract the library to a per-user cache folder. See [native runtime platforms](./getting-started/sdks#native-runtime-platforms).

### Refusals and limits

- **Unknown and unreadable members are refused:** an undeclared member or option is `invalid_argument` (`unknown option '<name>'`), and so is a run member of the wrong type. See [unknown and unreadable options](./primitives/agents#unknown-and-unreadable-options).
- **`ModelConfig` takes `context_window_tokens`.**
- **Temperature and Claude 4.5 and 4.6:** a temperature other than 1 with an effort set is sent, and the provider's error is returned. See [no default temperature](./integrations/reasoning-and-effort#no-default-temperature).
- **Results of your own tools** over 12,000 characters are cut and kept whole in the run's archive. See [the output cap](./context/tool-output-management#your-own-tools).
- **Permission rules** judge links, shares and Windows paths as the files they open; `C:name` is refused. See [permissions](./api-reference/permissions#links-shares-and-windows-paths).
- **Secret argument names:** only an argument that takes text, judged by the end of its name. See [secret arguments](./primitives/tools#secret-arguments).
- **Search, event bus and store limits:** context `grep` results, inbox messages waiting for their agent, context tool writes and skill files are bounded.
- **Skill folders and instruction files** are not followed out of their folder.

### SDKs

- **`Tool.skills` and `Evaluation.build_suite`'s `persistence`** take the object, not a handle id, and `stream_handle` is removed.
- **Host functions** of a workflow step, graph node and side effect receive a JSON object.
- **Warnings of ish** are written to stderr unless the program sets its own `tracing` subscriber. A close that fails is raised to its caller or reported as such a warning. See [warnings on stderr](./interceptors/observability#warnings-on-stderr).
- **A loop left early** closes the stream in Python, TypeScript, Go and C#; a loop whose event cannot be decoded raises `decode_failed` and closes it.
- **`Agent.delete_session`** deletes a stored session.

### Security

Changes against 0.2.0. Details are in the [migration guide](./migration#021-changes).

- **Permission rules judge what the file tools open.** Links are followed, so `link/../x` is judged where it leads, and a `glob` pattern is judged as the folder and rest it is searched as. 0.2.0 followed no link and did not look at a `glob` pattern. The links followed are those of this machine: in a container or a sandbox your application supplies only the text of a path is judged.
- **A folder search of `grep` follows no link.** A search of an allowed folder could read a denied file through a link to it.
- **Rules that denied nothing are refused:** a rule without `paths`, and a path pattern that nothing can match. `secret//**` and `/ws/project/../shared/**` now deny what they say.
- **Linux and macOS:** `\` is a character of a name, so a path such as `x\y/../secret/key` no longer passes a deny rule for `secret/**`.
- **`McpServer` refuses a gated tool** (`requires_approval`, `requires_skill`, `skills`, or `exposed_to_model` false) instead of running it without the gate.
- **A run member that cannot be read is refused,** so a run no longer goes on without its data policy, its secrets or its token limit.
- **A saved session holds no MCP credential.**

### Upgrading

- **0.2.0 databases** are copied to `<file>.before-0.2.1` before they are changed, and `ish-server` imports its sessions. See [upgrading from 0.2.0](./migration#021-upgrading).

### Documentation

- New pages for the `coding` preset, shell and jobs, the output cap, compaction, reasoning and effort, retries and timeouts, events and sessions, HTTP routes and error codes, and the `ish code` section.

---

## `0.2.0`

A breaking release that replaces the request API with plain values. All six SDKs change together and keep no aliases or compatibility layer. See [Migrating from 0.1.x](./migration) for what every 0.1.8 symbol became.

### One surface in every SDK

- **There is no client.** `IshClient` and `ClientOptions` are removed. Every class is built from its members (`Context()`, `Sandbox(root_dir="./work")`) and used directly; set `ISH_NATIVE_LIBRARY` to point at a native library.
- **`Agent` is a value.** `Agent(model="openai:gpt-4o-mini", instructions=..., tools=[...], context=..., memory=..., sandbox=...)` replaces `AgentRunRequest` plus `AgentHandlers`; `agent.run(prompt)`, `agent.stream(prompt)` and `agent.run_async(prompt)` replace `client.agent_run`, `agent_stream` and `agent_run_async`. Models are strings, and Rust resolves the provider.
- **Tools and subagents are plain functions.** `Tool` and `AsyncTool` (and `Subagent` and `AsyncSubagent`) wrap them; `HostTool`, `HostWorkflow`, `HostSubagent`, `ToolDescriptor`, `AgentHandlers` and the eight handler types are internal. Parameters have a short form: `"city: string, days: integer?"`.
- **Required members are positional, optional members are named arguments** (a request value in Go, Java and Rust), and a call whose response had one member returns it bare.
- **Types and errors have namespaces.** The request, response and data types are in `types`, and every error is in `errors`.
- **Classes were renamed or merged.** `ContextStore` is `Context`, `MemoryStore` is `Memory`, `PersistenceStore` is `Persistence`, `DurableWorkflow` is `Workflow`, and `BoundedMailbox` and `DurableMailbox` are `Mailbox`, among others (the full list is in the migration guide). Stateless classes are called on the class (`Security.sanitize`, `CodeEvaluator.eval`).

### Documentation

- The 0.1.8 docs are archived in the version menu exactly as they were published, with the banner that they are no longer maintained. 0.2.0 is the current version.
- Every page and every snippet in the six languages uses the 0.2.0 surface, and each snippet declares what it uses.

---

## `0.1.8`

A typing and documentation release. There is no new operation: the shared C ABI is still **4.0**, with **491 operations**. Every crate, package, and generated SDK carries 0.1.8.

### Python

- **Open-enum constants are typed as their own class.** Pass `NodeKind.STEP`, `ProviderKind.OPENAI_CHAT`, and the like directly to typed fields; the 0.1.7 wrapper `NodeKind(NodeKind.STEP)` is no longer needed, and the wheel ships `py.typed`.

### Rust

- **`From<serde_json::Error>` for `Error`.** The `?` operator now works on `serde_json` errors in functions that return the crate's `Result`, as 0.1.7 promised.

### Quality gates

- Every SDK has a generated typing test that covers every open-enum type; Python runs pyright and mypy in its pytest run.
- The READMEs of all SDKs are corrected (Python `crypto_info`, the SDK names in `sdks/README.md`, Go, Rust, and the generator README), and every code block in them is compiled with strict flags per language.
- The host-ergonomics table lists name spelling, member access, optional parameters, and keyword escaping.

### Documentation

- The 0.1.7 docs are archived in the version menu exactly as they were published, with the banner that they are no longer maintained. 0.1.8 is the current version.
- Every Python snippet passes open-enum constants directly, and every page uses the 0.1.8 version strings.

---

## `0.1.7`

Generated code is built in CI instead of committed, the Rust schemas name every type, and every SDK treats unset required members, invalid text, cancellation, and handler concurrency the way Rust decides. There is no new operation: the shared C ABI is still **4.0**, with **491 operations**. Every crate, package, and generated SDK carries 0.1.7.

### Build from source

- **Generated code is no longer committed.** After cloning `ish-harness`, run `python3 sdks/generator/generate.py` once and again after changing Rust operations or the SDK description, before you build or test any SDK. Only the API locks `sdks/generator/api/*.txt` and `sdks/go/README.md` stay in git. CI runs the generator first in every job.
- The registry packages are unchanged for users: `pip install ish-harness`, `npm install ish-harness`, `cargo add ish-harness`, `dotnet add package Ish.Harness`, the Maven coordinate, and `go get` install the generated SDK.
- **Go bundles the native library** in one Go module per platform (`sdks/go/native/<platform>`), so `go get` is enough and `ISH_NATIVE_LIBRARY` is no longer needed.

### Every type has a name

- About 250 types that the schemas left unnamed are named in the Rust schemas, so every SDK has the same name for the same type. Examples: `ModelConfigProvidersItem` is `ModelProvider`, `WorkflowGraphAddNodeRequestNode` is `GraphNode`, `AgentRunRequestApprovedActionsItem` is `ToolInvocation`, and there is one `ToolDescriptor`, one `WorkflowGraph`, one `A2aMessage`, a typed `StreamEvent`, and a typed `StorageRecord`. A search for the old name in your code finds every place to change.
- **Tool-call arguments are plain JSON** in every SDK.

### Required members

- A required member you leave unset is sent as absent, and Rust answers `invalid_argument`, identically in all six SDKs. Java has no staged construction (`new X().withY(...)`), C# has no `required` modifier, and Go's required fields are optional pointers like the others.
- **Invalid text** (a lone surrogate, invalid UTF-8) is refused by Rust with `invalid_argument` in every SDK.
- **TypeScript:** 64-bit integer members above 2^53 arrive as an exact `bigint` (`number | bigint`).

### Cancellation and concurrency

- Cancelling the host's own task cancels the Rust operation where the language has task cancellation: Python `asyncio`, a C# token, Java `CompletableFuture.cancel`, and dropping the future in Rust. TypeScript and Go use `Cancellation`.
- Handler concurrency is a bound Rust sets and every SDK obeys.
- A host handler map with a duplicate name is rejected.

### Other changes

- **A2A:** `send`, `route_message`, and `append_message` take a full `A2aMessage`, as `create_message` returns it.
- **Errors** print exactly Rust's message in every SDK.
- **Rust:** setting `native_library` is refused with `invalid_argument`, because the crate links the core in process.
- **Evaluation artifact digests** differ from 0.1.6.
- The documented SDK differences are listed in the [Host-ergonomics layer](https://github.com/ish-harness/ish-harness/blob/main/sdks/README.md#host-ergonomics-layer-the-only-allowed-differences) of the SDK README; nothing else differs between the SDKs.

### Documentation

- The 0.1.6 docs are archived in the version menu exactly as they were published, with the banner that they are no longer maintained. 0.1.7 is the current version.
- Every page and every code snippet of the current docs uses the 0.1.7 API. Each snippet was compiled against the released packages (the Rust crate against the 0.1.7 source before its crates.io publish), and the snippets that need no external service were run against a scripted OpenAI-compatible endpoint.

---

## `0.1.6`

Six generated SDKs, everything from the Rust core. This release comes from PR #24 and replaces the per-language facades with one public API that is the same in Python, TypeScript, Rust, Go, C#, and Java.

### One client, one request, one response

- The client is an explicit `IshClient`, made with a factory: Python `IshClient.open(ClientOptions())` (or `await IshClient.open_async(...)`), TypeScript `IshClient.open({})`, Rust `IshClient::open(ClientOptions::default())?`, Go `ish.OpenIshClient(ish.ClientOptions{})`, C# `IshClient.Open(new ClientOptions())`, and Java `IshClient.open(new ClientOptions())`. `close()` is idempotent, and every later call fails with Rust's `client_closed` error.
- Every operation is one method that takes **one typed request object** and returns **one typed response**. Every operation has a blocking form and an async form in every SDK: `name` and `name_async` (Python, Rust), `name` and `nameAsync` (TypeScript, Java), `Name` and `NameAsync` (Go, C#). Go's async forms return `*ish.Future[T]`.
- The old facades are gone: `Agent` and `AgentRequest`, `Agent::builder` and `OpenAIModel`, `new IshClient()`, `ish.NewClient`, `ModelProviders`, and the per-language `Tool` classes. Run an agent with `client.agent_run(AgentRunRequest(...), AgentHandlers(...))`, and a streamed run with `agent_stream`. Host tools, models, lifecycle hooks, policies, and storage are handlers (`ToolHandler`, `ModelHandler`, `LifecycleHandler`, `PolicyDecisionHandler`, `StorageHandler`), each built with `blocking(...)` or `asynchronous(...)`.
- Stateful objects (`ContextStore`, `MemoryStore`, `PersistenceStore`, `Sandbox`, `DurableWorkflow`, servers, and the rest) are generated classes made with `X.create(client, request)`, attached to a handle you hold with `X.attach(...)`, or borrowed from another class with `X.borrow(...)`. `close()` releases the handle.
- **Java has no builders.** A record is built with the constructor of its required members and `withX(...)` methods for the optional ones: `new AgentRunRequest().withUserPrompt("...")`.
- **Rust:** `ish-harness` is now a generated SDK crate with the same API as the other five and links `ish-core` in process. The `ish` command-line tool moved to the separate crate `ish-cli` (`cargo install ish-cli`).
- Errors come from Rust: the same code and message in every SDK, as one hierarchy generated from Rust's error catalogue.

### C ABI 4.0

- The shared C ABI is now **4.0**, with **491 operations**. Every crate, package, and generated SDK carries 0.1.6.
- Removed: `agent.request.plan`, `events.durable_mailbox.close`, `permissions.remove`, and `mcp.transport.close`. Every handle is closed with `handle.close` (`{"handle": ...}`).
- Added: `agent.request.layer`, `agent.stream.demand`, `host.state.require`, `mcp.server.configure`, `mcp.server.create`, `runner.registers.*` (`clone`, `create`, `defer`, `finish`, `get`, `publish`, `set`), `storage.callback.plan`, `workflow.condition.build`, and `workflow.graph.*` (`create`, `configure`, `add_node`, `add_edge`, `add_parallel`, `add_conditional`, `set_reducer`, `build`).

### Install

- 0.1.6 is published on PyPI (`ish-harness`), npm (`ish-harness`), crates.io (`ish-harness`, `ish-cli`), NuGet (`Ish.Harness`), Maven Central (`io.github.ish-harness:ish-harness`), and as the Go tag `sdks/go/v0.1.6`.

### Documentation

- This site now has **versioned docs**. Use the version menu in the navigation bar to read the docs of 0.1.1, 0.1.2, 0.1.3, 0.1.4, 0.1.5, or the current 0.1.6. Older versions are archived exactly as they were published and show a banner that they are no longer maintained.
- Every page and every code snippet of the current docs was rewritten to the 0.1.6 API in all six languages. Each snippet was compiled against the 0.1.6 SDKs, and the snippets that need no external service were run against a scripted OpenAI-compatible endpoint.
- **`ish-code` `0.1.6`:** version aligned with `ish-harness` `0.1.6`.

---

## `0.1.5`

Every SDK is a thin generated wrapper over the Rust core, and Rust decides every rule. This release comes from PRs #20, #21, #22, and #23.

### Rust decides every rule (#23)

- The shared C ABI is now **3.0**, with **473 operations**. Every crate, package, and generated SDK carries 0.1.5.
- The wrapper-only check now covers all five SDKs (Python, TypeScript, Go, C#, Java) and the generator templates. It scans for rules that belong in Rust and checks every error an SDK raises itself: it is either a Rust error passed through or listed host plumbing with its reason. It reports 0 portable findings in every SDK.
- 117 SDK-local rules moved into Rust (172 sites, mostly in C# and Java): required and null arguments, value kinds, MCP registration, A2A endpoints, persistence and storage connector arguments, model arguments, sandbox type, option names, and enum values. An invalid call now raises the same Rust error in every SDK.
- One new operation, `host.value.require`, reports value-kind and required-argument errors with neutral kind names. The other new checks are `host.options.validate`, `model.argument.check`, `persistence.argument.check`, `mcp.server.register`, `agent.subagent.require_executor`, and `stream.demand.validate`. The `a2a.endpoint.register` operation takes an optional `has_handler`.
- Java enums carry the caller's value to Rust, so a bad value gets the same error as in every other SDK.
- A missing client fails the same way in every SDK, and an unknown skill reference returns null in every SDK.
- Blocking calls behave the same in every SDK. The `host.blocking_call_in_async_context` operation and the `BlockingCallInAsyncContextError` / `BlockingCallInAsyncContextException` types were removed; a blocking call whose host handler is asynchronous fails with `AsyncHandlerInSyncCallError`, so use the `Async` form of the call.
- HTTP stream producers are released when a request is abandoned mid-open.

### Models given by name run in every SDK (#20)

- A plain-string model (`model="gpt-4o-mini"`) is the schema's string shorthand and runs Rust's model in every SDK. Python's host runner used to fail on it with "'str' object has no attribute '_serve'".
- A model with no `base_url` reads the provider's endpoint variable in Rust: `OPENAI_BASE_URL` or `AZURE_AI_ENDPOINT` for OpenAI-compatible models, `ANTHROPIC_BASE_URL`, and `GEMINI_BASE_URL`. Every SDK sees the same default.
- Every Python, TypeScript, Go, C#, and Java snippet in the package READMEs now compiles or runs against the current API, and CI checks them.

### Rust failures always surface (#21, #22)

- The Go runner no longer drops Rust's error from `events.durable_mailbox.close` or from streams.
- A cancelled run always fails as cancelled in every SDK.
- Java fault-injection traces are written one whole line at a time.
- Every SDK has tests for Rust's answers to `agui.stream.emit`, `bm25.add`, and `plan.update`.
- The weekly parity checks run unsampled. #22 fixed a test-only crash of the `ish-core` library tests on Windows; it does not change the library.

The differential conformance suite contains 232 cases and 1,378 case-and-SDK pairs across the six languages.

### Documentation

- This site was brought up to 0.1.5: every snippet was compiled against the 0.1.5 build, and complete programs were run against a local OpenAI-compatible stub.
- **`ish-code` `0.1.5`:** version aligned with `ish-harness` `0.1.5`.

---

## `0.1.4`

### One generated SDK surface

- Python, TypeScript, Go, C#, and Java are generated from one canonical surface. A bare method name blocks and its `Async` / `_async` form is asynchronous in every SDK.
- The shared C ABI is now **2.0**, with **467 operations**. Named stream state lives in Rust through `agent.stream.advance`, `agent.stream.event`, and `agent.stream.result`; `agent.stream.next` was removed.
- Models accept a plain name for `model` and `speculative_draft_model`, either directly or through `ModelConfig.fromName` / the language-cased equivalent.
- Every host SDK has `HostModelProvider` and `ModelProvider`, including token-chunk streaming. Filesystem-tool factories return a `SandboxToolSet`, which owns the sandbox they opened.
- `DelegationScope` is available in every SDK. `HostHandlers` is a generated class rather than a dictionary or map.
- Tool execution metadata now represents `parallel_safe` as nullable. Workflows become tools through `tool.from_descriptors` / `Tool.FromDescriptors`.

### Removed APIs

- `Agent` and `AgentRequest` are values, not owned native handles. They are no longer closeable or disposable; keep only clients, streams, stores, sandboxes, and other handle-owning objects in `with`, `using`, or try-with-resources scopes.
- `agent.stream.next`, `data_policy.engine.decide`, and `policy_engine_not_configured` were removed.
- The C# and Java `RunWithPolicy(DataPlanePolicy)` overloads were removed. Pass a policy callback to `RunWithPolicy`, or attach an engine-backed policy handle to the request.

### Behaviour in Rust, parity on every platform

- Rust also owns host handlers and callbacks, the data-plane policy engine, model providers, the runner, workflows, subagents, sandboxes, and host persistence.
- A stream answer that carries an event is never `done`, and a consumer that fails on the last event still fails the run. Pumped streams settle only after the host has handled the last event.
- Windows parity: forward-slash relative paths, sandbox glob and grep path joins, file URLs, verbatim `cmd.exe` commands, and SQLite data source names that keep drive paths. Hosts without kernel isolation report Rust's `Kernel isolation is unavailable` in every SDK.
- Fleet cancel waits for the host call.
- The release expects the one NuGet package, `Ish.Harness` (#18).

### Renamed in 0.1.4

| 0.1.3 | 0.1.4 |
|---|---|
| Go `ish.Open(path)` | `ish.NewClient(path)` |
| Python `DurableWorkflow.with_persistence_store(store, workflow_id)` | `DurableWorkflow(workflow_id, persistence=store)` (or `path=...`) |
| Python `open_workflow_adapter(adapter)`, TypeScript `openWorkflowAdapter(client, adapter)` | `client.open_workflow_step_store(steps)`, `client.openWorkflowStepStore(steps)`, with a `WorkflowStepStore` |

The differential conformance suite contains 228 cases and 1,354 case-and-SDK pairs across the six languages.

---

## `0.1.3`

### Generated SDKs over one C ABI

- All five non-Rust SDKs (Python, TypeScript, Go, C#, Java) now have fully generated public APIs. They are generated from the Rust core's published specs: the operation manifest, operation and host-callback JSON Schemas, `ish.h`, and the facade spec.
- Every SDK calls the same stable C ABI (`sdks/c/include/ish.h`, ABI 1.118, 461 operations). Python moved off PyO3 to `ctypes`, and TypeScript moved off napi to a Node.js FFI. Each SDK keeps only a small hand-written kernel that loads the library and carries bytes.
- Validation, planning, defaults, and state machines that lived in host wrappers now run in the Rust core, so every language behaves the same.
- Python wheels are pure Python with a bundled `libish_core` per platform, so one wheel works on every supported Python version.

### Breaking changes: renamed and removed names

0.1.3 is a breaking release for every SDK and keeps no aliases: an old name fails to import or compile. This list is
the upgrade reference; the package READMEs show the current API.

**Every SDK**

- The separate `Ish.Harness.AspNetCore` NuGet package is gone. `AgentHttpServer`, in the base `Ish.Harness` package for C#, serves HTTP in every SDK.
- The bare name blocks and the `Async` form is asynchronous: Python `run` / `run_async` and `stream` / `stream_async`,
  TypeScript `run` / `runAsync`, Go `Run` / `RunAsync`, C# `Run` / `RunAsync`, Java `run` / `runAsync`. The same rule
  holds for every call, such as `run_host_step` / `runHostStepAsync` and `execute` / `executeAsync`.
- Each Rust operation has one typed request and one typed response, and facades take one request object instead of
  positional arguments. Facades fill in their own handle, and `FromHandle` / `from_handle` wraps a handle you hold.
- `DurableWorkflow`, `Scratchpad`, `ContextCompactor`, `RemoteAgent`, `EventBus`, `McpClient`, `McpToolSet`,
  `McpServer`, `AgentHttpServer` and `ControlPlaneServer` exist in every SDK. `AgentHttpServer` takes the client, an
  `HttpAgentAdapter` and `HttpServerOptions`.
- Approval pauses are typed errors: `ApprovalRequiredError` (Python, TypeScript, Go) and `ApprovalRequiredException`
  (C#, Java), with the action, reason and snapshot id.

**Python**

| 0.1.2 | 0.1.3 |
|---|---|
| `SQLiteLogger(db_path=...)` | `PersistenceStore(path=...)` (`close()` is synchronous; no `initialize()`) |
| `OpenAICompatibleModel(...)`, `AnthropicModel(...)`, `GeminiModel(...)` | a model string (`"gpt-4o-mini"`) or `ModelProviders().openai_chat(...)`, `.anthropic(...)`, `.gemini(...)` |
| `@step`, `DurableWorkflow([steps], persistence=...)` | `DurableWorkflow.with_persistence_store(store, workflow_id)` graph builder; `run_host_step` for one step |
| `ConnectorPersistence`, `WorkflowAdapterPersistence` | `open_storage_connector(...)`, `open_workflow_adapter(...)` |
| `SharedScratchpad` | `Scratchpad(node_id=...)` |
| `SkillRegistry` | `SkillCatalog` |
| `ApprovalRequired`, `ApprovalResumeSupport` | `ApprovalRequiredError`, `ApprovalResumeSession` |
| `Metrics`, `OTelGenAIInterceptor` | `MetricsInterceptor`, `OTelInterceptor(genai=True)` |
| `Agent(native_lifecycle=...)` | `Agent(lifecycle=..., lifecycle_observers=[metrics.observer()])` |
| `load_mcp_tools(url=...)`, `MCPClient`, `RemoteMCPClient`, `MCPServer` | `McpToolSet(url=...).tools()`, `McpClient`, `McpServer` |
| `serve(agent)`, `HTTPServer` | `AgentHttpServer(IshClient(), HttpAgentAdapter(run=..., stream=...), options)` |
| `eval_code(...)` | `CodeEvaluator().eval_code(...)` |
| `MemoryStore(scope=...)`, `store.get_tools()` | `MemoryStore(default_scope=...)`, `store.agent_tools()` |
| `Context` | `ContextStore` |

**TypeScript**

| 0.1.2 | 0.1.3 |
|---|---|
| positional facade arguments | one request object: `context.set({ key, value })`, `memory.store({ key, content, scope })`, `bus.publish({ topic, payload, source })`, `new Sandbox(client, { rootDir })` |
| `Metrics`, `OTelGenAIInterceptor` | `MetricsInterceptor`, `OTelInterceptor` |
| `LwwScratchpad` | `Scratchpad` |
| `ApprovalResumeSupport`, `TransactionalSideEffectSupport` | `ApprovalResumeSession`, `TransactionalSideEffect` |
| `PersistenceStore.fromConnector`, `fromWorkflowAdapter` | `openStorageConnector`, `openWorkflowAdapter` |
| `runHostStep(name, input, fn, options)` | `runHostStepAsync({ stepName, stepKey, input, ... }, fn)` (blocking: `runHostStep`) |
| `catalogPrompt`, `systemPromptBlock`, `activateCurrent` | `getCatalogPrompt`, `getSystemPromptBlock`, `activate` |

**Go**

| 0.1.2 | 0.1.3 |
|---|---|
| `import "github.com/ish-harness/ish-harness/sdks/go"` | `import "github.com/ish-harness/ish-harness/sdks/go/ish"` |
| `NewClient()`, `NewClientWithOptions(ClientOptions{LibraryPath: p})` | `ish.Open("")`, `ish.Open(p)` |
| `*IshClient`, `*IshError` | `*Client`, `*Error` (use `errors.As`) |
| `RunAgent(request)`, `StreamAgent(request, onEvent)` | `Client.Run(ctx, AgentRequest)`, `Client.Stream(ctx, AgentRequest, func(map[string]any) error)` |
| `NewCancellationToken()` | cancel the `context.Context` you pass |
| `StringPtr`, `IntPtr`, `BoolPtr`, ... | `new("x")`, `new(int64(8))`, `new(true)` (Go 1.26) |
| handle helper types (`EventBus`, `BM25Index`, `BlobTable`, ...) | `NewEventBus` and the generated handle types from `Client.XxxCreateHandle` |
| `AgentRunRequestModel*` | `ModelConfig*` |

**C#**

| 0.1.2 | 0.1.3 |
|---|---|
| `client.Call(op, payload)` | `client.Invoke(op, payload)`, or the typed method for the operation |
| `new PersistenceStore(client, path, mode: "DiskSync")` | `new PersistenceStore(client, new PersistenceCreateRequest { Path = path, Mode = PersistenceCreateRequestMode.DiskSync })` |
| `context.Set("k", "v")`, `memory.Store("k", "c")` | `context.Set(new ContextSetRequest { Key = "k", Value = "v" })`, `memory.Store(new MemoryStoreRequest { Key = "k", Content = "c" })` |
| `memory.AgentTools()` (and the other facades' tools) | `AgentTool.FromDescriptors(memory.AgentTools())` |
| `sandbox.ExecuteKernelProcess(cmd)` | `sandbox.ExecuteProcess(new SandboxProcessExecuteRequest { Command = cmd, KernelIsolation = true })` |
| `new ApprovalResumeSupport(client, handle).Begin(id)` | `new ApprovalResumeSession(client, new ApprovalResumeSessionBeginRequest { SnapshotId = id }, store)` |
| `AgentModel`, `ToAgentModel()` | `new ModelProviders(client).OpenaiChat(new ModelConfigRequest { ... })`, `ToModelConfig()` |
| `HttpServerOpenRequest` | `HttpServerOptions` |

**Java**

| 0.1.2 | 0.1.3 |
|---|---|
| positional facade arguments | `XxxRequest.builder()...build()`; responses are typed records; facades take `client.ops()` |
| `ish.runAgent(...)`, `streamAgent(...)` | `ish.run(...)`, `ish.stream(...)` (async: `runAsync`, `streamAsync`) |
| `runHostStep(...)` returning a future, `runHostStepSync(...)` | `runHostStepAsync(WorkflowCallbackStepRunRequest, ...)`, the blocking `runHostStep(...)` |
| `TransactionalSideEffectSupport.execute(...)` | `TransactionalSideEffect.execute(...)` (blocking) or `executeAsync(...)` |
| `AgentRunRequestModelProvidersItem*` | `ModelConfigProvidersItem*` |
| tool lists | `addTool(AgentTool.of(...))` or `addTools(List.of(...))` |
| `A2ARouter.sendMessage(...)` | `send(...)` / `sendAsync(...)`, returning the typed `A2aMessageSendResponse` |
| `HttpServerOpenRequest` | `HttpServerOptions` |

### Tools and control plane

- Plain-function tool schema inference is restored. Python plain functions get their name, description, and JSON Schema from the Rust `tool.schema_from_signature` operation, and TypeScript exports `toolSchemaFromSignature`.
- In-process control plane: `ControlPlaneServer` is available in the Python, TypeScript, Go, C#, and Java SDKs, backed by the new `control_plane.start`, `control_plane.status`, and `control_plane.stop` operations.
- `ish-core` gains a default-on `server` feature for the control plane. It serves plain HTTP and adds no TLS stack. Without the feature, the operations fail with `feature_disabled`. The standalone `ish-server` binary remains optional.

### Documentation

- The package READMEs (root, crates, C ABI, and all SDKs) were restructured for their registries, with a format check in CI.
- **`ish-code` `0.1.3`:** version aligned with `ish-harness` `0.1.3`.

---

## `0.1.2`

- **Complete 6-SDK Rust ABI parity & wrapper-only enforcement:**
  - Restored idiomatic `Agent` facades and `ApprovalRequiredException` across C# (`Ish.Harness`) and Java (`io.github.ish-harness:ish-harness`).
  - Expanded wrapper-only conformance gates across Python, TypeScript, Go, C#, and Java so orchestration, validation, and policy behavior remain owned by `ish-core`.
- **Coordinated 6-ecosystem publishing:**
  - Published `0.1.2` across PyPI (`ish-harness`), npm (`ish-harness`), crates.io (`ish-core`, `ish-harness`), Maven Central (`io.github.ish-harness:ish-harness`), NuGet (`Ish.Harness`, `Ish.Harness.AspNetCore`), and Go (`sdks/go/v0.1.2`).
- **`ish-code` `0.1.2`:**
  - Aligned `ish-code` crate version to `0.1.2` matching `ish-harness` `0.1.2`, with complete headless `ish-code run` documentation.

---

## `0.1.1`

- **Wrapper-only SDK enforcement & CI hardening:**
  - Added `check_wrapper_only.py` and source-ownership checks across all six SDKs.
  - Fixed npm OIDC trusted publishing and consolidated multi-platform artifact preparation behind a single coordinated release workflow (`release-all.yml`).
  - Updated SDK API references across all six languages.

---

## `0.1.0`

- **Initial public release:**
  - Core Rust agent runtime (`ish-core`, `ish-harness`), embedded SQLite WAL persistence, `DurableWorkflow`, `ContextStore` (Blackboard), `SkillCatalog`, `MemoryStore`, and protocol support (MCP, A2A, ACP, AG-UI).
  - Initial native SDK packages for Rust, Python, TypeScript, Go, C#, and Java.
