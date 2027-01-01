---
id: guardrails
title: Guardrails
description: "Add checks around model and tool calls to constrain agent behavior and handle unsafe requests."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Guardrails

Guardrails are checks around model and tool calls. Configure them to inspect
requests, restrict which tools can access files or execute commands, protect
secret values, and validate tool results before they return to the model.

:::warning[Text checks are not an execution boundary]
`denied_commands` and `blocked_keywords` use case-insensitive substring checks
after repeated whitespace is collapsed. They catch ordinary spelling and
spacing differences; they do not parse shell syntax and can be bypassed with
quoting, expansions, or other equivalent command forms. Use `Permissions`
decisions in your tool functions and a suitable OS/container boundary for
untrusted commands. They check text only: images in a prompt or a tool result
are not inspected.
:::

An empty or blank entry of `denied_commands` or `blocked_keywords` is refused with `invalid_argument`.

## Block commands and keywords

Set the `guardrails` member of the `Agent` to configure the Rust guardrail
stages directly. Each stage (`input`, `tool_input`, `tool_output`, `output`)
takes a list of items with `denied_commands` and `blocked_keywords`. A
violation fails the run with the `guardrail_violation` error, which carries the
`stage`, `violation_type`, and `message` in its details.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def execute_query(arguments, cancellation):
    return f"Executed query: {arguments['sql']}"


