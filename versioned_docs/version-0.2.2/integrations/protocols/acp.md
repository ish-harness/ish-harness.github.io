---
id: acp
title: Agent Client Protocol (ACP)
description: "Serve the Agent Client Protocol (v1) from any SDK or from ish code: prompts that stream, cancel, permissions, modes, session load, and fs and terminal delegation."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agent Client Protocol (ACP)

The Agent Client Protocol lets an editor or a desktop app drive an
agent over newline-delimited JSON-RPC on standard input and output. ish implements **ACP protocol version 1** with the
official `agent-client-protocol` Rust crate, validated against the vendored ACP JSON schema.

`agent.serve_acp()` runs the server on the process's standard input and output until the client disconnects, in every
SDK. `ish code serve-acp` is the same server for the [coding CLI](../../ish-code/ide-integration). One implementation in
Rust serves both.

The entry point of an editor extension is an agent that serves ACP. The editor starts the program as a child process and
speaks to it on standard input and output:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```python
from ish import Agent, Sandbox

agent = Agent(
    name="assistant",
    model="openai:gpt-4o-mini",
    instructions="You are a coding assistant inside the user's editor.",
    sandbox=Sandbox(root_dir="."),
)
agent.serve_acp()  # newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```typescript
import { Agent, Sandbox } from "ish-harness";

const agent = new Agent({
  name: "assistant",
  model: "openai:gpt-4o-mini",
  instructions: "You are a coding assistant inside the user's editor.",
  sandbox: new Sandbox({ root_dir: "." }),
});
agent.serveAcp(); // newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
```

  </TabItem>
  <TabItem value="rust" label="Rust">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir("."))?;
    let agent = Agent::new()
        .name("assistant")
        .model("openai:gpt-4o-mini")
        .instructions("You are a coding assistant inside the user's editor.")
        .sandbox(&sandbox);
    agent.serve_acp()?; // newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```go
package main

import "github.com/ish-harness/ish-harness/sdks/go/ish"

