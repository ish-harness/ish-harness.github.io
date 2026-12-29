---
id: subagents
title: Subagents
description: "Delegate focused work to subagents with separate instructions and working context."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Subagents

A subagent lets an agent delegate a focused task to another agent with its own
working context. ISH supports two styles:

1. **Synchronous delegation (`Subagent` and `AsyncSubagent` values in the
   agent's `subagents` member, reached through the model-facing `task`
   tool):** the parent delegates a focused subtask, waits for the child to
   finish, and receives the child's final content. Use it when the parent needs
   the result before continuing.
2. **Parallel background delegation (`Fleet`):** your application launches
   several non-blocking child runs and checks, cancels, or waits for them
   later. Jobs are kept in a job store that is durable in SQLite when the fleet
   is given a database path.

## Define a portable subagent

A subagent is a value like a tool: `Subagent(name, description, function)`,
or `AsyncSubagent` for an asynchronous function (in Go, a `Subagent` with
`IsAsync: true`). The function receives `(arguments, cancellation)`, where the
arguments carry the delegated `prompt`, and returns the child's final content.
The child is usually another `Agent` with its own instructions and tools, so it
works with its own context and only the tools you give it.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Subagent, Tool


def lookup_status(arguments, cancellation):
    return f"{arguments['service']}: operational"


researcher = Agent(
    name="service_researcher",
    model="openai:gpt-4o-mini",
    instructions="Check the service status using lookup_status and report concisely.",
    tools=[Tool("lookup_status", "Return the current status for a service.", "service: string", lookup_status,
                read_only=True)],
    max_turns=6,
)


def research(arguments, cancellation):
    return researcher.run(arguments["prompt"]).content


