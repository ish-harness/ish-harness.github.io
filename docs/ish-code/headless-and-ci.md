---
id: headless-and-ci
title: Headless runs and CI
description: "Run ish code without a terminal: flags and ISH_* variables, exit statuses, the one-line JSON result, the trajectory and the settings record."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Headless runs and CI

`ish code run` runs one task without a terminal. A headless run never prompts or asks for approval, every tool runs
automatically, and the task text reaches the model exactly as written (`@path` mentions are not expanded). The
`ish` process makes no network call except to the model: no telemetry, no update checks, no catalog fetches, and the
web tools are off. (Commands the agent runs in its shell follow the network policy of the machine they run on.)

```sh
export OPENAI_API_KEY="..."
ish code run \
  --task-file ./task.md \
  --workspace ./workspace \
  --model my-model \
  --mode auto \
  --output-format json
```

`--task-file -` reads the task from standard input. Give either an inline task or `--task-file`, not both.

## Configuration: flags and `ISH_*` variables

Each setting is a flag and an environment variable with the same meaning. The flag wins when both are set.

| Flag | Variable | Default | Notes |
| :--- | :--- | :--- | :--- |
| `--model` | `ISH_MODEL` | `OPENAI_MODEL`, `AZURE_AI_MODEL`, then the built-in default | Passed as given. With `--provider-api` set, no `openai:`, `anthropic:` or `gemini:` prefix is stripped. |
| `--base-url` | `ISH_BASE_URL` | the provider's endpoint | |
| `--api-key-env` | `ISH_API_KEY_ENV` | the provider's usual variable | The *name* of the variable that holds the key. The key itself is never a flag. |
| `--provider-api` | `ISH_PROVIDER_API` | `chat-completions` | `chat-completions`, `responses`, `anthropic` or `gemini`. |
| `--effort` | `ISH_EFFORT` | unset (no effort field is sent) | Any string on Chat Completions and Responses; only the accepted values on Anthropic and Gemini. Another value exits with status 2 before any request. See [reasoning and effort](../integrations/reasoning-and-effort). |
| `--context-window` | `ISH_CONTEXT_WINDOW` | built-in table, else unknown | Unknown means no window trigger for [compaction](../context/conversation-compaction); only overflow recovery applies. |
| `--max-output-tokens` | `ISH_MAX_OUTPUT_TOKENS` | built-in table, else unknown | Unknown sends no reply limit, except on Anthropic, which requires one (8,192). |
| `--images` | `ISH_IMAGES` | built-in table, else `off` | `on` or `off`. |
| `--config-dir` | `ISH_CONFIG_DIR` | a fresh folder | When set, nothing is read from `$HOME`. |
| `--trajectory PATH` | `ISH_TRAJECTORY` | none; `/logs/agent/trajectory.json` when isolated | The ATIF trajectory, rewritten after every step. |
| `--log-dir PATH` | `ISH_LOG_DIR` | none; `/logs/agent` when isolated | Logs are written to files here, never through `tee`. |
| `--isolated` | none | off | The host's statement that the run is inside a container or VM that exists for this task. See below. |
| `--workspace`, `-w` | none | current directory | Root of the workspace tools. |
| `--mode` | none | `auto` | `auto` or `readonly`. `ask` needs a terminal and is refused. |
| `--output-format` | none | `text` | `json` prints one line, the JSON result. |
| `--max-turns` | none | no cap | When set, the last allowed turn tells the model to stop using tools and summarize its work. |
| `--planner`, `--subagents`, `--skills`, `--context-tools` | none | off | Opt-in tools. The default request carries only `bash`, `read`, `edit` and `write`. |
| `--db PATH` | none | none | SQLite file for persistence. |

