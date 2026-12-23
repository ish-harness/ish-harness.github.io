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
- **Workspace drift detection** and **safe resume** with operator approval or rejection feedback.

:::note[Host-side pause and resume]
Every tab handles the pause in the host. It catches the approval error, reads the pending action, and checks the workspace against a fingerprint taken before the run. It then records the operator's decision with `ApprovalResumeSession`, which claims the snapshot revision so two workers cannot resume the same `snapshot_id`, and re-runs with that exact action in `approved_actions` or with the operator's feedback.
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

from ish import (
    AgentHandlers,
    ResumeFinishStatus,
    AgentRunRequest,
    ToolInvocation,
    ApprovalRequiredError,
    ApprovalResumeSession,
    ApprovalResumeSessionBeginRequest,
    ApprovalResumeSessionFinishRequest,
    ClientOptions,
    EnvFingerprintRequest,
    EnvVerifyRequest,
    HostTool,
    IshClient,
    ModelConfig,
    ProviderKind,
    PersistenceCreateRequest,
    PersistenceStore,
    Sandbox,
    SandboxCreateRequest,
    SandboxDeleteRequest,
    SandboxLsRequest,
    ToolDescriptor,
    ToolHandler,
)

PROMPT = "Check the workspace for stale_report.csv and delete it if present."

os.makedirs("./data", exist_ok=True)
os.makedirs("./workspace", exist_ok=True)
Path("./workspace/stale_report.csv").write_text("id,status\n1,archived\n")

client = IshClient.open(ClientOptions())
store = PersistenceStore.create(client, PersistenceCreateRequest(path="./data/traces.db"))
sandbox = Sandbox.create(client, SandboxCreateRequest(root_dir="./workspace"))


def list_workspace(name, arguments, cancellation):
    return sandbox.list(SandboxLsRequest(path=".")).output


def delete_workspace_file(name, arguments, cancellation):
    sandbox.delete(SandboxDeleteRequest(path=arguments["relative_path"]))
    return {"deleted": True, "path": arguments["relative_path"], "reason": arguments["reason"]}


list_tool = HostTool(
    descriptor=ToolDescriptor(
        name="list_workspace",
        description="List files currently inside the workspace.",
        parameters={"type": "object", "properties": {}},
        read_only=True,
    ),
    handler=ToolHandler.blocking(list_workspace),
)
# requires_approval pauses the run before this tool runs.
delete_tool = HostTool(
    descriptor=ToolDescriptor(
        name="delete_workspace_file",
        description="Delete a file inside the workspace after human approval.",
        parameters={
            "type": "object",
            "properties": {"relative_path": {"type": "string"}, "reason": {"type": "string"}},
            "required": ["relative_path", "reason"],
        },
        requires_approval=True,
    ),
    handler=ToolHandler.blocking(delete_workspace_file),
)


def build_request(prompt, approved_actions=None):
    return AgentRunRequest(
        agent_name="ops-cleanup-agent",
        model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
        persistence_handle=store.handle_id(),
        instructions="Inspect files in the workspace first. Only delete files when confirmed stale.",
        user_prompt=prompt,
        max_turns=6,
        approved_actions=approved_actions,
    )


