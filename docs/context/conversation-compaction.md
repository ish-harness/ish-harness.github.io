---
id: conversation-compaction
title: Dialogue Compaction
description: "When ish summarizes older turns: the window trigger, what is kept, how to set the window, and what you see when it happens."
sidebar_position: 4
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Compaction: keep long runs going

A long run adds messages until the next request would no longer fit the model's context window. A failed request near
the end of a long task loses the task. Compaction prevents that: ish writes a summary of the older turns, keeps the
task and the most recent turns, and carries on.

Compaction is **on by default** in every SDK and in `ish code`. It is a safety net, not a cost setting: it fires only when
the next request would come within a margin of not fitting. A run that stays below that point is unchanged, and a short
run's requests are byte-identical with or without it.

## When it happens

ish tracks how many tokens the next request will use: the prompt count the provider reported for the previous request
(its own count of everything it received), plus an estimate of only what was added since. Text added is counted at one
token per byte, which is an upper bound for every tokenizer, so ish compacts a little early rather than late.

With `W` the model's window and `R` the room kept for the reply (the smaller of the reply limit and a quarter of the
window), compaction runs when the count reaches **`W − R − M`**, where the margin `M` is 10% of the window (at least
enough to leave room for a reply). For a 262,144-token window with a 32,768-token reply limit, that is about 203,000
tokens.

Where the window comes from, in order:

1. what you set (`--context-window` in `ish code`, `context_window_tokens` on an agent, else on its `model_config`),
2. a table of known model ids built into ish (no network),
3. otherwise unknown. With no window the only trigger is a `compaction_ceiling`, if you set one. Without it, ish
   compacts only after the provider rejects a request for length ("overflow recovery").

A window below 16,384 tokens gets no trigger at all, not even from a ceiling, and a `small_window` warning says so.

The first request of a run has no provider count yet. It is compacted first only when the history you passed is clearly
over the trigger (counted at four bytes a token).

## What is kept

After a compaction, the next request holds:

- the system prompt and the tool list, unchanged;
- the **original task, verbatim**;
- a **summary** of the older turns, written by the model from a fixed template: Task, Decisions, Files touched (exact
  paths), Commands run and their outcomes, Errors (exact text), Open items and Next step. Paths, symbols, commands and
  error strings survive word for word;
- the **most recent turns**, verbatim, up to 20,000 tokens or half of what is left, whichever is smaller;
- the latest 10 images; older ones become a text note with their media type and approximate size.

The full older history is archived, not lost: the model can read it with the `ish_read_context_archive` tool. An agent with
a `session_id` goes on from the last summary in its next run instead of loading every stored message again, and the
stored transcript keeps every message. A session keeps its archives across turns and loads. An agent run without a session
keeps them only until it ends, so a pointer to an archive in its `history` leads nowhere in a later run. A conversation with more than 20 images, or more than 20 MiB of image data, also triggers a compaction, so
earlier messages never change in place.

The summary, or the pointer that takes its place, is a message with the `name` `ish_compaction`. If your application stores and
returns the messages itself, keep `name`: ish finds the summary by it.

The summary request reuses the conversation's own prefix, so the provider's prompt cache serves it. A very large history
is summarized in chunks, each of which fits the window on its own; a single message too large for a chunk is first cut
to its head and tail. A compaction makes at most 16 chunk summaries and one call that joins them. When the history needs
more, or the window is too small for useful chunks, ish makes no summary call: the older turns are replaced by a pointer
to the archive. If the summary comes back empty or cut off, ish falls back to a deterministic compaction with no
model call: the task and as many recent turns as fit, older turns replaced by a pointer to the archive.

## What it costs

Between compactions the history only grows, so every request is a cache hit on everything before the new turns. A
compaction writes one new prefix, and later turns append to it. The price is one cache rebuild per compaction, plus the
summary call, which is reported with its own token counts.

An optional fixed ceiling (`compaction_ceiling`) can make compaction fire earlier than the window requires. It is off by
default, because it is a cost setting that has to be measured on your workload. If a ceiling cannot be met (the task
prompt alone is above it), ish ignores it for the rest of the run and a `ceiling_unattainable` warning says so.

## What you see

- A `compaction` event with its `kind` (`summary`, `chunked` or `deterministic`), `messages_before` and `messages_after`,
  `removed_messages`, `kept_messages`, `summary_calls`, the `summary` and the `archive` id.
- Warnings when a window is too small, when the provider reports no usage (`usage_missing`: ish counts every request from
  its full size and may compact much earlier) or when a ceiling is dropped.
- In `ish code`, `/compact` triggers it by hand.

If the provider rejects a request for length, ish compacts and retries it once; if the compaction request itself overflows
it uses the deterministic compaction and retries once more; and if that fails the run fails with the error
code `context_overflow`, not with a result. That also happens when the system prompt, tools and task alone do not fit the window; no summary call
is made then.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(name="coder", model="openai:gpt-4o-mini", preset="coding", context_window_tokens=128_000)
session = agent.start_session()
stream = session.prompt("Work through the failing tests one at a time.")
for event in stream:
    if event.event_type == "compaction":
        print("compaction:", event.data)