Model limits come from three places, in order: your flags (`--context-window`, `--max-output-tokens`, `--images`), a
table of known model ids built into ish (no network), and otherwise they stay unknown. Unknown stays unknown: no window
trigger, no reply limit sent (except Anthropic's 8,192), images off.

### `--isolated`

`--isolated` tells ish the process runs inside a container or VM that exists for this task (a benchmark's trial
container, CI, a devcontainer). It switches three behaviours together: the shell receives the process environment
(minus ish's credentials), ish's file tools may use absolute paths outside the workspace, and background jobs outlive
the run. See [shell, jobs and isolation](../coding/shell-and-jobs).

`ish code` refuses the flag unless it detects a container: `/.dockerenv`, `/run/.containerenv`, or a cgroup path that
names docker, containerd, kubepods or podman. Use `--isolated=force` for a VM it cannot detect.

## Result and exit status

With `--output-format json`, standard output holds one line, the JSON result, and nothing else. The result holds the
answer, the stop reason, the number of turns and the usage.

With the default `text` format, the answer streams to standard output and the same one-line JSON result is written to
`<log dir>/result.json`. When there is no log dir (the default when not isolated), it is the last line on standard
error. Either way, a runner can record the result without parsing logs.

| Exit status | Meaning |
| :--- | :--- |
| `0` | The run finished, whatever the stop reason: `end_turn`, `empty_final`, `max_turns`, `length_error` or `refusal`. The reason is in the JSON result. |
| `2` | Bad configuration or usage. |
| `3` | Provider failure after retries. |
| `4` | `context_overflow`: the mandatory part of the request cannot fit the model's window. |
| `130` | Interrupted by a signal. |

A run that stops at `max_turns` or `length_error` is still a finished run with status 0, so a script should read
`stop_reason` from the JSON line to tell a finished task from a capped one.

```sh
# Run, then read the stop reason without parsing logs.
ish code run --task-file ./task.md --output-format json > result.json
echo "exit status: $?"
```

An SDK reads the same reason from the result of `agent.run`:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(model="openai:gpt-4o-mini", preset="coding", max_turns=20)
result = agent.run("Say hello.")

# A run that hits its cap is still a finished run: read the reason to tell it from a completed task.
finished = result.stop_reason in ("end_turn", "empty_final")
print(result.stop_reason, "finished" if finished else "capped or stopped")
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ model: "openai:gpt-4o-mini", preset: "coding", max_turns: 20 });
const result = agent.run("Say hello.");