try:
    fingerprint = client.env_fingerprint(EnvFingerprintRequest(base_dir="./workspace"))
    try:
        result = client.agent_run(build_request(PROMPT), AgentHandlers(tools=[delete_tool, list_tool]))
    except ApprovalRequiredError as pause:
        # A run that reaches a requires_approval tool stops with ApprovalRequiredError.
        details = pause.typed_details()
        assert details is not None and details.action is not None
        action = details.action
        print(f"[PAUSED] Snapshot ID: {details.snapshot_id}")
        print(f"[PAUSED] Pending action: {action.name} {action.arguments}")

        # Check the workspace for drift while the run was paused.
        drift = client.env_verify(
            EnvVerifyRequest(base_dir="./workspace", file_hashes=fingerprint.file_hashes)
        ).drift
        if drift:
            print("Workspace drift warning:", drift)

        # The operator's decision. Recording it claims the snapshot revision, so two workers
        # cannot resume the same snapshot.
        approved = False
        feedback = "Do not delete stale_report.csv. Summarize its contents instead."
        with ApprovalResumeSession.create(
            client,
            ApprovalResumeSessionBeginRequest(
                persistence_handle=store.handle_id(),
                snapshot_id=details.snapshot_id,
                approved=approved,
                feedback=None if approved else feedback,
            ),
        ) as session:
            if approved:
                # Approving re-runs with the exact action pre-approved.
                result = client.agent_run(
                    build_request(PROMPT, [action]), AgentHandlers(tools=[delete_tool, list_tool])
                )
            else:
                # Rejecting re-runs with the operator's feedback and only the read-only tool.
                result = client.agent_run(
                    build_request(f"{PROMPT}\n\nOperator feedback: {feedback}"),
                    AgentHandlers(tools=[list_tool]),
                )
            session.finish(ApprovalResumeSessionFinishRequest(status=ResumeFinishStatus(ResumeFinishStatus.COMPLETED)))

    print("\n[FINAL RESPONSE]")
    print(result.content)
    print(f"Trace ID: {result.trace_id} | Tool calls: {result.tool_calls_count}")
finally:
    sandbox.close()
    store.close()
    client.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import {
  ApprovalRequiredError,
  ApprovalResumeSession,
  IshClient,
  PersistenceStore,
  Sandbox,
  ToolHandler,
  type AgentHandlers,
  type AgentRunRequest,
  type HostTool,
} from "ish-harness";

const PROMPT = "Check the workspace for stale_report.csv and delete it if present.";

