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
- **Workspace drift detection (`on_drift`)** and **safe resume** with operator approval or rejection feedback.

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
    ApprovalRequired,
    LocalSandbox,
    OpenAICompatibleModel,
    PersistenceStore,
)


async def run_ops_workflow() -> None:
    os.makedirs("./data", exist_ok=True)
    os.makedirs("./workspace", exist_ok=True)
    Path("./workspace/stale_report.csv").write_text("id,status\n1,archived\n")

    store = PersistenceStore("./data/traces.db", mode="DiskSync")
    sandbox = LocalSandbox(root_dir="./workspace")

    agent = Agent(
        name="ops-cleanup-agent",
        model=OpenAICompatibleModel(model="gpt-4o-mini"),
        persistence=store,
        instructions=(
            "Inspect files in the workspace first. Only delete files when "
            "confirmed stale, and explain your actions clearly."
        ),
        max_turns=6,
    )

    @agent.tool
    async def list_workspace() -> list[str]:
        """List files currently inside the workspace."""
        return await sandbox.list_files(".")

    @agent.tool(requires_approval=True)
    async def delete_workspace_file(relative_path: str, reason: str) -> dict:
        """Delete a file inside the workspace after human approval."""
        deleted = await sandbox.delete_file(relative_path)
        return {"deleted": deleted, "path": relative_path, "reason": reason}

    try:
        try:
            result = await agent.run(
                "Check the workspace for stale_report.csv and delete it if present."
            )
        except ApprovalRequired as signal:
            print(f"[PAUSED] Snapshot ID: {signal.snapshot_id}")
            print(f"[PAUSED] Pending action: {signal}")

            # Simulate an operator rejecting deletion and asking for a summary instead.
            approved = False
            result = await agent.resume(
                snapshot_id=signal.snapshot_id,
                approved=approved,
                feedback=(
                    "Do not delete stale_report.csv. Read its contents and "
                    "summarize what is inside instead."
                ),
                on_drift="warn",
            )

        print("\n[FINAL RESPONSE]")
        print(result.content)
        print(f"Trace ID: {result.trace_id} | Turns/Calls: {result.tool_calls_count}")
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
  ApprovalResumeSupport,
  IshClient,
  PersistenceStore,
  Sandbox,
} from "ish-harness";

