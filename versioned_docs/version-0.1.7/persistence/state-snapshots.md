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
   snapshot. The call fails with `ApprovalRequiredError` (`ApprovalRequiredException`
   in C# and Java), whose typed details carry the `snapshot_id`.
2. **Resume.** The approval-resume operations inspect the snapshot, claim
   it, record the decision, and mark the attempt finished. Your application
   continues the agent from the returned plan and history.

## Pause for approval

Give the agent a persistence store so the snapshot outlives the process. The
tool below needs approval, so the run stops before it executes and the error
names the snapshot to review:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ApprovalRequiredError, HostTool, ModelConfig, ProviderKind
from ish import PersistenceCreateRequest, PersistenceStore, ToolDescriptor, ToolHandler


def remove_report(name, arguments, cancellation):
    return f"Removed {arguments.get('path')}."


tool = HostTool(
    descriptor=ToolDescriptor(
        name="remove_report",
        description="Remove a temporary report after human approval.",
        requires_approval=True,
        parameters={
            "type": "object",
            "properties": {"path": {"type": "string"}},
            "required": ["path"],
            "additionalProperties": False,
        },
    ),
    handler=ToolHandler.blocking(remove_report),
)

store = PersistenceStore.create(client, PersistenceCreateRequest(path="./traces.db"))
try:
    response = client.agent_run(
        AgentRunRequest(
            agent_name="cleaner",
            model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
            persistence_handle=store.handle_id(),
            user_prompt="Remove the temporary report.",
        ),
        AgentHandlers(tools=[tool]),
    )
    print(response.content)
except ApprovalRequiredError as signal:
    details = signal.typed_details()
    print(f"Review the pending action for snapshot {details.snapshot_id if details else None}")
finally:
    store.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ApprovalRequiredError, PersistenceStore, ToolHandler } from "ish-harness";

const tool = {
  descriptor: {
    name: "remove_report",
    description: "Remove a temporary report after human approval.",
    requires_approval: true,
    parameters: {
      type: "object",
      properties: { path: { type: "string" } },
      required: ["path"],
      additionalProperties: false,
    },
  },
  handler: ToolHandler.blocking((_name: string, args: unknown) => `Removed ${(args as { path: string }).path}.`),
};

const store = PersistenceStore.create(
  client,
  { path: "./traces.db" },
);
try {
  const response = client.agentRun(
    {
      agent_name: "cleaner",
      model: { provider: "openai_chat", name: "gpt-4o-mini" },
      persistence_handle: store.handleId(),
      user_prompt: "Remove the temporary report.",
    },
    { tools: [tool] },
  );
  console.log(response.content);
} catch (error) {
  if (!(error instanceof ApprovalRequiredError)) throw error;
  console.log(`Review the pending action for snapshot ${error.typedDetails()!.snapshot_id}`);
} finally {
  store.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ApprovalRequiredError, HostTool, ModelConfig};
use ish_harness::{PersistenceCreateRequest, PersistenceStore, ToolDescriptor, ToolHandler};
use serde_json::{json, Value};

let tool = HostTool {
    descriptor: Some(ToolDescriptor {
        name: Some("remove_report".into()),
        description: Some("Remove a temporary report after human approval.".into()),
        requires_approval: Some(true),
        parameters: Some(json!({
            "type": "object",
            "properties": {"path": {"type": "string"}},
            "required": ["path"],
            "additionalProperties": false
        })),
        ..Default::default()
    }),
    handler: Some(ToolHandler::blocking(|_name, arguments, _cancel| {
        Ok(Value::String(format!("Removed {}.", arguments["path"].as_str().unwrap_or_default())))
    })),
};