async function main(): Promise<void> {
  fs.mkdirSync("./data", { recursive: true });
  fs.mkdirSync("./workspace", { recursive: true });
  fs.writeFileSync("./workspace/stale_report.csv", "id,status\n1,archived\n");

  const client = IshClient.open({});
  const store = await PersistenceStore.createAsync(client, { path: "./data/traces.db" });
  const sandbox = await Sandbox.createAsync(client, { root_dir: "./workspace" });

  const listTool: HostTool = {
    descriptor: {
      name: "list_workspace",
      description: "List files currently inside the workspace.",
      parameters: { type: "object", properties: {} },
      read_only: true,
    },
    handler: ToolHandler.asynchronous(async () => (await sandbox.listAsync({ path: "." })).output),
  };
  // requires_approval pauses the run before this tool runs.
  const deleteTool: HostTool = {
    descriptor: {
      name: "delete_workspace_file",
      description: "Delete a file inside the workspace after human approval.",
      parameters: {
        type: "object",
        properties: { relative_path: { type: "string" }, reason: { type: "string" } },
        required: ["relative_path", "reason"],
      },
      requires_approval: true,
    },
    handler: ToolHandler.asynchronous(async (_name, args) => {
      const { relative_path, reason } = args as { relative_path: string; reason: string };
      await sandbox.deleteAsync({ path: relative_path });
      return { deleted: true, path: relative_path, reason };
    }),
  };
  const handlers = (tools: HostTool[]): AgentHandlers => ({ tools });
  const buildRequest = (prompt: string, approvedActions?: AgentRunRequest["approved_actions"]): AgentRunRequest => ({
    agent_name: "ops-cleanup-agent",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    persistence_handle: store.handleId(),
    instructions: "Inspect files in the workspace first. Only delete files when confirmed stale.",
    user_prompt: prompt,
    max_turns: 6,
    approved_actions: approvedActions,
  });

  try {
    const fingerprint = await client.envFingerprintAsync({ base_dir: "./workspace" });
    let result;
    try {
      result = await client.agentRunAsync(buildRequest(PROMPT), handlers([deleteTool, listTool]));
    } catch (error) {
      // A run that reaches a requires_approval tool stops with ApprovalRequiredError.
      if (!(error instanceof ApprovalRequiredError)) throw error;
      const details = error.typedDetails()!;
      const action = details.action!;
      console.log(`[PAUSED] Snapshot ID: ${details.snapshot_id}`);
      console.log("[PAUSED] Pending action:", action.name, action.arguments);

      // Check the workspace for drift while the run was paused.
      const { drift } = await client.envVerifyAsync({
        base_dir: "./workspace",
        file_hashes: fingerprint.file_hashes,
      });
      if (drift && typeof drift === "object" && Object.keys(drift).length > 0) {
        console.warn("Workspace drift warning:", drift);
      }

      // The operator's decision. Recording it claims the snapshot revision, so two workers
      // cannot resume the same snapshot.
      const approved = false;
      const feedback = "Do not delete stale_report.csv. Summarize its contents instead.";
      const session = await ApprovalResumeSession.createAsync(client, {
        persistence_handle: store.handleId(),
        snapshot_id: details.snapshot_id,
        approved,
        feedback: approved ? undefined : feedback,
      });
      try {
        result = approved
          ? // Approving re-runs with the exact action pre-approved.
            await client.agentRunAsync(
              buildRequest(PROMPT, [action]),
              handlers([deleteTool, listTool]),
            )
          : // Rejecting re-runs with the operator's feedback and only the read-only tool.
            await client.agentRunAsync(
              buildRequest(`${PROMPT}\n\nOperator feedback: ${feedback}`),
              handlers([listTool]),
            );
        await session.finishAsync({ status: "completed" });
      } finally {
        session.close();
      }
    }
    console.log("\n[FINAL RESPONSE]");
    console.log(result.content);
    console.log(`Trace ID: ${result.trace_id} | Tool calls: ${result.tool_calls_count}`);
  } finally {
    sandbox.close();
    store.close();
    client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;

use ish_harness::{
    AgentHandlers, AgentRunRequest, ApprovalRequiredError, ApprovalResumeSession,
    ApprovalResumeSessionBeginRequest, ApprovalResumeSessionFinishRequest, ClientOptions,
    EnvFingerprintRequest, EnvVerifyRequest, HostTool, IshClient, ModelConfig, PersistenceCreateRequest,
    PersistenceStore, ProviderKind, ResumeFinishStatus, Sandbox, SandboxCreateRequest,
    SandboxDeleteRequest, SandboxLsRequest, ToolDescriptor, ToolHandler, ToolInvocation,
};
use serde_json::json;

const PROMPT: &str = "Check the workspace for stale_report.csv and delete it if present.";

fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    fs::create_dir_all("./workspace")?;
    fs::write("./workspace/stale_report.csv", "id,status\n1,archived\n")?;

    let client = IshClient::open(ClientOptions::default())?;
    let store = PersistenceStore::create(
        &client,
        PersistenceCreateRequest {
            path: Some("./data/traces.db".into()),
            ..Default::default()
        },
    )?;
    let store_handle = store.handle_id()?.to_string();
    let sandbox = Sandbox::create(
        &client,
        SandboxCreateRequest {
            root_dir: Some("./workspace".into()),
            ..Default::default()
        },
    )?;

    let list_tool = || {
        let sandbox = sandbox.clone();
        HostTool {
            descriptor: Some(ToolDescriptor {
                name: Some("list_workspace".into()),
                description: Some("List files currently inside the workspace.".into()),
                parameters: Some(json!({ "type": "object", "properties": {} })),
                read_only: Some(true),
                ..Default::default()
            }),
            handler: Some(ToolHandler::blocking(move |_name, _arguments, _cancel| {
                let listing = sandbox.list(SandboxLsRequest {
                    path: Some(".".into()),
                    ..Default::default()
                })?;
                Ok(json!(listing.output))
            })),
        }
    };
    // requires_approval pauses the run before this tool runs.
    let delete_tool = || {
        let sandbox = sandbox.clone();
        HostTool {
            descriptor: Some(ToolDescriptor {
                name: Some("delete_workspace_file".into()),
                description: Some("Delete a file inside the workspace after human approval.".into()),
                parameters: Some(json!({
                    "type": "object",
                    "properties": { "relative_path": { "type": "string" }, "reason": { "type": "string" } },
                    "required": ["relative_path", "reason"]
                })),
                requires_approval: Some(true),
                ..Default::default()
            }),
            handler: Some(ToolHandler::blocking(move |_name, arguments, _cancel| {
                sandbox.delete(SandboxDeleteRequest {
                    path: arguments["relative_path"].as_str().map(String::from),
                    ..Default::default()
                })?;
                Ok(json!({ "deleted": true, "path": arguments["relative_path"], "reason": arguments["reason"] }))
            })),
        }
    };
    let handlers = |tools: Vec<HostTool>| AgentHandlers {
        tools,
        ..Default::default()
    };
    let build_request = |prompt: &str, approved_actions: Option<Vec<ToolInvocation>>| AgentRunRequest {
        agent_name: Some("ops-cleanup-agent".into()),
        model: Some(ModelConfig {
            provider: Some(ProviderKind::OPENAI_CHAT),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        persistence_handle: Some(store_handle.clone()),
        instructions: Some("Inspect files in the workspace first. Only delete files when confirmed stale.".into()),
        user_prompt: Some(prompt.into()),
        max_turns: Some(6),
        approved_actions,
        ..Default::default()
    };

    let fingerprint = client.env_fingerprint(EnvFingerprintRequest {
        base_dir: Some("./workspace".into()),
        ..Default::default()
    })?;
    let result = match client.agent_run(build_request(PROMPT, None), handlers(vec![delete_tool(), list_tool()]), None) {
        Ok(result) => result,
        // A run that reaches a requires_approval tool stops with ApprovalRequiredError.
        Err(error) => {
            let pause = ApprovalRequiredError::try_from(error)?;
            let details = pause.typed_details()?.ok_or("approval details missing")?;
            let action = details.action.clone().ok_or("pending action missing")?;
            println!("[PAUSED] Snapshot ID: {}", details.snapshot_id.as_deref().unwrap_or_default());
            println!("[PAUSED] Pending action: {:?} {:?}", action.name, action.arguments);

            // Check the workspace for drift while the run was paused.
            let drift = client
                .env_verify(EnvVerifyRequest {
                    base_dir: Some("./workspace".into()),
                    file_hashes: Some(json!(fingerprint.file_hashes)),
                })?
                .drift;
            if let Some(drift) = drift.filter(|d| d.as_object().is_some_and(|m| !m.is_empty())) {
                println!("Workspace drift warning: {drift}");
            }

            // The operator's decision. Recording it claims the snapshot revision, so two workers
            // cannot resume the same snapshot.
            let approved = false;
            let feedback = "Do not delete stale_report.csv. Summarize its contents instead.";
            let session = ApprovalResumeSession::create(
                &client,
                ApprovalResumeSessionBeginRequest {
                    persistence_handle: Some(store_handle.clone()),
                    snapshot_id: details.snapshot_id.clone(),
                    approved: Some(approved),
                    feedback: if approved { None } else { Some(feedback.into()) },
                    ..Default::default()
                },
            )?;
            let result = if approved {
                // Approving re-runs with the exact action pre-approved.
                client.agent_run(build_request(PROMPT, Some(vec![action])), handlers(vec![delete_tool(), list_tool()]), None)?
            } else {
                // Rejecting re-runs with the operator's feedback and only the read-only tool.
                let prompt = format!("{PROMPT}\n\nOperator feedback: {feedback}");
                client.agent_run(build_request(&prompt, None), handlers(vec![list_tool()]), None)?
            };
            session.finish(ApprovalResumeSessionFinishRequest {
                status: Some(ResumeFinishStatus::COMPLETED),
                ..Default::default()
            })?;
            session.close()?;
            result
        }
    };

    println!("\n[FINAL RESPONSE]");
    println!("{}", result.content.unwrap_or_default());
    println!(
        "Trace ID: {} | Tool calls: {}",
        result.trace_id.unwrap_or_default(),
        result.tool_calls_count.unwrap_or_default()
    );
    sandbox.close()?;
    store.close()?;
    client.close()?;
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
	"log"
	"os"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

const prompt = "Check the workspace for stale_report.csv and delete it if present."

func main() {
	_ = os.MkdirAll("./data", 0o755)
	_ = os.MkdirAll("./workspace", 0o755)
	_ = os.WriteFile("./workspace/stale_report.csv", []byte("id,status\n1,archived\n"), 0o644)

	client, err := ish.NewIshClient(ish.ClientOptions{})
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()
	store, err := ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{Path: new("./data/traces.db")})
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()
	storeHandle, err := store.HandleID()
	if err != nil {
		log.Fatal(err)
	}
	sandbox, err := ish.Sandbox{}.Create(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
	if err != nil {
		log.Fatal(err)
	}
	defer sandbox.Close()

	listHandler := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
		listing, err := sandbox.List(ish.SandboxLsRequest{Path: new(".")})
		return listing.Output, err
	})
	listTool := ish.HostTool{
		Descriptor: &ish.ToolDescriptor{
			Name:        new("list_workspace"),
			Description: new("List files currently inside the workspace."),
			Parameters:  map[string]any{"type": "object", "properties": map[string]any{}},
			ReadOnly:    new(true),
		},
		Handler: &listHandler,
	}
	// RequiresApproval pauses the run before this tool runs.
	deleteHandler := ish.ToolHandler{}.Blocking(func(name string, arguments any, cancellation *ish.Cancellation) (any, error) {
		args := arguments.(map[string]any)
		path := args["relative_path"].(string)
		if _, err := sandbox.Delete(ish.SandboxDeleteRequest{Path: &path}); err != nil {
			return nil, err
		}
		return map[string]any{"deleted": true, "path": path, "reason": args["reason"]}, nil
	})
	deleteTool := ish.HostTool{
		Descriptor: &ish.ToolDescriptor{
			Name:        new("delete_workspace_file"),
			Description: new("Delete a file inside the workspace after human approval."),
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"relative_path": map[string]any{"type": "string"},
					"reason":        map[string]any{"type": "string"},
				},
				"required": []string{"relative_path", "reason"},
			},
			RequiresApproval: new(true),
		},
		Handler: &deleteHandler,
	}
	buildRequest := func(userPrompt string, approved []ish.ToolInvocation) ish.AgentRunRequest {
		return ish.AgentRunRequest{
			AgentName:         new("ops-cleanup-agent"),
			Model:             &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
			PersistenceHandle: &storeHandle,
			Instructions:      new("Inspect files in the workspace first. Only delete files when confirmed stale."),
			UserPrompt:        &userPrompt,
			MaxTurns:          new(int64(6)),
			ApprovedActions:   approved,
		}
	}

	fingerprint, err := client.EnvFingerprint(ish.EnvFingerprintRequest{BaseDir: new("./workspace")})
	if err != nil {
		log.Fatal(err)
	}
	result, runErr := client.AgentRun(buildRequest(prompt, nil), ish.AgentHandlers{Tools: []ish.HostTool{deleteTool, listTool}}, nil)
	// A run that reaches a RequiresApproval tool stops with ApprovalRequiredError.
	var pause *ish.ApprovalRequiredError
	if errors.As(runErr, &pause) {
		details := pause.TypedDetails()
		action := details.Action
		fmt.Printf("[PAUSED] Snapshot ID: %s\n", *details.SnapshotId)
		fmt.Println("[PAUSED] Pending action:", *action.Name, action.Arguments)

		// Check the workspace for drift while the run was paused.
		verified, err := client.EnvVerify(ish.EnvVerifyRequest{BaseDir: new("./workspace"), FileHashes: fingerprint.FileHashes})
		if err != nil {
			log.Fatal(err)
		}
		if drift, ok := verified.Drift.(map[string]any); ok && len(drift) > 0 {
			fmt.Println("Workspace drift warning:", drift)
		}

		// The operator's decision. Recording it claims the snapshot revision, so two workers
		// cannot resume the same snapshot.
		approved := false
		feedback := "Do not delete stale_report.csv. Summarize its contents instead."
		begin := ish.ApprovalResumeSessionBeginRequest{
			PersistenceHandle: &storeHandle,
			SnapshotId:        details.SnapshotId,
			Approved:          &approved,
		}
		if !approved {
			begin.Feedback = &feedback
		}
		session, err := ish.ApprovalResumeSession{}.Create(client, begin)
		if err != nil {
			log.Fatal(err)
		}
		defer session.Close()
		if approved {
			// Approving re-runs with the exact action pre-approved.
			result, runErr = client.AgentRun(buildRequest(prompt, []ish.ToolInvocation{*action}),
				ish.AgentHandlers{Tools: []ish.HostTool{deleteTool, listTool}}, nil)
		} else {
			// Rejecting re-runs with the operator's feedback and only the read-only tool.
			result, runErr = client.AgentRun(buildRequest(prompt+"\n\nOperator feedback: "+feedback, nil),
				ish.AgentHandlers{Tools: []ish.HostTool{listTool}}, nil)
		}
		if runErr == nil {
			_, runErr = session.Finish(ish.ApprovalResumeSessionFinishRequest{Status: new(ish.ResumeFinishStatusCompleted)})
		}
	}
	if runErr != nil {
		log.Fatal(runErr)
	}

	fmt.Println("\n[FINAL RESPONSE]")
	fmt.Println(*result.Content)
	fmt.Printf("Trace ID: %s | Tool calls: %d\n", *result.TraceId, *result.ToolCallsCount)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

const string Prompt = "Check the workspace for stale_report.csv and delete it if present.";

Directory.CreateDirectory("./data");
Directory.CreateDirectory("./workspace");
File.WriteAllText("./workspace/stale_report.csv", "id,status\n1,archived\n");

using var client = IshClient.Open(new ClientOptions());
using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./data/traces.db" });
using var sandbox = Sandbox.Create(client, new SandboxCreateRequest { RootDir = "./workspace" });

var listTool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "list_workspace",
        Description = "List files currently inside the workspace.",
        Parameters = JsonSerializer.SerializeToElement(new { type = "object", properties = new { } }),
        ReadOnly = true,
    },
    Handler = ToolHandler.Blocking((name, arguments, cancel) =>
        JsonSerializer.SerializeToElement(sandbox.List(new SandboxLsRequest { Path = "." }).Output)),
};
// RequiresApproval pauses the run before this tool runs.
var deleteTool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "delete_workspace_file",
        Description = "Delete a file inside the workspace after human approval.",
        Parameters = JsonSerializer.SerializeToElement(new
        {
            type = "object",
            properties = new
            {
                relative_path = new { type = "string" },
                reason = new { type = "string" },
            },
            required = new[] { "relative_path", "reason" },
        }),
        RequiresApproval = true,
    },
    Handler = ToolHandler.Blocking((name, arguments, cancel) =>
    {
        var path = arguments.GetProperty("relative_path").GetString();
        sandbox.Delete(new SandboxDeleteRequest { Path = path });
        return JsonSerializer.SerializeToElement(new { deleted = true, path, reason = arguments.GetProperty("reason").GetString() });
    }),
};

