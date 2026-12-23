---
title: Guardrails & Policy Enforcement
description: "End-to-end recipe: enforce Rust-backed command/keyword guardrails on tool inputs through the agent definition across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 4: Guardrails & Policy Enforcement

> **Step 4 of 10** — Now that the agent can call workspace and MCP tools, enforce deterministic input/command guardrails before execution. Previous: [Step 3: MCP Client & External Tools](./mcp-client-tools).

Before an agent executes a shell command, SQL query, or external tool call, a Rust guardrail stage evaluates the payload against denied commands and blocked keywords.

Declare the rules in the `guardrails` member of the `Agent`, in the same shape in every SDK. A violation fails the run with the `guardrail_violation` error, raised as `GuardrailViolationError` from the `errors` namespace. For a one-off check outside a run, every SDK also has a `Guardrail`.

```mermaid
flowchart LR
    Agent["Agent"] -->|"Tool Call"| Stage["tool_input guardrail stage"]
    Stage -->|"Check Payload"| Guard["Guardrail rules (Rust)"]
    Guard -->|"Violation"| Block["Block & Return Error"]
    Guard -->|"Safe"| Exec["Execute Tool"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool, errors


def execute_query(arguments, cancellation):
    return f"Executed query: {arguments['sql']}"


agent = Agent(
    name="secured_agent",
    model="openai:gpt-4o-mini",
    instructions="Help inspect database diagnostics safely.",
    tools=[Tool("execute_query", "Run a read-only diagnostic SQL query.", "sql: string", execute_query)],
    max_turns=4,
    guardrails={
        "input": [{"blocked_keywords": ["ignore previous instructions"]}],
        "tool_input": [{"denied_commands": ["rm -rf"], "blocked_keywords": ["DROP TABLE", "SHUTDOWN"]}],
        "tool_output": [{"blocked_keywords": ["BEGIN PRIVATE KEY"]}],
    },
)
try:
    print(agent.run("Check row counts for the orders table.").content)
except errors.GuardrailViolationError as error:
    print("Run blocked:", error)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool, errors } from "ish-harness";

const executeQuery = (args: Record<string, unknown>) => `Executed query: ${args.sql}`;

const agent = new Agent({
  name: "secured_agent",
  model: "openai:gpt-4o-mini",
  instructions: "Help inspect database diagnostics safely.",
  tools: [new Tool("execute_query", "Run a read-only diagnostic SQL query.", "sql: string", executeQuery)],
  max_turns: 4,
  guardrails: {
    input: [{ blocked_keywords: ["ignore previous instructions"] }],
    tool_input: [{ denied_commands: ["rm -rf"], blocked_keywords: ["DROP TABLE", "SHUTDOWN"] }],
    tool_output: [{ blocked_keywords: ["BEGIN PRIVATE KEY"] }],
  },
});
try {
  console.log(agent.run("Check row counts for the orders table.").content);
} catch (error) {
  if (!(error instanceof errors.GuardrailViolationError)) throw error;
  console.log("Run blocked:", error.message);
}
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
    let tool = Tool::new("execute_query", "Run a read-only diagnostic SQL query.", "sql: string", execute_query);
    let agent = Agent::new()
        .name("secured_agent")
        .model("openai:gpt-4o-mini")
        .instructions("Help inspect database diagnostics safely.")
        .tools([&tool])
        .max_turns(4)
        .guardrails(
            GuardrailSet::new()
                .input([GuardrailRules::new().blocked_keywords(["ignore previous instructions"])])
                .tool_input([GuardrailRules::new()
                    .denied_commands(["rm -rf"])
                    .blocked_keywords(["DROP TABLE", "SHUTDOWN"])])
                .tool_output([GuardrailRules::new().blocked_keywords(["BEGIN PRIVATE KEY"])]),
        );
    match agent.run("Check row counts for the orders table.") {
        Ok(result) => println!("{}", result.content),
        Err(Error::GuardrailViolation(error)) => println!("Run blocked: {error:?}"),
        Err(error) => return Err(error),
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
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func executeQuery(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Executed query: %v", args["sql"]), nil
}

func main() {
	agent := ish.Agent{
		Name:         new("secured_agent"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Help inspect database diagnostics safely."),
		Tools: []ish.Tool{{Name: "execute_query", Description: "Run a read-only diagnostic SQL query.",
			Parameters: "sql: string", Function: executeQuery}},
		MaxTurns: new(4),
		Guardrails: types.GuardrailSet{
			Input:      []types.GuardrailRules{{BlockedKeywords: []string{"ignore previous instructions"}}},
			ToolInput:  []types.GuardrailRules{{DeniedCommands: []string{"rm -rf"}, BlockedKeywords: []string{"DROP TABLE", "SHUTDOWN"}}},
			ToolOutput: []types.GuardrailRules{{BlockedKeywords: []string{"BEGIN PRIVATE KEY"}}},
		},
	}
	result, err := agent.Run("Check row counts for the orders table.")
	if violation, ok := errors.AsType[*isherrors.GuardrailViolationError](err); ok {
		fmt.Println("Run blocked:", violation)
		return
	}
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;
using Ish.Harness.Errors;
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
        Input = [new GuardrailRules { BlockedKeywords = ["ignore previous instructions"] }],
        ToolInput = [new GuardrailRules { DeniedCommands = ["rm -rf"], BlockedKeywords = ["DROP TABLE", "SHUTDOWN"] }],
        ToolOutput = [new GuardrailRules { BlockedKeywords = ["BEGIN PRIVATE KEY"] }],
    },
};
try
{
    Console.WriteLine(agent.Run("Check row counts for the orders table.").Content);
}
catch (GuardrailViolationError error)
{
    Console.WriteLine($"Run blocked: {error.Message}");
}
```

</TabItem>
<TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.errors.GuardrailViolationError;
import io.github.ishharness.types.*;
import java.util.List;

public final class GuardrailsRecipe {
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
            .withGuardrails(new GuardrailSet()
                .withInput(List.of(new GuardrailRules()
                    .withBlockedKeywords(List.of("ignore previous instructions"))))
                .withToolInput(List.of(new GuardrailRules()
                    .withDeniedCommands(List.of("rm -rf"))
                    .withBlockedKeywords(List.of("DROP TABLE", "SHUTDOWN"))))
                .withToolOutput(List.of(new GuardrailRules()
                    .withBlockedKeywords(List.of("BEGIN PRIVATE KEY")))));
        try {
            System.out.println(agent.run("Check row counts for the orders table.").getContent());
        } catch (GuardrailViolationError error) {
            System.out.println("Run blocked: " + error.getMessage());
        }
    }
}
```

</TabItem>
</Tabs>

---

## Related Docs

- [Guardrails](../interceptors/guardrails)
- [Interceptors Overview](../interceptors)
- [Permissions](../api-reference/permissions)
- **Next step:** [Step 5: Human-in-the-Loop Approval Gate →](./human-in-the-loop)
