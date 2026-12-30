---
id: events-and-sessions
title: Events and sessions
description: "The one event and control model behind every ish UI: events, sessions, modes, permissions, cancel, replay and resume, through the SDK stream, ACP and HTTP."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Events, sessions and replay

Everything a user interface needs to drive an ish agent is in the Rust core, as one event and control model that has no
tie to a protocol. Three adapters expose it:

| Adapter | For | Entry point |
| :--- | :--- | :--- |
| **SDK stream** | an app that builds its own UI in-process, with no server | `agent.start_session(...)`, `AgentSession` |
| **ACP** | editors and desktop apps that speak the protocol | `agent.serve_acp()`, `ish code serve-acp` ([ACP](../integrations/protocols/acp)) |
| **HTTP and SSE** | web UIs, Studio | `agent.serve_http(...)`, the `ish-server` binary ([routes](./http-routes-and-errors)) |

All three carry the same events in the same order and offer the same controls. ish ships no UI.

## Events

An event has a stable id and a `sequence` number that counts within its **session**, not within a run: two prompts in one
session produce one continuous series.

| Kind | Meaning |
| :--- | :--- |
| message and reasoning chunks | The model's text and thought as they stream. Each chunk carries an attempt number. |
| `tool_start`, tool update, `tool_end` | A tool call with its kind (read, edit, execute, search, fetch), the paths it touches and, for edits, a structured diff (path, old text, new text). |
| plan updates | The planner's plan changed. |
| usage and cost | One `usage` event per billed model call: replies, compaction summaries and billed attempts that failed. Their sum is the run's own usage; a subagent reports its usage in its own events. |
| `permission_requested`, `permission_resolved` | A tool call is waiting for an answer, and how it was answered. |
| `mode_changed` | The session's mode changed. |
| `config_changed` | A config option of the session changed. |
| available commands | Slash commands the session offers. |
| `background_job_started`, `background_job_ended` | A [background job](../coding/shell-and-jobs#background-jobs) started or ended (job id, pid, command, exit code, signal). |
| `subagent` | A subagent's run ended: `tool_call_id`, `name`, `task`, `content`, `stop_reason` and, when its conversation was compacted, `compactions`. |
| `compaction` | The history was [compacted](../context/conversation-compaction). |
| `stream_retry` | A model reply was [retried](../integrations/retries-and-timeouts); chunks of the failed attempt are superseded. |
| `warning` | A code and message, for example `thinking_skipped`, `thinking_dropped`, `temperature_dropped`, `usage_missing`, `supervisor_fallback`, `small_window`. |
| `error` | The turn failed, or an MCP server or one of its tools could not be used, with a code and a message. |
| `turn_end` | The turn ended with a stop reason. |
| `session_closed` | The last event of a closed session, with the reason: `closed`, `deleted`, `idle` (unused for too long on an HTTP server), `server_closed` (its HTTP server stopped) or `store_failed` (the session store refused an event). |

A `tool_end` event carries the result as the model sees it and, when the whole output was stored, `raw_output_path`, the
[full-output file](../context/tool-output-management). In a run that `ish code` records in a trajectory it also carries
`full_result`, the whole stored output up to 16 MiB, masked like the text the model sees.

A subagent's events are forwarded on its parent's stream with `parent_tool_call_id`, the call that started it. Each
forwarded event takes the parent's next `sequence` and keeps the subagent's own number as `child_sequence`.

A prompt returns a stream of events that you iterate as the turn runs. Each carries its kind (`event_type` on the stream) and
its session `sequence`:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(name="assistant", model="openai:gpt-4o-mini", instructions="Answer briefly.")
with agent.start_session() as session:
    stream = session.prompt("Say hello.")
    for event in stream:
        print(event.event_type, event.sequence)
    print(stream.result().stop_reason)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ name: "assistant", model: "openai:gpt-4o-mini", instructions: "Answer briefly." });
