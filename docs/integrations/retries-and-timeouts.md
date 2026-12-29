---
id: retries-and-timeouts
title: Retries and timeouts
description: "How ish streams model replies, the three transport limits that replace the total deadline, retries with Retry-After, broken streams and the reply limit."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Retries and timeouts for model calls

Every model call is a streaming request, whether or not you read the stream. A long reply from a slow model is not cut
off by a total deadline.

## Three limits, no total deadline

| Limit | Default | Setting |
| :--- | :--- | :--- |
| Connect | 30 s | `connect_timeout` |
| Response headers | 300 s | `headers_timeout` |
| Idle between chunks | 30 minutes | `idle_timeout` |

All three are seconds (a number with fractions) on the model configuration. A reply may take as long as it likes while
chunks keep arriving. The earlier fixed 120-second deadline is gone.

You can still set a total deadline with `timeout` on the model configuration. It is one limit for the whole call: every
attempt, the waits between attempts and the reply. When it passes, the call ends with
`request exceeded the configured deadline of N s` and is not retried. A retry whose wait would end after the deadline is
not started.

In a [cascade](./models#provider-architecture), set these options on each entry of `providers`; an option next to
`providers` is refused with `invalid_argument`. The agent's `timeout` limits each entry that sets none: it is a limit
per entry, not one for the cascade as a whole.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, ModelConfig, ProviderKind

config = ModelConfig(
    provider=ProviderKind.OPENAI_CHAT,
    name="gpt-4o-mini",
    connect_timeout=10.0,
    headers_timeout=120.0,
    idle_timeout=600.0,
)
agent = Agent(name="assistant", model_config=config)
print(agent.run("Say hello.").content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, ModelConfig, ProviderKind } from "ish-harness";

const config: ModelConfig = {
  provider: ProviderKind.OPENAI_CHAT,
  name: "gpt-4o-mini",
  connect_timeout: 10.0,
  headers_timeout: 120.0,
  idle_timeout: 600.0,
};
const agent = new Agent({ name: "assistant", model_config: config });
console.log(agent.run("Say hello.").content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{Agent, ModelConfig, ProviderKind};

fn main() -> Result<(), Error> {
    let config = ModelConfig::new()
        .provider(ProviderKind::OPENAI_CHAT)
        .name("gpt-4o-mini")
        .connect_timeout(10.0)
        .headers_timeout(120.0)
        .idle_timeout(600.0);
    let agent = Agent::new().name("assistant").model_config(config);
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
	agent := ish.Agent{
		Name: new("assistant"),
		ModelConfig: &ish.ModelConfig{
			Provider:       new(ish.ProviderKindOpenaiChat),
			Name:           new("gpt-4o-mini"),
			ConnectTimeout: new(10.0),
			HeadersTimeout: new(120.0),
			IdleTimeout:    new(600.0),
		},
	}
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

var agent = new Agent
{
    Name = "assistant",
    ModelConfig = new ModelConfig
    {
        Provider = ProviderKind.OpenaiChat,
        Name = "gpt-4o-mini",
        ConnectTimeout = 10.0,
        HeadersTimeout = 120.0,
        IdleTimeout = 600.0,
    },
};
Console.WriteLine(agent.Run("Say hello.").Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

var config = new ModelConfig()
    .withProvider(ProviderKind.OPENAI_CHAT)
    .withName("gpt-4o-mini")
    .withConnectTimeout(10.0)
    .withHeadersTimeout(120.0)
    .withIdleTimeout(600.0);
var agent = new Agent().withName("assistant").withModelConfig(config);
System.out.println(agent.run("Say hello.").getContent());
```

  </TabItem>
</Tabs>

## Retries

A request is retried up to **5 times** (`retry_attempts`, 0 to 10; a larger value counts as 10) when the provider answers 429 or a 5xx status, when the connection fails, and when
a stream breaks. 501 and 505 are not retried, because the same request would get the same answer. The waits are 1, 2, 4, 8
and 16 seconds, plus up to 25% jitter. A `Retry-After` header is honoured, in seconds or as an HTTP date. When it asks for
a longer wait than `retry_backoff_max` (60 seconds by default), the call ends with an error that names the wait. A call
with a `timeout` waits as long as asked when the deadline leaves the time.

A **broken stream** is one that ends without its terminal event (`[DONE]` or a `finish_reason` on Chat Completions,
`message_stop` on Anthropic, `response.completed` or `response.incomplete` on Responses, `finishReason` on Gemini), or
that is idle longer than the idle limit. A Chat Completions reply that ends with `[DONE]` and no `finish_reason` is kept when
every tool call in it is complete; with a cut-off call it counts as broken, and the call never runs. ish discards every partial fragment of that reply and asks again. A reply whose
terminal event has arrived is finished: an error or a dropped connection after it does not make ish ask again. This is safe
because no tool runs from a reply until the reply is complete, so a retry can cost tokens but never repeat an action.

You can see it happen:

- Each attempt's chunks carry an attempt number (`attempt` on a token or reasoning `StreamEvent`), counted from 1. The
  `stream_retry` event comes before the new attempt's chunks and carries that attempt's number, so the first retry is
  `attempt` 2 (it also carries the `reason`, the HTTP `status` when there is one, and the wait in `delay_ms`).
- The usage of every attempt that reports usage, a failed one included, is added to the run's totals.
- When you call a model directly and read its text as it streams (`Model.generate` with a chunk function), a stream that
  breaks after some text ends the call with an error instead of repeating the text.
- In a [cascade](./models#provider-architecture), a provider whose stream breaks after some text is asked again before the
  next provider is tried, and the result is one complete reply.
- Text already streamed is not taken back silently: a client that shows the stream will show the failed attempt's text,
  then the retried reply. Over ACP, which cannot retract a chunk, the retry arrives as an `_ish/session_event`
  notification. The stored history and the final result hold only the final attempt.

ish streams every call. A provider that answers 200 with one JSON body instead of an event stream is not asked again,
and the call fails with an error that says so. In a cascade, a model that answers 401, 402, 403 or 404 is passed over
for the next one. An API key that is not a valid HTTP header value, such as one with a line break at its end, is a
configuration error.

A **redirect** (any 3xx answer) is a final error. ish does not follow it, because the request carries your provider key.
The error says where the redirect goes; set `base_url` to that location. The same holds for
[decisions](./models#decisions-api-modeldecide) and for [MCP servers over HTTP](./protocols/mcp).

## Reply limit

ish never sizes the reply limit from its own estimate alone. When the window `W` and the prompt size `C` are known, the
limit sent is the smaller of your limit and `W − C − 4,096`; before the first request, and for small context windows
under 16,384 tokens on every request, it is the smaller of your limit and a quarter of the window (`min(L, W / 4)`). When
the limit is unknown, none is sent, except on Anthropic, which requires one (8,192). A reply cut by the limit is
continued, and tool calls from a cut reply never run.

Some providers answer 400 for a length problem. ish retries once with the limit halved and then ends with stop reason
`length_error`. A context-overflow 400 starts [compaction](../context/conversation-compaction). When the
prompt was still below the size at which ish compacts, ish first sends the request once more with a smaller reply limit.

## Optional fields an endpoint refuses

When a provider answers 400 or 422 because it does not know an optional field, ish sends the request once more without it:
`stream_options`, `parallel_tool_calls`, `thinking.display`, or the request for encrypted reasoning. A refused
`max_completion_tokens` becomes `max_tokens`. The endpoint's choice is kept for the rest of the run.

## Messy replies are not the end of a run

An empty reply, a reasoning-only reply, malformed tool-call JSON, tool calls written as text (a `<tool_call>` JSON tag, an XML `<function=…>` form, or a `[TOOL_CALLS]` list), an unknown tool and bad arguments each become
a message to the model saying what was wrong, and the run continues. A final empty reply is asked about once; if the next
one is empty too the run ends with stop reason `empty_final`. These notes arrive inside a tool result where possible, so
the model's earlier reasoning is not dropped by a trailing user message.

## The stuck guard

If the same call (tool, arguments and a hash of the result) occurs three times in a row, the model gets one nudge for it
(`circuit_breaker_threshold` changes the number).
The guard never stops the run, and repeating a test command after an edit is not a repeat because its result changes.