func main() {
	sandbox, err := ish.NewSandbox(ish.SandboxOptions{RootDir: new(".")})
	if err != nil {
		panic(err)
	}
	agent := ish.Agent{
		Name:         new("assistant"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("You are a coding assistant inside the user's editor."),
		Sandbox:      sandbox,
	}
	// Newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects.
	if err := agent.ServeAcp(); err != nil {
		panic(err)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```csharp
using Ish.Harness;

var agent = new Agent
{
    Name = "assistant",
    Model = "openai:gpt-4o-mini",
    Instructions = "You are a coding assistant inside the user's editor.",
    Sandbox = new Sandbox(rootDir: "."),
};
agent.ServeAcp(); // newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
```

  </TabItem>
  <TabItem value="java" label="Java">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```java
import io.github.ishharness.Agent;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxOptions;

public final class EditorEntryPoint {
  public static void main(String[] args) throws Exception {
    var agent = new Agent()
        .withName("assistant")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("You are a coding assistant inside the user's editor.")
        .withSandbox(new Sandbox(new SandboxOptions().withRootDir(".")));
    agent.serveAcp(); // newline-delimited JSON-RPC on stdin and stdout, until the editor disconnects
  }
}
```

  </TabItem>
</Tabs>

`serve_acp` replaces the earlier `AcpServer` class and its `serve_rpc` method, which answered one request with one
response and did not follow the spec. See the [0.2.1 migration notes](../../migration#021-changes).

## What is supported

- `initialize` with a numeric `protocolVersion`, `agentCapabilities` (`loadSession`, prompt capabilities, MCP
  capabilities for stdio and HTTP). The coding CLI can offer a terminal authentication method
  when the client advertises support. `authenticate` checks the selected method; a missing
  key reports `auth_required`. Configuration errors report `invalid_request`.
- `session/new` and `session/load` with `mcpServers`: ish starts the listed servers itself, scoped to the session.
  The reply to `session/new` names the session's mode as `currentModeId`.
- `session/prompt` with content blocks (text, resource links, embedded resources, images when the model accepts them),
  streaming `session/update` messages while the turn runs. An `image` block needs base64 `data` and a `mimeType` that
  starts with `image/`. Without them, or when the image cannot be decoded, the prompt is refused with the error code
  `invalid_argument` (JSON-RPC -32602), whose `details` name the block and the reason. Nothing is stored, and the next
  prompt works.
- `session/cancel`, which stops only the running turn.
- `session/list`, which returns the agent's own stored sessions that have a working folder, most recently used first and 100
  per page. `cwd` limits the list to one folder, and `cursor` takes the `nextCursor` of the page before.
- `session/set_mode` with `current_mode_update`, and session config options. The `model` option chooses a model of the
  [agent's own provider](../../ui/events-and-sessions#the-sessions-model): a client cannot move a session to another one.
- `session/request_permission` during a turn.
- `session/close`, which cancels the running turn, ends the session's background jobs (unless the run is
  [isolated](../../coding/shell-and-jobs#isolation)) and stops its MCP servers. The session's log stays, so
  `session/load` can open it again.
- `session/delete`, which closes the session and removes its log. `ish code serve-acp` also removes the session's stored
  tool output, unless the run is isolated.

A stored session stays until the client deletes it with `session/delete`. ish never removes one on its own, so the store
grows until then. `session/list` shows what is stored.

`agentCapabilities.sessionCapabilities` lists `close`, `delete` and `list`.

A request that names a session the agent does not know fails with JSON-RPC error -32002. `session/close` and
`session/delete` are the exception: they succeed for an unknown session.

A message may be up to 128 MiB; a larger one is refused. A client that reads nothing for 5 minutes while output for it is
waiting is disconnected.

## How events map

| ish event | ACP |
| :--- | :--- |
| message and reasoning chunks | `session/update` `agent_message_chunk`, `agent_thought_chunk` |
| tool calls | `tool_call` and `tool_call_update`, with kind, title, locations and diffs |
| plan | `plan` |
| available commands, mode | `available_commands_update`, `current_mode_update` |
| permission | the agent-to-client request `session/request_permission` |
| turn end | the `session/prompt` response's stop reason |

The paths in a tool call's `locations` and diffs are absolute: a relative path is resolved against the session's `cwd`.

A subagent's text and thoughts are not sent as `agent_message_chunk` or `agent_thought_chunk`, so a client does not show
them as the agent's own reply. While the subagent runs, they are the content of the tool call that started it: a
`tool_call_update` shows the last 4,000 characters of its thoughts and of its text. The result of the call then takes
their place.

Events with no ACP counterpart (background jobs, compaction, per-call usage and cost) travel in `_meta.ish` on a standard
update, or between turns as an extension notification, `_ish/session_event {sessionId, event}`. A client that ignores
`_meta` and unknown `_` notifications loses only those. The exact ish stop reason is always in `_meta.ish.stop_reason`.

A member that nothing declares is refused in an `_ish/...` request with `invalid_argument`. ACP's own messages ignore a
member they do not know, as the protocol is extended through `_meta`.

### Stop reasons

| ish | ACP `stopReason` |
| :--- | :--- |
| `end_turn`, `empty_final` | `end_turn` |
| `length_error` | `max_tokens` |
| `max_turns` | `max_turn_requests` |
| `cancelled` | `cancelled` |
| `refusal` | `refusal` |
| `context_overflow`, `interrupted`, provider failures | a JSON-RPC error on `session/prompt`, with the [stable code](../../ui/http-routes-and-errors#error-codes) |

## Loading a session

`session/load` replays the stored history as session updates, plus `_ish/session_event` for events that have no update:
each earlier turn's stop reason, `interrupted` turn ends, compactions and background-job events. A permission request
from the past is replayed as its tool call's update with the recorded outcome in `_meta.ish`, never as a new
`session/request_permission`. The images of earlier prompts come back as `user_message_chunk` updates.

## Client capabilities

When the client advertises them in `initialize`, ish plugs them in; otherwise it uses its own sandbox.

- **`fs`:** `read`, `write` and `edit` go through `fs/read_text_file` and `fs/write_text_file`, so the agent sees unsaved
  buffers. Only paths the tool itself accepts are sent, always as absolute paths. A path outside the workspace, or in
  ish's own [output folder](../../context/tool-output-management), is not sent: ish handles it itself, and refuses it or
  reads its own file. Images and `byte_offset` reads stay local. A client error becomes the tool's error result.
- **`terminal`:** `bash` runs through `terminal/create`, `terminal/output`, `terminal/wait_for_exit`, `terminal/kill` and
  `terminal/release`, with the shell the local `bash` uses: `ISH_BASH`, else `bash` on `PATH`, else the usual places.
  When there is no such shell, or the client refuses `terminal/create`, the command runs locally. The tool call shows the live terminal. The limits are those of the
  local tool: the same default timeout, and the same [output cap](../../context/tool-output-management) with the whole
  output stored; ish asks the client to keep at most 16 MiB of output. A timeout, a cancel, an error or `session/close`
  stops the command (`terminal/kill`) and releases the terminal. Because `terminal/release` ends editor-owned commands,
  background jobs started this way do not outlive the call.

## Retried replies

ACP cannot retract a chunk, so when a model reply is retried the retry travels as `_ish/session_event`. A client that
ignores it shows the failed attempt's partial text followed by the retried reply.

See also [events and sessions](../../ui/events-and-sessions) and the [protocol overview](./).
