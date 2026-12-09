---
title: Guardrails & Policy Enforcement
description: "End-to-end recipe: enforce Rust-backed command/keyword guardrails on tool inputs via lifecycle hooks across all 6 SDKs."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Step 4: Guardrails & Policy Enforcement

> **Step 4 of 10** — Now that the agent can call workspace and MCP tools, enforce deterministic input/command guardrails before execution. Previous: [Step 3: MCP Client & External Tools](./mcp-client-tools).

Before an agent executes a shell command, SQL query, or external tool call, a Rust guardrail checker evaluates the payload against denied commands and blocked keywords.

Python declares the rules on the agent with `guardrails=`. TypeScript and Rust call a `GuardrailChecker` from the `before_tool` lifecycle hook. Go, C# and Java do the same with a guardrail handle from `GuardrailCreateHandle` (`guardrailCreateHandle` in Java).

```mermaid
flowchart LR
    Agent["Agent"] -->|"Tool Call"| Hook["before_tool Lifecycle Hook"]
    Hook -->|"Check Payload"| Guard["Guardrail checker (Rust)"]
    Guard -->|"Violation"| Block["Block & Return Error"]
    Guard -->|"Safe"| Exec["Execute Tool"]
```

---

## Complete Example (All 6 Languages)

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
import asyncio
from ish import Agent, OpenAICompatibleModel


async def main() -> None:
    def execute_query(sql: str) -> str:
        """Run a read-only diagnostic SQL query."""
        return f"Executed query: {sql}"

    agent = Agent(
        name="secured_agent",
        model=OpenAICompatibleModel(model="gpt-4o-mini"),
        instructions="Help inspect database diagnostics safely.",
        tools=[execute_query],
        guardrails={
            "tool_input": [
                {
                    "denied_commands": ["rm -rf"],
                    "blocked_keywords": ["DROP TABLE", "SHUTDOWN"],
                }
            ]
        },
        max_turns=4,
    )
    try:
        result = await agent.run("Check row counts for the orders table.")
        print(result.content)
    finally:
        agent.close()


asyncio.run(main())
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, GuardrailChecker, IshClient } from "ish-harness";

async function main(): Promise<void> {
  const client = new IshClient();
  const guardrail = new GuardrailChecker(
    client,
    ["rm -rf"],
    ["DROP TABLE", "SHUTDOWN"],
  );
  const agent = new Agent();

  try {
    const result = await agent.run("Check row counts for the orders table.", {
      name: "secured_agent",
      model: { provider: "openai_chat", name: "gpt-4o-mini" },
      instructions: "Help inspect database diagnostics safely.",
      lifecycle: ({ event, context }) => {
        if (event === "before_tool") {
          const payload = JSON.stringify(context.input_payload ?? {});
          const violation = guardrail.check(payload);
          if (violation) {
            throw new Error(
              `Action blocked (${violation.type}): ${violation.message}`,
            );
          }
        }
      },
    });
    console.log(result.content);
  } finally {
    agent.close();
    guardrail.close();
    client.close();
  }
}

main().catch(console.error);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use std::{env, sync::Arc};
use async_trait::async_trait;
use ish_harness::interceptors::{LifecycleContext, LifecycleEvent, LifecycleObserver};
use ish_harness::{Agent, GuardrailChecker, OpenAIModel, RunnerConfig};

struct SecurityGuardrail {
    checker: GuardrailChecker,
}

#[async_trait]
impl LifecycleObserver for SecurityGuardrail {
    async fn dispatch(
        &self,
        event: LifecycleEvent,
        context: &mut LifecycleContext,
        _chunk: Option<&str>,
    ) -> Result<(), String> {
        if event == LifecycleEvent::BeforeTool {
            let payload = context
                .input_payload
                .as_ref()
                .map(|value| value.to_string())
                .unwrap_or_default();
            if let Some((kind, reason)) = self.checker.check(&payload) {
                return Err(format!("Action blocked ({kind}): {reason}"));
            }
        }
        Ok(())
    }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let model = OpenAIModel::new(
        "gpt-4o-mini".into(),
        "https://api.openai.com/v1".into(),
        env::var("OPENAI_API_KEY")?,
        0.0,
    );
    let observer = Arc::new(SecurityGuardrail {
        checker: GuardrailChecker::new(
            vec!["rm -rf".into()],
            vec!["DROP TABLE".into(), "SHUTDOWN".into()],
        ),
    });

