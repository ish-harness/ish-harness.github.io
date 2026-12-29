---
title: Human-in-the-Loop Approval Gate
description: "End-to-end recipe: build an operations agent with SQLite WAL persistence, policy-gated tools, state snapshots, workspace drift checks, and resume handling across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 5: Human-in-the-Loop Approval Gate

> **Step 5 of 10** — For high-risk mutations that should not be auto-approved or outright blocked, pause the run with a SQLite WAL snapshot and require human sign-off. Previous: [Step 4: Guardrails & Policy Enforcement](./guardrails-and-policy).

Production agents often need to inspect files freely while **requiring explicit human sign-off** before deleting data, running migrations, or calling mutating APIs.

This recipe combines:
- **SQLite WAL persistence** (`traces.db`) so paused runs survive process restarts.
- **Approval-gated tools** that pause the run and emit a `snapshot_id`.
- **Safe resume** with operator approval or rejection feedback, and workspace drift checks through `ApprovalSession.inspect`.

:::note[Host-side pause and resume]
Every tab handles the pause in the host. It catches `ApprovalRequiredError` and reads the snapshot id and the pending action from the error's `details`. It then records the operator's decision with an `ApprovalSession` built from the `Persistence` and the `snapshot_id`, which claims the snapshot revision so two workers cannot resume the same `snapshot_id`, and re-runs with that exact action in `approved_actions` or with the operator's feedback.
:::

