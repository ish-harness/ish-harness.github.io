---
id: types
title: Types, Errors Reference
description: "Reference for shared ISH result, message, event, error, and configuration data types."
slug: /api-reference/types
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Types, Error Signals

The core runtime uses one JSON schema for `AgentResult`, `StreamEvent`,
`ChatMessage`, `ToolCall`, `ModelResponse`, approval interruptions, and budget
errors across all six SDKs. Host SDKs wrap these contracts in native structs,
records, interfaces, and exceptions.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, ApprovalRequired, BudgetExceededError


async def run_checked(agent: Agent, prompt: str) -> None:
    try:
        result = await agent.run(prompt)
        print(result.content, result.total_tokens)
    except ApprovalRequired as signal:
        print(f"Approval required: {signal.action.name} ({signal.snapshot_id})")
    except BudgetExceededError as err:
        print(f"Budget exceeded: {err.reason} (tokens={err.total_tokens}, cost=${err.total_cost_usd:.4f})")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import {
  Agent,
  ApprovalRequiredError,
  type AgentOptions,
  type AgentResult,
  type IshError,
} from "ish-harness";

async function runChecked(agent: Agent, prompt: string, options: AgentOptions): Promise<void> {
  try {
    const result: AgentResult = await agent.run(prompt, options);
    console.log(result.content, result.total_tokens);
  } catch (err) {
    if (err instanceof ApprovalRequiredError) {
      console.log(`Approval required: ${err.action.name} (${err.snapshotId})`);
    } else {
      const ishErr = err as IshError;
      console.error(`ISH error [${ishErr.code ?? "unknown"}]: ${ishErr.message}`);
      throw err;
    }
  }
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::data_plane::types::{AgentResult, StreamEvent};
use ish_harness::Agent;

async fn inspect_run(agent: &Agent, prompt: &str) -> Result<(), String> {
    let result: AgentResult = agent.run(prompt).await?;
    println!("content={} tokens={}", result.content, result.total_tokens);
    let _sample = StreamEvent {
        event_type: "done".to_string(),
        data: serde_json::json!({}),
        ..StreamEvent::default()
    };
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
result, err := agent.Run(ctx, ish.AgentRequest{Request: ish.AgentRunRequest{UserPrompt: new(prompt)}})
if err != nil {
	var ishErr *ish.Error
	if errors.As(err, &ishErr) {
		fmt.Printf("ISH error [%s]: %s\n", ishErr.Code, ishErr.Message)
		return
	}
	panic(err)
}
fmt.Println(result.Content, result.TotalTokens)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

try
{
    var result = ish.Run(request);
    Console.WriteLine(result.GetProperty("content").GetString());
}
catch (IshException ex) when (ex.Code == "approval_required")
{
    Console.WriteLine($"Approval required: {ex.Message}");
}
catch (IshException ex)
{
    Console.Error.WriteLine($"ISH error [{ex.Code}]: {ex.Message}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.IshException;

try {
  var result = client.runAgent(request);
  System.out.println(result.path("content").asText());
} catch (IshException ex) {
  System.err.println("ISH error [" + ex.code() + "]: " + ex.getMessage());
}
```

  </TabItem>
</Tabs>

## Results, approvals, runtime errors

Python and TypeScript have dedicated approval interrupt types for agent runs:
`ApprovalRequired` and `ApprovalRequiredError`.

The other host SDKs report every Rust failure through one error type that
carries a code:

- **Go**: `*ish.Error` (`Code`, `Message`).
- **C#**: `IshException` (`Code`, `ResponseJson`). An approval interrupt has
  `Code == "approval_required"`.
- **Java**: `io.github.ishharness.IshException` (`code()`, `details()`,
  `responseJson()`).

Go's `*ish.ApprovalRequiredError` and C#'s `ApprovalRequiredException` belong
to the HTTP server adapters, not to direct agent runs.

Durable workflow step approval is returned as a `pending_approval` result with
a snapshot ID in the host SDKs. Inspect that result before resuming.

## Core shared fields

| Type | Key fields shared across SDKs |
| --- | --- |
| `AgentResult` | `trace_id`, `content`, `history`, `tool_calls_count`, `duration_ms`, `total_tokens`, `prompt_tokens`, `completion_tokens`, `total_cost_usd`, `model_usages` |
| `StreamEvent` | `event_type` (`token`, `tool_call`, `observation`, `done`), `data`, optional `trace_id`, `sequence` |
| `ChatMessage` | `role` (`user`, `assistant`, `system`, `tool`), `content`, `tool_calls`, `tool_call_id`, `name` |
| `ToolCall` | `id`, `name`, `arguments` |
| `ModelResponse` | `content`, `tool_calls`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `provider`, `model` |

## Error signal catalog

| Condition | Python / TypeScript | Rust / Go | C# / Java |
| --- | --- | --- | --- |
| Human approval interrupt | `ApprovalRequired` / `ApprovalRequiredError` | `Err(...)` / `*ish.Error` | `IshException` with code `approval_required` |
| Workflow step approval | `ApprovalRequired` in Python; TypeScript returns a `pending_approval` result with `snapshot_id` | `WorkflowStepOutcome::PendingApproval` / `pending_approval` result | `pending_approval` result with `snapshot_id` |
| Policy denial or native ABI failure | `DataPlanePolicyViolationError` (Python) / `IshError` (TypeScript) | `Err(...)` / `*ish.Error` | `IshException` |
