---
title: Approval Snapshots
description: "Save approval state so a paused agent can resume after a human decision."
sidebar_position: 3
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Approval snapshots

When a tool needs human approval, the agent pauses and saves enough state to
resume after a decision. The application approves or rejects the request, then
continues from the saved snapshot.

The flow has two halves:

1. **Pause.** A tool marked `requires_approval` stops the run and saves a
   snapshot. The call fails with `ApprovalRequiredError` (in the `errors`
   namespace), whose details carry the `snapshot_id`.
2. **Resume.** An `ApprovalSession` claims the snapshot, records the decision,
   inspects it, and marks the attempt finished. Your application continues the
   agent from the returned plan and history.

## Pause for approval

Give the agent a `Persistence` value so the snapshot outlives the process. The
tool below needs approval, so the run stops before it executes and the error
names the snapshot to review:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Persistence, Tool, errors


def remove_report(arguments, cancellation):
    return f"Removed {arguments['path']}."


tool = Tool("remove_report", "Remove a temporary report after human approval.", "path: string", remove_report,
            requires_approval=True)
persistence = Persistence(path="./traces.db")
agent = Agent(name="cleaner", model="openai:gpt-4o-mini", tools=[tool], persistence=persistence)
try:
    print(agent.run("Remove the temporary report.").content)
except errors.ApprovalRequiredError as error:
    print(f"Review the pending action for snapshot {error.details and error.details.snapshot_id}")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Persistence, Tool, errors } from "ish-harness";

const removeReport = (args: Record<string, unknown>) => `Removed ${args.path}.`;
const tool = new Tool("remove_report", "Remove a temporary report after human approval.", "path: string", removeReport,
  { requires_approval: true });
const persistence = new Persistence({ path: "./traces.db" });
const agent = new Agent({ name: "cleaner", model: "openai:gpt-4o-mini", tools: [tool], persistence });
try {
  console.log(agent.run("Remove the temporary report.").content);
} catch (error) {
  if (!(error instanceof errors.ApprovalRequiredError)) throw error;
  console.log(`Review the pending action for snapshot ${error.details?.snapshot_id}`);
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Persistence, Tool, PersistenceOptions};
use serde_json::{Map, Value};

type Args = Map<String, Value>;

fn remove_report(args: Args, _: Cancellation) -> Result<String, Error> {
    Ok(format!("Removed {}.", args["path"]))
}

