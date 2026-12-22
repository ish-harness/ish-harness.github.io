---
id: shell-and-jobs
title: Shell, jobs and isolation
description: "How the bash tool runs commands: timeouts, background jobs, the isolated setting, what the workspace boundary covers, and read-only mode."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Shell, background jobs, timeouts and isolation

The [`coding` preset](./preset) gives the model one general tool, `bash`. This page describes how it runs commands, how
long it waits, what happens to commands left running, and what ish does and does not contain.

## The workspace boundary covers ish's file tools, not the shell

ish's own file tools (`read`, `edit`, `write` and the search tools) resolve paths against the workspace root and refuse
absolute paths outside it unless the run is [isolated](#isolation).

`bash` is different. It runs with the operating-system permissions of the user running ish and can read, write and
delete anything that user can, in a workspace or outside it, isolated or not. ish promises no filesystem containment for
the shell. If you need containment, run ish inside a container or VM, or use [read-only mode](#read-only-mode), which
removes `bash`.

## What a command sees

- A shell (`bash`) with a working directory in the workspace. The call may name another folder with `cwd` or `workdir`.
- The process environment, minus ish's own model credentials. When the run is not [isolated](#isolation), only an
  allowlist reaches the shell (`PATH`, `HOME`, `LANG`, `TERM`, toolchain and virtualenv variables).
- `DEBIAN_FRONTEND=noninteractive`, `GIT_PAGER=cat`, `PAGER=cat`, standard input from `/dev/null`, and a fallback Git
  identity when none is set (an existing one is kept).
- Standard output and standard error merged into one stream and written to a file. A command such as `server &` with
  no redirect cannot block the call.

The result keeps terse notes: `[exit code N]` only when the code is not zero, and `[took N s]` only when the call took
30 seconds or more. Long output is capped inline and stored whole; see [the output cap](../context/tool-output-management).

## Timeouts

A command has a default timeout of **300 seconds**, which the prompt states to the model, and the model can pass a
different `timeout` on any call.

When a call times out, ish stops that call's own process group: the foreground command and any `&` command started *in
the same call*. It returns the output so far. Commands from *earlier* calls, and commands that started their own session
(`setsid`), keep running, and the result says which processes were stopped and which remain.

So the model starts a long-lived service in a call of its own that returns at once:

```sh
server > log 2>&1 &
```

## Background jobs

A background job is a process a call left running. ish tracks them: each is reported as a `background_job_started` event
with its job id, pid, command and start time, appears in the run's final result with its state (`running`, or `exited`
with its code), and ends with a `background_job_ended` event.

A host can list jobs, end one by id, or end all of them. A job's output after its call has returned goes to a log file
for that job (`jobs/<call_id>.log`); that log is the one file that is rotated, because a server's log is unbounded: past
10 MB a new file starts and the previous one is kept (at most 20 MB per job).

What happens to jobs when a run ends depends on the `isolated` setting.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(name="coder", model="openai:gpt-4o-mini", preset="coding")
session = agent.start_session()
stream = session.prompt("Start the dev server in the background.")
for _ in stream:
    pass
result = stream.result()
print(len(result.background_jobs), "jobs left by the run")
for job in session.jobs():
    print(job.id, job.command)
    session.end_job(job.id)
session.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ name: "coder", model: "openai:gpt-4o-mini", preset: "coding" });
const session = agent.startSession();
const stream = session.prompt("Start the dev server in the background.");
for (const _ of stream) {
  // drain the turn
}
const result = stream.result();
console.log(result.background_jobs.length, "jobs left by the run");
for (const job of session.jobs()) {
  console.log(job.id, job.command);
  session.endJob(job.id);
}
session.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new().name("coder").model("openai:gpt-4o-mini").preset("coding");
    let session = agent.start_session()?;
    let stream = session.prompt("Start the dev server in the background.")?;
    while stream.next()?.is_some() {}
    let result = stream.result()?;
    println!("{} jobs left by the run", result.background_jobs.len());
    for job in session.jobs()? {
        println!("{} {}", job.id, job.command);
        session.end_job(job.id)?;
    }
    session.close()?;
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
	agent := ish.Agent{Name: new("coder"), Model: "openai:gpt-4o-mini", Preset: "coding"}
	session := must(agent.StartSession())
	defer session.Close()

	stream := must(session.Prompt("Start the dev server in the background."))
	for range stream.Events() {
	}
	result := must(stream.Result())
	fmt.Println(len(result.BackgroundJobs), "jobs left by the run")
	for _, job := range must(session.Jobs()) {
		fmt.Println(job.ID, job.Command)
		must(session.EndJob(job.ID))
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Name = "coder", Model = "openai:gpt-4o-mini", Preset = "coding" };
using var session = agent.StartSession();
var stream = session.Prompt("Start the dev server in the background.");
foreach (StreamEvent e in stream)
{
}
var result = stream.Result();
Console.WriteLine($"{result.BackgroundJobs.Count} jobs left by the run");
foreach (var job in session.Jobs())
{
    Console.WriteLine($"{job.Id} {job.Command}");
    session.EndJob(job.Id);
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var agent = new Agent().withName("coder").withModel("openai:gpt-4o-mini").withPreset("coding");
var session = agent.startSession();
var stream = session.prompt("Start the dev server in the background.");
for (StreamEvent e : stream) {
    // drain the turn
}
var result = stream.result();
System.out.println(result.getBackgroundJobs().size() + " jobs left by the run");
for (var job : session.jobs()) {
    System.out.println(job.getId() + " " + job.getCommand());
    session.endJob(job.getId());
}
session.close();
```

  </TabItem>
</Tabs>

## Isolation

The sandbox has an `isolated` setting. It is the host's statement that ish runs inside a container or VM that exists for
this task: a benchmark's trial container, CI, a devcontainer. The default is false, as on a person's own machine.
ish does not create isolation; the host owns the boundary and its cleanup.

Three behaviours follow the setting together:

| Behaviour | `isolated` false (default) | `isolated` true |
| :--- | :--- | :--- |
| Environment passed to the shell | An allowlist of variables | The process environment, minus ish's credentials |
| Absolute paths outside the workspace for ish's file tools | Refused | Allowed |
| Background jobs when the run ends | A run without a session ends its jobs when it ends; a session keeps them across turns and ends them when it closes | Kept running (the benchmark grader calls those services after the agent exits) |

`ish code` sets it with `--isolated`, and refuses the flag unless it detects a container; see
[headless runs](../ish-code/headless-and-ci#--isolated). SDK hosts set it explicitly on the sandbox.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

# The host promises that this process already runs inside a container or VM made for the task.
sandbox = Sandbox(root_dir=".", isolated=True)
agent = Agent(name="coder", model="openai:gpt-4o-mini", preset="coding", sandbox=sandbox)
print(agent.run("Run the tests and report the result.").content)
sandbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

// The host promises that this process already runs inside a container or VM made for the task.
const sandbox = new Sandbox({ root_dir: ".", isolated: true });
const agent = new Agent({ name: "coder", model: "openai:gpt-4o-mini", preset: "coding", sandbox });
console.log(agent.run("Run the tests and report the result.").content);
sandbox.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    // The host promises that this process already runs inside a container or VM made for the task.
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir(".").isolated(true))?;
    let agent = Agent::new().name("coder").model("openai:gpt-4o-mini").preset("coding").sandbox(&sandbox);
    println!("{}", agent.run("Run the tests and report the result.")?.content);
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
	// The host promises that this process already runs inside a container or VM made for the task.
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new("."), Isolated: true}))
	defer sandbox.Close()

	agent := ish.Agent{Name: new("coder"), Model: "openai:gpt-4o-mini", Preset: "coding", Sandbox: sandbox}
	fmt.Println(must(agent.Run("Run the tests and report the result.")).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

// The host promises that this process already runs inside a container or VM made for the task.
using var sandbox = new Sandbox(rootDir: ".", isolated: true);
var agent = new Agent { Name = "coder", Model = "openai:gpt-4o-mini", Preset = "coding", Sandbox = sandbox };
Console.WriteLine(agent.Run("Run the tests and report the result.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

// The host promises that this process already runs inside a container or VM made for the task.
try (var sandbox = new Sandbox(new SandboxOptions().withRootDir(".").withIsolated(true))) {
  var agent = new Agent().withName("coder").withModel("openai:gpt-4o-mini").withPreset("coding").withSandbox(sandbox);
  System.out.println(agent.run("Run the tests and report the result.").getContent());
}
```

  </TabItem>
</Tabs>

## How jobs are tracked

Each `bash` call runs under a small supervisor program that ships inside the ish library, so a plain `cargo install
ish-cli`, a wheel or an npm package carries it and nothing needs `ish` on the `PATH`. The supervisor lets ish list and end
exactly the processes of a call, even ones that detached or whose parent exited, without touching anyone else's
processes. Closing a non-isolated session ends the jobs it tracked.

If the supervisor cannot be started (for example, a `noexec` cache folder on macOS), shell calls still run
with weaker control: a `supervisor_fallback` warning event with the reason is emitted and listed in the run result's
`warnings`, and a job is the call's process group. Processes that left the group
(`setsid`) are not tracked, and after an ish restart earlier jobs cannot be reattached. On macOS and Windows the
details differ (macOS cannot track a process that left the session, Windows ends every process of a call when it times
out); processes ish does not track are never signalled. `ISH_JOB_SUPERVISOR` overrides the supervisor's path.

## Read-only mode

Read-only mode overrides any preset's tool list, `coding` included: only `read` and the search tools (`grep`, `glob`)
are mounted. `bash` is never mounted, because a shell can change files, and neither are `edit`, `write` or `delete`. A
host or MCP tool is mounted only if declared read-only, and `eval_code`, `delete` and the other toggled tools are never
mounted in this mode, even with their toggle on (a warning event says so).

That is the one ish setting that keeps an agent from changing files. The read-only declaration of a host or MCP tool is
the host's promise; ish cannot see inside such a tool, so it trusts it.

```sh
ish code run "Where is the retry logic and how does it work?" --workspace . --mode readonly
```

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

sandbox = Sandbox(root_dir=".", read_only=True)
agent = Agent(name="reviewer", model="openai:gpt-4o-mini", preset="coding", sandbox=sandbox)
print(agent.run("Where is the retry logic and how does it work?").content)
sandbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

const sandbox = new Sandbox({ root_dir: ".", read_only: true });
const agent = new Agent({ name: "reviewer", model: "openai:gpt-4o-mini", preset: "coding", sandbox });
console.log(agent.run("Where is the retry logic and how does it work?").content);
sandbox.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir(".").read_only(true))?;
    let agent = Agent::new().name("reviewer").model("openai:gpt-4o-mini").preset("coding").sandbox(&sandbox);
    println!("{}", agent.run("Where is the retry logic and how does it work?")?.content);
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
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new("."), ReadOnly: true}))
	defer sandbox.Close()

	agent := ish.Agent{Name: new("reviewer"), Model: "openai:gpt-4o-mini", Preset: "coding", Sandbox: sandbox}
	fmt.Println(must(agent.Run("Where is the retry logic and how does it work?")).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = new Sandbox(rootDir: ".", readOnly: true);
var agent = new Agent { Name = "reviewer", Model = "openai:gpt-4o-mini", Preset = "coding", Sandbox = sandbox };
Console.WriteLine(agent.Run("Where is the retry logic and how does it work?").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var sandbox = new Sandbox(new SandboxOptions().withRootDir(".").withReadOnly(true))) {
  var agent = new Agent().withName("reviewer").withModel("openai:gpt-4o-mini").withPreset("coding").withSandbox(sandbox);
  System.out.println(agent.run("Where is the retry logic and how does it work?").getContent());
}
```

  </TabItem>
</Tabs>
