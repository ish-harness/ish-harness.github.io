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

:::note[Two approval layers]
The Python, TypeScript, Go, C# and Java tabs handle the pause in the host. They catch the approval error, read the pending action, and check the workspace against a fingerprint taken before the run. Then they re-run with that exact action in `approved_actions`, or with the operator's feedback.

The Rust tab shows the operator side instead. `ApprovalResumeSession` inspects a stored snapshot (`snap_01` here), applies an `on_drift` policy, and claims the snapshot revision before it records the decision.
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
import asyncio
import os
from pathlib import Path
from ish import (
    Agent,
    ApprovalRequiredError,
    LocalSandbox,
    PersistenceStore,
    capture_environment_fingerprint,
    tool,
    verify_environment_integrity,
)

PROMPT = "Check the workspace for stale_report.csv and delete it if present."


async def run_ops_workflow() -> None:
    os.makedirs("./data", exist_ok=True)
    os.makedirs("./workspace", exist_ok=True)
    Path("./workspace/stale_report.csv").write_text("id,status\n1,archived\n")

    store = PersistenceStore(path="./data/traces.db")
    sandbox = LocalSandbox(root_dir="./workspace")

    @tool
    async def list_workspace() -> str:
        """List files currently inside the workspace."""
        return await sandbox.ls(".")

    @tool(requires_approval=True)
    async def delete_workspace_file(relative_path: str, reason: str) -> dict:
        """Delete a file inside the workspace after human approval."""
        await sandbox.delete(relative_path)
        return {"deleted": True, "path": relative_path, "reason": reason}

    agent = Agent(
        name="ops-cleanup-agent",
        model="gpt-4o-mini",
        persistence=store,
        tools=[list_workspace, delete_workspace_file],
        instructions=(
            "Inspect files in the workspace first. Only delete files when "
            "confirmed stale, and explain your actions clearly."
        ),
        max_turns=6,
    )

    try:
        fingerprint = capture_environment_fingerprint("./workspace")
        try:
            result = await agent.run_async(PROMPT)
        except ApprovalRequiredError as signal:
            action = signal.action
            print(f"[PAUSED] Snapshot ID: {signal.snapshot_id}")
            print(f"[PAUSED] Pending action: {action['name']} {action['arguments']}")

            # Check the workspace for drift while the run was paused.
            drift = verify_environment_integrity(fingerprint, "./workspace")
            if drift:
                print("Workspace drift warning:", drift)

            # The operator's decision. Approving re-runs with the exact action pre-approved;
            # rejecting re-runs with the operator's feedback instead.
            approved = False
            if approved:
                result = await agent.run_async(
                    PROMPT,
                    approved_actions=[{"name": action["name"], "arguments": action["arguments"]}],
                )
            else:
                result = await agent.run_async(
                    PROMPT
                    + "\n\nOperator feedback: do not delete stale_report.csv. "
                    "Summarize its contents instead."
                )

        print("\n[FINAL RESPONSE]")
        print(result.content)
        print(f"Trace ID: {result.trace_id} | Tool calls: {result.tool_calls_count}")
    finally:
        agent.close()
        store.close()


asyncio.run(run_ops_workflow())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import fs from "node:fs";
import {
  Agent,
  ApprovalRequiredError,
  IshClient,
  PersistenceStore,
  Sandbox,
  captureEnvironmentFingerprint,
  verifyEnvironmentIntegrity,
  type AgentOptions,
  type JsonObject,
} from "ish-harness";

const PROMPT = "Check the workspace for stale_report.csv and delete it if present.";

