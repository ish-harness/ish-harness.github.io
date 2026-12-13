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
   snapshot. Python raises `ApprovalRequiredError`, which carries the
   `snapshot_id`.
2. **Resume.** Rust's approval-resume operations inspect the snapshot, claim
   it, record the decision, and mark the attempt finished. Your application
   continues the agent from the returned plan and history.

## Pause for approval

Give the agent a persistence store so the snapshot outlives the process:

```python
import asyncio

from ish import Agent, AgentRequest, ApprovalRequiredError, PersistenceStore, tool


@tool(
    name="remove_report",
    description="Remove a temporary report after human approval.",
    requires_approval=True,
    parameters_schema={
        "type": "object",
        "properties": {"path": {"type": "string"}},
        "required": ["path"],
        "additionalProperties": False,
    },
)
async def remove_report(path: str) -> str:
    return f"Removed {path}."


async def main() -> None:
    store = PersistenceStore(path="./data/traces.db")
    agent = Agent(request=AgentRequest(agent_name="cleaner", model="gpt-4o-mini", tools=[remove_report], persistence=store))
    try:
        result = await agent.run_async("Remove the temporary report.")
        print(result.content)
    except ApprovalRequiredError as signal:
        print(f"Review the pending action for snapshot {signal.snapshot_id}")
    finally:
        store.close()


asyncio.run(main())
```

## Resume from a snapshot

The examples below start from an already-created pending snapshot named
`snap_01`; they show the decision and continuation step, not the initial agent
setup. Resume against the same persistence store and provide compatible
callbacks and workspace state.

Each SDK exposes the same Rust operations:

- **Inspect** (`approval.resume.inspect`): load the snapshot and check the
  workspace for changes (`on_drift`).
- **Begin** (`approval.resume.session.begin`): claim the snapshot and record
  the decision. Rust holds the revision and claim token.
- **Save progress** and **finish**: record the continued history, then mark
  the attempt `completed` or `uncertain`.

ISH does not re-run the approved tool for you; your application continues the
agent from the returned state.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

Python exposes the same operations through `ApprovalResumeSession(snapshot_id, ...)`
(`inspect`, `state`, `save_progress`, `finish`, `settle`).
When you serve an agent with the Python HTTP server, `POST /resume/{snapshot_id}`
(or `POST /v1/approvals/{snapshot_id}`) with `{"approved": bool, "feedback": ...}`
calls the served agent's own `resume(snapshot_id, approved, feedback)` method.

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ApprovalResumeSession, IshClient, PersistenceStore } from "ish-harness";

const client = new IshClient();
const store = new PersistenceStore(client, {
  path: "./data/traces.db",
  mode: "DiskSync",
});
const approval = new ApprovalResumeSession(
  client,
  {
    snapshotId: "snap_01",
    approved: false,
    feedback: "Keep the report and explain why it is no longer needed.",
  },
  store,
);

const inspection = approval.inspect({
  verifyEnvironment: true,
  onDrift: "warn",
  baseDir: ".",
});
if (!inspection.blocked) {
  // Continue the agent from the plan in approval.state(); record progress with approval.saveProgress(...).
  console.log(approval.state());
  approval.finish({ status: "completed" });
}

approval.close();
store.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::engine::approval_resume::ApprovalResumeSession;
use ish_harness::persistence::SqliteWalLogger;

let logger = SqliteWalLogger::new("./data/traces.db")?;
let inspection = ApprovalResumeSession::inspect(&logger, "snap_01", true, "warn", ".")?;