fn main() -> Result<(), Error> {
    let tool = Tool::new("remove_report", "Remove a temporary report after human approval.", "path: string", remove_report)
        .requires_approval(true);
    let persistence = Persistence::new(PersistenceOptions::new().path("./traces.db"))?;
    let agent = Agent::new()
        .name("cleaner")
        .model("openai:gpt-4o-mini")
        .tools([&tool])
        .persistence(&persistence);
    match agent.run("Remove the temporary report.") {
        Ok(result) => println!("{}", result.content),
        Err(Error::ApprovalRequired(error)) => {
            println!("Review the pending action for snapshot {:?}", error.details.map(|details| details.snapshot_id))
        }
        Err(error) => return Err(error),
    }
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"errors"
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	isherrors "github.com/ish-harness/ish-harness/sdks/go/ish/errors"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func removeReport(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Removed %v.", args["path"]), nil
}

func main() {
	tool := ish.Tool{Name: "remove_report", Description: "Remove a temporary report after human approval.",
		Parameters: "path: string", Function: removeReport, RequiresApproval: true}
	persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./traces.db"}))
	agent := ish.Agent{Name: new("cleaner"), Model: "openai:gpt-4o-mini", Tools: []ish.Tool{tool}, Persistence: persistence}
	result, err := agent.Run("Remove the temporary report.")
	if approval, ok := errors.AsType[*isherrors.ApprovalRequiredError](err); ok && approval.Details != nil && approval.Details.SnapshotID != nil {
		fmt.Println("Review the pending action for snapshot", *approval.Details.SnapshotID)
	} else if err != nil {
		panic(err)
	} else {
		fmt.Println(result.Content)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;
using Ish.Harness.Errors;

static object RemoveReport(JsonObject args, Cancellation c) => $"Removed {args["path"]}.";

var tool = new Tool("remove_report", "Remove a temporary report after human approval.", "path: string", RemoveReport,
    requiresApproval: true);
var persistence = new Persistence(path: "./traces.db");
var agent = new Agent { Name = "cleaner", Model = "openai:gpt-4o-mini", Tools = [tool], Persistence = persistence };
try
{
    Console.WriteLine(agent.Run("Remove the temporary report.").Content);
}
catch (ApprovalRequiredError error)
{
    Console.WriteLine($"Review the pending action for snapshot {error.Details?.SnapshotId}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.errors.ApprovalRequiredError;
import java.util.List;

public final class Main {
    static Object removeReport(ObjectNode args, Cancellation c) {
        return "Removed " + args.get("path").asText() + ".";
    }

    public static void main(String[] argv) throws Exception {
        var tool = new Tool("remove_report", "Remove a temporary report after human approval.", "path: string",
            (args, c) -> removeReport(args, c)).withRequiresApproval(true);
        var persistence = new Persistence(new PersistenceOptions().withPath("./traces.db"));
        var agent = new Agent()
            .withName("cleaner")
            .withModel("openai:gpt-4o-mini")
            .withTools(List.of(tool))
            .withPersistence(persistence);
        try {
            System.out.println(agent.run("Remove the temporary report.").getContent());
        } catch (ApprovalRequiredError error) {
            System.out.println("Review the pending action for snapshot " + (error.getDetails() == null ? "" : error.getDetails().getSnapshotId()));
        }
    }
}
```

  </TabItem>
</Tabs>

### Pause from your own function

A function you supply can pause the call itself by raising `ApprovalRequiredError`. The records you give it must be
readable. An `action` needs a `name`; `arguments` that are left out are none, in `action` and in each entry of
`approvals`. A `spent` cannot hold a negative amount. A record that you leave out changes nothing.

When `spent`, `action`, `history` or `approvals` cannot be read, or the details cannot be written, the call fails with
`host_callback_failed`, whose message names the member, and no pause is taken. A tool's `tool_errors` does not change
this.

## Resume from a snapshot

The examples below save a pending snapshot named `snap_01` first so that they
run on their own, then show the decision and continuation step. In an
application the snapshot comes from the paused run above; use a `Persistence`
value on the same database file that paused the run. Resume against that store
and provide compatible tools and workspace state.

`ApprovalSession(persistence, snapshot_id, approved)` is built from the store, the
snapshot ID, and the decision (`approved`, and optional `feedback`). When it
is built, Rust claims the snapshot and records the decision; Rust holds the
revision and claim token. The session then exposes:

- `inspect`: load the snapshot and check the workspace for changes. Its
  options are `verify_environment`, `on_drift`, and `base_dir`.
- `state`: the claimed snapshot, the plan to continue from, and the revision.
- `resume_history` and `save_progress`: build the history to resume with from
  the action results, and record the continued history.
- `finish` and `settle`: mark the attempt `completed` or `uncertain`, or settle
  it with an outcome.

ISH does not re-run the approved tool for you; your application continues the
agent from the returned state.

`approved` is required: there is no default answer. A pause stores, returns and
is matched against a call's arguments as the model wrote them, with `[SECRET:…]`
placeholders in place of secrets. A host that runs the stored action itself asks
the masker for the value; a run that resumes the call puts it in. An approval
stored by an earlier build does not match and must be asked for again.

The paused run may have used part of its budgets. What it used is in `spent`:
turns, tool calls, tokens, cost, time and the run's own caps. The details of
`ApprovalRequiredError` carry it, and so does the plan. Pass it unchanged as the
`spent` option of the run that continues. That run then counts on from there, and
the original caps hold even when you give it higher ones or none. Without
`spent`, the budgets start from zero.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import ApprovalSession, Persistence

persistence = Persistence()
persistence.save_snapshot("snap_01", {
    "snapshot_id": "snap_01",
    "status": "pending_approval",
    "history": [{"role": "user", "content": [{"type": "text", "text": "Remove the temporary report."}]}],
    "pending_actions": [{"id": "call_1", "name": "remove_report", "arguments": {"path": "report.txt"}}],
})

session = ApprovalSession(persistence, "snap_01", True)
inspection = session.inspect()
if not inspection.blocked:
    state = session.state()
    # Continue the agent from state.plan; record progress with session.save_progress(...).
    print(state.plan)
    session.finish(status="completed")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ApprovalSession, Persistence } from "ish-harness";

const persistence = new Persistence();
persistence.saveSnapshot("snap_01", {
  snapshot_id: "snap_01",
  status: "pending_approval",
  history: [{ role: "user", content: [{ type: "text", text: "Remove the temporary report." }] }],
  pending_actions: [{ id: "call_1", name: "remove_report", arguments: { path: "report.txt" } }],
});

const session = new ApprovalSession(persistence, "snap_01", true);
const inspection = session.inspect();
if (!inspection.blocked) {
  const state = session.state();
  // Continue the agent from state.plan; record progress with session.saveProgress(...).
  console.log(state.plan);
  session.finish({ status: "completed" });
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{ApprovalResumeSessionFinishRequest, ResumeFinishStatus};
use ish_harness::{ApprovalSession, ApprovalSessionOptions, Persistence, PersistenceOptions};
use serde_json::json;

fn main() -> Result<(), Error> {
    let persistence = Persistence::new(PersistenceOptions::new())?;
    persistence.save_snapshot("snap_01", json!({
        "snapshot_id": "snap_01",
        "status": "pending_approval",
        "history": [{"role": "user", "content": [{"type": "text", "text": "Remove the temporary report."}]}],
        "pending_actions": [{"id": "call_1", "name": "remove_report", "arguments": {"path": "report.txt"}}]
    }))?;

    let session = ApprovalSession::new(&persistence, "snap_01", true, ApprovalSessionOptions::new())?;
    let inspection = session.inspect()?;
    if !inspection.blocked {
        let state = session.state()?;
        // Continue the agent from state.plan; record progress with session.save_progress(...).
        println!("{:?}", state.plan);
        session.finish_with(ApprovalResumeSessionFinishRequest::new().status(ResumeFinishStatus::COMPLETED))?;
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

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	persistence := must(ish.NewPersistence(ish.PersistenceOptions{}))
	check(persistence.SaveSnapshot("snap_01", map[string]any{
		"snapshot_id":     "snap_01",
		"status":          "pending_approval",
		"history":         []any{map[string]any{"role": "user", "content": []any{map[string]any{"type": "text", "text": "Remove the temporary report."}}}},
		"pending_actions": []any{map[string]any{"id": "call_1", "name": "remove_report", "arguments": map[string]any{"path": "report.txt"}}},
	}))

	session := must(ish.NewApprovalSession(persistence, "snap_01", true, ish.ApprovalSessionOptions{}))
	inspection := must(session.Inspect())
	if !inspection.Blocked {
		state := must(session.State())
		// Continue the agent from state.Plan; record progress with session.SaveProgress(...).
		fmt.Println(state.Plan)
		must(session.FinishWith(types.ApprovalResumeSessionFinishRequest{Status: new(types.ResumeFinishStatusCompleted)}))
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var persistence = new Persistence();
persistence.SaveSnapshot("snap_01", new
{
    snapshot_id = "snap_01",
    status = "pending_approval",
    history = new[] { new { role = "user", content = new[] { new { type = "text", text = "Remove the temporary report." } } } },
    pending_actions = new[] { new { id = "call_1", name = "remove_report", arguments = new { path = "report.txt" } } },
});

var session = new ApprovalSession(persistence, "snap_01", approved: true);
var inspection = session.Inspect();
if (!inspection.Blocked)
{
    var state = session.State();
    // Continue the agent from state.Plan; record progress with session.SaveProgress(...).
    Console.WriteLine(state.Plan);
    session.Finish(status: "completed");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;
import java.util.Map;

public final class Main {
    public static void main(String[] argv) throws Exception {
        var persistence = new Persistence(new PersistenceOptions());
        persistence.saveSnapshot("snap_01", Map.of(
            "snapshot_id", "snap_01",
            "status", "pending_approval",
            "history", List.of(Map.of("role", "user", "content", List.of(Map.of("type", "text", "text", "Remove the temporary report.")))),
            "pending_actions", List.of(Map.of("id", "call_1", "name", "remove_report",
                "arguments", Map.of("path", "report.txt")))));

        var session = new ApprovalSession(persistence, "snap_01", true, new ApprovalSessionOptions());
        var inspection = session.inspect();
        if (!inspection.getBlocked()) {
            var state = session.state();
            // Continue the agent from state.getPlan(); record progress with session.saveProgress(...).
            System.out.println(state.getPlan());
            session.finish(new ApprovalResumeSessionFinishRequest().withStatus(ResumeFinishStatus.COMPLETED));
        }
    }
}
```

  </TabItem>
</Tabs>

## Resume approvals safely

Resuming a paused run does not automatically repeat the tool call that needed
approval. ISH checks whether tracked workspace files have changed since the
pause and makes sure only one resume attempt can proceed at a time. If the
workspace changed, the application can stop, warn, or continue according to
the `on_drift` setting.

```mermaid
flowchart LR
    Pause["A tool needs approval"] --> Save["Save the pending run"]
    Save --> Review["Inspect and approve or reject"]
    Review --> Claim["Reserve this resume attempt"]
    Claim --> Resume["Continue from saved state"]
    Resume --> Save
    Resume --> Done["Complete the run"]
    Resume --> Reconcile["Check an uncertain result"]
```

### If the workspace changed (`on_drift`)

Before resuming, `inspect` compares a limited set of workspace files with the
copies recorded when the run paused (set `verify_environment` to false to skip
the check, and `base_dir` to name the workspace root). It skips common generated and hidden directories.

- At most `100` files are checked by default.
- Hidden files and common build, dependency, and cache directories are skipped.
- A changed or deleted tracked file counts as a workspace change.

| `on_drift` setting | Behavior when a file changed |
| --- | --- |
| `"raise"` | `blocked` is true in the result. `inspect` itself does not fail: your application must not resume. |
| `"warn"` (default) | `warning` in the result holds a text for the application. |
| `"ignore"` | Neither is set. |

In all three cases `drift` in the result lists the changed files.

ISH also records which resume attempt is active and whether it completed. If the
process stops during resume, the application must inspect the saved status and
decide whether retrying is safe. These records prevent two workers from
resuming the same snapshot at once; they do not make external actions part of
the same database transaction.

## Agent run checkpoints

An agent run can also save progress between model and tool calls. If the process
stops, this checkpoint helps the application see what was happening and avoid
repeating work that ISH already recorded as complete.

The saved progress is limited to `16 MiB` and checked for accidental changes
when it is read. If a process stops while a model or tool call is in progress,
the application should inspect the checkpoint before deciding whether to retry.
A checkpoint that cannot be saved or read ends the run with `checkpoint_error`. One
whose history does not [pair its calls and results](../primitives/agents#pass-a-history)
fails before any model request.
ISH cannot tell whether an unrelated external service completed an action
unless that service provides a way to check its status.

Approval snapshot persistence depends on the configured `Persistence` value
and its lifetime. Use a SQLite database file or a custom storage connector if
the application needs to retain resume state beyond the current process. Resume relies on local application
functions and workspace state; do not assume that a snapshot can be moved to
another machine or that it captures arbitrary external side effects.

For durable workflow snapshots, see [workflow replay](../workflows/durable-replay).
