---
id: types
title: Types, Errors Reference
description: "Reference for shared ISH result, message, event, error, and configuration data types."
slug: /api-reference/types
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Types, Error Signals

The core runtime uses one JSON schema for the run result (`AgentRunResponse`),
stream events (`StreamEvent`), `ChatMessage`, `ToolCall`, `ModelResponse`,
approval interruptions, and budget errors across all six SDKs. The SDKs are
generated from that schema: each wraps these contracts in native structs,
records, classes, and exceptions with the same members, and Rust supplies every
error code and message.

The top level of each SDK exports only what programs write: `Agent`, `Tool`,
`AsyncTool`, `Subagent`, `AsyncSubagent`, `Model`, `ModelConfig`,
`ProviderKind`, `AgentRunResponse`, `AgentStream`, `StreamEvent`,
`Cancellation`, and the public classes. Every other request, response, and data
type lives in the `types` namespace, and every error class in the `errors`
namespace:

| Python | TypeScript | Go | C# | Java | Rust |
| --- | --- | --- | --- | --- | --- |
| `from ish import types, errors` | `import { types, errors } from "ish-harness"` | packages `ish/types`, `ish/errors` | namespaces `Ish.Harness.Types`, `Ish.Harness.Errors` | packages `io.github.ishharness.types`, `io.github.ishharness.errors` | modules `ish_harness::types`, `ish_harness::errors` |

You name a type from `types` only for nested data in Java and Rust and for
per-run or per-call options in Go, Java, and Rust (for example
`types.AgentRunRequest`); Python, TypeScript, and C# write nested data as
literals and options as named arguments.

The example runs an agent whose tool requires approval, and catches the
approval interrupt and a budget stop by their typed errors:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool, errors


def update_account(arguments, cancellation):
    return {"account_id": arguments["account_id"], "status": arguments["status"]}


tool = Tool(
    "update_account",
    "Update an account status after approval.",
    "account_id: string, status: string",
    update_account,
    requires_approval=True,
)
agent = Agent(model="openai:gpt-4o-mini", tools=[tool])
try:
    result = agent.run("Suspend account A-104.")
    print(result.content, result.total_tokens)
except errors.ApprovalRequiredError as error:
    print(f"Approval required: {error.details and error.details.reason}")
except errors.BudgetExceededError as error:
    print(f"Budget exceeded: {error.details and error.details.reason}")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool, errors } from "ish-harness";