AgentRunRequest BuildRequest(string prompt, IReadOnlyList<ToolInvocation>? approvedActions = null) => new()
{
    AgentName = "ops-cleanup-agent",
    Model = new ModelConfig { Provider = ProviderKind.OpenaiChat, Name = "gpt-4o-mini" },
    PersistenceHandle = store.HandleId(),
    Instructions = "Inspect files in the workspace first. Only delete files when confirmed stale.",
    UserPrompt = prompt,
    MaxTurns = 6,
    ApprovedActions = approvedActions,
};

var fingerprint = client.EnvFingerprint(new EnvFingerprintRequest { BaseDir = "./workspace" });
AgentRunResponse result;
try
{
    result = client.AgentRun(BuildRequest(Prompt), new AgentHandlers { Tools = [deleteTool, listTool] });
}
catch (ApprovalRequiredException pause)
{
    // A run that reaches a RequiresApproval tool stops with ApprovalRequiredException.
    var details = pause.TypedDetails()!;
    var action = details.Action!;
    Console.WriteLine($"[PAUSED] Snapshot ID: {details.SnapshotId}");
    Console.WriteLine($"[PAUSED] Pending action: {action.Name} {JsonSerializer.Serialize(action.Arguments)}");

    // Check the workspace for drift while the run was paused.
    var drift = client.EnvVerify(new EnvVerifyRequest
    {
        BaseDir = "./workspace",
        FileHashes = JsonSerializer.SerializeToElement(fingerprint.FileHashes),
    }).Drift;
    if (drift is { ValueKind: JsonValueKind.Object } found && found.EnumerateObject().Any())
    {
        Console.WriteLine($"Workspace drift warning: {found}");
    }

    // The operator's decision. Recording it claims the snapshot revision, so two workers
    // cannot resume the same snapshot.
    var approved = false;
    var feedback = "Do not delete stale_report.csv. Summarize its contents instead.";
    using var session = ApprovalResumeSession.Create(client, new ApprovalResumeSessionBeginRequest
    {
        PersistenceHandle = store.HandleId(),
        SnapshotId = details.SnapshotId,
        Approved = approved,
        Feedback = approved ? null : feedback,
    });
    if (approved)
    {
        // Approving re-runs with the exact action pre-approved.
        result = client.AgentRun(BuildRequest(Prompt, [action]), new AgentHandlers { Tools = [deleteTool, listTool] });
    }
    else
    {
        // Rejecting re-runs with the operator's feedback and only the read-only tool.
        result = client.AgentRun(BuildRequest($"{Prompt}\n\nOperator feedback: {feedback}"), new AgentHandlers { Tools = [listTool] });
    }
    session.Finish(new ApprovalResumeSessionFinishRequest { Status = ResumeFinishStatus.Completed });
}