const session = agent.startSession();
try {
  const stream = session.prompt("Say hello.");
  for (const event of stream) {
    console.log(event.event_type, event.sequence);
  }
  console.log(stream.result().stop_reason);
} finally {
  session.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new().name("assistant").model("openai:gpt-4o-mini").instructions("Answer briefly.");
    let session = agent.start_session()?;
    let stream = session.prompt("Say hello.")?;
    while let Some(event) = stream.next()? {
        println!("{} {}", event.event_type, event.sequence.unwrap_or_default());
    }
    println!("{}", stream.result()?.stop_reason.as_str());
    session.close()?;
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

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	agent := ish.Agent{Name: new("assistant"), Model: "openai:gpt-4o-mini", Instructions: new("Answer briefly.")}
	session := must(agent.StartSession())
	defer session.Close()
	stream := must(session.Prompt("Say hello."))
	for event, err := range stream.Events() {
		if err != nil {
			panic(err)
		}
		fmt.Println(event.EventType, *event.Sequence)
	}
	fmt.Println(must(stream.Result()).StopReason)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Name = "assistant", Model = "openai:gpt-4o-mini", Instructions = "Answer briefly." };
using var session = agent.StartSession();
var stream = session.Prompt("Say hello.");
foreach (var ev in stream)
{
    Console.WriteLine($"{ev.EventType} {ev.Sequence}");
}
Console.WriteLine(stream.Result().StopReason);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;