```mermaid
flowchart LR
    Run["Agent Run"] --> Tool["Gated Tool Call"]
    Tool --> Pause["Pause & Save Snapshot (SQLite WAL)"]
    Pause --> Review["Operator Reviews Pending Action"]
    Review -->|"Approve"| Exec["Execute Action & Resume"]
    Review -->|"Reject + Feedback"| Adapt["Resume with Operator Feedback"]
    Exec --> Done["Final Response + Trace"]
    Adapt --> Done
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import os
from pathlib import Path

from ish import Agent, ApprovalSession, Persistence, Sandbox, Tool, errors

PROMPT = "Check the workspace for stale_report.csv and delete it if present."
INSTRUCTIONS = "Inspect files in the workspace first. Only delete files when confirmed stale."

os.makedirs("./data", exist_ok=True)
os.makedirs("./workspace", exist_ok=True)
Path("./workspace/stale_report.csv").write_text("id,status\n1,archived\n")

persistence = Persistence(path="./data/traces.db")
sandbox = Sandbox(root_dir="./workspace")


def list_workspace(arguments, cancellation):
    return sandbox.list()


def delete_workspace_file(arguments, cancellation):
    sandbox.delete(arguments["relative_path"])
    return {"deleted": True, "path": arguments["relative_path"], "reason": arguments["reason"]}


list_tool = Tool("list_workspace", "List files currently inside the workspace.", "", list_workspace, read_only=True)
# requires_approval pauses the run before this tool runs.
delete_tool = Tool(
    "delete_workspace_file",
    "Delete a file inside the workspace after human approval.",
    "relative_path: string, reason: string",
    delete_workspace_file,
    requires_approval=True,
)

agent = Agent(name="ops-cleanup-agent", model="openai:gpt-4o-mini", instructions=INSTRUCTIONS,
              tools=[delete_tool, list_tool], persistence=persistence, max_turns=6)
read_only_agent = Agent(name="ops-cleanup-agent", model="openai:gpt-4o-mini", instructions=INSTRUCTIONS,
                        tools=[list_tool], persistence=persistence, max_turns=6)

try:
    try:
        result = agent.run(PROMPT)
    except errors.ApprovalRequiredError as pause:
        # A run that reaches a requires_approval tool stops with ApprovalRequiredError.
        details = pause.details
        if details is None or details.snapshot_id is None or details.action is None:
            raise
        snapshot_id, action = details.snapshot_id, details.action
        print(f"[PAUSED] Snapshot ID: {snapshot_id}")
        print(f"[PAUSED] Pending action: {action['name']} {action['arguments']}")

        # The operator's decision. Recording it claims the snapshot revision, so two workers
        # cannot resume the same snapshot.
        approved = False
        feedback = "Do not delete stale_report.csv. Summarize its contents instead."
        if approved:
            session = ApprovalSession(persistence, snapshot_id, True)
        else:
            session = ApprovalSession(persistence, snapshot_id, False, feedback=feedback)
        print("[REVIEW]", session.inspect())

        if approved:
            # Approving re-runs with the exact action pre-approved.
            result = agent.run(PROMPT, approved_actions=[action])
        else:
            # Rejecting re-runs with the operator's feedback and only the read-only tool.
            result = read_only_agent.run(f"{PROMPT}\n\nOperator feedback: {feedback}")
        session.finish(status="completed")
        session.close()

    print("\n[FINAL RESPONSE]")
    print(result.content)
    print(f"Trace ID: {result.trace_id} | Tool calls: {result.tool_calls_count}")
finally:
    sandbox.close()
    persistence.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import { Agent, ApprovalSession, Persistence, Sandbox, Tool, errors } from "ish-harness";
import type { AgentRunResponse } from "ish-harness";

const PROMPT = "Check the workspace for stale_report.csv and delete it if present.";
const INSTRUCTIONS = "Inspect files in the workspace first. Only delete files when confirmed stale.";

fs.mkdirSync("./data", { recursive: true });
fs.mkdirSync("./workspace", { recursive: true });
fs.writeFileSync("./workspace/stale_report.csv", "id,status\n1,archived\n");

const persistence = new Persistence({ path: "./data/traces.db" });
const sandbox = new Sandbox({ root_dir: "./workspace" });

const listTool = new Tool("list_workspace", "List files currently inside the workspace.", "", () => sandbox.list(), {
  read_only: true,
});
// requires_approval pauses the run before this tool runs.
const deleteTool = new Tool(
  "delete_workspace_file",
  "Delete a file inside the workspace after human approval.",
  "relative_path: string, reason: string",
  (args: Record<string, unknown>) => {
    sandbox.delete(String(args.relative_path));
    return { deleted: true, path: args.relative_path, reason: args.reason };
  },
  { requires_approval: true },
);

const agent = new Agent({
  name: "ops-cleanup-agent", model: "openai:gpt-4o-mini", instructions: INSTRUCTIONS,
  tools: [deleteTool, listTool], persistence, max_turns: 6,
});
const readOnlyAgent = new Agent({
  name: "ops-cleanup-agent", model: "openai:gpt-4o-mini", instructions: INSTRUCTIONS,
  tools: [listTool], persistence, max_turns: 6,
});

try {
  let result: AgentRunResponse;
  try {
    result = agent.run(PROMPT);
  } catch (error) {
    // A run that reaches a requires_approval tool stops with ApprovalRequiredError.
    if (!(error instanceof errors.ApprovalRequiredError)) throw error;
    const snapshotId = error.details?.snapshot_id;
    const action = error.details?.action;
    if (snapshotId === undefined || action === undefined) throw error;
    console.log(`[PAUSED] Snapshot ID: ${snapshotId}`);
    console.log("[PAUSED] Pending action:", action.name, action.arguments);

    // The operator's decision. Recording it claims the snapshot revision, so two workers
    // cannot resume the same snapshot.
    const approved = false;
    const feedback = "Do not delete stale_report.csv. Summarize its contents instead.";
    const session = approved
      ? new ApprovalSession(persistence, snapshotId, true)
      : new ApprovalSession(persistence, snapshotId, false, { feedback });
    console.log("[REVIEW]", session.inspect());

    result = approved
      ? // Approving re-runs with the exact action pre-approved.
        agent.run(PROMPT, { approved_actions: [action] })
      : // Rejecting re-runs with the operator's feedback and only the read-only tool.
        readOnlyAgent.run(`${PROMPT}\n\nOperator feedback: ${feedback}`);
    session.finish({ status: "completed" });
    session.close();
  }
  console.log("\n[FINAL RESPONSE]");
  console.log(result.content);
  console.log(`Trace ID: ${result.trace_id} | Tool calls: ${result.tool_calls_count}`);
} finally {
  sandbox.close();
  persistence.close();
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;

use ish_harness::errors::Error;
use ish_harness::types::{AgentRunRequest, ApprovalResumeSessionFinishRequest, ResumeFinishStatus};
use ish_harness::{Agent, ApprovalSession, ApprovalSessionOptions, Cancellation, Persistence, PersistenceOptions, Sandbox, SandboxOptions, Tool};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

const PROMPT: &str = "Check the workspace for stale_report.csv and delete it if present.";
const INSTRUCTIONS: &str = "Inspect files in the workspace first. Only delete files when confirmed stale.";

fn workspace() -> Result<Sandbox, Error> {
    Sandbox::new(SandboxOptions::new().root_dir("./workspace"))
}

fn list_workspace(_: Args, _: Cancellation) -> Result<String, Error> {
    workspace()?.list()
}

fn delete_workspace_file(args: Args, _: Cancellation) -> Result<Value, Error> {
    let path = args["relative_path"].as_str().unwrap_or_default();
    workspace()?.delete(path)?;
    Ok(json!({"deleted": true, "path": path, "reason": args["reason"]}))
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    fs::create_dir_all("./workspace")?;
    fs::write("./workspace/stale_report.csv", "id,status\n1,archived\n")?;

    let persistence = Persistence::new(PersistenceOptions::new().path("./data/traces.db"))?;
    let list_tool = Tool::new("list_workspace", "List files currently inside the workspace.", "", list_workspace)
        .read_only(true);
    // requires_approval pauses the run before this tool runs.
    let delete_tool = Tool::new(
        "delete_workspace_file",
        "Delete a file inside the workspace after human approval.",
        "relative_path: string, reason: string",
        delete_workspace_file,
    )
    .requires_approval(true);

    let agent = Agent::new().name("ops-cleanup-agent").model("openai:gpt-4o-mini").instructions(INSTRUCTIONS)
        .tools([&delete_tool, &list_tool]).persistence(&persistence).max_turns(6);
    let read_only_agent = Agent::new().name("ops-cleanup-agent").model("openai:gpt-4o-mini").instructions(INSTRUCTIONS)
        .tools([&list_tool]).persistence(&persistence).max_turns(6);

    let result = match agent.run(PROMPT) {
        Ok(result) => result,
        // A run that reaches a requires_approval tool stops with ApprovalRequired.
        Err(Error::ApprovalRequired(pause)) => {
            let details = pause.details.clone().ok_or("the approval pause carries no details")?;
            let snapshot_id = details.snapshot_id.clone();
            let action = details.action.clone().ok_or("the approval pause names no action")?;
            println!("[PAUSED] Snapshot ID: {snapshot_id}");
            println!("[PAUSED] Pending action: {:?} {:?}", action.name, action.arguments);

            // The operator's decision. Recording it claims the snapshot revision, so two workers
            // cannot resume the same snapshot.
            let approved = false;
            let feedback = "Do not delete stale_report.csv. Summarize its contents instead.";
            let session = if approved {
                ApprovalSession::new(&persistence, &snapshot_id, true, ApprovalSessionOptions::new())?
            } else {
                ApprovalSession::new(&persistence, &snapshot_id, false, ApprovalSessionOptions::new().feedback(feedback))?
            };
            println!("[REVIEW] {:?}", session.inspect()?);

            let result = if approved {
                // Approving re-runs with the exact action pre-approved.
                agent.run_with(PROMPT, AgentRunRequest::new().approved_actions([action]))?
            } else {
                // Rejecting re-runs with the operator's feedback and only the read-only tool.
                read_only_agent.run(format!("{PROMPT}\n\nOperator feedback: {feedback}"))?
            };
            session.finish_with(ApprovalResumeSessionFinishRequest::new().status(ResumeFinishStatus::COMPLETED))?;
            session.close()?;
            result
        }
        Err(other) => return Err(other.into()),
    };

    println!("\n[FINAL RESPONSE]");
    println!("{}", result.content);
    println!("Trace ID: {:?} | Tool calls: {:?}", result.trace_id, result.tool_calls_count);
    persistence.close()?;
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
	"os"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	isherrors "github.com/ish-harness/ish-harness/sdks/go/ish/errors"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

const (
	prompt       = "Check the workspace for stale_report.csv and delete it if present."
	instructions = "Inspect files in the workspace first. Only delete files when confirmed stale."
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	_ = os.MkdirAll("./data", 0o755)
	_ = os.MkdirAll("./workspace", 0o755)
	_ = os.WriteFile("./workspace/stale_report.csv", []byte("id,status\n1,archived\n"), 0o644)

	persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./data/traces.db"}))
	defer persistence.Close()
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new("./workspace")}))
	defer sandbox.Close()

	listTool := ish.Tool{Name: "list_workspace", Description: "List files currently inside the workspace.", Parameters: "",
		ReadOnly: new(true), Function: func(map[string]any, *ish.Cancellation) (any, error) { return sandbox.List() }}
	// RequiresApproval pauses the run before this tool runs.
	deleteTool := ish.Tool{Name: "delete_workspace_file", Description: "Delete a file inside the workspace after human approval.",
		Parameters: "relative_path: string, reason: string", RequiresApproval: true,
		Function: func(args map[string]any, _ *ish.Cancellation) (any, error) {
			path := fmt.Sprint(args["relative_path"])
			if _, err := sandbox.Delete(path); err != nil {
				return nil, err
			}
			return map[string]any{"deleted": true, "path": path, "reason": args["reason"]}, nil
		}}

	agent := ish.Agent{Name: new("ops-cleanup-agent"), Model: "openai:gpt-4o-mini", Instructions: new(instructions),
		Tools: []ish.Tool{deleteTool, listTool}, Persistence: persistence, MaxTurns: new(6)}
	readOnlyAgent := ish.Agent{Name: new("ops-cleanup-agent"), Model: "openai:gpt-4o-mini", Instructions: new(instructions),
		Tools: []ish.Tool{listTool}, Persistence: persistence, MaxTurns: new(6)}

	result, err := agent.Run(prompt)
	// A run that reaches a RequiresApproval tool stops with ApprovalRequiredError.
	if pause, ok := errors.AsType[*isherrors.ApprovalRequiredError](err); ok {
		details := pause.Details
		if details == nil || details.SnapshotID == nil || details.Action == nil {
			panic(err)
		}
		fmt.Println("[PAUSED] Snapshot ID:", *details.SnapshotID)
		fmt.Println("[PAUSED] Pending action:", details.Action.Name, details.Action.Arguments)

		// The operator's decision. Recording it claims the snapshot revision, so two workers
		// cannot resume the same snapshot.
		approved := false
		feedback := "Do not delete stale_report.csv. Summarize its contents instead."
		var session *ish.ApprovalSession
		if approved {
			session = must(ish.NewApprovalSession(persistence, *details.SnapshotID, true, ish.ApprovalSessionOptions{}))
		} else {
			session = must(ish.NewApprovalSession(persistence, *details.SnapshotID, false, ish.ApprovalSessionOptions{Feedback: feedback}))
		}
		fmt.Println("[REVIEW]", must(session.Inspect()))

		if approved {
			// Approving re-runs with the exact action pre-approved.
			result, err = agent.RunWith(prompt, types.AgentRunRequest{ApprovedActions: []types.ToolInvocation{*details.Action}})
		} else {
			// Rejecting re-runs with the operator's feedback and only the read-only tool.
			result, err = readOnlyAgent.Run(prompt + "\n\nOperator feedback: " + feedback)
		}
		if err == nil {
			_, err = session.FinishWith(types.ApprovalResumeSessionFinishRequest{Status: new(types.ResumeFinishStatusCompleted)})
		}
		session.Close()
	}
	if err != nil {
		panic(err)
	}

	fmt.Println("\n[FINAL RESPONSE]")
	fmt.Println(result.Content)
	fmt.Println("Trace ID:", result.TraceID, "| Tool calls:", result.ToolCallsCount)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Errors;
using Ish.Harness.Types;

const string Prompt = "Check the workspace for stale_report.csv and delete it if present.";
const string Instructions = "Inspect files in the workspace first. Only delete files when confirmed stale.";

Directory.CreateDirectory("./data");
Directory.CreateDirectory("./workspace");
File.WriteAllText("./workspace/stale_report.csv", "id,status\n1,archived\n");

var persistence = new Persistence(path: "./data/traces.db");
var sandbox = new Sandbox(rootDir: "./workspace");

var listTool = new Tool("list_workspace", "List files currently inside the workspace.", "", (args, c) => sandbox.List(),
    readOnly: true);
// RequiresApproval pauses the run before this tool runs.
var deleteTool = new Tool("delete_workspace_file", "Delete a file inside the workspace after human approval.",
    "relative_path: string, reason: string", (args, c) =>
    {
        var path = (string)args["relative_path"]!;
        sandbox.Delete(path);
        return new { deleted = true, path, reason = (string?)args["reason"] };
    }, requiresApproval: true);

var agent = new Agent
{
    Name = "ops-cleanup-agent", Model = "openai:gpt-4o-mini", Instructions = Instructions,
    Tools = [deleteTool, listTool], Persistence = persistence, MaxTurns = 6,
};
var readOnlyAgent = new Agent
{
    Name = "ops-cleanup-agent", Model = "openai:gpt-4o-mini", Instructions = Instructions,
    Tools = [listTool], Persistence = persistence, MaxTurns = 6,
};

AgentRunResponse result;
try
{
    result = agent.Run(Prompt);
}
catch (ApprovalRequiredError pause) when (pause.Details is { SnapshotId: not null, Action: not null })
{
    // A run that reaches a RequiresApproval tool stops with ApprovalRequiredError.
    var details = pause.Details!;
    var snapshotId = details.SnapshotId!;
    var action = details.Action!;
    Console.WriteLine($"[PAUSED] Snapshot ID: {snapshotId}");
    Console.WriteLine($"[PAUSED] Pending action: {action.Name} {action.Arguments}");

    // The operator's decision. Recording it claims the snapshot revision, so two workers
    // cannot resume the same snapshot.
    var approved = false;
    var feedback = "Do not delete stale_report.csv. Summarize its contents instead.";
    var session = approved
        ? new ApprovalSession(persistence, snapshotId, approved: true)
        : new ApprovalSession(persistence, snapshotId, approved: false, feedback: feedback);
    Console.WriteLine($"[REVIEW] {session.Inspect()}");

    result = approved
        // Approving re-runs with the exact action pre-approved.
        ? agent.Run(Prompt, approvedActions: [action])
        // Rejecting re-runs with the operator's feedback and only the read-only tool.
        : readOnlyAgent.Run($"{Prompt}\n\nOperator feedback: {feedback}");
    session.Finish(status: ResumeFinishStatus.Completed);
    session.Close();
}

Console.WriteLine("\n[FINAL RESPONSE]");
Console.WriteLine(result.Content);
Console.WriteLine($"Trace ID: {result.TraceId} | Tool calls: {result.ToolCallsCount}");
sandbox.Close();
persistence.Close();
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.errors.ApprovalRequiredError;
import io.github.ishharness.types.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

var prompt = "Check the workspace for stale_report.csv and delete it if present.";
var instructions = "Inspect files in the workspace first. Only delete files when confirmed stale.";

Files.createDirectories(Path.of("./data"));
Files.createDirectories(Path.of("./workspace"));
Files.writeString(Path.of("./workspace/stale_report.csv"), "id,status\n1,archived\n");

var persistence = new Persistence(new PersistenceOptions().withPath("./data/traces.db"));
var sandbox = new Sandbox(new SandboxOptions().withRootDir("./workspace"));

var listTool = new Tool("list_workspace", "List files currently inside the workspace.", "", (args, c) -> sandbox.list())
    .withReadOnly(true);
// requiresApproval pauses the run before this tool runs.
var deleteTool = new Tool("delete_workspace_file", "Delete a file inside the workspace after human approval.",
    "relative_path: string, reason: string", (args, c) -> {
      var path = args.get("relative_path").asText();
      sandbox.delete(path);
      return Map.of("deleted", true, "path", path, "reason", args.get("reason").asText());
    }).withRequiresApproval(true);

var agent = new Agent().withName("ops-cleanup-agent").withModel("openai:gpt-4o-mini").withInstructions(instructions)
    .withTools(List.of(deleteTool, listTool)).withPersistence(persistence).withMaxTurns(6);
var readOnlyAgent = new Agent().withName("ops-cleanup-agent").withModel("openai:gpt-4o-mini").withInstructions(instructions)
    .withTools(List.of(listTool)).withPersistence(persistence).withMaxTurns(6);

AgentRunResponse result;
try {
  result = agent.run(prompt);
} catch (ApprovalRequiredError pause) {
  // A run that reaches a requiresApproval tool stops with ApprovalRequiredError.
  var details = pause.getDetails();
  if (details == null || details.getSnapshotId() == null || details.getAction() == null) {
    throw pause;
  }
  System.out.println("[PAUSED] Snapshot ID: " + details.getSnapshotId());
  System.out.println("[PAUSED] Pending action: " + details.getAction().getName() + " " + details.getAction().getArguments());

  // The operator's decision. Recording it claims the snapshot revision, so two workers
  // cannot resume the same snapshot.
  var approved = false;
  var feedback = "Do not delete stale_report.csv. Summarize its contents instead.";
  var session = approved
      ? new ApprovalSession(persistence, details.getSnapshotId(), true, new ApprovalSessionOptions())
      : new ApprovalSession(persistence, details.getSnapshotId(), false, new ApprovalSessionOptions().withFeedback(feedback));
  System.out.println("[REVIEW] " + session.inspect());

  result = approved
      // Approving re-runs with the exact action pre-approved.
      ? agent.run(prompt, new AgentRunRequest().withApprovedActions(List.of(details.getAction())))
      // Rejecting re-runs with the operator's feedback and only the read-only tool.
      : readOnlyAgent.run(prompt + "\n\nOperator feedback: " + feedback);
  session.finish(new ApprovalResumeSessionFinishRequest().withStatus(ResumeFinishStatus.COMPLETED));
  session.close();
}

System.out.println("\n[FINAL RESPONSE]");
System.out.println(result.getContent());
System.out.println("Trace ID: " + result.getTraceId() + " | Tool calls: " + result.getToolCallsCount());
sandbox.close();
persistence.close();
```

</TabItem>
</Tabs>

---

## Operational Notes

- **Concurrency safety:** `ApprovalSession` claims a snapshot revision when it begins (the `expected_revision` option pins the revision you inspected), so two workers cannot resume the same `snapshot_id` simultaneously.
- **Drift policies (`on_drift` on `ApprovalSession.inspect`, with `verify_environment`):** Use `"raise"` for strict CI/production environments, `"warn"` to surface workspace edits to the operator, or `"ignore"` for ephemeral scratch directories.
- **Exact approvals:** An entry in `approved_actions` approves one call whose tool name and arguments match exactly. A call with different arguments pauses again.
- **Budgets:** The error's `details` carry `spent`, what the paused run used of its budgets; pass it as the `spent` option of the resumed run so that its limits count on from there (see [state snapshots](../persistence/state-snapshots)).
- **Related docs:** [Approval Snapshots](../persistence/state-snapshots) · [SQLite WAL](../persistence/sqlite-wal) · [Permissions](../api-reference/permissions)
- **Next step:** [Step 6: Scoped Memory & Skills →](./skills-and-memory)