Console.WriteLine("\n[FINAL RESPONSE]");
Console.WriteLine(result.Content);
Console.WriteLine($"Trace ID: {result.TraceId} | Tool calls: {result.ToolCallsCount}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.function.BiFunction;

var mapper = new ObjectMapper();
var prompt = "Check the workspace for stale_report.csv and delete it if present.";

Files.createDirectories(Path.of("./data"));
Files.createDirectories(Path.of("./workspace"));
Files.writeString(Path.of("./workspace/stale_report.csv"), "id,status\n1,archived\n");

try (var client = IshClient.open(new ClientOptions());
     var store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./data/traces.db"));
     var sandbox = Sandbox.create(client, new SandboxCreateRequest().withRootDir("./workspace"))) {
  var listTool = new HostTool()
      .withDescriptor(new ToolDescriptor()
          .withName("list_workspace")
          .withDescription("List files currently inside the workspace.")
          .withParameters(mapper.valueToTree(Map.of("type", "object", "properties", Map.of())))
          .withReadOnly(true))
      .withHandler(ToolHandler.blocking((name, arguments, cancel) ->
          mapper.valueToTree(sandbox.list(new SandboxLsRequest().withPath(".")).getOutput())));
  // requiresApproval pauses the run before this tool runs.
  var deleteTool = new HostTool()
      .withDescriptor(new ToolDescriptor()
          .withName("delete_workspace_file")
          .withDescription("Delete a file inside the workspace after human approval.")
          .withParameters(mapper.valueToTree(Map.of(
              "type", "object",
              "properties", Map.of(
                  "relative_path", Map.of("type", "string"),
                  "reason", Map.of("type", "string")),
              "required", List.of("relative_path", "reason"))))
          .withRequiresApproval(true))
      .withHandler(ToolHandler.blocking((name, arguments, cancel) -> {
        var path = arguments.get("relative_path").asText();
        sandbox.delete(new SandboxDeleteRequest().withPath(path));
        return mapper.valueToTree(Map.of("deleted", true, "path", path, "reason", arguments.get("reason").asText()));
      }));
  BiFunction<String, List<ToolInvocation>, AgentRunRequest> buildRequest = (userPrompt, approvedActions) -> {
    var request = new AgentRunRequest()
        .withAgentName("ops-cleanup-agent")
        .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
        .withPersistenceHandle(store.handleId())
        .withInstructions("Inspect files in the workspace first. Only delete files when confirmed stale.")
        .withUserPrompt(userPrompt)
        .withMaxTurns(6L);
    return approvedActions == null ? request : request.withApprovedActions(approvedActions);
  };

  var fingerprint = client.envFingerprint(new EnvFingerprintRequest().withBaseDir("./workspace"));
  AgentRunResponse result;
  try {
    result = client.agentRun(buildRequest.apply(prompt, null), new AgentHandlers().withTools(List.of(deleteTool, listTool)), null);
  } catch (ApprovalRequiredException pause) {
    // A run that reaches a requiresApproval tool stops with ApprovalRequiredException.
    var details = pause.typedDetails().orElseThrow();
    var action = details.getAction();
    System.out.println("[PAUSED] Snapshot ID: " + details.getSnapshotId());
    System.out.println("[PAUSED] Pending action: " + action.getName() + " " + action.getArguments());

    // Check the workspace for drift while the run was paused.
    var drift = client.envVerify(new EnvVerifyRequest()
        .withBaseDir("./workspace")
        .withFileHashes(mapper.valueToTree(fingerprint.getFileHashes()))).getDrift();
    if (drift != null && !drift.isEmpty()) {
      System.out.println("Workspace drift warning: " + drift);
    }

    // The operator's decision. Recording it claims the snapshot revision, so two workers
    // cannot resume the same snapshot.
    var approved = false;
    var feedback = "Do not delete stale_report.csv. Summarize its contents instead.";
    var begin = new ApprovalResumeSessionBeginRequest()
        .withPersistenceHandle(store.handleId())
        .withSnapshotId(details.getSnapshotId())
        .withApproved(approved);
    try (var session = ApprovalResumeSession.create(client, approved ? begin : begin.withFeedback(feedback))) {
      if (approved) {
        // Approving re-runs with the exact action pre-approved.
        result = client.agentRun(buildRequest.apply(prompt, List.of(action)),
            new AgentHandlers().withTools(List.of(deleteTool, listTool)), null);
      } else {
        // Rejecting re-runs with the operator's feedback and only the read-only tool.
        result = client.agentRun(buildRequest.apply(prompt + "\n\nOperator feedback: " + feedback, null),
            new AgentHandlers().withTools(List.of(listTool)), null);
      }
      session.finish(new ApprovalResumeSessionFinishRequest().withStatus(ResumeFinishStatus.COMPLETED));
    }
  }

  System.out.println("\n[FINAL RESPONSE]");
  System.out.println(result.getContent());
  System.out.println("Trace ID: " + result.getTraceId() + " | Tool calls: " + result.getToolCallsCount());
}
```

</TabItem>
</Tabs>

---

## Operational Notes

- **Concurrency safety:** `ApprovalResumeSession` claims a snapshot revision when it begins (`expected_revision` pins the revision you inspected), so two workers cannot resume the same `snapshot_id` simultaneously.
- **Drift policies (`on_drift` on `ApprovalResumeSession.inspect`, with `verify_environment`):** Use `"raise"` for strict CI/production environments, `"warn"` to surface workspace edits to the operator, or `"ignore"` for ephemeral scratch directories.
- **Exact approvals:** An entry in `approved_actions` approves one call whose tool name and arguments match exactly. A call with different arguments pauses again.
- **Related docs:** [Approval Snapshots](../persistence/state-snapshots) · [SQLite WAL](../persistence/sqlite-wal) · [Permissions](../api-reference/permissions)
- **Next step:** [Step 6: Scoped Memory & Skills →](./skills-and-memory)