// A run that hits its cap is still a finished run: read the reason to tell it from a completed task.
const finished = result.stop_reason === "end_turn" || result.stop_reason === "empty_final";
console.log(result.stop_reason, finished ? "finished" : "capped or stopped");
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::StopReason;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new().model("openai:gpt-4o-mini").preset("coding").max_turns(20);
    let result = agent.run("Say hello.")?;

    // A run that hits its cap is still a finished run: read the reason to tell it from a completed task.
    let finished = result.stop_reason == StopReason::END_TURN || result.stop_reason == StopReason::EMPTY_FINAL;
    println!("{} {}", result.stop_reason.as_str(), if finished { "finished" } else { "capped or stopped" });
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
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Preset: "coding", MaxTurns: new(20)}
	result, err := agent.Run("Say hello.")
	if err != nil {
		panic(err)
	}

	// A run that hits its cap is still a finished run: read the reason to tell it from a completed task.
	finished := result.StopReason == types.StopReasonEndTurn || result.StopReason == types.StopReasonEmptyFinal
	if finished {
		fmt.Println(result.StopReason, "finished")
	} else {
		fmt.Println(result.StopReason, "capped or stopped")
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var agent = new Agent { Model = "openai:gpt-4o-mini", Preset = "coding", MaxTurns = 20 };
var result = agent.Run("Say hello.");

// A run that hits its cap is still a finished run: read the reason to tell it from a completed task.
var finished = result.StopReason == StopReason.EndTurn || result.StopReason == StopReason.EmptyFinal;
Console.WriteLine($"{result.StopReason} {(finished ? "finished" : "capped or stopped")}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.types.StopReason;

var agent = new Agent().withModel("openai:gpt-4o-mini").withPreset("coding").withMaxTurns(20);
var result = agent.run("Say hello.");

// A run that hits its cap is still a finished run: read the reason to tell it from a completed task.
var finished = result.getStopReason().equals(StopReason.END_TURN) || result.getStopReason().equals(StopReason.EMPTY_FINAL);
System.out.println(result.getStopReason() + " " + (finished ? "finished" : "capped or stopped"));
```

  </TabItem>
</Tabs>

## Trajectory

`--trajectory` (or `ISH_TRAJECTORY`) writes an ATIF v1.6 (`ATIF-v1.6`) trajectory (the format runners that drive a CLI agent read). The file is
written atomically after every step (a temporary file, then a rename), so a run killed mid-step leaves a file that
parses and holds every completed step. U+2028 and U+2029 and binary output are escaped. The trajectory, `result.json`
and the log in `--log-dir` are created with the usual permissions of your umask, like any file you ask for; ish's own
session store is readable by its owner only.

Stored tool outputs are kept in the first of these places that applies:

1. `<log dir>/tool-output` with `--log-dir`;
2. `<trajectory file>.tool-output`, beside the file, with `--trajectory`;
3. `<database file>.tool-output`, beside the file, with `--db`;
4. otherwise a private temporary folder, removed at the end of the run (kept when the run is isolated).

The first two follow your umask; the others are readable by their owner only. A place that cannot be used is skipped with
a warning.

The trajectory has full fidelity, independent of what the model saw: every tool call's full arguments and full result
(not the [capped inline view](../context/tool-output-management)), the model's reasoning, each compaction with its
summary, and each subagent's trajectory nested under the call that started it (`subagent_trajectory_ref`). Retried streams
(`stream_retry`) discard buffered text and reasoning from the superseded attempt so only the final attempt's text is
recorded. For a result that is not valid UTF-8,
the step holds the text with U+FFFD and a `raw_output_path` that names the full-output file, whose bytes are exact.

## Settings record

`ish code settings --format json` takes the same flags and `ISH_*` variables as `ish code run`, and prints a
machine-readable description of what that run will do: the preset, the prompt and its hash, the tool list, every
default with its value, the wire API, network use and the trajectory format. Each entry carries a `file:line`
reference into the ish-harness source tree, so any runner or audit record can quote it.

```sh
ish code settings --format json --model <model> --provider-api chat-completions --effort high \
  --context-window 262144 --max-output-tokens 32768 --isolated > settings.json
```

## In a container

```sh
# In a trial container: isolated, with the runner's own paths.
ish code run --task-file /task/instruction.md --workspace /app --isolated \
  --model my-model --base-url "$MODEL_URL" --api-key-env MODEL_KEY \
  --trajectory /logs/agent/trajectory.json --log-dir /logs/agent --output-format json
```

A background service the agent starts survives the run when `--isolated` is set, so a grader that runs after the
agent exits can call it. Every background job is also reported as an event (see [shell, jobs and isolation](../coding/shell-and-jobs)).

## Running a bounded agent from an SDK

The six SDKs run the same agent with the same defaults, so the same limits apply:

- `max_turns` caps the number of turns, and the run ends with stop reason `max_turns`.
- `max_cost_usd` caps spend; it needs the model's per-token prices and a cost rate provenance record.
- A read-only sandbox mounts only `read`, `grep` and `glob`, so the agent cannot change the workspace.

The sample below runs one bounded task with those limits and prints the answer, the stop reason and the usage:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

# The same limits as `ish code run`: the coding preset, a read-only sandbox and a turn cap.
agent = Agent(
    model="openai:gpt-4o-mini",
    preset="coding",
    max_turns=20,
    sandbox=Sandbox(root_dir=".", read_only=True),
)
result = agent.run("Summarize what this repository does.")
print(result.content)
print(result.stop_reason, result.prompt_tokens, result.completion_tokens, result.total_cost_usd > 0)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

// The same limits as `ish code run`: the coding preset, a read-only sandbox and a turn cap.
const agent = new Agent({
  model: "openai:gpt-4o-mini",
  preset: "coding",
  max_turns: 20,
  sandbox: new Sandbox({ root_dir: ".", read_only: true }),
});
const result = agent.run("Summarize what this repository does.");
console.log(result.content);
console.log(result.stop_reason, result.prompt_tokens, result.completion_tokens, result.total_cost_usd > 0);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    // The same limits as `ish code run`: the coding preset, a read-only sandbox and a turn cap.
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir(".").read_only(true))?;
    let agent = Agent::new().model("openai:gpt-4o-mini").preset("coding").max_turns(20).sandbox(&sandbox);
    let result = agent.run("Summarize what this repository does.")?;
    println!("{}", result.content);
    println!(
        "{} {} {} {}",
        result.stop_reason.as_str(),
        result.prompt_tokens,
        result.completion_tokens,
        result.total_cost_usd > 0.0
    );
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

func main() {
	// The same limits as `ish code run`: the coding preset, a read-only sandbox and a turn cap.
	sandbox, err := ish.NewSandbox(ish.SandboxOptions{RootDir: new("."), ReadOnly: true})
	if err != nil {
		panic(err)
	}
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Preset: "coding", MaxTurns: new(20), Sandbox: sandbox}
	result, err := agent.Run("Summarize what this repository does.")
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)
	fmt.Println(result.StopReason, result.PromptTokens, result.CompletionTokens, result.TotalCostUsd > 0)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

// The same limits as `ish code run`: the coding preset, a read-only sandbox and a turn cap.
var agent = new Agent
{
    Model = "openai:gpt-4o-mini",
    Preset = "coding",
    MaxTurns = 20,
    Sandbox = new Sandbox(rootDir: ".", readOnly: true),
};
var result = agent.Run("Summarize what this repository does.");
Console.WriteLine(result.Content);
Console.WriteLine($"{result.StopReason} {result.PromptTokens} {result.CompletionTokens} {result.TotalCostUsd > 0}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxOptions;

// The same limits as `ish code run`: the coding preset, a read-only sandbox and a turn cap.
var agent = new Agent()
    .withModel("openai:gpt-4o-mini")
    .withPreset("coding")
    .withMaxTurns(20)
    .withSandbox(new Sandbox(new SandboxOptions().withRootDir(".").withReadOnly(true)));
var result = agent.run("Summarize what this repository does.");
System.out.println(result.getContent());
System.out.println(result.getStopReason() + " " + result.getPromptTokens() + " " + result.getCompletionTokens() + " " + (result.getTotalCostUsd() > 0));
```

  </TabItem>
</Tabs>