coordinator = Agent(
    name="coordinator",
    model="openai:gpt-4o-mini",
    instructions="Delegate service checks when useful and summarize the result.",
    subagents=[Subagent("service_researcher", "Check the current status of a service.", research)],
)
print(coordinator.run("Check the status of billing-api.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Subagent, Tool } from "ish-harness";

const lookupStatus = (args: Record<string, unknown>) => `${args.service}: operational`;

const researcher = new Agent({
  name: "service_researcher",
  model: "openai:gpt-4o-mini",
  instructions: "Check the service status using lookup_status and report concisely.",
  tools: [
    new Tool("lookup_status", "Return the current status for a service.", "service: string", lookupStatus, {
      read_only: true,
    }),
  ],
  max_turns: 6,
});
const research = (args: Record<string, unknown>) => researcher.run(String(args.prompt)).content;

const coordinator = new Agent({
  name: "coordinator",
  model: "openai:gpt-4o-mini",
  instructions: "Delegate service checks when useful and summarize the result.",
  subagents: [new Subagent("service_researcher", "Check the current status of a service.", research)],
});
console.log(coordinator.run("Check the status of billing-api.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Subagent, Tool};
use serde_json::{Map, Value};

type Args = Map<String, Value>;

fn lookup_status(args: Args, _: Cancellation) -> Result<String, Error> {
    Ok(format!("{}: operational", args["service"].as_str().unwrap_or("unknown")))
}

fn main() -> Result<(), Error> {
    let status = Tool::new(
        "lookup_status",
        "Return the current status for a service.",
        "service: string",
        lookup_status,
    )
    .read_only(true);
    let researcher = Agent::new()
        .name("service_researcher")
        .model("openai:gpt-4o-mini")
        .instructions("Check the service status using lookup_status and report concisely.")
        .tools([&status])
        .max_turns(6);
    let research = move |args: Args, _: Cancellation| {
        researcher.run(args["prompt"].as_str().unwrap_or_default()).map(|result| result.content)
    };
    let coordinator = Agent::new()
        .name("coordinator")
        .model("openai:gpt-4o-mini")
        .instructions("Delegate service checks when useful and summarize the result.")
        .subagents([Subagent::new("service_researcher", "Check the current status of a service.", research)]);
    println!("{}", coordinator.run("Check the status of billing-api.")?.content);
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

func lookupStatus(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("%v: operational", args["service"]), nil
}

func main() {
	researcher := ish.Agent{
		Name:         new("service_researcher"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Check the service status using lookup_status and report concisely."),
		Tools: []ish.Tool{{
			Name:        "lookup_status",
			Description: "Return the current status for a service.",
			Parameters:  "service: string",
			Function:         lookupStatus,
			ReadOnly:    new(true),
		}},
		MaxTurns: new(6),
	}
	research := func(args map[string]any, _ *ish.Cancellation) (any, error) {
		result, err := researcher.Run(fmt.Sprint(args["prompt"]))
		if err != nil {
			return nil, err
		}
		return result.Content, nil
	}
	coordinator := ish.Agent{
		Name:         new("coordinator"),
		Model:        "openai:gpt-4o-mini",
		Instructions: new("Delegate service checks when useful and summarize the result."),
		Subagents:    []ish.Subagent{{Name: "service_researcher", Description: "Check the current status of a service.", Function: research}},
	}
	result, err := coordinator.Run("Check the status of billing-api.")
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

static object LookupStatus(JsonObject args, Cancellation c) => $"{args["service"]}: operational";

var researcher = new Agent
{
    Name = "service_researcher",
    Model = "openai:gpt-4o-mini",
    Instructions = "Check the service status using lookup_status and report concisely.",
    Tools = [new Tool("lookup_status", "Return the current status for a service.", "service: string", LookupStatus, readOnly: true)],
    MaxTurns = 6,
};
var coordinator = new Agent
{
    Name = "coordinator",
    Model = "openai:gpt-4o-mini",
    Instructions = "Delegate service checks when useful and summarize the result.",
    Subagents = [new Subagent("service_researcher", "Check the current status of a service.",
        (args, c) => researcher.Run((string)args["prompt"]!).Content)],
};
Console.WriteLine(coordinator.Run("Check the status of billing-api.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Subagent;
import io.github.ishharness.Tool;
import java.util.List;

var researcher = new Agent()
    .withName("service_researcher")
    .withModel("openai:gpt-4o-mini")
    .withInstructions("Check the service status using lookup_status and report concisely.")
    .withTools(List.of(new Tool("lookup_status", "Return the current status for a service.", "service: string",
        (args, cancellation) -> args.get("service").asText() + ": operational").withReadOnly(true)))
    .withMaxTurns(6);
var coordinator = new Agent()
    .withName("coordinator")
    .withModel("openai:gpt-4o-mini")
    .withInstructions("Delegate service checks when useful and summarize the result.")
    .withSubagents(List.of(new Subagent("service_researcher", "Check the current status of a service.",
        (args, cancellation) -> researcher.run(args.get("prompt").asText()).getContent())));
System.out.println(coordinator.run("Check the status of billing-api.").getContent());
```

  </TabItem>
</Tabs>

## How delegation works

The runtime gives the parent one model-facing `task` tool for its subagents.
When the model calls it, Rust checks the request, enforces context boundaries
and recursion limits, and calls the subagent's function. These rules are the
same in every SDK:

```mermaid
flowchart LR
    Parent["Parent agent"] -->|delegates task| Child["Subagent with isolated context"]
    Child -->|uses its tools| Work["Perform focused work"]
    Work -->|returns a report| Parent
    Parent -->|continues with report| Model["Next model turn"]
```

### What is shared

A child that Rust runs can use the parent tools named in its `tools`. Without `tools` it gets every parent tool except `task`; an empty list gives it none. It cannot modify the parent's context directly. The parent receives the child's final report and can decide how to use it. Nested delegation is allowed only when explicitly configured and is bounded to prevent runaway recursion.

A child's model is read as the run's model is: a string such as `anthropic:claude-sonnet-4-6` names the provider and the
model, and without a `base_url` or `api_key` of its own the child uses the environment's. A child that sets no
`timeout` takes the run's. A speculative draft model is read the same way. A `model` of `null` or `""` counts as not
given. A child model that is not valid is refused when a session is started, loaded or served, not at its first turn.

A child that Rust runs and that stops early is a failed `task` call, not an empty answer. The parent is told why: the child reached its turn limit, its reply was cut off at the length limit, or it ended with an empty reply.

For background work, a `Fleet` launches, checks, lists, and cancels jobs.
Rust owns durable job state and result formatting, and persists jobs when a
database path is supplied. The SDKs only call the function that performs each
child task. If a process stops during a task, inspect external effects before
retrying it.

## Host subagents and delegation

A subagent's function runs in your application instead of in Rust. Its
options are set like a tool's: `return_direct` ends the parent's turn with the
child's result, and `requires_approval` asks for approval before the child
runs. Rust exposes one model-facing `task` tool, answers unknown subagent names
itself, and calls your function with the invocation as its arguments:
`subagent_name`, `prompt`, `context`, `prepared_prompt`, `source_data`, and
`delegation`.

A subagent call carries its `delegation` (depth, maximum depth, the chain
of agent names, and `usage_scope`, an opaque id of the parent run). When the
function starts another agent run, pass it unchanged as the `delegation`
per-run option of that run. Rust enforces the depth and cycle rules in every
SDK: a nested run whose agent name is already in the chain fails with
`subagent_cycle`, and one that reaches the depth limit fails with
`subagent_depth_exceeded`. Through `usage_scope` the nested run's tokens and
cost are added to the parent run's totals, and the parent's `max_total_tokens`
and `max_cost_usd` bound it. The depth limit is the agent's `max_depth`, 3 by default. A nested
run that sets its own `max_depth` uses that one.

## Isolated child subagents

Subagents share Rust-owned task schemas, context scoping, recursion limits,
and direct-return behavior. A `Fleet` job is different: the SDK invokes your
function in the background, while Rust provides the job, validates its result
transition, and records the outcome.

## Parallel background delegation (`Fleet`)

When an application needs to launch several independent subagent tasks
concurrently and check, cancel, or wait for them later, use a `Fleet`. Build it
from the `Subagent` values it may launch; each launched task runs in the
background. The default job store is in memory; pass a SQLite database path as
the `db_path` option to retain job records across process restarts.

| Method | Purpose |
| --- | --- |
| `launch(subagent_name, prompt)` | Start a background task |
| `get(job_id)` | Read task status and result |
| `list()` | Review known tasks |
| `cancel(job_id)` | Stop a running task |
| `drain()` | Wait for running tasks to finish |
| `close()` | Release the fleet |

In TypeScript the functions run on the event loop, so wait with `await fleet.drainAsync()`: the synchronous `drain()` would block the loop the functions need.

If a process exits while one of its functions is still running, Rust marks
that job interrupted when the durable store is reopened. Check whether its
external work took effect before launching it again. A `Fleet` schedules its
functions in the current host process; each function receives the job's
`job_id`, `prompt` and `delegation`, and returns the child's result. Pass the
`delegation` to the agent run the function starts, as a host subagent does:
then that run's usage is counted for the job, and, until the run that launched
the job returns, added to that run's totals and bounded by its budgets. The
job's `usage` (on the value `get(job_id)` returns) has `total`, everything the
job has used, and `in_launching_run`, the part counted in the launching run.

A job that a run launches is a child of that run, like a subagent: the same
depth limit and cycle rule apply. A launch that would close a cycle is refused
before a job exists, and it ends the run with `subagent_cycle`. The depth limit
is checked later, by the agent run that receives the job's `delegation`: the job
exists, and that run fails with `subagent_depth_exceeded`. A job your
application launches outside any run starts at depth 0.

`db_path` takes a path, a path that starts with `~`, or a `file:` URI. See the
[rules for a database file](../persistence/sqlite-wal#choose-the-database-file).

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Fleet, Subagent


def research(arguments, cancellation):
    return f"Checked: {arguments['prompt']} -> operational"


fleet = Fleet(
    [Subagent("service_researcher", "Check a service in the background.", research)],
    db_path="async-jobs.sqlite",
)
print(fleet.launch("service_researcher", "billing-api"))
print(fleet.launch("service_researcher", "auth-api"))
fleet.drain()
print(fleet.list())
fleet.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Fleet, Subagent } from "ish-harness";

const research = (args: Record<string, unknown>) => `Checked: ${args.prompt} -> operational`;

const fleet = new Fleet(
  [new Subagent("service_researcher", "Check a service in the background.", research)],
  { db_path: "async-jobs.sqlite" },
);
console.log(fleet.launch("service_researcher", "billing-api"));
console.log(fleet.launch("service_researcher", "auth-api"));
await fleet.drainAsync();
console.log(fleet.list());
fleet.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Cancellation, Fleet, FleetOptions, Subagent};
use serde_json::{Map, Value};

fn research(args: Map<String, Value>, _: Cancellation) -> Result<String, Error> {
    Ok(format!("Checked: {} -> operational", args["prompt"].as_str().unwrap_or_default()))
}

fn main() -> Result<(), Error> {
    let fleet = Fleet::new(
        [Subagent::new("service_researcher", "Check a service in the background.", research)],
        FleetOptions::new().db_path("async-jobs.sqlite"),
    )?;
    println!("{:?}", fleet.launch("service_researcher", "billing-api")?);
    println!("{:?}", fleet.launch("service_researcher", "auth-api")?);
    fleet.drain()?;
    println!("{:?}", fleet.list()?);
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

func research(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Checked: %v -> operational", args["prompt"]), nil
}

func main() {
	fleet := must(ish.NewFleet(
		[]ish.Subagent{{Name: "service_researcher", Description: "Check a service in the background.", Function: research}},
		ish.FleetOptions{DbPath: "async-jobs.sqlite"},
	))
	defer fleet.Close()
	fmt.Println(must(fleet.Launch("service_researcher", "billing-api")))
	fmt.Println(must(fleet.Launch("service_researcher", "auth-api")))
	must(fleet.Drain())
	fmt.Println(must(fleet.List()))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object Research(JsonObject args, Cancellation c) => $"Checked: {args["prompt"]} -> operational";

using var fleet = new Fleet(
    [new Subagent("service_researcher", "Check a service in the background.", Research)],
    dbPath: "async-jobs.sqlite");
Console.WriteLine(fleet.Launch("service_researcher", "billing-api"));
Console.WriteLine(fleet.Launch("service_researcher", "auth-api"));
fleet.Drain();
Console.WriteLine(fleet.List());
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Fleet;
import io.github.ishharness.FleetOptions;
import io.github.ishharness.Subagent;
import java.util.List;

try (var fleet = new Fleet(List.of(new Subagent("service_researcher", "Check a service in the background.",
        (args, cancellation) -> "Checked: " + args.get("prompt").asText() + " -> operational")),
        new FleetOptions().withDbPath("async-jobs.sqlite"))) {
    System.out.println(fleet.launch("service_researcher", "billing-api"));
    System.out.println(fleet.launch("service_researcher", "auth-api"));
    fleet.drain();
    System.out.println(fleet.list());
}
```

  </TabItem>
</Tabs>

Subagents are useful when a delegated task needs a separate model interaction.
They still consume model and tool resources, and the parent model decides when
to call the `task` tool. Context sharing and isolation depend on the child
configuration; see the [context guide](../context/blackboard).

## Remote agents

To delegate to an agent on a remote ISH server, call `run(prompt)` on a
`RemoteAgent` built with the server's `url`; see
[Agents](./agents#blocking-asynchronous-and-remote-agents). A `Subagent`
function can call it like any local agent.
