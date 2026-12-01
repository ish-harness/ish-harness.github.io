---
title: Approval Snapshots
sidebar_position: 3
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Approval snapshots

When a tool needs human approval, the agent pauses and saves enough state to resume after a decision. The application can approve or reject the request, then continue the agent from the saved checkpoint. The Python SDK exposes `ApprovalRequired` and `agent.resume(...)`; TypeScript, Go, C#, Java, and Rust expose the same resume capability through their persistence APIs.

The examples below start from an already-created pending snapshot named
`snap_01`; they show the decision and continuation step, not the initial agent
setup. Resume against the same persistence store and provide compatible
callbacks and workspace state.


<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import ApprovalRequired


async def main() -> None:
    try:
        result = await agent.run("Remove the temporary report.")
    except ApprovalRequired as signal:
        print(f"Review the pending action for snapshot {signal.snapshot_id}")
        result = await agent.resume(
            snapshot_id=signal.snapshot_id,
            approved=False,
            feedback="Keep the report and explain why it is no longer needed.",
        )
    print(result.content)


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { ApprovalResumeSupport, IshClient, PersistenceStore } from "ish-harness";

const client = new IshClient();
const store = new PersistenceStore(client, {
  path: "./data/traces.db",
  mode: "DiskSync",
});
const approval = new ApprovalResumeSupport(client, store.handle);

const resumed = await approval.resume("snap_01", {
  approved: false,
  feedback: "Keep the report and explain why it is no longer needed.",
  continueRun: async ({ history, environmentWarning }) => ({
    history,
    warning: environmentWarning,
  }),
});
console.log(resumed);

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
store, err := ish.NewPersistenceStore(client, "./data/traces.db", "DiskSync", nil, "")
if err != nil {
	panic(err)
}
defer store.Close()

approval, err := ish.NewApprovalResumeSupport(client, store.Handle)
if err != nil {
	panic(err)
}

resumed, err := approval.Resume(
	ctx,
	"snap_01",
	func(ctx context.Context, rc ish.ApprovalResumeContext) (any, error) {
		return rc.Plan, nil
	},
	nil,   // executeAction callback if approved
	nil,   // expectedRevision (use inspected revision)
	false, // approved
	"Keep the report and explain why it is no longer needed.",
	true,  // verifyEnvironment
	"warn",
	".",
)
fmt.Println(resumed, err)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var store = new PersistenceStore(client, path: "./data/traces.db", mode: "DiskSync");
var approval = new ApprovalResumeSupport(client, store.Handle);

var resumed = approval.Resume(
    snapshotId: "snap_01",
    continueRun: rc => rc.Plan.ToJsonString(),
    approved: false,
    feedback: "Keep the report and explain why it is no longer needed.");

Console.WriteLine(resumed);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.ApprovalResumeSupport;
import io.github.ishharness.PersistenceStore;

try (var store = new PersistenceStore(client, "./data/traces.db", "DiskSync", null, null)) {
    var approval = new ApprovalResumeSupport(client, store.handle());
    String outcome = approval.resume(
        "snap_01",
        null,
        false,
        "Keep the report and explain why it is no longer needed.",
        null,
        rc -> rc.plan().toString());
    System.out.println(outcome);
}
```

</TabItem>
</Tabs>

## Resume approvals safely

Resuming an approval snapshot never immediately re-executes paused tool calls. `ApprovalResumeSession::inspect` first checks environment integrity against the SHA-256 `file_hashes` captured when the snapshot was created, and `ApprovalResumeSession::begin` acquires a `claim_token`-scoped lease in `approval_resume_claims` bound via Compare-And-Swap (CAS) on `snapshots.revision`.

```mermaid
flowchart LR
    Pause["A tool needs approval"] --> Save["Save the pending run"]
    Save --> Review["Inspect and approve or reject"]
    Review --> Claim["Claim the resume operation"]
    Claim --> Resume["Continue from saved state"]
    Resume --> Save
    Resume --> Done["Complete the run"]
    Resume --> Reconcile["Reconcile uncertain result"]
