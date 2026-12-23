---
id: migration
title: Migration guide
description: "What changed in ish-harness 0.2.1 (behaviour defaults, removed options, ish code, ish-server sessions) and what every 0.1.8 symbol became in 0.2.0."
slug: /migration
sidebar_position: 4
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Migration guide

This page lists what changes when you upgrade. The 0.2.1 section comes first, then the 0.2.0 section, which replaced the
request API of 0.1.x. Neither release keeps aliases, shims or deprecated names: a search for the old name in your code
finds every place to change.

## 0.2.0 → 0.2.1 \{#021-changes}

0.2.1 changes what an agent does by default, removes the request options that those defaults replace, types the usage
record, and moves the coding CLI into the `ish` binary. All six SDKs change together and keep the same generated surface
and the same defaults.

### Behaviour you will notice

| Area | 0.2.0 | 0.2.1 |
| :--- | :--- | :--- |
| Temperature | Sent by default (0.7 on `agent.run`, 0.2 on `ish-server` chat, 0 on `ish run`, 0.2 in the old `ish-code`) | **Not sent** unless you set one. A value you set is always sent, whatever the model name (earlier versions silently dropped it for some OpenAI reasoning model names). A provider that rejects it returns its error. |
| Compaction | Off; a 20-message trigger when enabled | **On by default**, triggered only when the next request would no longer fit the model's window. See [compaction](./context/conversation-compaction). |
| Turn cap | 20 in the engine, 25 in `ish-code` | **No cap in the `coding` preset**; set `max_turns` to cap. The last allowed turn asks the model to summarize. The generic default is unchanged. |
| Earlier reasoning | Never sent back; Anthropic thinking never requested | **Sent back on every turn**; effort is sent on every call. See [reasoning and effort](./integrations/reasoning-and-effort). |
| Large tool output | A 120-character preview and a handle, or options that were off | **Head and tail inline** (4,000 + 8,000 characters above 12,000), the whole output in a file the model can read. See [the output cap](./context/tool-output-management). |
| Shell | `/bin/sh`, environment cleared, 30 s, whole group killed on timeout | `bash`, a 300 s default timeout, only the call's own process group stopped, background jobs tracked. See [shell, jobs and isolation](./coding/shell-and-jobs). |
| Model calls | A 120 s total deadline; 3 retries | Streaming for every call, connect/headers/idle limits and 5 retries. See [retries and timeouts](./integrations/retries-and-timeouts). |
| Messy replies | Malformed arguments became `{}`, an empty reply ended the run | The model is told what was wrong and the run continues. |
| Cancelling a run | Raises `stream_cancelled` | Returns a result with `stop_reason` `cancelled`. A tool function that ignores the cancel is given 10 seconds, then recorded as failed. Closing or dropping a stream cancels its run. |
| Run totals and budgets | The run's own replies | Also compaction summaries, failed attempts, subagents, host subagents and background jobs that pass on their `delegation` (jobs until the launching run returns). Under `max_cost_usd` an unpriced call is the error `model_usage_error`. |
| `stream_retry` | — | `attempt` is the new attempt's number, counted from 1: the first retry is `attempt` 2. |
| HTTP servers | Any request with the token was served | `serve_http` and `HttpServer` refuse requests from browser pages of other sites (403) and bodies that are not `application/json` (415). Send `Content-Type: application/json` with every body. They also read requests strictly: see [how requests are read](./integrations/server#how-requests-are-read). |
| Redirects from a model or MCP endpoint | Followed | An error that says where the redirect goes. Set the URL it names. See [retries and timeouts](./integrations/retries-and-timeouts#retries). |
| `timeout` on a model configuration | Could be retried as a network error | One limit per attempt. When it passes, the call ends with an error and is not retried. |
| History passed to a run | An unpaired tool call or result was refused by the provider | Refused before the first request with `invalid_argument` (`details.kind` `invalid_history`). See [the history rules](./primitives/agents#pass-a-history). |
| History of a cancelled run | — | Every tool call has a result, so the history can be sent again as it is. |
| Subagents that stop early | An empty or partial text was a normal result | A failed `task` call that says why (turn limit, length limit or empty reply). |
| MCP over HTTP | — | Streamable HTTP (revision 2025-11-25). A session MCP server with transport `sse` is refused with `invalid_request`; use `http`. A tool result marked `isError` is a failed call. A trailing `/` of the URL is kept, and headers that ish sets itself (`Accept`, `Mcp-Session-Id` and others) are refused in `headers`. See [MCP](./integrations/protocols/mcp). |
| MCP tool named like another tool of the agent | Hid it or was hidden | Offered as `<name>_` and 16 hexadecimal digits. |
| Environment of a stdio MCP server | A few system variables | The variables of a non-isolated shell, without ish's provider keys and proxy variables. Pass a proxy through `env`. |
| Gemini key | In the `?key=` query parameter | In the `x-goog-api-key` header. A proxy in front of Gemini must pass it on. |
| TLS in the bundled Linux libraries | The system's OpenSSL | rustls with the system's root certificates, glibc 2.28 or newer. OpenSSL configuration and FIPS mode no longer apply, and TLS 1.0 and 1.1 are not supported. |

The agent below sets the temperature that 0.2.0 sent on its own, and the next one caps a `coding` agent and reads why it
stopped.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, ModelConfig

# 0.2.0 sent a temperature of 0.7 on every run without being asked; 0.2.1 sends none.
# To keep the old sampling, set it on the model.
model = ModelConfig(provider="openai_chat", name="gpt-4o-mini", temperature=0.7)
agent = Agent(model_config=model, instructions="Answer in one word.")
print(agent.run("Name a colour.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

// 0.2.0 sent a temperature of 0.7 on every run without being asked; 0.2.1 sends none.
// To keep the old sampling, set it on the model.
const model = { provider: "openai_chat", name: "gpt-4o-mini", temperature: 0.7 };
const agent = new Agent({ model_config: model, instructions: "Answer in one word." });
console.log(agent.run("Name a colour.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, ModelConfig, ProviderKind};

fn main() -> Result<(), Error> {
    // 0.2.0 sent a temperature of 0.7 on every run without being asked; 0.2.1 sends none.
    // To keep the old sampling, set it on the model.
    let model = ModelConfig::new().provider(ProviderKind::OPENAI_CHAT).name("gpt-4o-mini").temperature(0.7);
    let agent = Agent::new().model_config(model).instructions("Answer in one word.");
    println!("{}", agent.run("Name a colour.")?.content);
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
	// 0.2.0 sent a temperature of 0.7 on every run without being asked; 0.2.1 sends none.
	// To keep the old sampling, set it on the model.
	agent := ish.Agent{
		ModelConfig: &ish.ModelConfig{
			Provider:    new(ish.ProviderKindOpenaiChat),
			Name:        new("gpt-4o-mini"),
			Temperature: new(0.7),
		},
		Instructions: new("Answer in one word."),
	}
	result, err := agent.Run("Name a colour.")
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

// 0.2.0 sent a temperature of 0.7 on every run without being asked; 0.2.1 sends none.
// To keep the old sampling, set it on the model.
var agent = new Agent
{
    ModelConfig = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini", Temperature = 0.7 },
    Instructions = "Answer in one word.",
};
Console.WriteLine(agent.Run("Name a colour.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;

// 0.2.0 sent a temperature of 0.7 on every run without being asked; 0.2.1 sends none.
// To keep the old sampling, set it on the model.
var model = new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini").withTemperature(0.7);
var agent = new Agent().withModelConfig(model).withInstructions("Answer in one word.");
System.out.println(agent.run("Name a colour.").getContent());
```

  </TabItem>
</Tabs>

The `coding` preset has no turn cap. Set `max_turns` to add one, and read the reason a run ended from `stop_reason`:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Sandbox

# The coding preset has no turn cap; max_turns adds one. The last allowed turn asks the model to summarize.
agent = Agent(
    model="openai:gpt-4o-mini",
    preset="coding",
    max_turns=8,
    sandbox=Sandbox(root_dir=".", read_only=True),
)
result = agent.run("Which files are in the workspace?")
print(result.stop_reason)  # end_turn, or max_turns when the cap was reached
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Sandbox } from "ish-harness";

// The coding preset has no turn cap; max_turns adds one. The last allowed turn asks the model to summarize.
const agent = new Agent({
  model: "openai:gpt-4o-mini",
  preset: "coding",
  max_turns: 8,
  sandbox: new Sandbox({ root_dir: ".", read_only: true }),
});
const result = agent.run("Which files are in the workspace?");
console.log(result.stop_reason); // end_turn, or max_turns when the cap was reached
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    // The coding preset has no turn cap; max_turns adds one. The last allowed turn asks the model to summarize.
    let sandbox = Sandbox::new(SandboxOptions::new().root_dir(".").read_only(true))?;
    let agent = Agent::new().model("openai:gpt-4o-mini").preset("coding").max_turns(8).sandbox(&sandbox);
    let result = agent.run("Which files are in the workspace?")?;
    println!("{}", result.stop_reason.as_str()); // end_turn, or max_turns when the cap was reached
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
	// The coding preset has no turn cap; max_turns adds one. The last allowed turn asks the model to summarize.
	sandbox, err := ish.NewSandbox(ish.SandboxOptions{RootDir: new("."), ReadOnly: true})
	if err != nil {
		panic(err)
	}
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Preset: "coding", MaxTurns: new(8), Sandbox: sandbox}
	result, err := agent.Run("Which files are in the workspace?")
	if err != nil {
		panic(err)
	}
	fmt.Println(result.StopReason) // end_turn, or max_turns when the cap was reached
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

// The coding preset has no turn cap; max_turns adds one. The last allowed turn asks the model to summarize.
var agent = new Agent
{
    Model = "openai:gpt-4o-mini",
    Preset = "coding",
    MaxTurns = 8,
    Sandbox = new Sandbox(rootDir: ".", readOnly: true),
};
var result = agent.Run("Which files are in the workspace?");
Console.WriteLine(result.StopReason); // end_turn, or max_turns when the cap was reached
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxOptions;

// The coding preset has no turn cap; max_turns adds one. The last allowed turn asks the model to summarize.
var agent = new Agent()
    .withModel("openai:gpt-4o-mini")
    .withPreset("coding")
    .withMaxTurns(8)
    .withSandbox(new Sandbox(new SandboxOptions().withRootDir(".").withReadOnly(true)));
var result = agent.run("Which files are in the workspace?");
System.out.println(result.getStopReason()); // end_turn, or max_turns when the cap was reached
```

  </TabItem>
</Tabs>

### Removed request options

`AgentRunRequest` and every SDK lose the options that the new defaults replace. They are not renamed; delete them.

| Removed | Replaced by |
| :--- | :--- |
| `compaction_turn_threshold`, `context_compaction` | `compaction` (on or off) and the optional `compaction_ceiling` |
| `auto_virtualize`, `virtualize_threshold`, `context_offload` | The [output cap](./context/tool-output-management), always on |
| `tombstone_observations`, `tombstone_threshold` | Nothing: older tool results are never shortened between compactions |
| `model.supports_temperature` | Nothing: a temperature you set is always sent |

`context_window_tokens` and `anthropic_prompt_caching` stay; `anthropic_prompt_caching` is now on by default when the
provider is Anthropic. The `nano` preset is now `max_turns` of at most 10 with compaction on.

An agent that enabled compaction by turn count now names its window instead:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

# 0.2.0: Agent(..., context_compaction=True, compaction_turn_threshold=20) compacted after 20 messages.
# 0.2.1: compaction is on and runs when the next request would not fit the model's window.
# Say how large that window is, or turn compaction off with compaction=False.
agent = Agent(model="openai:gpt-4o-mini", compaction=True, context_window_tokens=128_000)
print(agent.run("Say hello.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

// 0.2.0: new Agent({ context_compaction: true, compaction_turn_threshold: 20 }) compacted after 20 messages.
// 0.2.1: compaction is on and runs when the next request would not fit the model's window.
// Say how large that window is, or turn compaction off with compaction: false.
const agent = new Agent({ model: "openai:gpt-4o-mini", compaction: true, context_window_tokens: 128_000 });
console.log(agent.run("Say hello.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    // 0.2.0: .context_compaction(true).compaction_turn_threshold(20) compacted after 20 messages.
    // 0.2.1: compaction is on and runs when the next request would not fit the model's window.
    // Say how large that window is, or turn compaction off with .compaction(false).
    let agent = Agent::new().model("openai:gpt-4o-mini").compaction(true).context_window_tokens(128_000);
    println!("{}", agent.run("Say hello.")?.content);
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
	// 0.2.0: ContextCompaction and CompactionTurnThreshold compacted after 20 messages.
	// 0.2.1: compaction is on and runs when the next request would not fit the model's window.
	// Say how large that window is, or turn compaction off with Compaction: new(false).
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Compaction: new(true), ContextWindowTokens: new(128_000)}
	result, err := agent.Run("Say hello.")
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

// 0.2.0: ContextCompaction and CompactionTurnThreshold compacted after 20 messages.
// 0.2.1: compaction is on and runs when the next request would not fit the model's window.
// Say how large that window is, or turn compaction off with Compaction = false.
var agent = new Agent { Model = "openai:gpt-4o-mini", Compaction = true, ContextWindowTokens = 128_000 };
Console.WriteLine(agent.Run("Say hello.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;

// 0.2.0: withContextCompaction(true) and withCompactionTurnThreshold(20) compacted after 20 messages.
// 0.2.1: compaction is on and runs when the next request would not fit the model's window.
// Say how large that window is, or turn compaction off with withCompaction(false).
var agent = new Agent().withModel("openai:gpt-4o-mini").withCompaction(true).withContextWindowTokens(128_000);
System.out.println(agent.run("Say hello.").getContent());
```

  </TabItem>
</Tabs>

### Typed `ModelUsage`

`ModelUsage` types all of its 11 fields in every SDK, including cached and cache-write tokens, reasoning tokens and the
cost fields. In 0.2.0 only two were typed and the rest were reachable through a hidden extra member. Read them as
ordinary members.

Read the cached tokens, reasoning tokens and cost of each model call from the usage records of a result:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(model="openai:gpt-4o-mini")
result = agent.run("Say hello.")
for usage in result.model_usages or []:
    print(usage.provider, usage.model)
    print(usage.cached_prompt_tokens, usage.cache_write_tokens, usage.reasoning_tokens)
    print(usage.estimated_cost_usd is not None and usage.estimated_cost_usd > 0)
print(result.total_cost_usd > 0)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ model: "openai:gpt-4o-mini" });
const result = agent.run("Say hello.");
for (const usage of result.model_usages ?? []) {
  console.log(usage.provider, usage.model);
  console.log(usage.cached_prompt_tokens, usage.cache_write_tokens, usage.reasoning_tokens);
  console.log((usage.estimated_cost_usd ?? 0) > 0);
}
console.log(result.total_cost_usd > 0);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new().model("openai:gpt-4o-mini");
    let result = agent.run("Say hello.")?;
    for usage in result.model_usages.unwrap_or_default() {
        println!("{} {}", usage.provider.unwrap_or_default(), usage.model.unwrap_or_default());
        println!(
            "{} {} {}",
            usage.cached_prompt_tokens.unwrap_or_default(),
            usage.cache_write_tokens.unwrap_or_default(),
            usage.reasoning_tokens.unwrap_or_default()
        );
        println!("{}", usage.estimated_cost_usd.unwrap_or_default() > 0.0);
    }
    println!("{}", result.total_cost_usd > 0.0);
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

func orZero[T int | float64](value *T) T {
	if value == nil {
		return 0
	}
	return *value
}

func main() {
	agent := ish.Agent{Model: "openai:gpt-4o-mini"}
	result, err := agent.Run("Say hello.")
	if err != nil {
		panic(err)
	}
	for _, usage := range *result.ModelUsages {
		fmt.Println(*usage.Provider, *usage.Model)
		fmt.Println(orZero(usage.CachedPromptTokens), orZero(usage.CacheWriteTokens), orZero(usage.ReasoningTokens))
		fmt.Println(orZero(usage.EstimatedCostUsd) > 0)
	}
	fmt.Println(result.TotalCostUsd > 0)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Model = "openai:gpt-4o-mini" };
var result = agent.Run("Say hello.");
foreach (var usage in result.ModelUsages ?? [])
{
    Console.WriteLine($"{usage.Provider} {usage.Model}");
    Console.WriteLine($"{usage.CachedPromptTokens ?? 0} {usage.CacheWriteTokens ?? 0} {usage.ReasoningTokens ?? 0}");
    Console.WriteLine((usage.EstimatedCostUsd ?? 0) > 0);
}
Console.WriteLine(result.TotalCostUsd > 0);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import java.util.List;

var agent = new Agent().withModel("openai:gpt-4o-mini");
var result = agent.run("Say hello.");
for (var usage : result.getModelUsages() == null ? List.<io.github.ishharness.types.ModelUsage>of() : result.getModelUsages()) {
  System.out.println(usage.getProvider() + " " + usage.getModel());
  System.out.println(usage.getCachedPromptTokens() + " " + usage.getCacheWriteTokens() + " " + usage.getReasoningTokens());
  System.out.println(usage.getEstimatedCostUsd() != null && usage.getEstimatedCostUsd() > 0);
}
System.out.println(result.getTotalCostUsd() > 0);
```

  </TabItem>
</Tabs>

### Other public surface changes

- `ChatMessage.content` is a list of typed parts (`text`, `image`, `reasoning`) instead of a string, and tool results are
  lists of parts. A plain string is no longer accepted.
- `warnings` on a run result is a list of `Warning` values (`code`, `message`) instead of strings, and the result gains
  `stop_reason` and `background_jobs`. `ApprovalRequiredDetails.history` is typed.
- `AcpServer` and `serve_rpc` are replaced by `agent.serve_acp()`, `agent.serve_http(...)` and the `AgentSession` handle
  (`agent.start_session`, `agent.load_session`). See [events and sessions](./ui/events-and-sessions).
- `Context.storage_directory` is the method `storage_directory()` in all six SDKs (Python and TypeScript changed from a
  property).
- Handles you construct directly are created eagerly: construction runs the setup and fails on bad configuration. In Go
  the struct literal becomes `New<Type>`, in Rust `::new()` returns a `Result`, and in Java the `.with<Member>` setters
  on a handle become a `<Type>Options` value. Calls after `close` fail with `HandleClosed`.
- `read_skill` for an unknown skill returns the same result through every SDK.
- `McpClient.call_tool` returns a `McpTransportCallToolResponse` record instead of a string: read `.text` for the text
  you had before (`.Text` in Go and C#, `getText()` in Java), and `parts` for the content in order, images included.
- New members: `StreamEvent.attempt`; `AsyncJob.usage` (`JobUsage` with `total` and `in_launching_run`, each a
  `UsageCounts`); `DelegationState.usage_scope`; `FleetSubagentRequest.delegation`, which a `Fleet` function passes to
  the agent run it starts; `Tool.result_parts_field`, the operation-result member that holds content parts for the
  model.
- New error codes: `job_not_ended` (HTTP 409, JSON-RPC -32603, `JobNotEndedError`) when a background job cannot be
  ended, and `chunk_refused` (`ChunkRefusedError`) when a chunk your model function streams is refused (`reason`
  `unknown_request`, `request_finished` or `invalid_text`). The session error table has eleven codes.
- A handle you do not close is released when its object is garbage-collected, and kept while a session, stream, eval
  run, fleet, server or call still uses it. `close()` is unchanged; in Java, close a stream you leave early.
- New options: `preserve_thinking`, `headers_timeout`, `idle_timeout` and `images` on the model config, `isolated` on
  the sandbox, and `compaction`, `compaction_ceiling` and `tool_toggles` on the agent.
- `sandbox.tools` returns the new tool set (`bash`, `read`, `edit`, `write`, `grep`, `glob`, `ls`, `delete`,
  `eval_code`) with their new schemas. `Sandbox.read_file`, `write_file`, `edit_file` and `execute` keep their names.
- On a sandbox created with `read_only`, the direct calls that write or run a command fail with `permission_denied`, like
  the tools. `Sandbox.read_file` refuses anything that is not a regular file.
- `Sandbox.grep` takes `pattern` (it was `query`), searches dotfiles, skips binary files and version-control folders, and
  stops at 20,000 files, 256 MiB or 30 seconds. `Sandbox.glob` matches by path segment, so `*` no longer crosses a `/`;
  use `**`. See [the file tools](./coding/shell-and-jobs#the-workspace-boundary-covers-ishs-file-tools-not-the-shell).
- `Permissions.check_tool_call` and `check_file_tool` know the built-in tools by their new names, and check any other name
  as an operation of that name. Replace `read_file`, `write_file` and `edit_file` in your calls by `read`, `write` and
  `edit`. With the default mode `deny`, a tool of your own now needs a rule. See
  [operations of the built-in tools](./api-reference/permissions#operations-of-the-built-in-tools).
- A model can set only the parameters a tool declares. A tool of your own with an `operation` must declare its parameters,
  and host settings go in its `base_payload`.
- Events: `tool_start` no longer carries `history`, and `usage` is also sent for summary calls and for billed attempts that
  failed. `tool_end` carries the result the model sees and `raw_output_path`; read that file for the whole output.
- In Go, stream loops take two values: `for event, err := range stream.Events()`. An error comes once, closes the stream and
  ends the loop.

Constructing a handle runs its setup. A bad option fails at the constructor with the Rust error, and there is no separate open step:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Sandbox, errors

try:
    Sandbox(default_timeout=-1.0)  # the constructor runs the Rust creator, so a bad option fails here
except errors.InvalidArgumentError as error:
    print("construction failed:", error.code)

sandbox = Sandbox(root_dir=".")  # built when constructed: nothing to open first
print("ready")
sandbox.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Sandbox, errors } from "ish-harness";

try {
  new Sandbox({ default_timeout: -1.0 }); // the constructor runs the Rust creator, so a bad option fails here
} catch (error) {
  if (!(error instanceof errors.InvalidArgumentError)) throw error;
  console.log("construction failed:", error.code);
}

const sandbox = new Sandbox({ root_dir: "." }); // built when constructed: nothing to open first
console.log("ready");
sandbox.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Sandbox, SandboxOptions};

fn main() -> Result<(), Error> {
    // Sandbox::new runs the Rust creator, so a bad option fails here.
    match Sandbox::new(SandboxOptions::new().default_timeout(-1.0)) {
        Err(Error::InvalidArgument(error)) => println!("construction failed: {}", error.code().unwrap_or_default()),
        Err(error) => return Err(error),
        Ok(_) => {}
    }

    let sandbox = Sandbox::new(SandboxOptions::new().root_dir("."))?; // built when constructed: nothing to open first
    println!("ready");
    sandbox.close()?;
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

func main() {
	// ish.NewSandbox runs the Rust creator, so a bad option fails here.
	if _, err := ish.NewSandbox(ish.SandboxOptions{DefaultTimeout: new(-1.0)}); err != nil {
		invalid, ok := errors.AsType[*isherrors.InvalidArgumentError](err)
		if !ok {
			panic(err)
		}
		fmt.Println("construction failed:", *invalid.Code())
	}

	sandbox, err := ish.NewSandbox(ish.SandboxOptions{RootDir: new(".")}) // built when constructed: nothing to open first
	if err != nil {
		panic(err)
	}
	fmt.Println("ready")
	sandbox.Close()
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Errors;

try
{
    new Sandbox(defaultTimeout: -1.0); // the constructor runs the Rust creator, so a bad option fails here
}
catch (InvalidArgumentError error)
{
    Console.WriteLine($"construction failed: {error.Code}");
}

using var sandbox = new Sandbox(rootDir: "."); // built when constructed: nothing to open first
Console.WriteLine("ready");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Sandbox;
import io.github.ishharness.SandboxOptions;
import io.github.ishharness.errors.InvalidArgumentError;

try {
  new Sandbox(new SandboxOptions().withDefaultTimeout(-1.0)); // the constructor runs the Rust creator, so a bad option fails here
} catch (InvalidArgumentError error) {
  System.out.println("construction failed: " + error.getCode());
}

var sandbox = new Sandbox(new SandboxOptions().withRootDir(".")); // built when constructed: nothing to open first
System.out.println("ready");
sandbox.close();
```

  </TabItem>
</Tabs>

`AcpServer.serve_rpc` answered one request. The agent now serves the whole protocol, tools included, on standard input and output:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```python
from ish import Agent, Tool


def echo(arguments, cancellation):
    return arguments["text"]


agent = Agent(
    model="openai:gpt-4o-mini",
    tools=[Tool("echo", "Echo the text back.", "text: string", echo)],
)
# 0.2.0: AcpServer().serve_rpc(request_json, [echo_tool]) answered one JSON-RPC request.
# 0.2.1: the agent serves the whole protocol on stdin and stdout until the editor disconnects.
agent.serve_acp()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```typescript
import { Agent, Tool } from "ish-harness";

const echo = new Tool("echo", "Echo the text back.", "text: string", (args: Record<string, unknown>) => String(args.text));
const agent = new Agent({ model: "openai:gpt-4o-mini", tools: [echo] });
// 0.2.0: new AcpServer().serveRpc(requestJson, [echo]) answered one JSON-RPC request.
// 0.2.1: the agent serves the whole protocol on stdin and stdout until the editor disconnects.
agent.serveAcp();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{Map, Value};

fn main() -> Result<(), Error> {
    let echo = Tool::new("echo", "Echo the text back.", "text: string", |args: Map<String, Value>, _: Cancellation| {
        Ok(args["text"].clone())
    });
    let agent = Agent::new().model("openai:gpt-4o-mini").tools([&echo]);
    // 0.2.0: AcpServer::new().serve_rpc(request_json, [&echo]) answered one JSON-RPC request.
    // 0.2.1: the agent serves the whole protocol on stdin and stdout until the editor disconnects.
    agent.serve_acp()?;
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```go
package main

import "github.com/ish-harness/ish-harness/sdks/go/ish"

func echoText(args map[string]any, _ *ish.Cancellation) (any, error) { return args["text"], nil }

func main() {
	echo := ish.Tool{Name: "echo", Description: "Echo the text back.", Parameters: "text: string", Function: echoText}
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Tools: []ish.Tool{echo}}
	// 0.2.0: (&ish.AcpServer{}).ServeRpc(requestJSON, []ish.Tool{echo}) answered one JSON-RPC request.
	// 0.2.1: the agent serves the whole protocol on stdin and stdout until the editor disconnects.
	if err := agent.ServeAcp(); err != nil {
		panic(err)
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```csharp
using System.Text.Json.Nodes;
using Ish.Harness;

static object EchoText(JsonObject args, Cancellation c) => (string)args["text"]!;

var echo = new Tool("echo", "Echo the text back.", "text: string", EchoText);
var agent = new Agent { Model = "openai:gpt-4o-mini", Tools = [echo] };
// 0.2.0: new AcpServer().ServeRpc(requestJson, [echo]) answered one JSON-RPC request.
// 0.2.1: the agent serves the whole protocol on stdin and stdout until the editor disconnects.
agent.ServeAcp();
```

  </TabItem>
  <TabItem value="java" label="Java">

{/* ish:no-run: serve_acp reads the editor's JSON-RPC from standard input and never returns until it closes */}
```java
import io.github.ishharness.Agent;
import io.github.ishharness.Tool;
import java.util.List;

var echo = new Tool("echo", "Echo the text back.", "text: string", (args, c) -> args.get("text").asText());
var agent = new Agent().withModel("openai:gpt-4o-mini").withTools(List.of(echo));
// 0.2.0: new AcpServer().serveRpc(requestJson, List.of(echo)) answered one JSON-RPC request.
// 0.2.1: the agent serves the whole protocol on stdin and stdout until the editor disconnects.
agent.serveAcp();
```

  </TabItem>
</Tabs>

### `ish-code` is now `ish code`

The coding CLI left its own repository and is the `ish code` subcommand of the single `ish` binary.

| 0.2.0 | 0.2.1 |
| :--- | :--- |
| `curl … ish-code/main/install.sh \| sh` | `cargo install ish-cli`, or the release tarball |
| `ish-code run --task-file t.md` | `ish code run --task-file t.md` |
| `ish-code eval`, `ish-code serve-acp`, `ish-code serve-mcp` | `ish code eval`, `ish code serve-acp`, `ish code serve-mcp` |
| Defaults: temperature 0.2, 25 turns, about 25 tools | The `coding` preset: no temperature, no cap, `bash`, `read`, `edit`, `write` |
| `--subagents` and `--planner` on by default | Off; opt in with `--planner`, `--subagents`, `--skills`, `--context-tools` |

Headless runs gain `ISH_*` variables for every setting, `--isolated`, `--trajectory`, `--log-dir`, exit statuses
`0`, `2`, `3`, `4` and `130`, a one-line JSON result and `ish code settings`. See [headless runs](./ish-code/headless-and-ci).
`ish run --mode readonly` mounts `read`, `grep` and `glob`.

### `ish-server`: `/api/chat/stream` is replaced

`ish-server`'s `/api/chat/stream` and its chat-side approvals are replaced by the `/api/sessions/*` routes: start a
session, `prompt` it, and use the `events`, `cancel`, `permissions`, `mode`, `config` and `jobs` routes. The stream now
carries every core event with `id:` lines and supports `Last-Event-ID`. `/api/approvals` stays for durable snapshot and
workflow approvals. `ish-studio` is not changed in 0.2.1, so its chat stops working against a 0.2.1 `ish-server` until a
later Studio release; its sessions and approvals views keep working. See [HTTP routes](./ui/http-routes-and-errors).

A client that starts a session, sends a prompt, loses the connection and resumes with `Last-Event-ID` uses only its language's
standard HTTP library. The program serves its own agent with `serve_http` on port 0:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
import json
import urllib.request

from ish import Agent


def call(method, url, body=None, headers=None):
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(url, data, {"Content-Type": "application/json", **(headers or {})}, method=method)
    return urllib.request.urlopen(request)


def frames(response):
    """Yield the (id, event) pair of every SSE frame of a response."""
    frame_id, name = None, None
    for raw in response:
        line = raw.decode().rstrip("\n")
        if line.startswith("id:"):
            frame_id = int(line[3:])
        elif line.startswith("event:"):
            name = line[6:].strip()
        elif line == "" and name:
            yield frame_id, name
            frame_id, name = None, None


agent = Agent(name="assistant", model="openai:gpt-4o-mini", instructions="Answer briefly.")
with agent.serve_http(port=0) as server:
    sessions = server.address().url + "/api/sessions"
    session = sessions + "/" + json.load(call("POST", sessions, {}))["session_id"]

    # Start a turn and read its stream up to event 2, then drop the connection mid-turn.
    prompt = call("POST", session + "/prompt", {"text": "Say hello."})
    for frame_id, name in frames(prompt):
        print("received", frame_id, name)
        if frame_id == 2:
            break
    prompt.close()
    print("dropped after 2")

    # Reconnect with Last-Event-ID: the stream continues at 3, with no gap and no repeat.
    resume = call("GET", session + "/events", headers={"Last-Event-ID": "2"})
    for frame_id, name in frames(resume):
        print("resumed", frame_id, name)
        if name == "turn_end":
            break
    resume.close()

    call("DELETE", session).close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

async function* frames(response: Response): AsyncGenerator<{ id: number; event: string }> {
  const decoder = new TextDecoder();
  let buffer = "";
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    buffer += decoder.decode(chunk, { stream: true });
    for (let end = buffer.indexOf("\n\n"); end >= 0; end = buffer.indexOf("\n\n")) {
      const lines = buffer.slice(0, end).split("\n");
      buffer = buffer.slice(end + 2);
      const id = lines.find((line) => line.startsWith("id:"));
      const event = lines.find((line) => line.startsWith("event:"));
      if (id && event) yield { id: Number(id.slice(3)), event: event.slice(6).trim() };
    }
  }
}

const agent = new Agent({ name: "assistant", model: "openai:gpt-4o-mini", instructions: "Answer briefly." });
const server = agent.serveHttp({ port: 0 });
try {
  const base = server.address().url;
  const json = { "Content-Type": "application/json" };

  const created = await fetch(`${base}/api/sessions`, { method: "POST", headers: json, body: "{}" });
  const sessionId = ((await created.json()) as { session_id: string }).session_id;

  // Start a turn and read its stream up to event 2, then drop the connection mid-turn.
  const dropped = new AbortController();
  const prompt = await fetch(`${base}/api/sessions/${sessionId}/prompt`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ text: "Say hello." }),
    signal: dropped.signal,
  });
  for await (const { id, event } of frames(prompt)) {
    console.log("received", id, event);
    if (id === 2) break;
  }
  dropped.abort();
  console.log("dropped after 2");

  // Reconnect with Last-Event-ID: the stream continues at 3, with no gap and no repeat.
  const resumed = new AbortController();
  const resume = await fetch(`${base}/api/sessions/${sessionId}/events`, {
    headers: { "Last-Event-ID": "2" },
    signal: resumed.signal,
  });
  for await (const { id, event } of frames(resume)) {
    console.log("resumed", id, event);
    if (event === "turn_end") break;
  }
  resumed.abort();

  await fetch(`${base}/api/sessions/${sessionId}`, { method: "DELETE" });
} finally {
  server.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::error::Error;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpStream;

use ish_harness::types::{SessionHttpServerOptions, SessionServeHttpRequest};
use ish_harness::Agent;

/// Sends one request and returns the reader positioned after the response head.
fn send(port: i64, method: &str, path: &str, extra: &str, body: &str) -> Result<BufReader<TcpStream>, Box<dyn Error>> {
    let mut stream = TcpStream::connect(("127.0.0.1", port as u16))?;
    write!(
        stream,
        "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\nContent-Type: application/json\r\nContent-Length: {}\r\n{extra}\r\n{body}",
        body.len()
    )?;
    let mut reader = BufReader::new(stream);
    let mut line = String::new();
    while reader.read_line(&mut line)? > 2 {
        line.clear();
    }
    Ok(reader)
}

/// Prints every SSE frame (one chunk each) until `stop` returns true, then drops the connection.
fn follow(mut reader: BufReader<TcpStream>, label: &str, stop: impl Fn(&str, &str) -> bool) -> Result<(), Box<dyn Error>> {
    loop {
        let mut size = String::new();
        reader.read_line(&mut size)?;
        let size = usize::from_str_radix(size.trim(), 16)?;
        if size == 0 {
            return Ok(());
        }
        let mut chunk = vec![0; size + 2];
        reader.read_exact(&mut chunk)?;
        let frame = String::from_utf8_lossy(&chunk[..size]).into_owned();
        let field = |name: &str| frame.lines().find_map(|line| line.strip_prefix(name)).map(|value| value.trim().to_string());
        if let (Some(id), Some(event)) = (field("id:"), field("event:")) {
            println!("{label} {id} {event}");
            if stop(&id, &event) {
                return Ok(());
            }
        }
    }
}

fn main() -> Result<(), Box<dyn Error>> {
    let agent = Agent::new().name("assistant").model("openai:gpt-4o-mini").instructions("Answer briefly.");
    let options = SessionServeHttpRequest::new().options(SessionHttpServerOptions::new().port(0));
    let server = agent.serve_http_with(options)?;
    let port = server.address()?.port;

    let mut reply = String::new();
    send(port, "POST", "/api/sessions", "", "{}")?.read_to_string(&mut reply)?;
    let created: serde_json::Value = serde_json::from_str(&reply)?;
    let session = format!("/api/sessions/{}", created["session_id"].as_str().unwrap_or_default());

    // Start a turn and read its stream up to event 2, then drop the connection mid-turn.
    let prompt = send(port, "POST", &format!("{session}/prompt"), "", r#"{"text":"Say hello."}"#)?;
    follow(prompt, "received", |id, _| id == "2")?;
    println!("dropped after 2");

    // Reconnect with Last-Event-ID: the stream continues at 3, with no gap and no repeat.
    let resume = send(port, "GET", &format!("{session}/events"), "Last-Event-ID: 2\r\n", "")?;
    follow(resume, "resumed", |_, event| event == "turn_end")?;

    send(port, "DELETE", &session, "", "")?.read_to_string(&mut reply)?;
    server.close()?;
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"net/http"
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

func send(method, url, body, lastEventID string) *http.Response {
	request := must(http.NewRequest(method, url, strings.NewReader(body)))
	request.Header.Set("Content-Type", "application/json")
	if lastEventID != "" {
		request.Header.Set("Last-Event-ID", lastEventID)
	}
	return must(http.DefaultClient.Do(request))
}

// follow prints every SSE frame of a response until stop returns true, then drops the connection.
func follow(response *http.Response, label string, stop func(id, event string) bool) {
	defer response.Body.Close()
	var id, event string
	lines := bufio.NewScanner(response.Body)
	for lines.Scan() {
		switch line := lines.Text(); {
		case strings.HasPrefix(line, "id:"):
			id = strings.TrimSpace(line[3:])
		case strings.HasPrefix(line, "event:"):
			event = strings.TrimSpace(line[6:])
		case line == "" && event != "":
			fmt.Println(label, id, event)
			if stop(id, event) {
				return
			}
			id, event = "", ""
		}
	}
}

func main() {
	agent := ish.Agent{Name: new("assistant"), Model: "openai:gpt-4o-mini", Instructions: new("Answer briefly.")}
	server := must(agent.ServeHttpWith(types.SessionHttpServerOptions{Port: new(0)}))
	defer server.Close()
	base := must(server.Address()).URL

	var created struct {
		SessionID string `json:"session_id"`
	}
	response := send("POST", base+"/api/sessions", "{}", "")
	if err := json.NewDecoder(response.Body).Decode(&created); err != nil {
		panic(err)
	}
	response.Body.Close()
	session := base + "/api/sessions/" + created.SessionID

	// Start a turn and read its stream up to event 2, then drop the connection mid-turn.
	follow(send("POST", session+"/prompt", `{"text":"Say hello."}`, ""), "received", func(id, _ string) bool { return id == "2" })
	fmt.Println("dropped after 2")

	// Reconnect with Last-Event-ID: the stream continues at 3, with no gap and no repeat.
	follow(send("GET", session+"/events", "", "2"), "resumed", func(_, event string) bool { return event == "turn_end" })

	send("DELETE", session, "", "").Body.Close()
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using System.Text;
using Ish.Harness;
using Ish.Harness.Types;

async Task<HttpResponseMessage> Send(HttpClient http, HttpMethod method, string path, string? body = null, string? lastEventId = null)
{
    var request = new HttpRequestMessage(method, path);
    if (body != null) request.Content = new StringContent(body, Encoding.UTF8, "application/json");
    if (lastEventId != null) request.Headers.Add("Last-Event-ID", lastEventId);
    return await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead);
}

// Prints every SSE frame of a response until stop returns true, then drops the connection.
async Task Follow(HttpResponseMessage response, string label, Func<string, string, bool> stop)
{
    using (response)
    using (var reader = new StreamReader(await response.Content.ReadAsStreamAsync()))
    {
        string id = "", name = "";
        while (await reader.ReadLineAsync() is { } line)
        {
            if (line.StartsWith("id:")) id = line[3..].Trim();
            else if (line.StartsWith("event:")) name = line[6..].Trim();
            else if (line == "" && name != "")
            {
                Console.WriteLine($"{label} {id} {name}");
                if (stop(id, name)) return;
                (id, name) = ("", "");
            }
        }
    }
}

var agent = new Agent { Name = "assistant", Model = "openai:gpt-4o-mini", Instructions = "Answer briefly." };
using var server = agent.ServeHttp(port: 0);
using var http = new HttpClient { BaseAddress = new Uri(server.Address().Url), Timeout = Timeout.InfiniteTimeSpan };

using var created = await Send(http, HttpMethod.Post, "/api/sessions", "{}");
var sessionId = JsonDocument.Parse(await created.Content.ReadAsStringAsync()).RootElement.GetProperty("session_id").GetString()!;
var session = $"/api/sessions/{sessionId}";

// Start a turn and read its stream up to event 2, then drop the connection mid-turn.
await Follow(await Send(http, HttpMethod.Post, $"{session}/prompt", """{"text":"Say hello."}"""), "received", (id, _) => id == "2");
Console.WriteLine("dropped after 2");

// Reconnect with Last-Event-ID: the stream continues at 3, with no gap and no repeat.
await Follow(await Send(http, HttpMethod.Get, $"{session}/events", lastEventId: "2"), "resumed", (_, name) => name == "turn_end");

(await Send(http, HttpMethod.Delete, session)).Dispose();
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.Agent;
import io.github.ishharness.types.SessionHttpServerOptions;
import io.github.ishharness.types.SessionServeHttpRequest;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.function.BiPredicate;
import java.util.stream.Stream;

public final class SseClient {
  static final HttpClient HTTP = HttpClient.newHttpClient();

  static HttpRequest.Builder request(String url) {
    return HttpRequest.newBuilder(URI.create(url)).header("Content-Type", "application/json");
  }

  // Prints every SSE frame of a response until stop returns true, then drops the connection.
  static void follow(HttpResponse<Stream<String>> response, String label, BiPredicate<String, String> stop) {
    String id = "";
    String event = "";
    try (var lines = response.body()) {
      for (var line : (Iterable<String>) lines::iterator) {
        if (line.startsWith("id:")) id = line.substring(3).trim();
        else if (line.startsWith("event:")) event = line.substring(6).trim();
        else if (line.isEmpty() && !event.isEmpty()) {
          System.out.println(label + " " + id + " " + event);
          if (stop.test(id, event)) return;
          id = "";
          event = "";
        }
      }
    }
  }

  public static void main(String[] args) throws Exception {
    var agent = new Agent().withName("assistant").withModel("openai:gpt-4o-mini").withInstructions("Answer briefly.");
    var options = new SessionServeHttpRequest().withOptions(new SessionHttpServerOptions().withPort(0));
    try (var server = agent.serveHttp(options)) {
      var base = server.address().getUrl();
      var created = HTTP.send(request(base + "/api/sessions").POST(BodyPublishers.ofString("{}")).build(), BodyHandlers.ofString());
      var session = base + "/api/sessions/" + new ObjectMapper().readTree(created.body()).get("session_id").asText();

      // Start a turn and read its stream up to event 2, then drop the connection mid-turn.
      var prompt = request(session + "/prompt").POST(BodyPublishers.ofString("{\"text\":\"Say hello.\"}")).build();
      follow(HTTP.send(prompt, BodyHandlers.ofLines()), "received", (id, event) -> id.equals("2"));
      System.out.println("dropped after 2");

      // Reconnect with Last-Event-ID: the stream continues at 3, with no gap and no repeat.
      var resume = request(session + "/events").header("Last-Event-ID", "2").GET().build();
      follow(HTTP.send(resume, BodyHandlers.ofLines()), "resumed", (id, event) -> event.equals("turn_end"));

      HTTP.send(request(session).DELETE().build(), BodyHandlers.discarding());
    }
  }
}
```

  </TabItem>
</Tabs>

## 0.1.x → 0.2.0 \{#020-changes}

0.2.0 replaces the request API of 0.1.x with plain values that you build from
their members. It is a breaking release in all six SDKs (Python, TypeScript,
Rust, Go, C#, and Java) at once, and it keeps no compatibility layer: there are
no aliases, shims, or deprecated names. A search for the old name in your code
finds every place to change. The old docs stay available as version
[0.1.8](/docs/0.1.8/intro) in the version menu.

The change is one idea. In 0.1.x, the smallest agent with one tool needed eight
symbols and two wrappers. In 0.2.0 an `Agent` is a value, a tool is a function
wrapped in `Tool`, and nothing is opened or closed.

```text title="0.1.8 (Python), no longer valid"
from ish import AgentHandlers, AgentRunRequest, ClientOptions, HostTool, IshClient, ModelConfig, ToolDescriptor, ToolHandler

def weather(name, arguments, cancellation):
    return f"Sunny in {arguments['city']}"

client = IshClient.open(ClientOptions())
response = client.agent_run(
    AgentRunRequest(model=ModelConfig(...), user_prompt="What's the weather in Oslo?"),
    AgentHandlers(tools=[HostTool(descriptor=ToolDescriptor(name="get_weather", ...), handler=ToolHandler.blocking(weather))]),
)
client.close()
```

The same program in 0.2.0, in every language:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def get_weather(arguments, cancellation):
    return f"Sunny in {arguments['city']}"


weather = Tool("get_weather", "Current weather for a city.", "city: string", get_weather)
agent = Agent(model="openai:gpt-4o-mini", tools=[weather])
print(agent.run("What's the weather in Oslo?").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const getWeather = (args: Record<string, unknown>) => `Sunny in ${args.city}`;

const weather = new Tool("get_weather", "Current weather for a city.", "city: string", getWeather);
const agent = new Agent({ model: "openai:gpt-4o-mini", tools: [weather] });
console.log(agent.run("What's the weather in Oslo?").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{Map, Value};

type Args = Map<String, Value>;

fn get_weather(args: Args, _: Cancellation) -> Result<String, Error> {
    Ok(format!("Sunny in {}", args["city"]))
}

fn main() -> Result<(), Error> {
    let weather = Tool::new("get_weather", "Current weather for a city.", "city: string", get_weather);
    let agent = Agent::new().model("openai:gpt-4o-mini").tools([&weather]);
    println!("{}", agent.run("What's the weather in Oslo?")?.content);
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

func getWeather(args map[string]any, _ *ish.Cancellation) (any, error) {
	return fmt.Sprintf("Sunny in %v", args["city"]), nil
}

func main() {
	weather := ish.Tool{Name: "get_weather", Description: "Current weather for a city.", Parameters: "city: string", Function: getWeather}
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Tools: []ish.Tool{weather}}
	result, err := agent.Run("What's the weather in Oslo?")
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

static object GetWeather(JsonObject args, Cancellation cancellation) => $"Sunny in {args["city"]}";

var weather = new Tool("get_weather", "Current weather for a city.", "city: string", GetWeather);
var agent = new Agent { Model = "openai:gpt-4o-mini", Tools = [weather] };
Console.WriteLine(agent.Run("What's the weather in Oslo?").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.Agent;
import io.github.ishharness.Cancellation;
import io.github.ishharness.Tool;
import java.util.List;

public final class Weather {
  static Object getWeather(ObjectNode args, Cancellation cancellation) {
    return "Sunny in " + args.get("city").asText();
  }

  public static void main(String[] argv) throws Exception {
    var weather = new Tool("get_weather", "Current weather for a city.", "city: string", (args, cancellation) -> getWeather(args, cancellation));
    var agent = new Agent().withModel("openai:gpt-4o-mini").withTools(List.of(weather));
    System.out.println(agent.run("What's the weather in Oslo?").getContent());
  }
}
```

  </TabItem>
</Tabs>

### Summary

| Area | 0.1.8 | 0.2.0 |
| --- | --- | --- |
| Top-level names | 1,375 exports: 506 request types, 486 response types, 52 errors, classes and enums | 53, among them `Agent`, `Tool`, `AsyncTool`, `Subagent`, `AsyncSubagent`, `Model`, `Trace`, `EvalRun`, `Cancellation`, `AgentStream`, `AgentRunResponse`, `StreamEvent`, `ModelConfig`, `ProviderKind`, and the public classes |
| Request, response, and data types | exported at the top level | the same types in the `types` namespace |
| Errors | exported at the top level | the same errors in the `errors` namespace |
| `IshClient` and `ClientOptions` | `open`, `close`, 5 entry points, and 477 operation methods | removed; there is no client |
| Low-level agent API | `AgentRunRequest`, `AgentHandlers`, `HostTool`, `HostWorkflow`, `HostSubagent`, `ToolDescriptor`, `client.agent_run` | `Agent` and `Tool`; `AgentRunRequest` stays in `types` as the per-run override |
| Handler types | `ToolHandler`, `ModelHandler`, `StreamHandler`, `LifecycleHandler`, `PolicyCheckHandler`, `PolicyDecisionHandler`, `StorageHandler`, `StorageCloseHandler`, each with `blocking` and `asynchronous` forms | plain functions everywhere |
| Classes | 55 (52 facades, `AgentStream`, `AgentHttpServer`, `AsyncDelegationFleet`) | 41 public classes plus `Agent`, `Tool`, `AsyncTool`, `Subagent`, `AsyncSubagent`, `Model`, `Trace`; 6 classes are static-only |

### There is no client

In 0.1.x the client was only an id with an open flag: it owned no handles and
no state. In 0.2.0:

| 0.1.8 | 0.2.0 |
| --- | --- |
| `IshClient.open(ClientOptions())` and its per-language spellings | removed |
| `ClientOptions(native_library=...)` | removed; set `ISH_NATIVE_LIBRARY` (the Rust crate ignores it, as before) |
| `X.create(client, request)` for any class | `X(...)`: every class is built from its members, and no constructor takes a client |
| `client.close()`, `is_closed()`, `with IshClient.open(...)` | removed; an object that holds a resource still has its own `close` |
| `client.abi_version()` | internal; the SDKs check it when they load the library |
| error code `client_closed` | gone from the public surface |
| 477 operation methods on the client | methods of the public class that owns the operation (270 of them), a new home (17), a constructor (5), or internal (191) |

### Running an agent

| 0.1.8 | 0.2.0 |
| --- | --- |
| `client.agent_run(AgentRunRequest(...), AgentHandlers(...))` | `Agent(...).run(prompt)` |
| `client.agent_stream(request, handlers)` | `agent.stream(prompt)`, returning an `AgentStream` |
| `client.agent_options_validate(request)` | `agent.validate()` |
| `AgentRunRequest.agent_name` | `Agent.name` |
| `AgentRunRequest.system_prompt` and its alias `instructions` | `Agent.instructions` |
| `AgentRunRequest.model: ModelConfig` | `Agent.model` (a string such as `"openai:gpt-4o"`) or `Agent.model_config` (the full form; setting both is refused) |
| `AgentRunRequest.user_prompt` | the positional argument of `run`, `stream`, `run_async` |
| `AgentRunRequest.context_handle`, `persistence_handle`, `data_policy_handle`, `secret_masker_handle`, `object_table_handle`, `blob_table_handle` | `Agent.context`, `Agent.persistence`, `Agent.data_policy`, `Agent.secret_masker`, `Agent.object_table`, `Agent.blob_table`: the objects themselves |
| `AgentRunRequest.skill_catalog_handle` | `Agent.skills`, or `Agent.skill_paths` (a list of strings) |
| `ContextStore.agent_tools()`, `MemoryStore.agent_tools()`, `Sandbox.agent_tools()`, `EventBus.agent_tools()`, `Plan.agent_tools()`, `WebTools.agent_tools()`, `McpClient.agent_tools()` | `Agent.memory`, `Agent.sandbox`, `Agent.event_bus`, `Agent.plan`, `Agent.web` (a boolean), `Agent.mcp_clients`, and `Agent.mcp_servers` (strings) |
| `AgentHandlers.tools`, `workflows`, `host_subagents` | `Agent.tools`, `Agent.workflows`, `Agent.subagents` |
| `AgentHandlers.model`, `stream`, `lifecycle`, `policy_decision` | `Agent.model_handler`, `Agent.on_event`, `Agent.on_lifecycle`, `Agent.policy_handler`: plain functions |
| `RemoteAgent(client, RemoteAgentOptions(url=...))` | `RemoteAgent(url=...)` |
| `client.model_generate(ModelGenerateRequest(...))` | `Model("openai:gpt-4o").generate(prompt)` |

Per-run settings that are not part of the agent definition (the history of an
earlier turn, a `Cancellation`, a turn limit for one call) are optional
arguments of `run` and `stream`: named arguments in Python, TypeScript, and C#,
and a request value in Go (`RunWith`), Java, and Rust (`run_with`). Per-run
members remain in `types.AgentRunRequest`.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Cancellation

agent = Agent(model="openai:gpt-4o-mini", instructions="Answer briefly.")
first = agent.run("What is the capital of Norway?")
print(agent.run("And its population?", history=first.history).content)

cancellation = Cancellation()
stream = agent.stream("Plan a trip to Oslo.", cancellation=cancellation)
for event in stream:
    print(event.event_type)
print(stream.result().content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Cancellation } from "ish-harness";

const agent = new Agent({ model: "openai:gpt-4o-mini", instructions: "Answer briefly." });
const first = agent.run("What is the capital of Norway?");
console.log(agent.run("And its population?", { history: first.history }).content);

const cancellation = new Cancellation();
const stream = agent.stream("Plan a trip to Oslo.", { cancellation });
for (const event of stream) console.log(event.event_type);
console.log(stream.result().content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::AgentRunRequest;
use ish_harness::{Agent, Cancellation};

fn main() -> Result<(), Error> {
    let agent = Agent::new().model("openai:gpt-4o-mini").instructions("Answer briefly.");
    let first = agent.run("What is the capital of Norway?")?;
    println!("{}", agent.run_with("And its population?", AgentRunRequest::new().history(&first.history))?.content);

    let cancellation = Cancellation::new();
    let stream = agent.stream_with("Plan a trip to Oslo.", AgentRunRequest::new().cancellation(&cancellation))?;
    while let Some(event) = stream.next()? {
        println!("{:?}", event.event_type);
    }
    println!("{}", stream.result()?.content);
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
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Instructions: new("Answer briefly.")}
	first := must(agent.Run("What is the capital of Norway?"))
	fmt.Println(must(agent.RunWith("And its population?", types.AgentRunRequest{History: first.History})).Content)

	cancellation := ish.NewCancellation()
	stream := must(agent.StreamWith("Plan a trip to Oslo.", types.AgentRunRequest{Cancellation: cancellation}))
	for event, err := range stream.Events() {
		if err != nil {
			panic(err)
		}
		fmt.Println(event.EventType)
	}
	fmt.Println(must(stream.Result()).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Model = "openai:gpt-4o-mini", Instructions = "Answer briefly." };
var first = agent.Run("What is the capital of Norway?");
Console.WriteLine(agent.Run("And its population?", history: first.History).Content);

var cancellation = new Cancellation();
AgentStream stream = agent.Stream("Plan a trip to Oslo.", cancellation: cancellation);
foreach (StreamEvent e in stream) Console.WriteLine(e.EventType);
Console.WriteLine(stream.Result().Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.AgentStream;
import io.github.ishharness.Cancellation;
import io.github.ishharness.StreamEvent;
import io.github.ishharness.types.AgentRunRequest;

public final class History {
  public static void main(String[] args) throws Exception {
    var agent = new Agent().withModel("openai:gpt-4o-mini").withInstructions("Answer briefly.");
    var first = agent.run("What is the capital of Norway?");
    System.out.println(agent.run("And its population?", new AgentRunRequest().withHistory(first.getHistory())).getContent());

    var cancellation = new Cancellation();
    AgentStream stream = agent.stream("Plan a trip to Oslo.", new AgentRunRequest().withCancellation(cancellation));
    for (StreamEvent e : stream) System.out.println(e.getEventType());
    System.out.println(stream.result().getContent());
  }
}
```

  </TabItem>
</Tabs>

### Tools and subagents

| 0.1.8 | 0.2.0 |
| --- | --- |
| `HostTool(descriptor=ToolDescriptor(name, description, parameters), handler=ToolHandler.blocking(f))` | `Tool(name, description, parameters, f)` |
| `HostTool(..., handler=ToolHandler.asynchronous(f))` | `AsyncTool(name, description, parameters, f)` |
| `ToolDescriptor.parameters` (a JSON Schema) | `Tool.parameters`, a short form such as `"city: string, days: integer?"` that Rust expands, or `Tool.schema` for a JSON Schema |
| tool function `f(name, arguments, cancellation)` | `f(arguments, cancellation)`: the tool name is no longer passed |
| `ToolDescriptor(read_only=..., requires_approval=...)` | options of `Tool`: `read_only`, `requires_approval`, and the other descriptor members |
| `HostSubagent(descriptor=HostSubagentDescriptor(...), handler=...)` | `Subagent(name, description, f)`, or `AsyncSubagent` for an async function |
| `handlers: dict[str, ToolHandler]` on `A2ARouter.send`, `ACPServer.serve_rpc`, `McpServer.handle`, `McpServer.serve_stdio`, `open_http_server` | a list of `Tool` values |
| `DurableWorkflow.run_graph(request, handlers)` | `Graph(entry="plan")` and `add_node("plan", plan_step)`, then `Workflow(...).run_graph(graph, initial_state)`; no handler map |
| `client.open_async_fleet(...)` | `Fleet(subagents)` |

In Go, `Tool` and `Subagent` stay struct literals; an async function is
`ish.Tool{..., IsAsync: true}`. The other five languages choose `Tool` or
`AsyncTool` by class.

### Types and errors have their own namespaces

Every request, response, and data type that used to be a top-level export is in
`types`; every error is in `errors`. The names did not change.

| Language | 0.1.8 | 0.2.0 |
| --- | --- | --- |
| Python | `from ish import ContextSetRequest, ApprovalRequiredError` | `from ish import types` then `types.ContextSetRequest`; `from ish.errors import ApprovalRequiredError` |
| TypeScript | `import { ContextSetRequest, ApprovalRequiredError } from "ish-harness"` | `import { types, errors } from "ish-harness"`; `types.ContextSetRequest`, `errors.ApprovalRequiredError` |
| Rust | `use ish_harness::{ContextSetRequest, Error}` | `use ish_harness::types::ContextSetRequest; use ish_harness::errors::Error` |
| Go | `ish.ContextSetRequest` | `types.ContextSetRequest` from `.../ish/types`; errors from `.../ish/errors` |
| C# | `using Ish.Harness` | add `using Ish.Harness.Types;` and `using Ish.Harness.Errors;` |
| Java | `io.github.ishharness.ContextSetRequest` | `io.github.ishharness.types.ContextSetRequest`, `io.github.ishharness.errors.ApprovalRequiredError` |

The options types `AGUIEventOptions`, `DecisionsClientOptions`,
`DurableWorkflowOptions`, `ProgressiveContextOptions`, and
`RemoteAgentOptions` are gone: their members are constructor parameters.

### Renamed and merged classes

| 0.1.8 | 0.2.0 |
| --- | --- |
| `ContextStore` | `Context` |
| `MemoryStore` | `Memory` |
| `SkillCatalog` | `Skills` |
| `PersistenceStore` | `Persistence` |
| `PermissionsManager` | `Permissions` |
| `GuardrailChecker` | `Guardrail` |
| `DataPlanePolicy` | `DataPolicy` |
| `DurableWorkflow` | `Workflow` |
| `WorkflowGraphBuilder` | `Graph` |
| `TransactionalSideEffect` | `SideEffect` |
| `ApprovalResumeSession` | `ApprovalSession` |
| `AsyncDelegationFleet` | `Fleet` |
| `AgentHttpServer` | `HttpServer` |
| `A2ARouter`, `ACPServer` | `A2aRouter`, `AcpServer` |
| `AGUIEvent`, `AGUIStream` | `AguiEvent`, `AguiStream` |
| `AgentsMdMemory` | `AgentsMd` |
| `MetricsInterceptor`, `OTelInterceptor` | `Metrics`, `OtelExporter` |
| `WebTools` | `Web` |
| `EvaluationClient`, `SecurityClient`, `DecisionsClient` | `Evaluation`, `Security`, `Decisions` (static classes) |
| `BoundedMailbox`, `DurableMailbox` | `Mailbox`; it is durable when you give it a `path` |
| `McpToolSet` | merged into `McpClient`; `McpClient.tools()` lists the server's tools |

Several classes are now static-only, because they hold no state: `Security`,
`CodeEvaluator`, `Evaluation`, `Decisions`, `Web`, and `Trace`. Call them on the
class (`Security.sanitize(text)`, `Trace.parse(header)`).

Some helper classes are internal and no longer public: `AsyncJobStore`,
`HttpServerPolicy`, `BM25Index`, `SubagentSupport`, `PromptAssembler`,
`PromptCache`, `ToolDefinitions`, `ContextOffloader`, `ContextCompactor`,
`RunnerRegisters`, `RunnerCheckpointStore`, `ModelProviders`, and
`ProgressiveContext`. Their behavior is available through the agent setting or
the public class that owns it.

### Calls

- **Required members are positional.** `context.set(key, value)`, not
  `context.set(ContextSetRequest(key=..., value=...))`. Optional members are
  named arguments in Python, TypeScript, and C#, and a request value in Go, Java,
  and Rust (`SetWith`, `set_with`).
- **Results are bare.** A call whose response had a single member returns that
  member: `memory.prompt_text()` returns the text, `sandbox.read_file(path)` the
  content. Responses with several members are unchanged.
- **Some methods were renamed.** The `get_` and `to_` prefixes are dropped and
  formatted variants end in `_text` (`Context.read_text`, `Context.list_text`,
  `Memory.prompt_text`, `Context.search_text`).
- **`attach`, `borrow`, `handle_id` and `with_engine` are gone.** Objects join an
  agent directly, as members of `Agent`.
- **Async forms stay where a call can wait.** `agent.run_async(prompt)`, and
  `AsyncTool` and `AsyncSubagent` for async functions.

For every individual method, the
[before and after list](https://github.com/ish-harness/ish-harness/blob/main/docs/design/simple-api-before-after.md)
in the runtime repository shows the 0.1.8 signature next to its 0.2.0 form.
The [changelog](./changelog) summarizes the release.