const tool = new Tool(
  "update_account",
  "Update an account status after approval.",
  "account_id: string, status: string",
  (args: Record<string, unknown>) => ({ account_id: args.account_id, status: args.status }),
  { requires_approval: true },
);
const agent = new Agent({ model: "openai:gpt-4o-mini", tools: [tool] });
try {
  const result = agent.run("Suspend account A-104.");
  console.log(result.content, result.total_tokens);
} catch (error) {
  if (error instanceof errors.ApprovalRequiredError) {
    console.log(`Approval required: ${error.details?.reason}`);
  } else if (error instanceof errors.BudgetExceededError) {
    console.log(`Budget exceeded: ${error.details?.reason}`);
  } else {
    throw error;
  }
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{json, Map, Value};

fn update_account(args: Map<String, Value>, _: Cancellation) -> Result<Value, Error> {
    Ok(json!({ "account_id": args["account_id"], "status": args["status"] }))
}

fn main() -> Result<(), Error> {
    let tool = Tool::new(
        "update_account",
        "Update an account status after approval.",
        "account_id: string, status: string",
        update_account,
    )
    .requires_approval(true);
    let agent = Agent::new().model("openai:gpt-4o-mini").tools([&tool]);
    match agent.run("Suspend account A-104.") {
        Ok(result) => println!("{} {:?}", result.content, result.total_tokens),
        Err(Error::ApprovalRequired(error)) => println!("Approval required: {}", error.details.map(|details| details.reason).unwrap_or_default()),
        Err(Error::BudgetExceeded(error)) => println!("Budget exceeded: {}", error.details.map(|details| details.reason).unwrap_or_default()),
        Err(other) => return Err(other),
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

func updateAccount(args map[string]any, _ *ish.Cancellation) (any, error) {
	return map[string]any{"account_id": args["account_id"], "status": args["status"]}, nil
}

func main() {
	tool := ish.Tool{
		Name:             "update_account",
		Description:      "Update an account status after approval.",
		Parameters:       "account_id: string, status: string",
		Function:              updateAccount,
		RequiresApproval: true,
	}
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Tools: []ish.Tool{tool}}
	result, err := agent.Run("Suspend account A-104.")
	if approval, ok := errors.AsType[*isherrors.ApprovalRequiredError](err); ok && approval.Details != nil {
		fmt.Println("Approval required:", approval.Details.Reason)
	} else if budget, ok := errors.AsType[*isherrors.BudgetExceededError](err); ok && budget.Details != nil {
		fmt.Println("Budget exceeded:", budget.Details.Reason)
	} else if err != nil {
		panic(err)
	} else {
		fmt.Println(result.Content, result.TotalTokens)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;
using Ish.Harness.Errors;

static object UpdateAccount(JsonObject args, Cancellation c) =>
    new { account_id = (string?)args["account_id"], status = (string?)args["status"] };

var tool = new Tool(
    "update_account",
    "Update an account status after approval.",
    "account_id: string, status: string",
    UpdateAccount,
    requiresApproval: true);
var agent = new Agent { Model = "openai:gpt-4o-mini", Tools = [tool] };
try
{
    var result = agent.Run("Suspend account A-104.");
    Console.WriteLine($"{result.Content} {result.TotalTokens}");
}
catch (ApprovalRequiredError error)
{
    Console.WriteLine($"Approval required: {error.Details?.Reason}");
}
catch (BudgetExceededError error)
{
    Console.WriteLine($"Budget exceeded: {error.Details?.Reason}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Tool;
import io.github.ishharness.errors.ApprovalRequiredError;
import io.github.ishharness.errors.BudgetExceededError;
import java.util.List;
import java.util.Map;

var tool = new Tool(
        "update_account",
        "Update an account status after approval.",
        "account_id: string, status: string",
        (args, cancellation) -> Map.of(
            "account_id", args.get("account_id").asText(),
            "status", args.get("status").asText()))
    .withRequiresApproval(true);
var agent = new Agent().withModel("openai:gpt-4o-mini").withTools(List.of(tool));
try {
    var result = agent.run("Suspend account A-104.");
    System.out.println(result.getContent() + " " + result.getTotalTokens());
} catch (ApprovalRequiredError error) {
    System.out.println("Approval required: " + (error.getDetails() == null ? "" : error.getDetails().getReason()));
} catch (BudgetExceededError error) {
    System.out.println("Budget exceeded: " + (error.getDetails() == null ? "" : error.getDetails().getReason()));
}
```

  </TabItem>
</Tabs>

## Results, approvals, runtime errors

Every Rust failure reaches the host as one base error type that carries a
stable `code`, a raw details object, and Rust's message. Each code in Rust's error
catalogue (`crates/ish-core/schemas/error-codes.json`) also has a typed error
class in the `errors` namespace, so you can catch an approval interrupt or a
budget stop directly. A class with documented details members also has `details`, which holds them typed;
for `approval_required` they are `reason`, `action`, `snapshot_id`, `history`,
`source_data`, `inherited_source_data` and `spent` (what the paused run had used
of its budgets). `details` is absent (`None`, `undefined`, `null` or a nil pointer; an `Option` in Rust) when a member
the class requires is missing or of the wrong kind, so test it before you read it. The raw object is `raw_details` in
Python, `rawDetails` in TypeScript, `RawDetails` in C#, `RawDetails()` in Go (it returns the map and an error),
`raw_details()` in Rust (a `Result` of an owned map) and `getRawDetails()` in Java, on every error class and on the base error.
A whole number that arrives as a float, such as `7.0`, for an integer member is the integer `7` in `details`; the raw
object is what Rust sent. For a typed error that your own code made, the raw object is the record as Rust writes it, and
reading it fails with `invalid_argument` when the record holds `NaN`, an infinity or a lone surrogate. In Go,
assigning a typed error's `Details` replaces its record, and that is what is reported. An error that your own code builds with a code outside the
catalogue keeps that code.

| SDK | Base error | Typed error for `approval_required` |
| --- | --- | --- |
| Python | `IshError` subclasses (`code`, `message`, `raw_details`, `cause`) | `errors.ApprovalRequiredError` (`error.details.reason`) |
| TypeScript | `IshError` subclasses of `Error` (`code`, `message`, `rawDetails`, `cause`) | `errors.ApprovalRequiredError` (`error.details.reason`) |
| Rust | `errors::Error`, one variant per class | `Error::ApprovalRequired(error)` (`error.details.reason`) |
| Go | `Error` and one wrapper struct per class | `*errors.ApprovalRequiredError` through `errors.AsType` (`error.Details.Reason`) |
| C# | `IshException` subclasses | `ApprovalRequiredError` in `Ish.Harness.Errors` (`error.Details.Reason`) |
| Java | `IshError` subclasses | `io.github.ishharness.errors.ApprovalRequiredError` (`error.getDetails().getReason()`) |

A function you supply can raise a typed error itself, and Rust applies its code
and details. When a function you supplied fails a call, the error's cause is
the exception your function raised. An error whose details cannot be written keeps
its code and message and arrives without details, except `approval_required`,
which fails the call with `host_callback_failed` (see
[Approval snapshots](../persistence/state-snapshots#pause-from-your-own-function)).

Durable workflow step approval is returned as a `pending_approval` result with
a snapshot ID. A workflow graph run can ask Rust to raise it instead (the
`raise_on_pending_approval` option of `Workflow.run_graph`), which ends the run
with `ApprovalRequiredError` carrying `step_name` and `state`. Inspect the
result before resuming.

## Core shared fields

| Type | Key fields shared across SDKs |
| --- | --- |
| `AgentRunResponse` (top level) | `trace_id`, `content`, `history`, `tool_calls_count`, `duration_ms`, `total_tokens`, `prompt_tokens`, `completion_tokens`, `reasoning_tokens`, `total_cost_usd`, `cost_is_estimate`, `cost_estimate_complete`, `model_usages`, `data`, `stop_reason`, `background_jobs`, `warnings`, `verification` |
| `StreamEvent` (top level) | an event with `event_type` (such as `token`, `reasoning`, `tool_call`, `tool_end`, `observation`, `stream_retry`, `warning` and `done`), `data`, `trace_id`, `sequence`, `event_id`, and `attempt` (on `token` and `reasoning` chunks: the reply attempt they belong to, 1 for the first) |
| `types.ChatMessage` | `role` (`user`, `assistant`, `system`, `tool`), `content` (a list of content parts: `TextPart`, `ImagePart`, `ReasoningPart`), `tool_calls`, `tool_call_id`, `name` |
| `types.ToolCall` | `id`, `name`, `arguments` |
| `types.ModelResponse` | `content`, `tool_calls`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `provider`, `model` |
| `types.ModelUsage` | `provider`, `model`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `reasoning_tokens`, `cached_prompt_tokens`, `cache_write_tokens`, `latency_ms`, `estimated_cost_usd`, `cost_rate_provenance` (eleven typed fields, no `extra` map) |

## Error signal catalog

| Condition | Python / TypeScript | Rust | Go | C# / Java |
| --- | --- | --- | --- | --- |
| Human approval interrupt | `errors.ApprovalRequiredError` | `Error::ApprovalRequired` | `*errors.ApprovalRequiredError` (code `approval_required`) | `ApprovalRequiredError` |
| Workflow step approval | `pending_approval` result with `snapshot_id`, or `errors.ApprovalRequiredError` with `raise_on_pending_approval` | `pending_approval` result, or `Error::ApprovalRequired` with `raise_on_pending_approval` | `pending_approval` result, or `*errors.ApprovalRequiredError` with `RaiseOnPendingApproval` set | `pending_approval` result, or `ApprovalRequiredError` with `raiseOnPendingApproval` / `withRaiseOnPendingApproval` |
| Budget stop | `errors.BudgetExceededError` | `Error::BudgetExceeded` | `*errors.BudgetExceededError` | `BudgetExceededError` |
| No API key for the provider | `errors.AuthRequiredError` (`details.variables` names the environment variables) | `Error::AuthRequired` | `*errors.AuthRequiredError` | `AuthRequiredError` |
| Request too large for the model's window, also after compaction | `errors.ContextOverflowError` | `Error::ContextOverflow` | `*errors.ContextOverflowError` | `ContextOverflowError` |
| Policy denial | `errors.DataPlanePolicyViolationError` | `Error::DataPlanePolicyViolation` | `*errors.DataPlanePolicyViolationError` | `DataPlanePolicyViolationError` |
| Background job that could not be ended | `errors.JobNotEndedError` | `Error::JobNotEnded` | `*errors.JobNotEndedError` | `JobNotEndedError` |
| Host model function's stream chunk refused | `errors.ChunkRefusedError` | `Error::ChunkRefused` | `*errors.ChunkRefusedError` | `ChunkRefusedError` |
| Option or member that is not declared (code `invalid_argument`) | `errors.InvalidArgumentError` | `Error::InvalidArgument` | `*errors.InvalidArgumentError` | `InvalidArgumentError` |
| Value of the wrong type (code `invalid_type`) | `errors.InvalidTypeError` | `Error::InvalidType` | `*errors.InvalidTypeError` | `InvalidTypeError` |
| Closed handle | `errors.HandleClosedError` | `Error::HandleClosed` | `*errors.HandleClosedError` | `HandleClosedError` |
| Loop over a closed stream | `errors.StreamClosedError` | `Error::StreamClosed` | `*errors.StreamClosedError` | `StreamClosedError` |
| Container or application sandbox unreachable, or lost | `errors.SandboxUnavailableError`, `errors.SandboxGoneError` | `Error::SandboxUnavailable`, `Error::SandboxGone` | `*errors.SandboxUnavailableError`, `*errors.SandboxGoneError` | `SandboxUnavailableError`, `SandboxGoneError` |
| Async function in a blocking call | `errors.AsyncHandlerInSyncCallError` | `Error::AsyncHandlerInSyncCall` | `*errors.AsyncHandlerInSyncCallError` | `AsyncHandlerInSyncCallError` |
| Other native failure | the base error or its typed subclass | `Error` | `Error` | the base error or its typed subclass |