async function main(): Promise<void> {
  fs.mkdirSync("./data", { recursive: true });
  fs.mkdirSync("./workspace", { recursive: true });
  fs.writeFileSync("./workspace/stale_report.csv", "id,status\n1,archived\n");

  const client = new IshClient();
  const store = new PersistenceStore(client, { path: "./data/traces.db", mode: "DiskSync" });
  const sandbox = new Sandbox(client, { rootDir: "./workspace" });
  const agent = new Agent();

  const options: AgentOptions = {
    name: "ops-cleanup-agent",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    persistence_handle: store.handle,
    instructions:
      "Inspect files in the workspace first. Only delete files when confirmed stale.",
    max_turns: 6,
    tools: [
      {
        name: "list_workspace",
        description: "List files currently inside the workspace.",
        parameters: { type: "object", properties: {} },
        read_only: true,
        execute: async () => sandbox.list({ path: "." }),
      },
      {
        name: "delete_workspace_file",
        description: "Delete a file inside the workspace after human approval.",
        parameters: {
          type: "object",
          properties: { relative_path: { type: "string" }, reason: { type: "string" } },
          required: ["relative_path", "reason"],
        },
        requires_approval: true,
        execute: async (args) => {
          const { relative_path, reason } = args as { relative_path: string; reason: string };
          sandbox.delete({ path: relative_path });
          return { deleted: true, path: relative_path, reason };
        },
      },
    ],
  };

  try {
    const fingerprint = captureEnvironmentFingerprint(client, "./workspace");
    let result;
    try {
      result = await agent.runAsync(PROMPT, options);
    } catch (error) {
      // A run that reaches a requires_approval tool fails with ApprovalRequiredError.
      if (!(error instanceof ApprovalRequiredError)) throw error;
      const action = error.action as { name: string; arguments: JsonObject };
      console.log(`[PAUSED] Snapshot ID: ${error.snapshotId}`);
      console.log("[PAUSED] Pending action:", action.name, action.arguments);

      // Check the workspace for drift while the run was paused.
      const drift = verifyEnvironmentIntegrity(client, fingerprint, "./workspace");
      if (Object.keys(drift).length > 0) {
        console.warn("Workspace drift warning:", drift);
      }

      // The operator's decision. Approving re-runs with the exact action pre-approved;
      // rejecting re-runs with the operator's feedback instead.
      const approved = false;
      result = approved
        ? await agent.runAsync(PROMPT, {
            ...options,
            approved_actions: [{ name: action.name, arguments: action.arguments }],
          })
        : await agent.runAsync(
            `${PROMPT}\n\nOperator feedback: do not delete stale_report.csv. ` +
              "Summarize its contents instead.",
            options,
          );
    }
    console.log("[FINAL RESPONSE]\n", result.content);
    console.log(`Trace ID: ${result.trace_id} | Tool calls: ${result.tool_calls_count}`);
  } finally {
    agent.close();
    sandbox.close();
    store.close();
    client.close();
  }
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::fs;
use ish_harness::engine::approval_resume::ApprovalResumeSession;
use ish_harness::persistence::SqliteWalLogger;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all("./data")?;
    fs::create_dir_all("./workspace")?;
    fs::write("./workspace/stale_report.csv", "id,status\n1,archived\n")?;

    let logger = SqliteWalLogger::new("./data/traces.db")?;
    let snapshot_id = "snap_01";

    // 1. Inspect snapshot & verify workspace files for drift before claiming resume.
    let inspection = ApprovalResumeSession::inspect(
        &logger,
        snapshot_id,
        true,   // verify workspace files
        "warn", // on_drift policy: "raise" | "warn" | "ignore"
        "./workspace",
    )?;

    if inspection.blocked {
        eprintln!("Resume blocked; drifted files: {:?}", inspection.drift.keys());
        return Ok(());
    }

    if let Some(warning) = &inspection.warning {
        eprintln!("Workspace drift warning: {warning}");
    }

    // 2. Claim the snapshot revision atomically and record operator rejection + feedback.
    let mut session = ApprovalResumeSession::begin(
        logger,
        snapshot_id,
        Some(inspection.revision),
        false, // approved = false
        Some("Keep stale_report.csv and summarize its contents instead."),
    )?;

    // 3. Complete the resume lifecycle so no duplicate worker can claim this revision.
    session.finish()?;
    println!("Completed approval resume for {snapshot_id}");
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"context"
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

	client, err := ish.Open("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	store, err := ish.NewPersistenceStore(client, ish.PersistenceCreateRequest{
		Path: new("./data/traces.db"),
		Mode: new(ish.PersistenceCreateRequestModeDiskSync),
	})
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	sandbox, err := ish.NewSandbox(client, ish.SandboxCreateRequest{RootDir: new("./workspace")})
	if err != nil {
		log.Fatal(err)
	}
	defer sandbox.Close()

	tools := []ish.AgentTool{
		{
			Descriptor: ish.AgentRunRequestToolsItem{
				Name:        "list_workspace",
				Description: new("List files currently inside the workspace."),
				Parameters:  map[string]any{"type": "object", "properties": map[string]any{}},
				ReadOnly:    new(true),
			},
			Execute: func(ctx context.Context, args map[string]any) (any, error) {
				return sandbox.List(ish.SandboxLsRequest{Path: new(".")})
			},
		},
		{
			Descriptor: ish.AgentRunRequestToolsItem{
				Name:             "delete_workspace_file",
				Description:      new("Delete a file inside the workspace after human approval."),
				RequiresApproval: new(true),
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"relative_path": map[string]any{"type": "string"},
						"reason":        map[string]any{"type": "string"},
					},
					"required": []string{"relative_path", "reason"},
				},
			},
			Execute: func(ctx context.Context, args map[string]any) (any, error) {
				path, _ := args["relative_path"].(string)
				if _, err := sandbox.Delete(ish.SandboxDeleteRequest{Path: path}); err != nil {
					return nil, err
				}
				return map[string]any{"deleted": true, "path": path, "reason": args["reason"]}, nil
			},
		},
	}
	request := func(userPrompt string, approved []ish.AgentRunRequestApprovedActionsItem) ish.AgentRequest {
		return ish.AgentRequest{
			Request: ish.AgentRunRequest{
				AgentName:         new("ops-cleanup-agent"),
				Model:             &ish.ModelConfig{Provider: new(ish.ModelConfigProviderOpenaiChat), Name: new("gpt-4o-mini")},
				SystemPrompt:      new("Inspect files in the workspace first. Only delete files when confirmed stale."),
				UserPrompt:        new(userPrompt),
				MaxTurns:          new(int64(6)),
				PersistenceHandle: &store.Handle,
				ApprovedActions:   approved,
			},
			Tools: tools,
		}
	}

	ctx := context.Background()
	fingerprint, err := client.EnvFingerprint(ish.EnvFingerprintRequest{BaseDir: new("./workspace")})
	if err != nil {
		log.Fatal(err)
	}

	result, err := client.Run(ctx, request(prompt, nil))
	var pause *ish.ApprovalRequiredError
	if errors.As(err, &pause) {
		// pause.Action is {"name": ..., "arguments": {...}}
		name, _ := pause.Action["name"].(string)
		arguments, _ := pause.Action["arguments"].(map[string]any)
		fmt.Println("[PAUSED] Snapshot ID:", pause.SnapshotID)
		fmt.Println("[PAUSED] Pending action:", name, arguments)

		// Check the workspace for drift while the run was paused.
		hashes := map[string]any{}
		for path, hash := range fingerprint.FileHashes {
			hashes[path] = hash
		}
		verified, verifyErr := client.EnvVerify(ish.EnvVerifyRequest{BaseDir: new("./workspace"), FileHashes: hashes})
		if verifyErr == nil && len(verified.Drift) > 0 {
			fmt.Println("Workspace drift warning:", verified.Drift)
		}

		// The operator's decision. Approving re-runs with the exact action pre-approved;
		// rejecting re-runs with the operator's feedback instead.
		approved := false
		if approved {
			result, err = client.Run(ctx, request(prompt, []ish.AgentRunRequestApprovedActionsItem{
				{Name: name, Arguments: arguments},
			}))
		} else {
			result, err = client.Run(ctx, request(prompt+
				"\n\nOperator feedback: do not delete stale_report.csv. Summarize its contents instead.", nil))
		}
	}
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("[FINAL RESPONSE]\n", result.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using Ish.Harness;

const string Prompt = "Check the workspace for stale_report.csv and delete it if present.";

Directory.CreateDirectory("./data");
Directory.CreateDirectory("./workspace");
File.WriteAllText("./workspace/stale_report.csv", "id,status\n1,archived\n");

using var client = new IshClient();
using var store = new PersistenceStore(client, new PersistenceCreateRequest
{
    Path = "./data/traces.db",
    Mode = PersistenceCreateRequestMode.DiskSync,
});
using var sandbox = new Sandbox(client, new SandboxCreateRequest { RootDir = "./workspace" });

AgentTool[] tools =
[
    new AgentTool
    {
        Name = "list_workspace",
        Description = "List files currently inside the workspace.",
        Parameters = JsonDocument.Parse("""{"type":"object","properties":{}}""").RootElement,
        ReadOnly = true,
        Execute = (_, _) => ValueTask.FromResult<object?>(sandbox.List(new SandboxLsRequest { Path = "." })),
    },
    new AgentTool
    {
        Name = "delete_workspace_file",
        Description = "Delete a file inside the workspace after human approval.",
        Parameters = JsonDocument.Parse("""
            {"type":"object","properties":{"relative_path":{"type":"string"},"reason":{"type":"string"}},
             "required":["relative_path","reason"]}
            """).RootElement,
        RequiresApproval = true,
        Execute = (args, _) =>
        {
            var path = args.GetProperty("relative_path").GetString()!;
            sandbox.Delete(new SandboxDeleteRequest { Path = path });
            return ValueTask.FromResult<object?>(new { deleted = true, path, reason = args.GetProperty("reason").GetString() });
        },
    },
];

AgentRunRequest Request(string userPrompt, JsonElement? approvedActions = null) => new()
{
    AgentName = "ops-cleanup-agent",
    Model = new ModelProviders(client).OpenaiChat(new ModelConfigRequest { Model = "gpt-4o-mini" }),
    SystemPrompt = "Inspect files in the workspace first. Only delete files when confirmed stale.",
    UserPrompt = userPrompt,
    MaxTurns = 6,
    PersistenceHandle = store.Handle,
    Tools = tools,
    ApprovedActions = approvedActions,
};

var fingerprint = client.EnvFingerprint(new EnvFingerprintRequest { BaseDir = "./workspace" });
JsonElement result;
try
{
    result = await client.RunAsync(Request(Prompt));
}
catch (ApprovalRequiredException pause)
{
    // Action: {"name": ..., "arguments": {...}}
    var action = pause.Action!.Value;
    Console.WriteLine($"[PAUSED] Snapshot ID: {pause.SnapshotId}");
    Console.WriteLine($"[PAUSED] Pending action: {action}");

    // Check the workspace for drift while the run was paused.
    var drift = client.EnvVerify(new EnvVerifyRequest
    {
        BaseDir = "./workspace",
        FileHashes = fingerprint.FileHashes.ToDictionary(kv => kv.Key, kv => (object?)kv.Value),
    }).Drift;
    if (drift.Count > 0)
    {
        Console.WriteLine($"Workspace drift warning: {string.Join(", ", drift.Keys)}");
    }

    // The operator's decision. Approving re-runs with the exact action pre-approved;
    // rejecting re-runs with the operator's feedback instead.
    var approved = false;
    result = approved
        ? await client.RunAsync(Request(Prompt, JsonSerializer.SerializeToElement(new[]
            {
                new { name = action.GetProperty("name").GetString(), arguments = action.GetProperty("arguments") },
            })))
        : await client.RunAsync(Request(Prompt +
            "\n\nOperator feedback: do not delete stale_report.csv. Summarize its contents instead."));
}

Console.WriteLine("[FINAL RESPONSE]\n" + result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.EnvFingerprintRequest;
import io.github.ishharness.EnvVerifyRequest;
import io.github.ishharness.IshClient;
import io.github.ishharness.ApprovalRequiredException;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceCreateRequestMode;
import io.github.ishharness.PersistenceStore;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxCreateRequest;
import io.github.ishharness.SandboxDeleteRequest;
import io.github.ishharness.SandboxLsRequest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;

public class ApprovalGateRecipe {
  static final String PROMPT = "Check the workspace for stale_report.csv and delete it if present.";
  static final ObjectMapper JSON = new ObjectMapper();

  static IshClient.AgentRequest request(
      PersistenceStore store, Sandbox sandbox, String prompt, List<JsonNode> approvedActions)
      throws Exception {
    var request = new IshClient.AgentRequest(
            "gpt-4o-mini",
            "Inspect files in the workspace first. Only delete files when confirmed stale.",
            prompt)
        .agentName("ops-cleanup-agent")
        .provider("openai_chat")
        .maxTurns(6)
        .persistenceHandle(store.handle())
        .addTool(IshClient.AgentTool.of("list_workspace", "List files currently inside the workspace.",
            JSON.readTree("{\"type\":\"object\",\"properties\":{}}"),
            (IshClient.ToolHandler) args -> sandbox.list(SandboxLsRequest.builder().path(".").build()))
            .options(new IshClient.AgentToolOptions().readOnly(true)))
        .addTool(IshClient.AgentTool.of("delete_workspace_file", "Delete a file inside the workspace after human approval.",
            JSON.readTree("""
                {"type":"object","properties":{"relative_path":{"type":"string"},"reason":{"type":"string"}},
                 "required":["relative_path","reason"]}"""),
            (IshClient.ToolHandler) args -> {
              String path = args.path("relative_path").asText();
              sandbox.delete(SandboxDeleteRequest.builder().path(path).build());
              return JSON.createObjectNode().put("deleted", true).put("path", path);
            })
            .options(new IshClient.AgentToolOptions().requiresApproval(true)));
    return approvedActions == null ? request : request.approvedActions(approvedActions);
  }

  public static void main(String[] args) throws Exception {
    Files.createDirectories(Path.of("./data"));
    Files.createDirectories(Path.of("./workspace"));
    Files.writeString(Path.of("./workspace/stale_report.csv"), "id,status\n1,archived\n");

    try (var client = IshClient.load();
         var store = new PersistenceStore(client.ops(), PersistenceCreateRequest.builder()
             .path("./data/traces.db").mode(PersistenceCreateRequestMode.DISKSYNC).build());
         var sandbox = new Sandbox(client.ops(),
             SandboxCreateRequest.builder().rootDir("./workspace").build())) {
      var fingerprint = client.ops().envFingerprint(
          EnvFingerprintRequest.builder().baseDir("./workspace").build());
      JsonNode result;
      try (var first = request(store, sandbox, PROMPT, null)) {
        result = client.run(first);
      } catch (ApprovalRequiredException pause) {
        // action(): {"name": ..., "arguments": {...}}
        JsonNode action = pause.action();
        System.out.println("[PAUSED] Snapshot ID: " + pause.snapshotId());
        System.out.println("[PAUSED] Pending action: " + action);

        // Check the workspace for drift while the run was paused.
        var drift = client.ops().envVerify(EnvVerifyRequest.builder()
            .baseDir("./workspace")
            .fileHashes(new HashMap<>(fingerprint.fileHashes()))
            .build()).drift();
        if (!drift.isEmpty()) {
          System.out.println("Workspace drift warning: " + drift.keySet());
        }

        // The operator's decision. Approving re-runs with the exact action pre-approved;
        // rejecting re-runs with the operator's feedback instead.
        boolean approved = false;
        JsonNode approvedAction = JSON.createObjectNode()
            .put("name", action.path("name").asText())
            .set("arguments", action.path("arguments"));
        try (var rerun = approved
            ? request(store, sandbox, PROMPT, List.of(approvedAction))
            : request(store, sandbox, PROMPT
                + "\n\nOperator feedback: do not delete stale_report.csv. Summarize its contents instead.",
                null)) {
          result = client.run(rerun);
        }
      }
      System.out.println("[FINAL RESPONSE]\n" + result.path("content").asText());
    }
  }
}
```

</TabItem>
</Tabs>

---

## Operational Notes

- **Concurrency safety:** Snapshot claims check revision numbers so two workers cannot resume the same `snapshot_id` simultaneously.
- **Drift policies (`on_drift`, Rust `ApprovalResumeSession`):** Use `"raise"` for strict CI/production environments, `"warn"` to surface workspace edits to the operator, or `"ignore"` for ephemeral scratch directories.
- **Exact approvals:** An entry in `approved_actions` approves one call whose tool name and arguments match exactly. A call with different arguments pauses again.
- **Related docs:** [Approval Snapshots](../persistence/state-snapshots) · [SQLite WAL](../persistence/sqlite-wal) · [Permissions](../api-reference/permissions)
- **Next step:** [Step 6: Scoped Memory & Skills →](./skills-and-memory)
