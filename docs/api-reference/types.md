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
from ish import Agent, ApprovalRequiredError, BudgetExceededError


async def run_checked(agent: Agent, prompt: str) -> None:
    try:
        result = await agent.run_async(prompt)
        print(result.content, result.total_tokens)
    except ApprovalRequiredError as signal:
        print(f"Approval required: {signal.action['name']} ({signal.snapshot_id})")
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
    const result: AgentResult = await agent.runAsync(prompt, options);
    console.log(result.content, result.total_tokens);
  } catch (err) {
    if (err instanceof ApprovalRequiredError) {
      console.log(`Approval required: ${err.action?.name} (${err.snapshotId})`);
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
result, err := client.Run(ctx, ish.AgentRequest{Request: ish.AgentRunRequest{UserPrompt: new(prompt)}})
if err != nil {
	var approval *ish.ApprovalRequiredError
	var ishErr *ish.Error
	switch {
	case errors.Is(err, ish.ErrApprovalRequired) && errors.As(err, &approval):
		fmt.Printf("Approval required: %s (%s)\n", approval.Reason, approval.SnapshotID)
		return
	case errors.As(err, &ishErr):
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
catch (ApprovalRequiredException ex)
{
    Console.WriteLine($"Approval required: {ex.Reason} ({ex.SnapshotId})");
}
catch (IshException ex)
{
    Console.Error.WriteLine($"ISH error [{ex.Code}]: {ex.Message}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ApprovalRequiredException;
import io.github.ishharness.IshException;

try {
  var result = client.run(request);
  System.out.println(result.path("content").asText());
} catch (ApprovalRequiredException ex) {
  System.out.println("Approval required: " + ex.reason() + " (" + ex.snapshotId() + ")");
} catch (IshException ex) {
  System.err.println("ISH error [" + ex.code() + "]: " + ex.getMessage());
}
```

  </TabItem>
</Tabs>

## Results, approvals, runtime errors

Every Rust failure reaches the host as one base error type that carries a
stable `code`, `details`, and Rust's message. Each code in Rust's error
catalogue (`crates/ish-core/schemas/error-codes.json`) also has a typed error,
so you can catch an approval interrupt or a budget stop directly:

| SDK | Base error | Typed error for `approval_required` |
| --- | --- | --- |
| Python | `IshError` | `ApprovalRequiredError` (`reason`, `action`, `snapshot_id`, `history`, `source_data`) |
| TypeScript | `IshError` | `ApprovalRequiredError` (`reason`, `action`, `snapshotId`, `history`, `sourceData`) |
| Go | `*ish.Error` (`Code`, `Message`, `Details`) | `*ish.ApprovalRequiredError` through `errors.As` (`ish.ErrApprovalRequired` through `errors.Is`) |
| C# | `IshException` (`Code`, `ResponseJson`) | `ApprovalRequiredException` (`Reason`, `Action`, `SnapshotId`) |
| Java | `IshException` (`code()`, `details()`, `responseJson()`) | `ApprovalRequiredException` (`reason()`, `action()`, `snapshotId()`) |

A callback you supply can throw a typed error itself (for example
`ApprovalRequiredError(message, details)`), and Rust applies its code and
details. When a callback you supplied fails a call, the error's cause is the
exception your callback raised.

Durable workflow step approval is returned as a `pending_approval` result with
a snapshot ID unless you ask Rust to raise it (`raise_on_pending_approval`),
which ends the run with `ApprovalRequiredError` carrying `step_name` and
`state`. Inspect the result before resuming.

## Core shared fields

| Type | Key fields shared across SDKs |
| --- | --- |
| `AgentResult` | `trace_id`, `content`, `history`, `tool_calls_count`, `duration_ms`, `total_tokens`, `prompt_tokens`, `completion_tokens`, `total_cost_usd`, `model_usages` |
| `StreamEvent` | `event_type` (`token`, `tool_call`, `observation`, `done`), `data`, optional `trace_id`, `sequence` |
| `ChatMessage` | `role` (`user`, `assistant`, `system`, `tool`), `content`, `tool_calls`, `tool_call_id`, `name` |
| `ToolCall` | `id`, `name`, `arguments` |
| `ModelResponse` | `content`, `tool_calls`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `provider`, `model` |

## Error signal catalog

| Condition | Python / TypeScript | Rust | Go | C# / Java |
| --- | --- | --- | --- | --- |
| Human approval interrupt | `ApprovalRequiredError` | `Err(...)` | `*ish.ApprovalRequiredError` (code `approval_required`) | `ApprovalRequiredException` |
| Workflow step approval | `pending_approval` result with `snapshot_id`, or `ApprovalRequiredError` with `raise_on_pending_approval` | `WorkflowStepOutcome::PendingApproval` | `pending_approval` result, or `*ish.ApprovalRequiredError` with `RaiseOnPendingApproval(true)` | `pending_approval` result, or `ApprovalRequiredException` with `raiseOnPendingApproval` |
| Budget stop | `BudgetExceededError` | `Err(...)` | `*ish.BudgetExceededError` | `BudgetExceededException` |
| Policy denial | `DataPlanePolicyViolationError` | `Err(...)` | `*ish.DataPlanePolicyViolationError` | `DataPlanePolicyViolationException` |
| Other native ABI failure | `IshError` or its typed subclass | `Err(...)` | `*ish.Error` | `IshException` or its typed subclass |