public final class EventsOfAPrompt {
  public static void main(String[] args) throws Exception {
    var agent = new Agent().withName("assistant").withModel("openai:gpt-4o-mini").withInstructions("Answer briefly.");
    try (var session = agent.startSession()) {
      var stream = session.prompt("Say hello.");
      for (var event : stream) {
        System.out.println(event.getEventType() + " " + event.getSequence());
      }
      System.out.println(stream.result().getStopReason());
    }
  }
}
```

  </TabItem>
</Tabs>

## Stop reasons

| Stop reason | When |
| :--- | :--- |
| `end_turn` | The model finished. |
| `empty_final` | The model's reply was empty twice in a row. |
| `max_turns` | The turn cap was reached: the one you set, or the default of 20. The [`coding` preset](../coding/preset) has no default cap. |
| `length_error` | The provider kept rejecting the reply limit. |
| `refusal` | The provider refused (content filter, a refusal item or `SAFETY`). |
| `cancelled` | You cancelled the turn. |

A run that ends by the model's choice, a limit or your cancel returns a result with its `stop_reason`, in every adapter.
The `turn_end` event, ACP's `_meta.ish.stop_reason` and the result of `agent.run` use these same values.
Cancelling no longer raises an error — even when cancelled during compaction or streaming, the run returns a result with `stop_reason` `cancelled` and the usage recorded so far. `context_overflow`, `interrupted` and provider failures raise the SDK's error type
with the matching [error code](./http-routes-and-errors#error-codes).

The `turn_end` of a turn that failed has the stop reason `error` (`context_overflow` when the prompt does not fit), and its
`error` member holds the same code, message and details as the `error` event. They are what `agent.run` fails with for the same problem (`budget_exceeded`,
`guardrail_violation` and so on); an internal error of ish is `unclassified_error`.

## Sessions and replay

A **session** is a conversation with its own history, mode, config options, permission decisions, MCP servers and
background jobs. A process can hold several at once, and they are isolated: an "always" decision in one never applies in
another.

Every event of a session is appended to a log in the session store (SQLite). The log lives at the agent's `persistence`
location when you set one, otherwise in `<platform data dir>/ish/sessions.db`, also for `ish code`, or in the folder given with
`--config-dir`.
The store holds prompts and tool results, so on Unix ish makes the database and its `-wal` and `-shm` files readable by
their owner only (0600, an existing file is tightened) and creates a missing folder for it with mode 0700; a folder that
already exists keeps its mode. When ish cannot make the files private, the store still opens and the session reports the
warning `store_not_private`.

**A stored session stays until you delete it.** ish never deletes one on its own, however old it is, so the store grows
with every session. Closing a session, also with `DELETE /api/sessions/{id}` or because it was idle, keeps its log.

To delete one session, call `agent.delete_session(session_id)` (`deleteSession` in TypeScript and Java,
`DeleteSession` in Go and C#), send [`session/delete`](../integrations/protocols/acp#what-is-supported) over ACP to an
agent that uses the same store, or send `DELETE /api/sessions/{id}?stored=true` where the server allows it
(`allow_session_delete`, `ISH_ALLOW_SESSION_DELETE` on `ish-server`). Deleting removes the log, the conversation,
checkpoints, file copies and tool output, and cannot be undone. To remove all sessions at once, stop every
process that uses the store and delete the database file with its `-wal` and `-shm` files. When the store is the agent's
`persistence` database, that also removes everything else kept there.

**One host at a time.** A session is open in one agent, server or process at a time. Opening it in a second one fails with
`invalid_request`; `details.session_id` and `details.owner_pid` say which process holds it. Close it there first. The
check works between the processes of one machine, so do not share one session store between machines.

**A session never runs on without its log.** When the store refuses an event, for example because the disk is full, the
turn stops and the session closes with the reason `store_failed`. Load it again once the store accepts writes.

Loading a session reads that log:

- The **event replay** (`AgentSession.events()`, SSE `GET /api/sessions/{id}/events`, ACP `_ish/session_event`) is the raw
  log in order, superseded attempt chunks and `stream_retry` included, so `sequence` has no gaps. A client rebuilds the
  visible text by dropping chunks of an attempt that a later `stream_retry` superseded.
- The **history** a loaded session carries is that rebuilt view, without superseded chunks.

Loading gives both, then continues live from the next `sequence`.

A session belongs to the agent that made it: another agent over the same store does not find it by its id. A stored
session is loaded only by an agent whose tools work where the session's did (this machine, a container or a sandbox of
your application). Any other is refused with `conflict` and `details.reason` `sandbox`, and nothing stored changes.

A loaded session takes its options, such as the model or the effort, from the agent that loads it. Only the options a client
changed with `set_config` keep their stored value, as long as the agent still accepts it.

If the process ended while a turn was being saved, a stored tool call can lack its result. The model then gets a result for
it that says the call may not have run, or may have run in part. The stored log is not changed.

If the process died mid-turn, a load ends that turn with stop reason `interrupted`: each call in flight ends
`interrupted`, a pending permission request resolves `interrupted`, and the background jobs recorded for the session are
found again. When the job supervisor of the earlier process is still running, the session lists and ends its jobs
through it; otherwise each recorded process is checked by its pid and start time (`orphaned` if still running, `exited`
if gone). You can end an orphaned job with the host control.

Load a stored session by id, replay its events after a sequence number you already hold, and continue live from the next
turn:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(name="assistant", model="openai:gpt-4o-mini", instructions="Answer briefly.")
with agent.start_session() as session:
    for _ in session.prompt("Say hello."):
        pass
    session_id = session.id()

# Later, possibly in another process that uses the same session store: load it and replay.
with agent.load_session(session_id) as session:
    for event in session.events(after_sequence=1):
        print(event.kind, event.sequence)
        if event.kind == "turn_end":
            break
    for event in session.prompt("And again."):
        print(event.event_type, event.sequence)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ name: "assistant", model: "openai:gpt-4o-mini", instructions: "Answer briefly." });
const first = agent.startSession();
for (const _event of first.prompt("Say hello.")) {
  // the result is complete after the last event
}
const sessionId = first.id() as string;
first.close();

// Later, possibly in another process that uses the same session store: load it and replay.
const session = agent.loadSession(sessionId);
try {
  for (const event of session.events({ after_sequence: 1 })) {
    console.log(event.kind, event.sequence);
    if (event.kind === "turn_end") break;
  }
  for (const event of session.prompt("And again.")) {
    console.log(event.event_type, event.sequence);
  }
} finally {
  session.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{CoreEventKind, SessionEventsRequest};
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new().name("assistant").model("openai:gpt-4o-mini").instructions("Answer briefly.");
    let first = agent.start_session()?;
    let turn = first.prompt("Say hello.")?;
    while turn.next()?.is_some() {}
    let session_id = first.id()?;
    first.close()?;

    // Later, possibly in another process that uses the same session store: load it and replay.
    let session = agent.load_session(session_id)?;
    let events = session.events_with(SessionEventsRequest::new().after_sequence(1))?;
    while let Some(event) = events.next()? {
        println!("{} {}", event.kind.as_str(), event.sequence);
        if event.kind == CoreEventKind::TURN_END {
            break;
        }
    }
    let turn = session.prompt("And again.")?;
    while let Some(event) = turn.next()? {
        println!("{} {}", event.event_type, event.sequence.unwrap_or_default());
    }
    session.close()?;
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
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	agent := ish.Agent{Name: new("assistant"), Model: "openai:gpt-4o-mini", Instructions: new("Answer briefly.")}
	first := must(agent.StartSession())
	for _, err := range must(first.Prompt("Say hello.")).Events() {
		if err != nil {
			panic(err)
		}
	}
	sessionID := must(first.ID())
	first.Close()

	// Later, possibly in another process that uses the same session store: load it and replay.
	session := must(agent.LoadSession(sessionID))
	defer session.Close()
	events := must(session.EventsWith(types.SessionEventsRequest{AfterSequence: new(1)}))
	defer events.Close()
	for event, err := range events.Events() {
		if err != nil {
			panic(err)
		}
		fmt.Println(event.Kind, event.Sequence)
		if event.Kind == types.CoreEventKindTurnEnd {
			break
		}
	}
	for event, err := range must(session.Prompt("And again.")).Events() {
		if err != nil {
			panic(err)
		}
		fmt.Println(event.EventType, *event.Sequence)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var agent = new Agent { Name = "assistant", Model = "openai:gpt-4o-mini", Instructions = "Answer briefly." };
string sessionId;
using (var first = agent.StartSession())
{
    foreach (var _ in first.Prompt("Say hello.")) { }
    sessionId = first.Id()!;
}

// Later, possibly in another process that uses the same session store: load it and replay.
using var session = agent.LoadSession(sessionId);
foreach (var ev in session.Events(afterSequence: 1))
{
    Console.WriteLine($"{ev.Kind} {ev.Sequence}");
    if (ev.Kind == CoreEventKind.TurnEnd) break;
}
foreach (var ev in session.Prompt("And again."))
{
    Console.WriteLine($"{ev.EventType} {ev.Sequence}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.types.CoreEventKind;
import io.github.ishharness.types.SessionEventsRequest;

public final class ReplaySession {
  public static void main(String[] args) throws Exception {
    var agent = new Agent().withName("assistant").withModel("openai:gpt-4o-mini").withInstructions("Answer briefly.");
    String sessionId;
    try (var first = agent.startSession()) {
      for (var ignored : first.prompt("Say hello.")) { }
      sessionId = first.id();
    }

    // Later, possibly in another process that uses the same session store: load it and replay.
    try (var session = agent.loadSession(sessionId)) {
      for (var event : session.events(new SessionEventsRequest().withAfterSequence(1))) {
        System.out.println(event.getKind().value() + " " + event.getSequence());
        if (event.getKind().equals(CoreEventKind.TURN_END)) break;
      }
      for (var event : session.prompt("And again.")) {
        System.out.println(event.getEventType() + " " + event.getSequence());
      }
    }
  }
}
```

  </TabItem>