let store = PersistenceStore::create(&client, PersistenceCreateRequest {
    path: Some("./traces.db".into()),
    ..Default::default()
})?;
let outcome = client.agent_run(
    AgentRunRequest {
        agent_name: Some("cleaner".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        persistence_handle: Some(store.handle_id()?.to_string()),
        user_prompt: Some("Remove the temporary report.".into()),
        ..Default::default()
    },
    AgentHandlers {
        tools: vec![tool],
        ..Default::default()
    },
    None,
);
match outcome {
    Ok(response) => println!("{}", response.content.unwrap_or_default()),
    Err(error) => {
        // Any error other than an approval pause propagates.
        let signal = ApprovalRequiredError::try_from(error)?;
        let snapshot_id = signal.typed_details()?.and_then(|details| details.snapshot_id);
        println!("Review the pending action for snapshot {}", snapshot_id.unwrap_or_default());
    }
}
store.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{Path: new("./traces.db")})
if err != nil {
	panic(err)
}
defer store.Close()
handle, err := store.HandleID()
if err != nil {
	panic(err)
}

removeReport := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Removed %v.", arguments.(map[string]any)["path"]), nil
})
tool := ish.HostTool{
	Descriptor: &ish.ToolDescriptor{
		Name:             new("remove_report"),
		Description:      new("Remove a temporary report after human approval."),
		RequiresApproval: new(true),
		Parameters: map[string]any{
			"type":                 "object",
			"properties":           map[string]any{"path": map[string]any{"type": "string"}},
			"required":             []any{"path"},
			"additionalProperties": false,
		},
	},
	Handler: &removeReport,
}

response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:         new("cleaner"),
	Model:             &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	PersistenceHandle: &handle,
	UserPrompt:        new("Remove the temporary report."),
}, ish.AgentHandlers{Tools: []ish.HostTool{tool}}, nil)
var signal *ish.ApprovalRequiredError
switch {
case errors.As(err, &signal):
	fmt.Println("Review the pending action for snapshot", *signal.TypedDetails().SnapshotId)
case err != nil:
	panic(err)
default:
	fmt.Println(*response.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var tool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "remove_report",
        Description = "Remove a temporary report after human approval.",
        RequiresApproval = true,
        Parameters = JsonSerializer.Deserialize<JsonElement>(
            """{"type":"object","properties":{"path":{"type":"string"}},"required":["path"],"additionalProperties":false}"""),
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement($"Removed {arguments.GetProperty("path")}.")),
};