print(stream.result().content)
session.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ name: "coder", model: "openai:gpt-4o-mini", preset: "coding", context_window_tokens: 128_000 });
const session = agent.startSession();
const stream = session.prompt("Work through the failing tests one at a time.");
for (const event of stream) {
  if (event.event_type === "compaction") {
    console.log("compaction:", event.data);
  }
}
console.log(stream.result().content);
session.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new()
        .name("coder")
        .model("openai:gpt-4o-mini")
        .preset("coding")
        .context_window_tokens(128_000);
    let session = agent.start_session()?;
    let stream = session.prompt("Work through the failing tests one at a time.")?;
    while let Some(event) = stream.next()? {
        if event.event_type == "compaction" {
            println!("compaction: {}", event.data);
        }
    }
    println!("{}", stream.result()?.content);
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
	agent := ish.Agent{Name: new("coder"), Model: "openai:gpt-4o-mini", Preset: "coding", ContextWindowTokens: new(128000)}
	session := must(agent.StartSession())
	defer session.Close()

	stream := must(session.Prompt("Work through the failing tests one at a time."))
	for event, err := range stream.Events() {
		if err != nil {
			panic(err)
		}
		if event.EventType == "compaction" {
			fmt.Println("compaction:", event.Data)
		}
	}
	fmt.Println(must(stream.Result()).Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Name = "coder", Model = "openai:gpt-4o-mini", Preset = "coding", ContextWindowTokens = 128_000 };
using var session = agent.StartSession();
var stream = session.Prompt("Work through the failing tests one at a time.");
foreach (StreamEvent e in stream)
{
    if (e.EventType == "compaction")
    {
        Console.WriteLine($"compaction: {e.Data}");
    }
}
Console.WriteLine(stream.Result().Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

var agent = new Agent().withName("coder").withModel("openai:gpt-4o-mini").withPreset("coding").withContextWindowTokens(128_000L);
var session = agent.startSession();
var stream = session.prompt("Work through the failing tests one at a time.");
for (StreamEvent e : stream) {
    if ("compaction".equals(e.getEventType())) {
        System.out.println("compaction: " + e.getData());
    }
}
System.out.println(stream.result().getContent());
session.close();
```

  </TabItem>
</Tabs>
<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

# Compaction is on by default; switch it off for a short, fixed task.
plain = Agent(name="plain", model="openai:gpt-4o-mini", compaction=False)
print(plain.run("Say hello.").content)

# Or keep it on and make it fire earlier, at a fixed ceiling of 100,000 tokens.
capped = Agent(name="capped", model="openai:gpt-4o-mini", preset="coding", compaction_ceiling=100_000)
print(capped.run("Say hello.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

// Compaction is on by default; switch it off for a short, fixed task.
const plain = new Agent({ name: "plain", model: "openai:gpt-4o-mini", compaction: false });
console.log(plain.run("Say hello.").content);

// Or keep it on and make it fire earlier, at a fixed ceiling of 100,000 tokens.
const capped = new Agent({ name: "capped", model: "openai:gpt-4o-mini", preset: "coding", compaction_ceiling: 100_000 });
console.log(capped.run("Say hello.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    // Compaction is on by default; switch it off for a short, fixed task.
    let plain = Agent::new().name("plain").model("openai:gpt-4o-mini").compaction(false);
    println!("{}", plain.run("Say hello.")?.content);

    // Or keep it on and make it fire earlier, at a fixed ceiling of 100,000 tokens.
    let capped = Agent::new().name("capped").model("openai:gpt-4o-mini").preset("coding").compaction_ceiling(100_000);
    println!("{}", capped.run("Say hello.")?.content);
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
	// Compaction is on by default; switch it off for a short, fixed task.
	plain := ish.Agent{Name: new("plain"), Model: "openai:gpt-4o-mini", Compaction: new(false)}
	result, err := plain.Run("Say hello.")
	if err != nil {
		panic(err)
	}
	fmt.Println(result.Content)

	// Or keep it on and make it fire earlier, at a fixed ceiling of 100,000 tokens.
	capped := ish.Agent{Name: new("capped"), Model: "openai:gpt-4o-mini", Preset: "coding", CompactionCeiling: new(100000)}
	result, err = capped.Run("Say hello.")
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

// Compaction is on by default; switch it off for a short, fixed task.
var plain = new Agent { Name = "plain", Model = "openai:gpt-4o-mini", Compaction = false };
Console.WriteLine(plain.Run("Say hello.").Content);

// Or keep it on and make it fire earlier, at a fixed ceiling of 100,000 tokens.
var capped = new Agent { Name = "capped", Model = "openai:gpt-4o-mini", Preset = "coding", CompactionCeiling = 100_000 };
Console.WriteLine(capped.Run("Say hello.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;

// Compaction is on by default; switch it off for a short, fixed task.
var plain = new Agent().withName("plain").withModel("openai:gpt-4o-mini").withCompaction(false);
System.out.println(plain.run("Say hello.").getContent());

// Or keep it on and make it fire earlier, at a fixed ceiling of 100,000 tokens.
var capped = new Agent().withName("capped").withModel("openai:gpt-4o-mini").withPreset("coding").withCompactionCeiling(100_000L);
System.out.println(capped.run("Say hello.").getContent());
```

  </TabItem>
</Tabs>

## Settings

| Setting | Default | Meaning |
| :--- | :--- | :--- |
| `compaction` | on | Turn compaction off or on. |
| `compaction_ceiling` | off | A fixed token ceiling that makes compaction fire earlier. |
| `context_window_tokens` | model table | The model's window, when ish does not know it. |
| `ish code`: `--context-window`, `ISH_CONTEXT_WINDOW` | model table | The same, for the CLI. |

The settings that triggered compaction after a number of messages (`compaction_turn_threshold`, `context_compaction`) and
the output-offload and tombstone options are removed; see the [0.2.1 migration notes](../migration#021-changes).
