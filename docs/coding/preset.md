---
id: preset
title: The coding preset
description: "The coding preset of ish code: a short prompt, four tools (bash, read, edit, write) and no turn cap, and what an SDK agent gets from it."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# The `coding` preset

The `coding` preset is a ready-made agent configuration for working on code: a short system prompt, a lean tool set
and the shell settings that go with them. It is what [`ish code`](../ish-code) runs.

## In an SDK

In an SDK, `preset="coding"` removes the default cap of 20 turns. The rest you set on the agent:

- **Tools.** They come from the sandbox. An agent with a sandbox gets the same four tools as `ish code`, with or without the
  preset. An agent without a sandbox has none of them.
- **Prompt.** The [coding prompt](#the-prompt) and the workspace's instruction files are added by `ish code` only. Give
  the agent your own `instructions`.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

sandbox = Sandbox(root_dir=".")
agent = Agent(name="coder", model="openai:gpt-4o-mini", preset="coding", sandbox=sandbox)
result = agent.run("Which files are in the workspace root? Answer in one sentence.")
print(result.content)
print(result.stop_reason)
sandbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

const sandbox = new Sandbox({ root_dir: "." });
const agent = new Agent({ name: "coder", model: "openai:gpt-4o-mini", preset: "coding", sandbox });
const result = agent.run("Which files are in the workspace root? Answer in one sentence.");
console.log(result.content);
console.log(result.stop_reason);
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
    let result = agent.run("Which files are in the workspace root? Answer in one sentence.")?;
    println!("{}", result.content);
    println!("{}", result.stop_reason.as_str());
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
	result := must(agent.Run("Which files are in the workspace root? Answer in one sentence."))
	fmt.Println(result.Content)
	fmt.Println(result.StopReason)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var sandbox = new Sandbox(rootDir: ".");
var agent = new Agent { Name = "coder", Model = "openai:gpt-4o-mini", Preset = "coding", Sandbox = sandbox };
var result = agent.Run("Which files are in the workspace root? Answer in one sentence.");
Console.WriteLine(result.Content);
Console.WriteLine(result.StopReason);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

try (var sandbox = new Sandbox(new SandboxOptions().withRootDir("."))) {
  var agent = new Agent().withName("coder").withModel("openai:gpt-4o-mini").withPreset("coding").withSandbox(sandbox);
  var result = agent.run("Which files are in the workspace root? Answer in one sentence.");
  System.out.println(result.getContent());
  System.out.println(result.getStopReason().value());
}
```

  </TabItem>
</Tabs>

## The tool set

| Tool | Arguments | What it does |
| :--- | :--- | :--- |
| `bash` | `command`, optional `timeout` and `cwd` | Runs a command in a shell. Output goes to a file; long output is [capped inline](../context/tool-output-management). See [shell, jobs and isolation](./shell-and-jobs). |
| `read` | `path`, `offset`, `limit`, `byte_offset` | Reads a file with line numbers, up to 2,000 lines or 51,200 bytes per call, and says how to continue. |
| `edit` | `path`, `edits: [{old_string, new_string}]` | Applies one or several exact-text edits to a file. |
| `write` | `path`, `content` | Writes a whole file. |

That is all the default request carries. Fewer tools means a shorter prefix, fewer ways to call a tool wrongly and
less to cache.

### `read`

`read` numbers lines from 1 and cuts only at a UTF-8 character boundary. When there is more, the result ends with
`continue with offset=N`. A single line longer than the byte cap comes back in pieces; the result then ends with
`continue with offset=N byte_offset=B`. The model can page through any file to its last byte, including the stored
[full outputs](../context/tool-output-management) of earlier commands. An image file returns a text part naming the
path and size, then the image itself, if the model accepts images.

### `edit`

`edit` takes `path` and a list of `{old_string, new_string}` edits. A match must be exact; if it is not, a
whitespace-tolerant match is used only when it finds exactly one place. A successful edit shows the changed lines
(at most 800 characters). A failed one names every edit that was not found, shows the closest lines and says the file
is unchanged; the edits of one call are applied together or not at all, and edits to one file never run at the same
time.

### Argument names models use

Models often write a tool call with a slightly different name for an argument. The tools accept the common variants
(`file_path` or `filePath` for `path`, `cmd` for `command`, `old_str` for `old_string`, `contents` for `content`,
`cwd` or `workdir` for a `bash` working folder), but each tool's published schema lists one name per parameter.

## Options the preset leaves off

These are off in `coding`. With `ish code`, the flags `--planner`, `--subagents`, `--skills` and `--context-tools` turn on
the plan tool, child agents, the skills catalog and the tools of a context store.

In an SDK, `tool_toggles` turns on these tools of the agent's sandbox:

| Option | Adds |
| :--- | :--- |
| `grep`, `glob` | Search tools. In `coding` the model searches with `bash`; these are the tools [read-only mode](./shell-and-jobs#read-only-mode) mounts instead. |
| `ls`, `delete`, `eval_code` | A directory listing, file deletion and a code evaluator. |

The other members of `tool_toggles` (`planner`, `subagents`, `skills`, `context`) add no tools in an SDK. Give the agent
the object instead, as its `plan`, `subagents`, `skills` or `context`. See
[subagents and planning](../ish-code/subagents-and-planning).

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

agent = Agent(
    name="coder",
    model="openai:gpt-4o-mini",
    preset="coding",
    tool_toggles={"ls": True, "grep": True},
    sandbox=Sandbox(root_dir="."),
)
print(agent.run("List the workspace and say what to do next.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

const agent = new Agent({
  name: "coder",
  model: "openai:gpt-4o-mini",
  preset: "coding",
  tool_toggles: { ls: true, grep: true },
  sandbox: new Sandbox({ root_dir: "." }),
});
console.log(agent.run("List the workspace and say what to do next.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ToolToggles;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir("."))?;
    let agent = Agent::new()
        .name("coder")
        .model("openai:gpt-4o-mini")
        .preset("coding")
        .tool_toggles(ToolToggles::new().ls(true).grep(true))
        .sandbox(&sandbox);
    println!("{}", agent.run("List the workspace and say what to do next.")?.content);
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

func main() {
	sandbox, err := ish.NewSandbox(ish.SandboxOptions{RootDir: new(".")})
	if err != nil {
		panic(err)
	}
	defer sandbox.Close()
	agent := ish.Agent{
		Name:        new("coder"),
		Model:       "openai:gpt-4o-mini",
		Preset:      "coding",
		ToolToggles: types.ToolToggles{Ls: new(true), Grep: new(true)},
		Sandbox:     sandbox,
	}
	result, err := agent.Run("List the workspace and say what to do next.")
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var agent = new Agent
{
    Name = "coder",
    Model = "openai:gpt-4o-mini",
    Preset = "coding",
    ToolToggles = new ToolToggles { Ls = true, Grep = true },
    Sandbox = new Sandbox(rootDir: "."),
};
Console.WriteLine(agent.Run("List the workspace and say what to do next.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.ToolToggles;

var agent = new Agent()
    .withName("coder")
    .withModel("openai:gpt-4o-mini")
    .withPreset("coding")
    .withToolToggles(new ToolToggles().withLs(true).withGrep(true))
    .withSandbox(new Sandbox(new SandboxOptions().withRootDir(".")));
System.out.println(agent.run("List the workspace and say what to do next.").getContent());
```

  </TabItem>
</Tabs>

## The prompt

`ish code` sends a short prompt. It tells the model to:

- use the facts of the task and make independent calls together;
- check every stated requirement before finishing;
- respect ish's real limits (timeouts, the output cap, where the full output is);
- not download upstream sources or answers for the task, look for hidden tests or reference answers, or call another
  model or AI service.

These are words in the prompt. They add no model call and ish cannot stop the shell from reaching the network, which is
the job of the machine the run executes on. The [settings record](../ish-code/headless-and-ci#settings-record) states
this.

`ish code` also appends the workspace's `AGENTS.md`, `CLAUDE.md` and `.agents/AGENTS.md`, verbatim and in that order.
They come after the prompt. The workspace is the folder given with `--workspace`, otherwise the working directory.

## Other behaviours that come with the preset

- **No turn cap.** There is no limit unless you set one. When you do set `max_turns`, the last
  allowed turn tells the model to stop using tools and summarize, so a capped run still ends with an answer and stop reason `max_turns`.
- **No sampling overrides.** No temperature is sent unless you set one.
- **Compaction on.** See [compaction](../context/conversation-compaction).
- **Parallel calls.** Independent tool calls in one reply run together.

## Read-only coding agents

[Read-only mode](./shell-and-jobs#read-only-mode) overrides the preset's tool list: the sandbox gives the agent
`read`, `grep` and `glob` and nothing that can change a file. Tools you add yourself are not limited by it.