if !inspection.blocked {
    let mut session = ApprovalResumeSession::begin(
        logger,
        "snap_01",
        Some(inspection.revision),
        false,
        Some("Keep the report and explain why it is no longer needed."),
    )?;
    session.finish()?;
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.NewPersistenceStore(client, ish.PersistenceCreateRequest{
	Path: new("./data/traces.db"),
	Mode: new(ish.PersistenceCreateRequestModeDiskSync),
})
if err != nil {
	panic(err)
}
defer store.Close()

inspected, err := client.ApprovalResumeInspect(ish.ApprovalResumeInspectRequest{
	Handle:            store.Handle,
	SnapshotId:        "snap_01",
	VerifyEnvironment: new(true),
	OnDrift:           "warn",
	BaseDir:           new("."),
})
if err != nil {
	panic(err)
}
if inspected.Warning != nil {
	fmt.Println("Drift warning:", *inspected.Warning)
}

session, err := ish.NewApprovalResumeSession(client, ish.ApprovalResumeSessionBeginRequest{
	SnapshotId: "snap_01",
	Approved:   new(false),
	Feedback:   new("Keep the report and explain why it is no longer needed."),
}, store)
if err != nil {
	panic(err)
}
defer session.Close()

state, err := session.State() // state.Plan, state.Snapshot, state.Revision
if err != nil {
	panic(err)
}
// Continue the agent from state; record progress with session.SaveProgress(...).
finished, err := session.Finish(ish.ApprovalResumeSessionFinishRequest{
	Status: new(ish.ApprovalResumeSessionFinishRequestStatusCompleted),
})
fmt.Println(state.Plan, finished, err)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var store = new PersistenceStore(client, new PersistenceCreateRequest
{
    Path = "./data/traces.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
});

var inspection = client.ApprovalResumeInspect(new ApprovalResumeInspectRequest
{
    Handle = store.Handle,
    SnapshotId = "snap_01",
    VerifyEnvironment = true,
    OnDrift = "warn",
    BaseDir = ".",
});
if (!inspection.Blocked)
{
    using var session = new ApprovalResumeSession(client, new ApprovalResumeSessionBeginRequest
    {
        SnapshotId = "snap_01",
        Approved = false,
        Feedback = "Keep the report and explain why it is no longer needed.",
    }, store);
    var state = session.State(); // state.Plan, state.Snapshot, state.Revision
    // Continue the agent from state; record progress with session.SaveProgress(...).
    session.Finish(new ApprovalResumeSessionFinishRequest());
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ApprovalResumeInspectRequest;
import io.github.ishharness.ApprovalResumeSession;
import io.github.ishharness.ApprovalResumeSessionBeginRequest;
import io.github.ishharness.IshClient;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.PersistenceStore;

try (var client = new IshClient();
     var store = new PersistenceStore(client, PersistenceCreateRequest.builder()
         .path("./data/traces.db")
         .mode(PersistenceCreateRequestMode.DISKSYNC)
         .build())) {
  var inspection = client.approvalResumeInspect(ApprovalResumeInspectRequest.builder()
      .handle(store.handle())
      .snapshotId("snap_01")
      .verifyEnvironment(true)
      .onDrift("warn")
      .baseDir(".")
      .build());
  if (!inspection.blocked()) {
    try (var session = new ApprovalResumeSession(client, ApprovalResumeSessionBeginRequest.builder()
        .snapshotId("snap_01")
        .approved(false)
        .feedback("Keep the report and explain why it is no longer needed.")
        .build(), store)) {
      var state = session.state(); // state.plan(), state.snapshot(), state.revision()
      // Continue the agent from state; record progress with session.saveProgress(...).
      session.finish();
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

Before resuming, ISH compares a limited set of workspace files with the copies
recorded when the run paused. It skips common generated and hidden directories.

- At most `100` files are checked by default.
- Hidden files and common build, dependency, and cache directories are skipped.
- A changed or deleted tracked file counts as a workspace change.

| `on_drift` setting | Behavior when a file changed |
| --- | --- |
| `"raise"` | Stop and return an error. |
| `"warn"` | Continue and include a warning for the application. |
| `"ignore"` | Continue without reporting the change. |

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
ISH cannot tell whether an unrelated external service completed an action
unless that service provides a way to check its status.

Approval snapshot persistence depends on the configured persistence store
and its lifetime. Use a SQLite database file or a custom storage connector if
the application needs to retain resume state beyond the current process. Resume relies on local application
callbacks and workspace state; do not assume that a snapshot can be moved to
another machine or that it captures arbitrary external side effects.

For durable workflow snapshots, see [workflow replay](../workflows/durable-replay).