</Tabs>

### Leaving a loop early

A `for` loop over a stream that you leave early closes the stream in Python, TypeScript, Go and C#; a session's turn goes
on, and a closed stream of an agent run cancels the run. Java does not tell the stream that a loop was left: use
try-with-resources or `close()`. In Rust, dropping the stream closes it. A loop whose pull fails, also for an event that
cannot be decoded (`decode_failed`), closes the stream and raises one error.

### Resuming a dropped stream

Over SSE, every event is sent with an `id:` line equal to its `sequence`. Reconnect with `Last-Event-ID: n` and you get
events `n+1` onward with no gap and no repeat, including while the server is still sending the replay.

## Controls

The same operations exist in all three adapters (`AgentSession` methods in the SDKs, the routes in the
[HTTP reference](./http-routes-and-errors#routes), the matching ACP methods):

| Control | Effect |
| :--- | :--- |
| `prompt(text)`, `prompt_parts(parts)` | Start a turn; returns a stream. `prompt_parts` takes `PromptPart`s of the kinds `text`, `image`, `resource_link` and `resource`; another kind is `invalid_request`, and a member a kind does not have is `invalid_argument`. An image that cannot be decoded is refused at the call with [`invalid_argument`](./http-routes-and-errors#error-codes): no turn starts and nothing is stored. |
| `cancel()` | Stop the turn in progress. The result has stop reason `cancelled`, no tool call starts afterwards, and the session stays usable. |
| `answer_permission(request_id, option_id)` | Answer a permission request that paused the turn; the same turn then continues. |
| `set_mode(mode)` | `auto`, `ask` or `readonly`. |
| `set_config(key, value)`, `config()` | Read and set options such as the [model](#the-sessions-model) or effort; the next request reflects it. |
| `jobs()`, `end_job(job_id)` | List and end the session's background jobs. An unknown id fails with `job_not_found`, and a job that could not be ended with `job_not_ended`. `ish-server` sessions run no background jobs, so their list is empty. |
| `events(after_sequence?)` | Stored events after a sequence, then live ones, until the session closes. |
| `close()` | Close the session. A non-isolated session ends its jobs first. |

### The session's model

The `model` option changes only the name of the model, from the next turn. The agent's definition fixes where the model
is called: the provider, the base URL, the key and the headers.

- A name is always a model of the agent's provider: `claude-sonnet-4-6` set on an OpenAI agent is sent to OpenAI.
- A prefix of the agent's provider is accepted: `openai:`, and `openai_chat:` or `openai_responses:` to choose the wire.
- A prefix of another provider (`openai`, `openai_chat`, `openai_responses`, `anthropic` or `gemini`) is refused with
  `invalid_argument` where it is set, in process, over ACP and over HTTP. Other text before a colon is part of the name,
  as in `llama3:8b`.
- A blank name is refused. An agent without a model reports `gpt-4o-mini`, the one it calls.
- A stored choice or a settings file's `model` that names another provider is not kept: a `config_changed` event carries
  the model in force. Other providers' entries of a settings file's `models` list are left out of the option's values.
  A `warning` with the code `settings_file_invalid` reports a settings file model that is not used.
- The session of an agent whose model is a [provider cascade](../integrations/models) has no `model` option.
- A host model (`model_handler`) gets the string as written.

Through this option no client and no settings file can move a session to another provider, or use another provider's
key from the environment. To run a session on another provider, load it with an agent of that provider, or serve the
model from your application with a host model. In `ish-server` and `ish code` a model is only a name: it is sent to the
configured provider as written, a colon included.

A session in `ask` mode pauses on a tool call until you answer. This program answers the first session's request with
`reject_once` and cancels the second one, which returns a result whose stop reason is `cancelled`; then it switches the mode:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

agent = Agent(
    name="assistant",
    model="openai:gpt-4o-mini",
    instructions="Run the command the user names.",
    sandbox=Sandbox(root_dir="."),
)
for action in ("answer", "cancel"):
    with agent.start_session(mode="ask") as session:
        stream = session.prompt("Run the checks.")
        for event in stream:
            if event.event_type == "permission_requested":
                if action == "answer":
                    session.answer_permission(event.data["request_id"], "reject_once")
                else:
                    session.cancel()
        print(action, stream.result().stop_reason)
        print(session.set_mode("readonly"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

const agent = new Agent({
  name: "assistant",
  model: "openai:gpt-4o-mini",
  instructions: "Run the command the user names.",
  sandbox: new Sandbox({ root_dir: "." }),
});
for (const action of ["answer", "cancel"]) {
  const session = agent.startSession({ mode: "ask" });
  try {
    const stream = session.prompt("Run the checks.");
    for (const event of stream) {
      if (event.event_type === "permission_requested") {
        if (action === "answer") {
          session.answerPermission((event.data as { request_id: string }).request_id, "reject_once");
        } else {
          session.cancel();
        }
      }
    }
    console.log(action, stream.result().stop_reason);
    console.log(session.setMode("readonly"));
  } finally {
    session.close();
  }
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{AgentSessionOptions, SessionStartRequest};
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir("."))?;
    let agent = Agent::new()
        .name("assistant")
        .model("openai:gpt-4o-mini")
        .instructions("Run the command the user names.")
        .sandbox(&sandbox);
    for action in ["answer", "cancel"] {
        let session = agent.start_session_with(SessionStartRequest::new().options(AgentSessionOptions::new().mode("ask")))?;
        let stream = session.prompt("Run the checks.")?;
        while let Some(event) = stream.next()? {
            if event.event_type == "permission_requested" {
                if action == "answer" {
                    let request_id = event.data["request_id"].as_str().unwrap_or_default().to_string();
                    session.answer_permission(request_id, "reject_once")?;
                } else {
                    session.cancel()?;
                }
            }
        }
        println!("{action} {}", stream.result()?.stop_reason.as_str());
        println!("{}", session.set_mode("readonly")?.as_str());
        session.close()?;
    }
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
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new(".")}))
	agent := ish.Agent{
		Name:         new("assistant"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Run the command the user names."),
		Sandbox:      sandbox,
	}
	for _, action := range []string{"answer", "cancel"} {
		session := must(agent.StartSessionWith(types.AgentSessionOptions{Mode: new(types.SessionModeAsk)}))
		stream := must(session.Prompt("Run the checks."))
		for event, err := range stream.Events() {
			if err != nil {
				panic(err)
			}
			if event.EventType == "permission_requested" {
				if action == "answer" {
					requestID := event.Data.(map[string]any)["request_id"].(string)
					if err := session.AnswerPermission(requestID, types.PermissionOptionIdRejectOnce); err != nil {
						panic(err)
					}
				} else if err := session.Cancel(); err != nil {
					panic(err)
				}
			}
		}
		fmt.Println(action, must(stream.Result()).StopReason)
		fmt.Println(must(session.SetMode(types.SessionModeReadonly)))
		session.Close()
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;
using Ish.Harness.Types;

var agent = new Agent
{
    Name = "assistant",
    Model = "openai:gpt-4o-mini",
    Instructions = "Run the command the user names.",
    Sandbox = new Sandbox(rootDir: "."),
};
foreach (var action in new[] { "answer", "cancel" })
{
    using var session = agent.StartSession(mode: SessionMode.Ask);
    var stream = session.Prompt("Run the checks.");
    foreach (var ev in stream)
    {
        if (ev.EventType != "permission_requested") continue;
        if (action == "answer")
        {
            session.AnswerPermission(((JsonElement)ev.Data).GetProperty("request_id").GetString()!, PermissionOptionId.RejectOnce);
        }
        else
        {
            session.Cancel();
        }
    }
    Console.WriteLine($"{action} {stream.Result().StopReason}");
    Console.WriteLine(session.SetMode(SessionMode.Readonly));
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxOptions;
import io.github.ishharness.types.AgentSessionOptions;
import io.github.ishharness.types.PermissionOptionId;
import io.github.ishharness.types.SessionMode;
import io.github.ishharness.types.SessionStartRequest;
import java.util.Map;

public final class SessionControls {
  public static void main(String[] args) throws Exception {
    var agent = new Agent()
        .withName("assistant")
        .withModel("openai:gpt-4o-mini")
        .withInstructions("Run the command the user names.")
        .withSandbox(new Sandbox(new SandboxOptions().withRootDir(".")));
    for (var action : new String[] {"answer", "cancel"}) {
      var start = new SessionStartRequest().withOptions(new AgentSessionOptions().withMode(SessionMode.ASK));
      try (var session = agent.startSession(start)) {
        var stream = session.prompt("Run the checks.");
        for (var event : stream) {
          if (!event.getEventType().equals("permission_requested")) continue;
          if (action.equals("answer")) {
            var requestId = ((Map<?, ?>) event.getData()).get("request_id").toString();
            session.answerPermission(requestId, PermissionOptionId.REJECT_ONCE);
          } else {
            session.cancel();
          }
        }
        System.out.println(action + " " + stream.result().getStopReason());
        System.out.println(session.setMode(SessionMode.READONLY));
      }
    }
  }
}
```

  </TabItem>
</Tabs>

### Permissions

When a tool call needs an answer, the turn pauses inside the stream and emits `permission_requested` with the request id,
the tool, its arguments and the offered options. The answer resumes the same turn.

| Option | Effect |
| :--- | :--- |
| `allow_once` | Run the call; ask again next time. |
| `reject_once` | Return a rejection to the model; ask again next time. |

An unknown option id is an error and the request stays pending. A cancel withdraws pending requests with
`permission_resolved` outcome `cancelled`.

### Modes

- `auto`: every tool runs.
- `ask`: the turn pauses for permission before `bash`, `write`, `edit`, `delete` and any host or MCP tool that is not
  declared read-only. An MCP server says which of its tools are read-only (`readOnlyHint`). ish believes this only for servers that
  your program configured or an ACP client named. Every tool of a server that an HTTP client named counts as one that
  changes things.
- `readonly`: only [read-only tools](../coding/shell-and-jobs#read-only-mode) are mounted.

Switching mode takes effect between calls: a call already in flight finishes under the old mode, and every call after
the switch sees the new tool list.

### MCP servers per session

A session starts its own MCP servers (stdio and HTTP) from the list you give when you start or load it. They stop when the
session closes and never share tools with another session. When you load a session, an absent list starts the servers
saved with it, an empty list starts none, and a list replaces the saved ones.

The values of a server's `env` and `headers` are not saved, because they can be credentials; only their names are. A
server's `url` is saved without its user information, query, fragment and any segment of its path that looks like a key,
and a credential in a command's `args` (the value of a flag or name that says it is one, or what looks like a key) is
left out too. So a session with such a server needs its `mcp_servers` again when you load it: without them the load fails
with `invalid_request`, and the message names each server and what it needs. The rest of a `url` and of `args` is saved as
you give it; put credentials in `env` and `headers`.

The servers of a session start together, so a slow one does not hold up the others. `timeout` on a server's entry sets how
long each request to it may take. See [MCP](../integrations/protocols/mcp#timeouts-and-cancelled-requests).

A member of a server's entry that nothing declares is refused with `invalid_argument`.

## What a session refuses when it opens

A session reads and checks its agent as `agent.run` does, before anything opens, so `start_session`, a load, `serve_http`
and `serve_acp` answer with the run's code and message: a value of the wrong type, a member that nothing declares, a cost
cap or price that cannot be used, a model of a sub-agent or draft that a run would refuse. A member of one run
(`history`, `approved_actions`, `spent`, `user_prompt`, or a checkpoint, stream or trace member) is refused with
`invalid_argument` in a session's agent; give it to the call that runs. One that is `null` counts as absent.

## Errors keep the session

A failed control or a failed turn returns an [error with a stable code](./http-routes-and-errors#error-codes), and the next
prompt on the same session runs normally.