```

### Workspace Drift Verification (`on_drift`)

Before creating a claim, `inspect` delegates to `ish_context::verify_environment_integrity`:

- **Capture bounds (`capture_environment_fingerprint`)**: Records SHA-256 hashes of up to `100` files in `persist_reapproval` (and initial snapshot capture), skipping dotfiles and `.git`, `.venv`, `venv`, `target`, `build`, `dist`, `__pycache__`, `.pytest_cache`, `.cargo`, and `node_modules`.
- **Integrity check (`verify_environment_integrity`)**: Re-hashes captured paths and flags hash mismatches or `"DELETED"` files.

| `on_drift` Mode | `drift` Non-Empty Behavior | Claim Created by `inspect`? |
| --- | --- | --- |
| `"raise"` | Sets `blocked = true`; host SDK raises `ApprovalEnvironmentDriftError` / `ValueError` | No |
| `"warn"` | Populates drift dictionary and emits warning without blocking | No |
| `"ignore"` | Proceeds cleanly without surfacing drift warning | No |

### How a resume is claimed

| Phase / Transition | Method | Atomic Invariant |
| --- | --- | --- |
| Plan construction | `approvals::plan_agent_resume` | Accepts only `pending_approval`, `pending_async_job`, `pending_event`, or `resumed`; assigns deterministic `intent_id = "approval:{snapshot_id}:{action.id}"`; appends synthetic `tool` output `"Action rejected: {reason}"` on denial; increments `step_index` by `1` from pause statuses |
| Lease acquisition | `claim_approval_resume` | Flushes WAL, opens `BEGIN IMMEDIATE`, verifies `snapshots.revision`, writes `'running'` with UUID `claim_token` (or transitions `'retry_authorized'`). Leases **never auto-expire** on TTL |
| Mid-resume save | `save_progress` (`save_snapshot_claimed`) | Atomically increments `snapshots.revision` and updates `approval_resume_claims.snapshot_revision` only while status is `'running'` and `claim_token` matches |
| Chained pause | `persist_reapproval` (`save_reapproval_and_finish`) | Atomically inserts the next `pending_approval` snapshot at `revision = 1` with fresh `file_hashes` and marks the predecessor claim `'completed'` |
| Crash recovery | `reconcile_approval_resume` | Requires `process_stopped == true` (and `safe_to_retry == true` to move `'running'`/`'uncertain'` -> `'retry_authorized'`) |

## Agent run checkpoints

Whereas `snapshots` capture human-in-the-loop pause/resume boundaries, `runner_checkpoints` persists turn-by-turn agent execution state (`RunnerCheckpointStateV1`, `checkpoint_version = 1`) for crash inspection and reconciliation:

- **Statuses**: `ready`, `model_in_flight`, `tool_in_flight`, `uncertain`, `completed`, `pending_async_job`, `pending_event`.
- **Integrity & size guards**: Serialized `state_json` is capped at `16 MiB` (`16 * 1024 * 1024` bytes) and stamped with SHA-256 `state_sha256`, which is re-verified on every read.
- **Monotonic CAS transitions**: `save_runner_checkpoint` enforces optimistic `revision` CAS alongside monotonically advancing `sequence`. Once a run crashes in `model_in_flight`, `tool_in_flight`, or `uncertain`, **`reconcile_runner_checkpoint` is the only transition back to `ready`**.
- **Atomic session completion**: `complete_runner_checkpoint` atomically transitions the checkpoint to `completed` and appends resulting `session_messages` with strictly increasing `f64` timestamps (`f64::from_bits(prev.to_bits() + 1)` when consecutive messages occur in the same tick).

Approval snapshot persistence depends on the configured persistence provider
and its lifetime. Use a durable SQLite WAL store (`PersistenceStore` /
`SqliteWalLogger` / `SQLiteLogger`) if the application needs to retain resume
state beyond the current process. Resume relies on local application
callbacks and workspace state; do not assume that a snapshot can be moved to
another machine or that it captures arbitrary external side effects.

For durable workflow snapshots, see [workflow replay](../workflows/durable-replay).