async function main(): Promise<void> {
  fs.mkdirSync("./data", { recursive: true });
  fs.mkdirSync("./workspace", { recursive: true });
  fs.writeFileSync("./workspace/stale_report.csv", "id,status\n1,archived\n");

  const client = new IshClient();
  const store = new PersistenceStore(client, {
    path: "./data/traces.db",
    mode: "DiskSync",
  });
  const sandbox = new Sandbox(client, "./workspace");
  const agent = new Agent({
    name: "ops-cleanup-agent",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    persistence: store,
    instructions:
      "Inspect files in the workspace first. Ask before deleting files.",
  });

  try {
    const approval = new ApprovalResumeSupport(client, store.handle);
    const inspection = approval.inspect("snap_01", {
      verifyEnvironment: true,
      onDrift: "warn",
      workspaceRoot: "./workspace",
    });

    if (!inspection.blocked) {
      const resumed = await approval.resume("snap_01", {
        approved: false,
        feedback:
          "Do not delete stale_report.csv. Summarize its contents instead.",
        verifyEnvironment: true,
        onDrift: "warn",
        workspaceRoot: "./workspace",
        continueRun: async ({ history, environmentWarning }) => {
          if (environmentWarning) {
            console.warn("Workspace drift warning:", environmentWarning);
          }
          const files = sandbox.listFiles(".");
          return { history, remainingFiles: files };
        },
      });
      console.log("Resumed outcome:", resumed);
    } else {
      console.log("Snapshot blocked:", inspection);
    }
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
        eprintln!("Resume blocked: {:?}", inspection.reason);
        return Ok(());
    }

    if let Some(warning) = &inspection.environment_warning {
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
	"fmt"
	"log"
	"os"

	ish "github.com/ish-harness/ish-harness/sdks/go"
)

func main() {
	_ = os.MkdirAll("./data", 0o755)
	_ = os.MkdirAll("./workspace", 0o755)
	_ = os.WriteFile("./workspace/stale_report.csv", []byte("id,status\n1,archived\n"), 0o644)

	client, err := ish.NewClient()
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	store, err := ish.NewPersistenceStore(client, "./data/traces.db", "DiskSync", nil, "")
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	approval, err := ish.NewApprovalResumeSupport(client, store.Handle)
	if err != nil {
		log.Fatal(err)
	}

	resumed, err := approval.Resume(
		context.Background(),
		"snap_01",
		func(ctx context.Context, rc ish.ApprovalResumeContext) (any, error) {
			if rc.EnvironmentWarning != "" {
				fmt.Println("Drift warning:", rc.EnvironmentWarning)
			}
			return rc.Plan, nil
		},
		func(ctx context.Context, action map[string]any) (any, error) {
			// Executed only when approved == true
			return map[string]any{"executed": action}, nil
		},
		nil,   // expectedRevision (use inspected revision)
		false, // approved
		"Keep stale_report.csv and summarize its contents instead.",
		true,  // verifyEnvironment
		"warn",
		"./workspace",
	)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Printf("Resumed outcome: %+v\n", resumed)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using System.IO;
using Ish.Harness;

Directory.CreateDirectory("./data");
Directory.CreateDirectory("./workspace");
File.WriteAllText("./workspace/stale_report.csv", "id,status\n1,archived\n");

using var client = new IshClient();
using var store = new PersistenceStore(client, path: "./data/traces.db", mode: "DiskSync");
var approval = new ApprovalResumeSupport(client, store.Handle);

var resumed = approval.Resume(
    snapshotId: "snap_01",
    continueRun: rc =>
    {
        if (!string.IsNullOrEmpty(rc.EnvironmentWarning))
        {
            Console.WriteLine($"Workspace drift warning: {rc.EnvironmentWarning}");
        }
        return rc.Plan.ToJsonString();
    },
    approved: false,
    feedback: "Keep stale_report.csv and summarize its contents instead.",
    verifyEnvironment: true,
    onDrift: "warn",
    workspaceRoot: "./workspace");

Console.WriteLine($"Resumed outcome: {resumed}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.ApprovalResumeSupport;
import io.github.ishharness.IshClient;
import io.github.ishharness.PersistenceStore;
import java.nio.file.Files;
import java.nio.file.Path;

public class ApprovalGateRecipe {
  public static void main(String[] args) throws Exception {
    Files.createDirectories(Path.of("./data"));
    Files.createDirectories(Path.of("./workspace"));
    Files.writeString(Path.of("./workspace/stale_report.csv"), "id,status\n1,archived\n");

    try (var client = new IshClient(Path.of(System.getenv("ISH_NATIVE_LIBRARY")));
         var store = new PersistenceStore(client, "./data/traces.db", "DiskSync", null, null)) {
      var approval = new ApprovalResumeSupport(client, store.handle());
      String outcome = approval.resume(
          "snap_01",
          null,
          false,
          "Keep stale_report.csv and summarize its contents instead.",
          null,
          rc -> {
            if (rc.environmentWarning() != null && !rc.environmentWarning().isEmpty()) {
              System.out.println("Drift warning: " + rc.environmentWarning());
            }
            return rc.plan().toString();
          });
      System.out.println("Resumed outcome: " + outcome);
    }
  }
}
```

</TabItem>
</Tabs>

---

## Operational Notes

- **Concurrency safety:** Snapshot claims check revision numbers so two workers cannot resume the same `snapshot_id` simultaneously.
- **Drift policies (`on_drift`):** Use `"raise"` for strict CI/production environments, `"warn"` to surface workspace edits to the continuation handler, or `"ignore"` for ephemeral scratch directories.
- **Related docs:** [Approval Snapshots](../persistence/state-snapshots) · [SQLite WAL](../persistence/sqlite-wal) · [Permissions](../api-reference/permissions)
- **Next step:** [Step 6: Scoped Memory & Skills →](./skills-and-memory)