agent = Agent(
    name="secured_agent",
    model="openai:gpt-4o-mini",
    instructions="Help inspect database diagnostics safely.",
    tools=[Tool("execute_query", "Run a read-only diagnostic SQL query.", "sql: string", execute_query)],
    max_turns=4,
    guardrails={
        "tool_input": [{"denied_commands": ["rm -rf"], "blocked_keywords": ["DROP TABLE", "SHUTDOWN"]}],
    },
)
print(agent.run("Check row counts for the orders table.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const executeQuery = (args: Record<string, unknown>) => `Executed query: ${args.sql}`;

const agent = new Agent({
  name: "secured_agent",
  model: "openai:gpt-4o-mini",
  instructions: "Help inspect database diagnostics safely.",
  tools: [new Tool("execute_query", "Run a read-only diagnostic SQL query.", "sql: string", executeQuery)],
  max_turns: 4,
  guardrails: {
    tool_input: [{ denied_commands: ["rm -rf"], blocked_keywords: ["DROP TABLE", "SHUTDOWN"] }],
  },
});
console.log(agent.run("Check row counts for the orders table.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{GuardrailRules, GuardrailSet};
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{Map, Value};

type Args = Map<String, Value>;

fn execute_query(args: Args, _: Cancellation) -> Result<String, Error> {
    Ok(format!("Executed query: {}", args["sql"]))
}

fn main() -> Result<(), Error> {
    let query = Tool::new("execute_query", "Run a read-only diagnostic SQL query.", "sql: string", execute_query);
    let agent = Agent::new()
        .name("secured_agent")
        .model("openai:gpt-4o-mini")
        .instructions("Help inspect database diagnostics safely.")
        .tools([&query])
        .max_turns(4)
        .guardrails(GuardrailSet::new().tool_input([GuardrailRules::new()
            .denied_commands(["rm -rf"])
            .blocked_keywords(["DROP TABLE", "SHUTDOWN"])]));
    println!("{}", agent.run("Check row counts for the orders table.")?.content);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func executeQuery(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Executed query: %v", args["sql"]), nil
}

func main() {
	query := ish.Tool{Name: "execute_query", Description: "Run a read-only diagnostic SQL query.", Parameters: "sql: string", Function: executeQuery}
	agent := ish.Agent{
		Name:         new("secured_agent"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Help inspect database diagnostics safely."),
		Tools:        []ish.Tool{query},
		MaxTurns:     new(4),
		Guardrails: types.GuardrailSet{
			ToolInput: []types.GuardrailRules{{
				DeniedCommands:  []string{"rm -rf"},
				BlockedKeywords: []string{"DROP TABLE", "SHUTDOWN"},
			}},
		},
	}
	fmt.Println(must(agent.Run("Check row counts for the orders table.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;
using Ish.Harness.Types;

static object ExecuteQuery(JsonObject args, Cancellation c) => $"Executed query: {args["sql"]}";

var agent = new Agent
{
    Name = "secured_agent",
    Model = "openai:gpt-4o-mini",
    Instructions = "Help inspect database diagnostics safely.",
    Tools = [new Tool("execute_query", "Run a read-only diagnostic SQL query.", "sql: string", ExecuteQuery)],
    MaxTurns = 4,
    Guardrails = new GuardrailSet
    {
        ToolInput = [new() { DeniedCommands = ["rm -rf"], BlockedKeywords = ["DROP TABLE", "SHUTDOWN"] }],
    },
};
Console.WriteLine(agent.Run("Check row counts for the orders table.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;

public final class BlockCommands {
    static Object executeQuery(ObjectNode args, Cancellation c) {
        return "Executed query: " + args.get("sql").asText();
    }

    public static void main(String[] argv) throws Exception {
        var agent = new Agent()
            .withName("secured_agent")
            .withModel("openai:gpt-4o-mini")
            .withInstructions("Help inspect database diagnostics safely.")
            .withTools(List.of(new Tool("execute_query", "Run a read-only diagnostic SQL query.", "sql: string",
                (args, c) -> executeQuery(args, c))))
            .withMaxTurns(4)
            .withGuardrails(new GuardrailSet().withToolInput(List.of(new GuardrailRules()
                .withDeniedCommands(List.of("rm -rf"))
                .withBlockedKeywords(List.of("DROP TABLE", "SHUTDOWN")))));
        System.out.println(agent.run("Check row counts for the orders table.").getContent());
    }
}
```

</TabItem>
</Tabs>

To check a payload yourself, build a `Guardrail` and call `check(payload)`
(or the static `Guardrail.check_all(guardrails, command)` to check one payload
against several guardrails). `check` returns nothing when the payload passes and
a violation with a `type` and a `message` when it is rejected.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Guardrail

guardrail = Guardrail(denied_commands=["rm -rf"], blocked_keywords=["DROP TABLE", "SHUTDOWN"])
violation = guardrail.check("drop   table orders")
if violation:
    print(f"Blocked ({violation.type}): {violation.message}")
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Guardrail } from "ish-harness";

const guardrail = new Guardrail({ denied_commands: ["rm -rf"], blocked_keywords: ["DROP TABLE", "SHUTDOWN"] });
const violation = guardrail.check("drop   table orders");
if (violation) {
  console.log(`Blocked (${violation.type}): ${violation.message}`);
}
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Guardrail, GuardrailOptions};

fn main() -> Result<(), Error> {
    let guardrail = Guardrail::new(GuardrailOptions::new()
        .denied_commands(["rm -rf"])
        .blocked_keywords(["DROP TABLE", "SHUTDOWN"]))?;
    if let Some(violation) = guardrail.check("drop   table orders")? {
        println!("Blocked ({:?}): {:?}", violation.r#type, violation.message);
    }
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	guardrail := must(ish.NewGuardrail(ish.GuardrailOptions{DeniedCommands: []string{"rm -rf"}, BlockedKeywords: []string{"DROP TABLE", "SHUTDOWN"}}))
	if violation := must(guardrail.Check("drop   table orders")); violation != nil {
		fmt.Printf("Blocked (%v): %v\n", violation.Type, violation.Message)
	}
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var guardrail = new Guardrail(deniedCommands: ["rm -rf"], blockedKeywords: ["DROP TABLE", "SHUTDOWN"]);
var violation = guardrail.Check("drop   table orders");
if (violation is not null)
{
    Console.WriteLine($"Blocked ({violation.Type}): {violation.Message}");
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

public final class CheckPayload {
    public static void main(String[] argv) throws Exception {
        var guardrail = new Guardrail(new GuardrailOptions()
            .withDeniedCommands(List.of("rm -rf"))
            .withBlockedKeywords(List.of("DROP TABLE", "SHUTDOWN")));
        var violation = guardrail.check("drop   table orders");
        if (violation != null) {
            System.out.println("Blocked (" + violation.getType() + "): " + violation.getMessage());
        }
    }
}
```

</TabItem>
</Tabs>

The sections below separate four kinds of controls: content checks, tool
permissions, data access policy, and secret handling. They run in the shared
Rust runtime; the language SDKs provide configuration and callbacks.

## How a tool call is checked

```mermaid
flowchart LR
    Call["Proposed tool call"] --> Input["Check arguments and permissions"]
    Input -->|Denied| Stop["Return a policy error"]
    Input -->|Allowed| Secrets["Resolve authorized secrets"]
    Secrets --> Run["Execute the tool"]
    Run --> Output["Check and mask the result"]
    Output -->|Accepted| Publish["Return result and update context"]
    Output -->|Rejected| Rollback["Discard staged result"]
```

## When secret references are allowed

Secret references are resolved only when the current run is authorized to use them. The runtime checks that a reference was issued for the active session, belongs to the same tenant, is allowed for the calling tool and argument path, and has not expired or been revoked. Secret masking and data-access rules are applied before the value reaches a tool.

The checks fail closed: an invalid reference is rejected instead of being passed through as ordinary text.

### Validation order

| Check | What it protects |
| --- | --- |
| Reference and ownership | Prevents reuse across sessions or tenants |
| Caller and destination | Restricts which tools can receive a secret |
| Argument path | Limits which tool fields accept secret values |
| Expiration and revocation | Blocks stale or withdrawn references |
| Masking policy | Prevents secrets from leaking in tool output |

## Where guardrails run

The runtime can inspect the user's request, tool arguments, tool results, and final response. Configure only the stages you need; checks run before content is exposed to the next step. A failed check blocks that content and returns a clear error.

| Stage | Check |
| --- | --- |
| Input | User request before the first model call |
| Tool input | Proposed arguments before a tool runs |
| Tool output | Result before it enters context or the next prompt |
| Final output | Completed response before it is streamed or returned |

Use permission rules for filesystem and command access, data policies for sensitive values, and content guardrails for application-specific terms or patterns. The [permissions reference](../api-reference/permissions) lists available controls.

## Sanitize tool arguments

For an application-specific check, set the agent's `on_lifecycle` function.
Rust invokes it at the documented stage. A `before_tool` call can also return
the context members to replace, here `input_payload`, to normalize tool
arguments before the tool receives them. Members the function does not name
stay as they are.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def send_email(arguments, cancellation):
    return f"Sent to {arguments['recipient']}"


def sanitize_email_arguments(request):
    context = request.context
    payload = context.input_payload
    if (
        request.event == "before_tool"
        and context.entity_name == "send_email"
        and isinstance(payload, dict)
        and isinstance(payload.get("recipient"), str)
    ):
        cleaned = {**payload, "recipient": payload["recipient"].strip().lower()}
        return {"input_payload": cleaned}
    return None


agent = Agent(
    name="email_assistant",
    model="openai:gpt-4o-mini",
    tools=[Tool("send_email", "Send an email to a recipient.", "recipient: string", send_email)],
    on_lifecycle=sanitize_email_arguments,
)
print(agent.run("Email the weekly report to Ada.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const sendEmail = (args: Record<string, unknown>) => `Sent to ${args.recipient}`;

const agent = new Agent({
  name: "email_assistant",
  model: "openai:gpt-4o-mini",
  tools: [new Tool("send_email", "Send an email to a recipient.", "recipient: string", sendEmail)],
  on_lifecycle: (request) => {
    const context = request.context;
    const payload = context?.input_payload as { recipient?: unknown } | undefined;
    if (
      request.event === "before_tool" &&
      context?.entity_name === "send_email" &&
      typeof payload?.recipient === "string"
    ) {
      return { input_payload: { ...payload, recipient: payload.recipient.trim().toLowerCase() } };
    }
    return null;
  },
});
console.log(agent.run("Email the weekly report to Ada.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{LifecycleEvent, LifecycleRequest};
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{json, Map, Value};

type Args = Map<String, Value>;

fn send_email(args: Args, _: Cancellation) -> Result<String, Error> {
    Ok(format!("Sent to {}", args["recipient"]))
}

fn sanitize_email_arguments(request: LifecycleRequest) -> Result<Value, Error> {
    if request.event != LifecycleEvent::BEFORE_TOOL || request.context.entity_name != "send_email" {
        return Ok(Value::Null);
    }
    let Some(Value::Object(mut arguments)) = request.context.input_payload else {
        return Ok(Value::Null);
    };
    let Some(cleaned) = arguments.get("recipient").and_then(Value::as_str).map(|recipient| recipient.trim().to_lowercase()) else {
        return Ok(Value::Null);
    };
    arguments.insert("recipient".to_string(), Value::String(cleaned));
    Ok(json!({ "input_payload": arguments }))
}

fn main() -> Result<(), Error> {
    let email = Tool::new("send_email", "Send an email to a recipient.", "recipient: string", send_email);
    let agent = Agent::new()
        .name("email_assistant")
        .model("openai:gpt-4o-mini")
        .tools([&email])
        .on_lifecycle(sanitize_email_arguments);
    println!("{}", agent.run("Email the weekly report to Ada.")?.content);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"
	"strings"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func sendEmail(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Sent to %v", args["recipient"]), nil
}

func sanitizeEmailArguments(request types.LifecycleRequest) (any, error) {
	if request.Event != "before_tool" || request.Context.EntityName != "send_email" {
		return nil, nil
	}
	if request.Context.InputPayload == nil {
		return nil, nil
	}
	arguments, ok := (*request.Context.InputPayload).(map[string]any)
	if !ok {
		return nil, nil
	}
	if recipient, ok := arguments["recipient"].(string); ok {
		arguments["recipient"] = strings.ToLower(strings.TrimSpace(recipient))
		return map[string]any{"input_payload": arguments}, nil
	}
	return nil, nil
}

func main() {
	email := ish.Tool{Name: "send_email", Description: "Send an email to a recipient.", Parameters: "recipient: string", Function: sendEmail}
	agent := ish.Agent{
		Name:        new("email_assistant"),
		Model:       "openai:gpt-4o-mini",
		Tools:       []ish.Tool{email},
		OnLifecycle: sanitizeEmailArguments,
	}
	fmt.Println(must(agent.Run("Email the weekly report to Ada.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;
using Ish.Harness.Types;

static object SendEmail(JsonObject args, Cancellation c) => $"Sent to {args["recipient"]}";

static object SanitizeEmailArguments(LifecycleRequest request)
{
    var context = request.Context;
    if (request.Event != LifecycleEvent.BeforeTool || context?.EntityName != "send_email"
        || context.InputPayload is not JsonObject payload || payload["recipient"] is not JsonValue recipient)
    {
        return null!;
    }
    payload["recipient"] = recipient.GetValue<string>().Trim().ToLowerInvariant();
    return new { input_payload = payload };
}

var agent = new Agent
{
    Name = "email_assistant",
    Model = "openai:gpt-4o-mini",
    Tools = [new Tool("send_email", "Send an email to a recipient.", "recipient: string", SendEmail)],
    OnLifecycle = SanitizeEmailArguments,
};
Console.WriteLine(agent.Run("Email the weekly report to Ada.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;
import java.util.Map;

public final class SanitizeArguments {
    static Object sendEmail(ObjectNode args, Cancellation c) {
        return "Sent to " + args.get("recipient").asText();
    }

    static Object sanitizeEmailArguments(LifecycleRequest request) {
        var context = request.getContext();
        if (!LifecycleEvent.BEFORE_TOOL.equals(request.getEvent())
            || context == null
            || !"send_email".equals(context.getEntityName())
            || !(context.getInputPayload() instanceof ObjectNode arguments)
            || !arguments.path("recipient").isTextual()) {
            return null;
        }
        var cleaned = arguments.deepCopy();
        cleaned.put("recipient", arguments.path("recipient").asText().trim().toLowerCase());
        return Map.of("input_payload", cleaned);
    }

    public static void main(String[] argv) throws Exception {
        var agent = new Agent()
            .withName("email_assistant")
            .withModel("openai:gpt-4o-mini")
            .withTools(List.of(new Tool("send_email", "Send an email to a recipient.", "recipient: string",
                (args, c) -> sendEmail(args, c))))
            .withOnLifecycle(request -> sanitizeEmailArguments(request));
        System.out.println(agent.run("Email the weekly report to Ada.").getContent());
    }
}
```

</TabItem>
</Tabs>

---

## Filesystem permission decisions

`Permissions` evaluates a proposed operation against Rust-owned path rules, in
their order: the first rule that matches decides. It
is not automatically attached to an agent or sandbox. Your application must
check the returned decision (its `allowed` and `reason` members) before
executing a host-owned tool. A rule names an operation; see
[operations of the built-in tools](../api-reference/permissions#operations-of-the-built-in-tools).
A deny rule on a path also stops the searches that could reach it; see
[rules and whole folders](../api-reference/permissions#rules-and-whole-folders).
The example denies secret paths, then allows reads
and writes elsewhere, and prints the decision for a read of `secrets/api-key`:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Permissions

permissions = Permissions(
    default_mode="deny",
    rules=[
        {"paths": [".env*", "secrets/**"], "operations": ["*"], "mode": "deny"},
        {"paths": ["**"], "operations": ["read", "write"], "mode": "allow"},
    ],
)
print(permissions.check("secrets/api-key", operation="read"))
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Permissions } from "ish-harness";

const permissions = new Permissions({
  default_mode: "deny",
  rules: [
    { paths: [".env*", "secrets/**"], operations: ["*"], mode: "deny" },
    { paths: ["**"], operations: ["read", "write"], mode: "allow" },
  ],
});
console.log(permissions.check("secrets/api-key", { operation: "read" }));
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{PermissionRule, PermissionsCheckRequest};
use ish_harness::{Permissions, PermissionsOptions};

fn main() -> Result<(), Error> {
    let permissions = Permissions::new(PermissionsOptions::new().default_mode("deny").rules([
        PermissionRule::new().paths([".env*", "secrets/**"]).operations(["*"]).mode("deny"),
        PermissionRule::new().paths(["**"]).operations(["read", "write"]).mode("allow"),
    ]))?;
    println!("{:?}", permissions.check_with("secrets/api-key", PermissionsCheckRequest::new().operation("read"))?);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"fmt"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	permissions := must(ish.NewPermissions(ish.PermissionsOptions{
		DefaultMode: new("deny"),
		Rules: []types.PermissionRule{
			{Paths: new([]string{".env*", "secrets/**"}), Operations: new([]string{"*"}), Mode: new("deny")},
			{Paths: new([]string{"**"}), Operations: new([]string{"read", "write"}), Mode: new("allow")},
		},
	}))
	fmt.Println(must(permissions.CheckWith("secrets/api-key", types.PermissionsCheckRequest{Operation: new("read")})))
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var permissions = new Permissions(
    defaultMode: "deny",
    rules:
    [
        new() { Paths = [".env*", "secrets/**"], Operations = ["*"], Mode = "deny" },
        new() { Paths = ["**"], Operations = ["read", "write"], Mode = "allow" },
    ]);
Console.WriteLine(permissions.Check("secrets/api-key", operation: "read"));
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;

public final class PathPermissions {
    public static void main(String[] argv) throws Exception {
        var permissions = new Permissions(new PermissionsOptions()
            .withDefaultMode("deny")
            .withRules(List.of(
                new PermissionRule().withPaths(List.of(".env*", "secrets/**")).withOperations(List.of("*")).withMode("deny"),
                new PermissionRule().withPaths(List.of("**")).withOperations(List.of("read", "write")).withMode("allow"))));
        System.out.println(permissions.check("secrets/api-key", new PermissionsCheckRequest().withOperation("read")));
    }
}
```

</TabItem>
</Tabs>

---

## Guarantees and limits

- **Literal vs. handle-backed arguments**: Set the agent's `sanitize_literal_arguments` member to run host-policy sanitizers on plain literal strings inside tool arguments; handle-backed and `[SECRET:...]` references always traverse their typed resolver (`SecretMasker`).
- **Stage rollback safety**: Tool backends staging shared-context side data during execution are published only after the tool output passes. If the `tool_output` guardrail rejects the response, the runtime discards the staged result so rejected outputs are never published to a `Context`.
