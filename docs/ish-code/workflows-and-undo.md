---
id: workflows-and-undo
title: Undo and recovery
description: "Undo an agent turn in ish code, and resume stored sessions after a crash."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Undo and recovery

## `/undo`

In an interactive `ish code` session, `/undo` puts back the files of a Git workspace, the Git index and the conversation
as they were just before the latest agent turn. `ish code` takes a checkpoint before each prompt. It is kept under a private
Git ref (`refs/ish/undo/<session>`), so taking it changes neither your index, your working tree nor your stash list.
There is no checkpoint in `readonly` mode.

- The checkpoint records tracked and untracked files. It leaves out ignored files, and a file over 100 MiB that would
  have to be copied.
- `/undo` deletes a new file only when the turn's own `write` or `edit` created it. A new file made by a command stays, and
  `/undo` names it.
- A commit, a branch change or a stash the turn made stays.
- When `/undo` cannot restore everything, it says what is missing and can be run again.
- A session keeps one checkpoint, that of the latest prompt, and deletes it when it ends.

## Sessions survive a crash

Every event of a session is appended to a log in the session store (SQLite). If the process dies mid-turn, loading the
session later shows that turn ended with stop reason `interrupted`, each tool call that was running ended
`interrupted`, and any permission request that was pending resolved `interrupted`. Background jobs recorded for that
session are checked by pid and start time: one still running is `orphaned`, and listed and endable; one that is gone
is `exited`. See [events and sessions](../ui/events-and-sessions#sessions-and-replay).

A stored session stays until you delete it. `ish code` never removes one on its own, so the store grows until then. Delete a
session from the program that drives `ish code serve-acp`, which sends
[`session/delete`](../integrations/protocols/acp#what-is-supported); this also removes the session's stored tool output, unless the run is isolated.

For a headless run, the [trajectory file](./headless-and-ci#trajectory) is written after every tool result and step, so a run killed
mid-step leaves every completed step on disk.

From an SDK, the same recovery loads the session by id and reads how its turns ended:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(name="assistant", model="openai:gpt-4o-mini", instructions="Answer briefly.")

# The first process runs a turn. If it died here, the turn would have no end in the stored log.
with agent.start_session() as session:
    for _ in session.prompt("Say hello."):
        pass
    session_id = session.id()

# The next process loads the session by id and reads how the turn ended.
# A turn the crash cut short ends with stop reason "interrupted".
with agent.load_session(session_id) as session:
    for event in session.events():
        if event.kind == "turn_end":
            print(event.sequence, event.payload["stop_reason"])
            break
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ name: "assistant", model: "openai:gpt-4o-mini", instructions: "Answer briefly." });

// The first process runs a turn. If it died here, the turn would have no end in the stored log.
const first = agent.startSession();
for (const _event of first.prompt("Say hello.")) {
  // the turn runs to its end
}
const sessionId = first.id() as string;
first.close();

// The next process loads the session by id and reads how the turn ended.
// A turn the crash cut short ends with stop reason "interrupted".
const session = agent.loadSession(sessionId);
try {
  for (const event of session.events()) {
    if (event.kind === "turn_end") {
      console.log(event.sequence, event.payload.stop_reason);
      break;
    }
  }
} finally {
  session.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::CoreEventKind;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new().name("assistant").model("openai:gpt-4o-mini").instructions("Answer briefly.");

    // The first process runs a turn. If it died here, the turn would have no end in the stored log.
    let first = agent.start_session()?;
    let turn = first.prompt("Say hello.")?;
    while turn.next()?.is_some() {}
    let session_id = first.id()?;
    first.close()?;

    // The next process loads the session by id and reads how the turn ended.
    // A turn the crash cut short ends with stop reason "interrupted".
    let session = agent.load_session(session_id)?;
    let events = session.events()?;
    while let Some(event) = events.next()? {
        if event.kind == CoreEventKind::TURN_END {
            println!("{} {}", event.sequence, event.payload["stop_reason"].as_str().unwrap_or_default());
            break;
        }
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

	// The first process runs a turn. If it died here, the turn would have no end in the stored log.
	first := must(agent.StartSession())
	for _, err := range must(first.Prompt("Say hello.")).Events() {
		if err != nil {
			panic(err)
		}
	}
	sessionID := must(first.ID())
	first.Close()

	// The next process loads the session by id and reads how the turn ended.
	// A turn the crash cut short ends with stop reason "interrupted".
	session := must(agent.LoadSession(sessionID))
	defer session.Close()
	events := must(session.Events())
	defer events.Close()
	for event, err := range events.Events() {
		if err != nil {
			panic(err)
		}
		if event.Kind == types.CoreEventKindTurnEnd {
			fmt.Println(event.Sequence, event.Payload["stop_reason"])
			break
		}
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var agent = new Agent { Name = "assistant", Model = "openai:gpt-4o-mini", Instructions = "Answer briefly." };

// The first process runs a turn. If it died here, the turn would have no end in the stored log.
string sessionId;
using (var first = agent.StartSession())
{
    foreach (var _ in first.Prompt("Say hello.")) { }
    sessionId = first.Id()!;
}

// The next process loads the session by id and reads how the turn ended.
// A turn the crash cut short ends with stop reason "interrupted".
using var session = agent.LoadSession(sessionId);
foreach (var ev in session.Events())
{
    if (ev.Kind == CoreEventKind.TurnEnd)
    {
        Console.WriteLine($"{ev.Sequence} {ev.Payload["stop_reason"]}");
        break;
    }
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.types.CoreEventKind;

public final class CrashRecovery {
  public static void main(String[] args) throws Exception {
    var agent = new Agent().withName("assistant").withModel("openai:gpt-4o-mini").withInstructions("Answer briefly.");

    // The first process runs a turn. If it died here, the turn would have no end in the stored log.
    String sessionId;
    try (var first = agent.startSession()) {
      for (var ignored : first.prompt("Say hello.")) { }
      sessionId = first.id();
    }

    // The next process loads the session by id and reads how the turn ended.
    // A turn the crash cut short ends with stop reason "interrupted".
    try (var session = agent.loadSession(sessionId)) {
      for (var event : session.events()) {
        if (event.getKind().equals(CoreEventKind.TURN_END)) {
          System.out.println(event.getSequence() + " " + event.getPayload().get("stop_reason").asText());
          break;
        }
      }
    }
  }
}
```

  </TabItem>
</Tabs>
