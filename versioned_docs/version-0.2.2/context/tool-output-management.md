---
id: tool-output-management
title: Tool Output Cap
description: "Large tool output is shown to the model as its head and tail, and stored whole in a file the model can read. Nothing is discarded."
sidebar_position: 3
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Large tool output: the cap and the full-output file

A command can print a megabyte. The model needs the start and the end, because the command line is at the top and the
error is at the bottom, and it does not need a megabyte in every later request. ish therefore caps what a tool result
shows inline, and stores the whole output in a file the model can read when it needs more.

This applies by default. There is nothing to turn on, and it replaces the earlier offload, virtualize and tombstone
options (see the [0.2.1 migration notes](../migration#021-changes)).

## The rule

Output of up to **12,000 characters** is shown whole. Output of more than 12,000 characters is shown as:

1. its first 4,000 characters,
2. a marker line,
3. its last 8,000 characters.

```text
… the first 4,000 characters …
[… 83214 characters omitted; full output: /tmp/ish-1000/tool-output/5f0c9e2a/bash-3f9a2c71d0e4.out — use grep, sed -n or read with offset to see more]
… the last 8,000 characters …
```

The path in the marker above is only an example. The marker names the path of the **full-output file**, which holds every byte the command wrote before the call
returned. The model can search it (`grep`, `sed -n 200,260p`), page through it with `read` and `offset`, or reach it
with ish's `grep`, `glob` and `ls`. Nothing is discarded: a file the model needs is always reachable. When an agent has
neither `bash` nor `read` (a custom tool set), ish mounts a `read` limited to its own output folder, read-only, so the
path always opens; it is named `read_output` when a tool of the agent is already called `read`.

The files live outside the workspace, in a folder of ish's own: `<temp>/ish-<uid>/tool-output` on Unix (`<temp>` is
the system's temporary folder, `/tmp` on most Linux systems), and `<temp>/ish-tool-output` on Windows, whose temporary
folder is already per user. The folders are readable by their owner only (mode 0700, files 0600), so users who share
`/tmp` cannot read each other's output, and ish refuses a per-user folder that another user owns or that is a link. In
`ish code`, a session keeps one output folder for all its turns, also after a restart, and deleting the session removes
it (an isolated session keeps it, because the logs of its background jobs are there).

Where the files go, and how long they stay:

| Run | Folder | Kept |
| :--- | :--- | :--- |
| SDK agent or sandbox | The sandbox's own folder under the per-user folder above | Until the sandbox is closed or released. Read or copy a file before you close the sandbox. An isolated sandbox, or one with a running job, keeps its folder. |
| `ish code run` | `<log dir>/tool-output`, else `<trajectory file>.tool-output`, else `<--db file>.tool-output` | Yes |
| `ish code run` with none of the three | A folder under the per-user folder | Removed at the end of the run, unless it is isolated |
| `ish code` with `--db PATH` | `<PATH>.tool-output` | Yes |
| `ish code` without `--db` | A folder under the per-user folder | Removed on exit |

When a process ends without closing its sandbox, a later ish process of the same user removes the folder, once no
process and no background job uses it. Folders of 0.2.0 are removed when they are older than 24 hours. The folder of a
stored session is not removed this way; it goes when the session is deleted.

Files kept beside a log folder or a trajectory follow your umask; the others are readable by their owner only.

Characters here are Unicode scalar values of the view the model gets: the raw bytes decoded as UTF-8 with invalid bytes
shown as U+FFFD, `\r\n` as a line end, and a lone `\r` starting the line over (so a progress bar collapses to its final
state). The full-output file keeps the raw bytes before that.

## Reads have their own limit

The cap above does not apply to `read`. `read` returns up to **2,000 lines or 51,200 bytes** per call, numbered from
line 1 and cut at a character boundary, and ends with `continue with offset=N` when there is more. A line longer than
the byte cap comes back in pieces with `continue with offset=N byte_offset=B`. Together with the full-output files, this
means the model can reach every byte of a large file or of a stored result.

```sh
# What the agent can do with a stored result, from the shell:
grep -n "FAILED" /tmp/ish-1000/tool-output/5f0c9e2a/bash-3f9a2c71d0e4.out | head
sed -n 4000,4050p /tmp/ish-1000/tool-output/5f0c9e2a/bash-3f9a2c71d0e4.out
```

## What is kept, and for how long

- A call's full-output file holds every byte its output received until the call returned; it is closed and never
  changed afterwards.
- Output a background job writes after its call returned goes to the job's log, which is rotated at 10 MB (the latest is
  always kept, at most 20 MB per job). It is the one place ish drops data, because a server's log has no end. See
  [background jobs](../coding/shell-and-jobs#background-jobs).
- The [ATIF trajectory](../ish-code/headless-and-ci#trajectory) records every call's full result, not the capped view.
- Old tool results are never shortened between [compactions](./conversation-compaction): earlier messages stay
  byte-for-byte the same, so the provider's prompt cache keeps working.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, Tool


def big_report(arguments, cancellation):
    return "x" * 50_000


tool = Tool("big_report", "Return a very long report.", "topic: string", big_report)
agent = Agent(model="openai:gpt-4o-mini", tools=[tool])
result = agent.run("Run big_report for the topic logs.")
for message in result.history:
    if message["role"] == "tool":
        text = "".join(str(part.get("text") or "") for part in message.get("content") or [])
        print(len(text), "characters reach the model")
        for line in text.splitlines():
            if "characters omitted" in line:
                print(line)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Tool } from "ish-harness";

const bigReport = () => "x".repeat(50_000);

const tool = new Tool("big_report", "Return a very long report.", "topic: string", bigReport);
const agent = new Agent({ model: "openai:gpt-4o-mini", tools: [tool] });
const result = agent.run("Run big_report for the topic logs.");
for (const message of result.history) {
  if (message.role === "tool") {
    const text = (message.content ?? []).map((part) => ("text" in part ? (part.text ?? "") : "")).join("");
    console.log(text.length, "characters reach the model");
    for (const line of text.split("\n")) {
      if (line.includes("characters omitted")) {
        console.log(line);
      }
    }
  }
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::ContentPart;
use ish_harness::{Agent, Cancellation, Tool};
use serde_json::{Map, Value};

fn big_report(_: Map<String, Value>, _: Cancellation) -> Result<String, Error> {
    Ok("x".repeat(50_000))
}

fn main() -> Result<(), Error> {
    let tool = Tool::new("big_report", "Return a very long report.", "topic: string", big_report);
    let agent = Agent::new().model("openai:gpt-4o-mini").tools([&tool]);
    let result = agent.run("Run big_report for the topic logs.")?;
    for message in &result.history {
        if message.role == "tool" {
            for part in message.content.iter().flatten() {
                if let ContentPart::TextPart(text) = part {
                    println!("{} characters reach the model", text.text.chars().count());
                    for line in text.text.lines().filter(|line| line.contains("characters omitted")) {
                        println!("{line}");
                    }
                }
            }
        }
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
	"strings"
	"unicode/utf8"

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func bigReport(args map[string]any, _ *ish.Cancellation) (any, error) {
	return strings.Repeat("x", 50000), nil
}

func main() {
	tool := ish.Tool{
		Name:        "big_report",
		Description: "Return a very long report.",
		Parameters:  "topic: string",
		Function:    bigReport,
	}
	agent := ish.Agent{Model: "openai:gpt-4o-mini", Tools: []ish.Tool{tool}}
	result, err := agent.Run("Run big_report for the topic logs.")
	if err != nil {
		panic(err)
	}
	for _, message := range result.History {
		if message.Role != "tool" || message.Content == nil {
			continue
		}
		for _, part := range *message.Content {
			if text, ok := part.(types.TextPart); ok {
				fmt.Println(utf8.RuneCountInString(text.Text), "characters reach the model")
				for _, line := range strings.Split(text.Text, "\n") {
					if strings.Contains(line, "characters omitted") {
						fmt.Println(line)
					}
				}
			}
		}
	}
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json.Nodes;
using Ish.Harness;
using Ish.Harness.Types;

static object BigReport(JsonObject args, Cancellation cancellation) => new string('x', 50000);

var tool = new Tool("big_report", "Return a very long report.", "topic: string", BigReport);
var agent = new Agent { Model = "openai:gpt-4o-mini", Tools = [tool] };
var result = agent.Run("Run big_report for the topic logs.");
foreach (var message in result.History)
{
    if (message.Role != "tool") continue;
    foreach (var part in message.Content ?? [])
    {
        if (part is TextPart text)
        {
            Console.WriteLine($"{text.Text.Length} characters reach the model");
            foreach (var line in text.Text.Split('\n'))
            {
                if (line.Contains("characters omitted")) Console.WriteLine(line);
            }
        }
    }
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.ishharness.*;
import io.github.ishharness.types.TextPart;
import java.util.List;

public final class BigReport {
  static Object bigReport(ObjectNode args, Cancellation cancellation) {
    return "x".repeat(50000);
  }

  public static void main(String[] argv) throws Exception {
    var tool = new Tool("big_report", "Return a very long report.", "topic: string", (args, cancellation) -> bigReport(args, cancellation));
    var agent = new Agent().withModel("openai:gpt-4o-mini").withTools(List.of(tool));
    var result = agent.run("Run big_report for the topic logs.");
    for (var message : result.getHistory()) {
      if (!"tool".equals(message.getRole()) || message.getContent() == null) {
        continue;
      }
      for (var part : message.getContent()) {
        if (part instanceof TextPart text) {
          System.out.println(text.getText().length() + " characters reach the model");
          for (String line : text.getText().split("\n")) {
            if (line.contains("characters omitted")) {
              System.out.println(line);
            }
          }
        }
      }
    }
  }
}
```

  </TabItem>
</Tabs>

## Your own tools

The rule above, with its full-output file, covers ish's own sandbox tools; [MCP tools](../integrations/protocols/mcp) are
capped the same way. The result of a function you give the agent (a tool, a host subagent or a workflow) is capped too,
but the whole text is kept in the run's archive instead of a file:

- A result over **12,000 characters** reaches the model as its first third and its last two thirds of the limit (4,000
  and 8,000 characters), with a line between them that says how to read the rest.
- The model reads the rest with the tool `ish_read_context_archive`.
- `max_tool_result_chars` on the agent changes the limit; `max_result_chars` on a tool changes it for that tool. `0`
  turns the cut off.
- Secrets are masked before the cut.
- A tool of your own named `ish_read_context_archive` takes that name, and then nothing is cut.

```text
… the first 4,000 characters …
[… 38000 characters omitted; for the full result call `ish_read_context_archive` with `archive_id` $SOURCE_DATA:ish_context_archive_…, and `char_offset` to start further on]
… the last 8,000 characters …
```

The example above runs with the default limit, so it prints the line that says how much was left out.
