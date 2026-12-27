---
id: index
title: Integrations
description: "Connect ISH agents to model providers, tools, sandboxes, storage, protocols, and optional servers."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Integrations

The integration layer connects agents to external models, tools, sandboxes, durable stores, and servers while keeping shared policy, persistence, and safety logic in the Rust runtime.


<Tabs groupId="language">
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Persistence, Sandbox

sandbox = Sandbox(root_dir="./workspace")
persistence = Persistence(path="./data/traces.db")
agent = Agent(
    name="workspace_assistant",
    model="openai:gpt-4o-mini",
    instructions="Inspect workspace files and summarize changes.",
    sandbox=sandbox,
    persistence=persistence,
    max_turns=4,
)
print(agent.run("List files in the workspace.").content)
persistence.close()
sandbox.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Persistence, Sandbox } from "ish-harness";

const sandbox = new Sandbox({ root_dir: "./workspace" });
const persistence = new Persistence({ path: "./data/traces.db" });
const agent = new Agent({
  name: "workspace_assistant",
  model: "openai:gpt-4o-mini",
  instructions: "Inspect workspace files and summarize changes.",
  sandbox,
  persistence,
  max_turns: 4,
});
console.log(agent.run("List files in the workspace.").content);
persistence.close();
sandbox.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{Agent, Persistence, PersistenceOptions, Sandbox, SandboxOptions};

let sandbox = Sandbox::new(SandboxOptions::new().root_dir("./workspace"))?;
let persistence = Persistence::new(PersistenceOptions::new().path("./data/traces.db"))?;
let agent = Agent::new()
    .name("workspace_assistant")
    .model("openai:gpt-4o-mini")
    .instructions("Inspect workspace files and summarize changes.")
    .sandbox(&sandbox)
    .persistence(&persistence)
    .max_turns(4);
println!("{}", agent.run("List files in the workspace.")?.content);
persistence.close()?;
sandbox.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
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

sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new("./workspace")}))
defer sandbox.Close()
persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./data/traces.db"}))
defer persistence.Close()

agent := ish.Agent{
	Name:         new("workspace_assistant"),
	Model:        "openai:gpt-4o-mini",
	Instructions: new("Inspect workspace files and summarize changes."),
	Sandbox:      sandbox,
	Persistence:  persistence,
	MaxTurns:     new(4),
}
result, err := agent.Run("List files in the workspace.")
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = new Sandbox(rootDir: "./workspace");
using var persistence = new Persistence(path: "./data/traces.db");
var agent = new Agent
{
    Name = "workspace_assistant",
    Model = "openai:gpt-4o-mini",
    Instructions = "Inspect workspace files and summarize changes.",
    Sandbox = sandbox,
    Persistence = persistence,
    MaxTurns = 4,
};
Console.WriteLine(agent.Run("List files in the workspace.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var sandbox = new Sandbox(new SandboxOptions().withRootDir("./workspace"));
     var persistence = new Persistence(new PersistenceOptions().withPath("./data/traces.db"))) {
  var agent = new Agent()
      .withName("workspace_assistant")
      .withModel("openai:gpt-4o-mini")
      .withInstructions("Inspect workspace files and summarize changes.")
      .withSandbox(sandbox)
      .withPersistence(persistence)
      .withMaxTurns(4);
  System.out.println(agent.run("List files in the workspace.").getContent());
}
```

</TabItem>
</Tabs>

| Integration | Purpose | Link |
| :--- | :--- | :--- |
| Models | Model strings and `ModelConfig` for OpenAI-compatible, Anthropic, and Gemini providers, host model functions, `Model.generate`, and `Decisions.decide` | [Model Providers](./models) |
| Protocols | MCP, A2A, ACP, and an agent event queue with SSE formatting | [Protocol Stack](./protocols/) |
| Sandboxes | Local workspace sandboxes, kernel isolation, WASI, and path permissions | [Sandboxes](./sandboxes) |
| Persistence | SQLite WAL, execution logs, snapshots, and enterprise SQL | [Persistence](../persistence/) |
| HTTP server and Control Plane | The agent HTTP server (`HttpServer`), its shared Rust request checks, and the optional control plane (in-process `ControlPlaneServer` or `ish-server`) | [HTTP Server](./server), [Control Plane](./control-plane) |

## Unified runtime integration

Objects are members of the agent. In every SDK, `sandbox` gives the agent the sandbox's file and process tools, bound to that sandbox, and Rust runs each tool's operation against it. `persistence` records the run's traces and spans in the store. The agent uses both objects without closing them; close each one when you are done with it.

See [Sandboxes](./sandboxes) and [SQLite WAL](../persistence/sqlite-wal) for full setup details.