using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./traces.db" });
try
{
    var response = client.AgentRun(new AgentRunRequest
    {
        AgentName = "cleaner",
        Model = new ModelConfig { Provider = ProviderKind.OpenaiChat, Name = "gpt-4o-mini" },
        PersistenceHandle = store.HandleId(),
        UserPrompt = "Remove the temporary report.",
    }, new AgentHandlers { Tools = [tool] });
    Console.WriteLine(response.Content);
}
catch (ApprovalRequiredException signal)
{
    Console.WriteLine($"Review the pending action for snapshot {signal.TypedDetails()!.SnapshotId}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ApprovalRequiredException;
import io.github.ishharness.HostTool;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceStore;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.List;

var mapper = new ObjectMapper();
var parameters = mapper.readTree("""
    {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"], "additionalProperties": false}
    """);
var tool = new HostTool()
    .withDescriptor(new ToolDescriptor()
        .withName("remove_report")
        .withDescription("Remove a temporary report after human approval.")
        .withParameters(parameters)
        .withRequiresApproval(true))
    .withHandler(ToolHandler.blocking((name, arguments, cancel) ->
        mapper.valueToTree("Removed " + arguments.get("path").asText() + ".")));

try (var store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./traces.db"))) {
  var response = client.agentRun(new AgentRunRequest()
      .withAgentName("cleaner")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withPersistenceHandle(store.handleId())
      .withUserPrompt("Remove the temporary report."),
      new AgentHandlers().withTools(List.of(tool)), null);
  System.out.println(response.getContent());
} catch (ApprovalRequiredException signal) {
  System.out.println("Review the pending action for snapshot " + signal.typedDetails().orElseThrow().getSnapshotId());
}
```

  </TabItem>
</Tabs>

## Resume from a snapshot

The examples below save a pending snapshot named `snap_01` first so that they
run on their own, then show the decision and continuation step. In an
application the snapshot comes from the paused run above; open the same
persistence store (the same database file) that paused the run. Resume against
that store and provide compatible callbacks and workspace state.

Each SDK exposes the same Rust operations:

- **Inspect** (`approval.resume.inspect`): load the snapshot and check the
  workspace for changes (`on_drift`).
- **Begin** (`approval.resume.session.begin`): claim the snapshot and record
  the decision. Rust holds the revision and claim token.
- **Save progress** and **finish**: record the continued history, then mark
  the attempt `completed` or `uncertain`.

`ApprovalResumeSession.create(client, ApprovalResumeSessionBeginRequest(...))`
(`ish.ApprovalResumeSession{}.Create` in Go) runs the begin step and owns the claim;
the session exposes `inspect`, `state`, `save_progress`, `finish`, and `settle`.
ISH does not re-run the approved tool for you; your application continues the
agent from the returned state.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import ApprovalResumeInspectRequest, ApprovalResumeSession, ApprovalResumeSessionBeginRequest
from ish import ApprovalResumeSessionFinishRequest, ApprovalResumeSessionStateRequest, ResumeFinishStatus
from ish import PersistenceCreateRequest, PersistenceSnapshotSaveRequest, PersistenceStore

store = PersistenceStore.create(client, PersistenceCreateRequest())
store.save_snapshot(PersistenceSnapshotSaveRequest(
    snapshot_id="snap_01",
    payload={
        "snapshot_id": "snap_01",
        "status": "pending_approval",
        "history": [{"role": "user", "content": "Remove the temporary report."}],
        "pending_actions": [{"id": "call_1", "name": "remove_report", "arguments": {"path": "report.txt"}}],
    },
))

inspection = client.approval_resume_inspect(ApprovalResumeInspectRequest(
    handle=store.handle_id(),
    snapshot_id="snap_01",
    verify_environment=True,
    on_drift="warn",
    base_dir=".",
))
if not inspection.blocked:
    session = ApprovalResumeSession.create(client, ApprovalResumeSessionBeginRequest(
        persistence_handle=store.handle_id(),
        snapshot_id="snap_01",
        approved=False,
        feedback="Keep the report and explain why it is no longer needed.",
    ))
    state = session.state(ApprovalResumeSessionStateRequest())
    # Continue the agent from state.plan; record progress with session.save_progress(...).
    print((state.plan or {}).get("history"))
    session.finish(ApprovalResumeSessionFinishRequest(status=ResumeFinishStatus(ResumeFinishStatus.COMPLETED)))
    session.close()
store.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ApprovalResumeSession, PersistenceStore } from "ish-harness";

const store = PersistenceStore.create(
  client,
  {},
);
store.saveSnapshot({
  snapshot_id: "snap_01",
  payload: {
    snapshot_id: "snap_01",
    status: "pending_approval",
    history: [{ role: "user", content: "Remove the temporary report." }],
    pending_actions: [{ id: "call_1", name: "remove_report", arguments: { path: "report.txt" } }],
  },
});

const inspection = client.approvalResumeInspect({
  handle: store.handleId(),
  snapshot_id: "snap_01",
  verify_environment: true,
  on_drift: "warn",
  base_dir: ".",
});
if (!inspection.blocked) {
  const session = ApprovalResumeSession.create(
    client,
    {
      persistence_handle: store.handleId(),
      snapshot_id: "snap_01",
      approved: false,
      feedback: "Keep the report and explain why it is no longer needed.",
    },
  );
  const state = session.state({});
  // Continue the agent from state.plan; record progress with session.saveProgress(...).
  console.log((state.plan as { history?: unknown } | undefined)?.history);
  session.finish({ status: "completed" });
  session.close();
}
store.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{ApprovalResumeInspectRequest, ApprovalResumeSession, ApprovalResumeSessionBeginRequest};
use ish_harness::{ApprovalResumeSessionFinishRequest, ApprovalResumeSessionStateRequest};
use ish_harness::{PersistenceCreateRequest, PersistenceSnapshotSaveRequest, PersistenceStore};
use serde_json::json;

let store = PersistenceStore::create(&client, PersistenceCreateRequest::default())?;
store.save_snapshot(PersistenceSnapshotSaveRequest {
    snapshot_id: Some("snap_01".into()),
    payload: Some(json!({
        "snapshot_id": "snap_01",
        "status": "pending_approval",
        "history": [{"role": "user", "content": "Remove the temporary report."}],
        "pending_actions": [{"id": "call_1", "name": "remove_report", "arguments": {"path": "report.txt"}}]
    })),
    ..Default::default()
})?;

let inspection = client.approval_resume_inspect(ApprovalResumeInspectRequest {
    handle: Some(store.handle_id()?.to_string()),
    snapshot_id: Some("snap_01".into()),
    verify_environment: Some(true),
    on_drift: Some(json!("warn")),
    base_dir: Some(".".into()),
})?;
if !inspection.blocked.unwrap_or(false) {
    let session = ApprovalResumeSession::create(&client, ApprovalResumeSessionBeginRequest {
        persistence_handle: Some(store.handle_id()?.to_string()),
        snapshot_id: Some("snap_01".into()),
        approved: Some(false),
        feedback: Some("Keep the report and explain why it is no longer needed.".into()),
        ..Default::default()
    })?;
    let state = session.state(ApprovalResumeSessionStateRequest::default())?;
    // Continue the agent from state.plan; record progress with session.save_progress(...).
    let plan = state.plan.unwrap_or_default();
    println!("{}", plan["history"]);
    session.finish(ApprovalResumeSessionFinishRequest {
        status: Some("completed".into()),
        ..Default::default()
    })?;
    session.close()?;
}
store.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
store, err := ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{})
if err != nil {
	panic(err)
}
defer store.Close()
handle, err := store.HandleID()
if err != nil {
	panic(err)
}
if err := store.SaveSnapshot(ish.PersistenceSnapshotSaveRequest{
	SnapshotId: new("snap_01"),
	Payload: map[string]any{
		"snapshot_id":     "snap_01",
		"status":          "pending_approval",
		"history":         []any{map[string]any{"role": "user", "content": "Remove the temporary report."}},
		"pending_actions": []any{map[string]any{"id": "call_1", "name": "remove_report", "arguments": map[string]any{"path": "report.txt"}}},
	},
}); err != nil {
	panic(err)
}

inspection, err := client.ApprovalResumeInspect(ish.ApprovalResumeInspectRequest{
	Handle:            &handle,
	SnapshotId:        new("snap_01"),
	VerifyEnvironment: new(true),
	OnDrift:           "warn",
	BaseDir:           new("."),
})
if err != nil {
	panic(err)
}
if inspection.Blocked == nil || !*inspection.Blocked {
	session, err := ish.ApprovalResumeSession{}.Create(client, ish.ApprovalResumeSessionBeginRequest{
		PersistenceHandle: &handle,
		SnapshotId:        new("snap_01"),
		Approved:          new(false),
		Feedback:          new("Keep the report and explain why it is no longer needed."),
	})
	if err != nil {
		panic(err)
	}
	defer session.Close()
	state, err := session.State(ish.ApprovalResumeSessionStateRequest{})
	if err != nil {
		panic(err)
	}
	// Continue the agent from state.Plan; record progress with session.SaveProgress(...).
	fmt.Println(state.Plan.(map[string]any)["history"])
	if _, err := session.Finish(ish.ApprovalResumeSessionFinishRequest{
		Status: new(ish.ResumeFinishStatusCompleted),
	}); err != nil {
		panic(err)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

using var store = PersistenceStore.Create(client, new PersistenceCreateRequest());
store.SaveSnapshot(new PersistenceSnapshotSaveRequest
{
    SnapshotId = "snap_01",
    Payload = JsonDocument.Parse("""
        {
          "snapshot_id": "snap_01",
          "status": "pending_approval",
          "history": [{"role": "user", "content": "Remove the temporary report."}],
          "pending_actions": [{"id": "call_1", "name": "remove_report", "arguments": {"path": "report.txt"}}]
        }
        """).RootElement,
});

var inspection = client.ApprovalResumeInspect(new ApprovalResumeInspectRequest
{
    Handle = store.HandleId(),
    SnapshotId = "snap_01",
    VerifyEnvironment = true,
    OnDrift = JsonSerializer.SerializeToElement("warn"),
    BaseDir = ".",
});
if (inspection.Blocked != true)
{
    using var session = ApprovalResumeSession.Create(client, new ApprovalResumeSessionBeginRequest
    {
        PersistenceHandle = store.HandleId(),
        SnapshotId = "snap_01",
        Approved = false,
        Feedback = "Keep the report and explain why it is no longer needed.",
    });
    var state = session.State(new ApprovalResumeSessionStateRequest());
    // Continue the agent from state.Plan; record progress with session.SaveProgress(...).
    Console.WriteLine(state.Plan?.GetProperty("history"));
    session.Finish(new ApprovalResumeSessionFinishRequest { Status = ResumeFinishStatus.Completed });
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.ApprovalResumeInspectRequest;
import io.github.ishharness.ApprovalResumeSession;
import io.github.ishharness.ApprovalResumeSessionBeginRequest;
import io.github.ishharness.ApprovalResumeSessionFinishRequest;
import io.github.ishharness.ResumeFinishStatus;
import io.github.ishharness.ApprovalResumeSessionStateRequest;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceSnapshotSaveRequest;
import io.github.ishharness.PersistenceStore;

var snapshot = new ObjectMapper().readTree("""
    {
      "snapshot_id": "snap_01",
      "status": "pending_approval",
      "history": [{"role": "user", "content": "Remove the temporary report."}],
      "pending_actions": [{"id": "call_1", "name": "remove_report", "arguments": {"path": "report.txt"}}]
    }
    """);

try (var store = PersistenceStore.create(client, new PersistenceCreateRequest())) {
  store.saveSnapshot(new PersistenceSnapshotSaveRequest().withSnapshotId("snap_01").withPayload(snapshot));

  var inspection = client.approvalResumeInspect(new ApprovalResumeInspectRequest()
      .withHandle(store.handleId())
      .withSnapshotId("snap_01")
      .withVerifyEnvironment(true)
      .withOnDrift(new ObjectMapper().getNodeFactory().textNode("warn"))
      .withBaseDir("."));
  if (!Boolean.TRUE.equals(inspection.getBlocked())) {
    try (var session = ApprovalResumeSession.create(client, new ApprovalResumeSessionBeginRequest()
        .withPersistenceHandle(store.handleId())
        .withSnapshotId("snap_01")
        .withApproved(false)
        .withFeedback("Keep the report and explain why it is no longer needed."))) {
      var state = session.state(new ApprovalResumeSessionStateRequest());
      // Continue the agent from state.getPlan(); record progress with session.saveProgress(...).
      System.out.println(state.getPlan().get("history"));
      session.finish(new ApprovalResumeSessionFinishRequest().withStatus(ResumeFinishStatus.COMPLETED));
    }
  }
}
```

  </TabItem>
</Tabs>

For an agent served over HTTP, the server also exposes `POST /resume/{snapshot_id}`
and `POST /v1/approvals/{snapshot_id}`, which take `{"approved": bool, "feedback": ...}`
and call the `approval_resume` handler the host registered on the HTTP server
(`ServerHandler.APPROVAL_RESUME`).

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
