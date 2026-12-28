---
id: shell-and-jobs
title: Shell, jobs and isolation
description: "How the bash tool runs commands: timeouts, background jobs, the isolated setting, what the workspace boundary covers, and read-only mode."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Shell, background jobs, timeouts and isolation

The [`coding` preset](./preset) of `ish code` gives the model one general tool, `bash`. An SDK agent gets the same `bash` from
its sandbox. This page describes how it runs commands, how
long it waits, what happens to commands left running, and what ish does and does not contain.

## The workspace boundary covers ish's file tools, not the shell

ish's own file tools (`read`, `edit`, `write` and the search tools) resolve paths against the workspace root and refuse
absolute paths outside it unless the run is [isolated](#isolation).

Within that rule:

- A path that leads outside the workspace through a link (or `..`) is refused like an absolute one, also when the link
  is put in place after the path was checked.
- `read` opens regular files only (a folder, FIFO or device is named, not read) and reads just the page it returns, so
  paging through a large file never loads the whole file.
- `write` and `edit` write a temporary file and rename it over the target, so a reader sees the old file or the new one,
  never half of each. The file keeps its owner, group, mode, access-control lists and extended attributes. Where a safe
  replacement is not possible (for example a file of another owner, or a read-only or busy mount), they write the file in
  place. A file with other hard links is then refused instead, because those names may lie outside the workspace. On
  Windows, a volume that cannot rename over an open file (some network shares, FAT, older Windows versions) is also
  written in place. A crash in the middle of a write in place can leave the file cut short.
- `edit` keeps the file's line endings: text it inserts uses CRLF when most of the file's lines end in CRLF. It refuses
  files over 64 MiB (use the shell for those).
- `read` gives the model an image file as an image, up to 20 MiB; a larger one is refused. A `byte_offset` past the end of
  the line is refused.
- `grep` matches against the first 64 KiB of each line. It searches dotfiles, and always searches a file you name. In a
  folder it skips binary files and `.git`, `.hg` and `.svn`. It stops at 20,000 files, 256 MiB or 30 seconds. A file in a
  folder that is larger than what is left of the 256 MiB is left out; a file you name is searched up to the limit. A last
  line in brackets says what was skipped or where it stopped. `case_sensitive` (default true) set to false ignores case.
  A search of a folder follows no link, to a file or to a folder, and says nothing about the ones it left out; a link
  you name is followed. `**` in `glob` follows none either, though `glob` and `ls` still list their names.
- A recursive `glob` pattern (`**`, or one with `/`) stops after 20,000 files and folders or 30 seconds, leaves out
  `.git`, `.hg` and `.svn` and, when the search starts at `/`, also `/proc`, `/sys` and `/dev`. Its result says what was
  left out and where it stopped. In a container or an application's sandbox the time limit needs the `timeout` program.
- `glob` matches by path segment: `*` and `?` stay within one segment, `**` spans any number, `[a-z]` and `[!a]` are
  character classes, and `{a,b}` gives alternatives. `path` names the folder to search; without it, the workspace. A
  pattern may have 1,024 characters, braces nested 8 deep and 256 brace combinations; a larger one is refused.
- `grep` and `glob` leave out ish's own [output folder](../context/tool-output-management) when it lies inside the
  workspace.
- `delete` on a link removes the link, not what it points to.
- On Windows, a path that names a device (`CON`, `NUL`, `COM1`, `LPT1` and the like, with any extension) is refused. So is
  a path to a network share or a device (`\\server\share`, `\\?\`, `\\.\`), before it is opened, unless the run is isolated or the
  workspace is on that share.
- On Windows, a path relative to the current folder of a drive, such as `C:name`, is refused. Give a full path or a
  relative one.
- A tool call's arguments must be a JSON object. Anything else fails with `invalid_argument` and the tool does not run.

`bash` is different. It runs with the operating-system permissions of the user running ish and can read, write and
delete anything that user can, in a workspace or outside it, isolated or not. ish promises no filesystem containment for
the shell. If you need containment, run ish inside a container or VM, or use [read-only mode](#read-only-mode), which
removes `bash`.

## What a command sees

- A shell (`bash`) with a working directory in the workspace. The call may name another folder with `cwd` or `workdir`.
- The process environment, minus ish's own model credentials. When the run is not [isolated](#isolation), only an
  allowlist reaches the shell (`PATH`, `HOME`, the locale, `TERM`, toolchain, virtualenv and conda variables, and the
  paths of certificate bundles). Proxy variables such as `HTTPS_PROXY` are not on it, because a proxy URL can hold a
  password. On Windows, names match without regard to case, so `Path` is `PATH`.
- Copies of a credential are removed too, whatever their name. A provider key is looked for by value from 16 characters
  up, so a placeholder such as `ollama` matches nothing. A variable you list in the sandbox's `secret_env_vars` is
  matched at any length: declaring one whose value is `dev` also removes `NODE_ENV=dev`.
- `DEBIAN_FRONTEND=noninteractive`, `GIT_PAGER=cat`, `PAGER=cat`, standard input from `/dev/null`, and a fallback Git
  identity when none is set (an existing one is kept).
- Standard output and standard error merged into one stream and written to a file. A command such as `server &` with
  no redirect cannot block the call.

The result keeps terse notes: `[exit code N]` only when the code is not zero, and `[took N s]` only when the call took
30 seconds or more. Long output is capped inline and stored whole; see [the output cap](../context/tool-output-management).

## Timeouts

A command has a default timeout of **300 seconds**, which the tool's description states to the model, and the model can pass a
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

A job's `command` is the process's own command line once it has started its program (before that, the command of the
call that started it).

A host can list jobs, end one by id, or end all of them. Ending a job that does not stop fails with the error code
`job_not_ended`, which names the job. A job's output after its call has returned goes to a log file
for that job (`jobs/<call_id>.log`); that log is the one file that is rotated, because a server's log is unbounded: past
10 MB a new file starts and the previous one is kept (at most 20 MB per job).

What happens to jobs when a run ends depends on the `isolated` setting.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

sandbox = Sandbox(root_dir=".")
agent = Agent(name="coder", model="openai:gpt-4o-mini", preset="coding", sandbox=sandbox)
session = agent.start_session()
stream = session.prompt("Start the dev server in the background.")
for _ in stream:
    pass
result = stream.result()
print(len(result.background_jobs), "jobs left by the run")
for job in session.jobs():
    print(job.job_id, job.command)
    session.end_job(job.job_id)
session.close()
sandbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

const sandbox = new Sandbox({ root_dir: "." });
const agent = new Agent({ name: "coder", model: "openai:gpt-4o-mini", preset: "coding", sandbox });
const session = agent.startSession();
const stream = session.prompt("Start the dev server in the background.");
for (const _ of stream) {
  // drain the turn
}
const result = stream.result();
console.log(result.background_jobs.length, "jobs left by the run");
for (const job of session.jobs()) {
  console.log(job.job_id, job.command);
  session.endJob(job.job_id);
}
session.close();
sandbox.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir("."))?;
    let agent = Agent::new().name("coder").model("openai:gpt-4o-mini").preset("coding").sandbox(&sandbox);
    let session = agent.start_session()?;
    let stream = session.prompt("Start the dev server in the background.")?;
    while stream.next()?.is_some() {}
    let result = stream.result()?;
    println!("{} jobs left by the run", result.background_jobs.len());
    for job in session.jobs()? {
        println!("{} {}", job.job_id, job.command);
        session.end_job(job.job_id)?;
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
	sandbox := must(ish.NewSandbox(ish.SandboxOptions{RootDir: new(".")}))
	defer sandbox.Close()

	agent := ish.Agent{Name: new("coder"), Model: "openai:gpt-4o-mini", Preset: "coding", Sandbox: sandbox}
	session := must(agent.StartSession())
	defer session.Close()

	stream := must(session.Prompt("Start the dev server in the background."))
	for _, err := range stream.Events() {
		if err != nil {
			panic(err)
		}
	}
	result := must(stream.Result())
	fmt.Println(len(result.BackgroundJobs), "jobs left by the run")
	for _, job := range must(session.Jobs()) {
		fmt.Println(job.JobID, job.Command)
		must(session.EndJob(job.JobID))
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = new Sandbox(rootDir: ".");
var agent = new Agent { Name = "coder", Model = "openai:gpt-4o-mini", Preset = "coding", Sandbox = sandbox };
using var session = agent.StartSession();
var stream = session.Prompt("Start the dev server in the background.");
foreach (StreamEvent e in stream)
{
}
var result = stream.Result();
Console.WriteLine($"{result.BackgroundJobs.Count} jobs left by the run");
foreach (var job in session.Jobs())
{
    Console.WriteLine($"{job.JobId} {job.Command}");
    session.EndJob(job.JobId);
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var sandbox = new Sandbox(new SandboxOptions().withRootDir("."));
var agent = new Agent().withName("coder").withModel("openai:gpt-4o-mini").withPreset("coding").withSandbox(sandbox);
var session = agent.startSession();
var stream = session.prompt("Start the dev server in the background.");
for (StreamEvent e : stream) {
    // drain the turn
}
var result = stream.result();
System.out.println(result.getBackgroundJobs().size() + " jobs left by the run");
for (var job : session.jobs()) {
    System.out.println(job.getJobId() + " " + job.getCommand());
    session.endJob(job.getJobId());
}
session.close();
sandbox.close();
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
processes. Closing a non-isolated session ends the jobs it tracked. After an ish restart, a loaded session controls its jobs
through their supervisor again when it still answers; otherwise each recorded process is checked by its pid and start
time, and one that is still running can be ended.

If the supervisor cannot be started (for example, a `noexec` cache folder on macOS), shell calls still run
with weaker control: a `supervisor_fallback` warning event with the reason is emitted and listed in the run result's
`warnings`, and a job is the call's process group. Processes that left the group
(`setsid`) are not tracked, and after an ish restart earlier jobs cannot be reattached. On macOS and Windows the
details differ (macOS cannot track a process that left the session, Windows ends every process of a call when it times
out); processes ish does not track are never signalled. `ISH_JOB_SUPERVISOR` overrides the supervisor's
path; when that file is missing or not executable, the `bash` call fails instead of running with weaker control.

## Read-only mode

Read-only mode overrides any preset's tool list, `coding` included: only `read` and the search tools (`grep`, `glob`)
are mounted from the sandbox. `bash` is never mounted, because a shell can change files, and neither are `edit`, `write` or
`delete`. `ls`, `eval_code` and `delete` stay off even with their toggle on.

A read-only sandbox covers the sandbox's own tools only. Host and MCP tools you give the agent are still offered and still
run, also when they are not declared read-only, so leave out the ones that change files. In a session with the mode
`readonly`, a call to a tool that is not declared read-only is refused.

The sandbox refuses your own calls too: on a sandbox created with `read_only`, `write_file`, `edit_file`, `delete` and
`execute` fail with `permission_denied`.

The read-only declaration of a host or MCP tool is the host's promise; ish cannot see inside such a tool, so it trusts it.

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