    // `config` replaces the whole RunnerConfig, so set it before name/instructions.
    let agent = Agent::builder(Arc::new(model))
        .config(RunnerConfig {
            lifecycle_observer: Some(observer),
            ..RunnerConfig::default()
        })
        .name("secured_agent")
        .instructions("Help inspect database diagnostics safely.")
        .build()?;

    let result = agent.run("Check row counts for the orders table.").await?;
    println!("{}", result.content);
    Ok(())
}
```

</TabItem>
<TabItem value="go" label="Go">

```go
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
)

func main() {
	client, err := ish.Open("")
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	guardrail, _, err := client.GuardrailCreateHandle(ish.GuardrailCreateRequest{
		DeniedCommands:  []string{"rm -rf"},
		BlockedKeywords: []string{"DROP TABLE", "SHUTDOWN"},
	})
	if err != nil {
		log.Fatal(err)
	}
	defer guardrail.Close()

	lifecycle := func(req map[string]any) (any, bool, error) {
		if req["event"] == "before_tool" {
			ctxMap, _ := req["context"].(map[string]any)
			raw, _ := json.Marshal(ctxMap["input_payload"])
			res, err := guardrail.Check(ish.GuardrailCheckRequest{Payload: string(raw)})
			if err != nil {
				return nil, false, err
			}
			if res.Violation != nil {
				return nil, false, fmt.Errorf("action blocked (%v): %v", res.Violation.Type, res.Violation.Message)
			}
		}
		return nil, false, nil
	}

	result, err := client.Run(context.Background(), ish.AgentRequest{
		Lifecycle: lifecycle,
		Request: ish.AgentRunRequest{
			AgentName:    new("secured_agent"),
			Model:        &ish.AgentRunRequestModel{Provider: new(ish.AgentRunRequestModelProviderOpenaiChat), Name: new("gpt-4o-mini")},
			SystemPrompt: new("Help inspect database diagnostics safely."),
			UserPrompt:   new("Check row counts for the orders table."),
		},
	})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(result.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var client = new IshClient();
using var guardrail = client.GuardrailCreateHandle(new GuardrailCreateRequest
{
    DeniedCommands = ["rm -rf"],
    BlockedKeywords = ["DROP TABLE", "SHUTDOWN"],
});

var result = client.Run(new AgentRunRequest
{
    AgentName = "secured_agent",
    Model = new AgentModel { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Help inspect database diagnostics safely.",
    UserPrompt = "Check row counts for the orders table.",
    Lifecycle = req =>
    {
        if (req.GetProperty("event").GetString() == "before_tool")
        {
            var payload = req.GetProperty("context").TryGetProperty("input_payload", out var input)
                ? input.GetRawText()
                : "{}";
            var violation = guardrail.Check(new GuardrailCheckRequest { Payload = payload }).Violation;
            if (violation is not null)
            {
                throw new InvalidOperationException($"Action blocked ({violation.Type}): {violation.Message}");
            }
        }
        return null;
    },
});

Console.WriteLine(result.GetProperty("content").GetString());
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.GuardrailCheckRequest;
import io.github.ishharness.GuardrailCreateRequest;
import io.github.ishharness.IshClient;
import java.util.List;

public class GuardrailsPolicyRecipe {
  public static void main(String[] args) {
    try (var client = IshClient.load();
         var guardrail = client.ops().guardrailCreateHandle(GuardrailCreateRequest.builder()
             .deniedCommands(List.of("rm -rf"))
             .blockedKeywords(List.of("DROP TABLE", "SHUTDOWN"))
             .build());
         var request = new IshClient.AgentRequest(
                 "gpt-4o-mini",
                 "Help safely inspect database diagnostics.",
                 "Check table row counts.")
             .provider("openai_chat")
             .agentName("secured_agent")
             .lifecycle(req -> {
               if ("before_tool".equals(req.path("event").asText())) {
                 String payload = req.path("context").path("input_payload").toString();
                 var violation = guardrail.check(
                     GuardrailCheckRequest.builder().payload(payload).build()).violation();
                 if (violation != null) {
                   throw new SecurityException(
                       "Action blocked (" + violation.type() + "): " + violation.message());
                 }
               }
               return null;
             })) {
      var result = client.runAgent(request);
      System.out.println(result.path("content").asText());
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
