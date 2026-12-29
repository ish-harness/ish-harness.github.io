---
id: http-routes-and-errors
title: HTTP routes and error codes
description: "The session routes shared by agent.serve_http and ish-server, the SSE stream, Last-Event-ID resume, and the twelve stable error codes with their JSON-RPC and HTTP mappings."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# HTTP routes and error codes

`agent.serve_http(...)` in every SDK and the separate `ish-server` binary serve the same session routes with the same
payloads. Every route is under `/api/`, the prefix `ish-server` already requires. Bodies and replies are JSON (with
objects keeping a fixed key order), and they match the arguments and results of the
[`AgentSession`](./events-and-sessions#controls) methods. Agent reply length follows `max_output_tokens` on the agent or
model configuration.

`serve_http` is an agent-session server; the older [`HttpServer`](../integrations/server) with host handlers is separate.

`serve_http` returns a handle. Port 0 picks a free port, `address()` reports where it bound, and `close()` stops the server:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import Agent

agent = Agent(name="assistant", model="openai:gpt-4o-mini", instructions="Answer briefly.")
with agent.serve_http(port=0) as server:
    address = server.address()
    print(address.host, address.port > 0)
    print(address.url.startswith(f"http://{address.host}:"))
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { Agent } from "ish-harness";

const agent = new Agent({ name: "assistant", model: "openai:gpt-4o-mini", instructions: "Answer briefly." });
const server = agent.serveHttp({ port: 0 });
try {
  const address = server.address();
  console.log(address.host, Number(address.port) > 0);
  console.log(address.url.startsWith(`http://${address.host}:`));
} finally {
  server.close();
}
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{SessionHttpServerOptions, SessionServeHttpRequest};
use ish_harness::Agent;

fn main() -> Result<(), Error> {
    let agent = Agent::new().name("assistant").model("openai:gpt-4o-mini").instructions("Answer briefly.");
    let server = agent.serve_http_with(SessionServeHttpRequest::new().options(SessionHttpServerOptions::new().port(0)))?;
    let address = server.address()?;
    println!("{} {}", address.host, address.port > 0);
    println!("{}", address.url.starts_with(&format!("http://{}:", address.host)));
    server.close()?;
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

	"github.com/ish-harness/ish-harness/sdks/go/ish"
	"github.com/ish-harness/ish-harness/sdks/go/ish/types"
)

func main() {
	agent := ish.Agent{Name: new("assistant"), Model: "openai:gpt-4o-mini", Instructions: new("Answer briefly.")}
	server, err := agent.ServeHttpWith(types.SessionHttpServerOptions{Port: new(0)})
	if err != nil {
		panic(err)
	}
	defer server.Close()
	address, err := server.Address()
	if err != nil {
		panic(err)
	}
	fmt.Println(address.Host, address.Port > 0)
	fmt.Println(strings.HasPrefix(address.URL, fmt.Sprintf("http://%s:", address.Host)))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var agent = new Agent { Name = "assistant", Model = "openai:gpt-4o-mini", Instructions = "Answer briefly." };
using var server = agent.ServeHttp(port: 0);
var address = server.Address();
Console.WriteLine($"{address.Host} {address.Port > 0}");
Console.WriteLine(address.Url.StartsWith($"http://{address.Host}:"));
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.types.SessionHttpServerOptions;
import io.github.ishharness.types.SessionServeHttpRequest;

public final class ServeHttp {
  public static void main(String[] args) throws Exception {
    var agent = new Agent().withName("assistant").withModel("openai:gpt-4o-mini").withInstructions("Answer briefly.");
    var options = new SessionServeHttpRequest().withOptions(new SessionHttpServerOptions().withPort(0));
    try (var server = agent.serveHttp(options)) {
      var address = server.address();
      System.out.println(address.getHost() + " " + (address.getPort() > 0));
      System.out.println(address.getUrl().startsWith("http://" + address.getHost() + ":"));
    }
  }
}
```

  </TabItem>
</Tabs>

### Options of `serve_http`

| Option | Default | Meaning |
| :--- | :--- | :--- |
| `host` | `127.0.0.1` | The interface to bind. Any other than loopback needs `auth_token`. |
| `port` | `0` | The port to bind; `0` picks a free one. |
| `auth_token` | none | The bearer token every request must carry. |
| `max_body_bytes` | 8 MiB | The size of a request body; a larger one is 413. |
| `max_connections` | 256 | Connections served at once, from 2 to 10,000. |
| `request_timeout_seconds` | 30 | How long a request may take to arrive, and how long a connection may stay idle between two requests: from 0.1 to 86,400 seconds. |
| `keepalive_seconds` | 15 | Silence on an event stream before a keepalive comment is sent, up to 86,400 seconds. |
| `max_sessions` | 64 | Sessions the server's clients may have open at once. One more create or load is answered 503 with `details.max_sessions`. |
| `session_idle_seconds` | 1800 | A session a client started or loaded is closed when nothing used it for this long: no turn runs, no event stream is open, no SDK object holds it and no request named it. Up to 86,400 seconds; `0` never closes one. |
| `allow_stdio_mcp_servers` | `false` | Clients may name MCP servers with the `stdio` transport, which run a command on the server's host. |
| `allow_private_mcp_servers` | `false` | Clients may name MCP servers at a non-public address (loopback, private or link-local, also when a host name resolves to one). |
| `allow_session_cwd` | `false` | Clients may choose a session's `cwd`. |

A value outside its range fails with `invalid_argument`. A request that needs one of the three `allow_*` options while it
is off is answered 403 (`invalid_request`): `details.field` names the member of the request, `details.option` the option.
The options do not affect the MCP servers and the folder you configure yourself.

A session closed for being idle ends with a `session_closed` event whose reason is `idle`, and its background jobs and
MCP servers end with it. It stays stored, so a client can load it again. `close()` first closes the sessions the
server's clients started or loaded (reason `server_closed`), but not a session an `AgentSession` of your program holds.

## Routes

| Method and path | Does |
| :--- | :--- |
| `POST /api/sessions` | Start a session. Body `{options}`, reply `{session_id}`. |
| `POST /api/sessions/{id}/prompt` | Run a turn. The reply is an SSE stream of events with `id:` equal to `sequence`. |
| `POST /api/sessions/{id}/load` | Load a stored session into this server (`{mcp_servers?}`), reply `{session_id, last_sequence}`. Read the replay with `GET …/events`. See [MCP servers per session](./events-and-sessions#mcp-servers-per-session) for when `mcp_servers` is needed. |
| `GET /api/sessions/{id}/events` | SSE of the session's events from `Last-Event-ID`, or from the start: replay and resume. |
| `POST /api/sessions/{id}/cancel` | Cancel the turn in progress. |
| `POST /api/sessions/{id}/permissions/{request_id}` | Answer a permission request with `{option_id}`. |
| `PUT /api/sessions/{id}/mode` | Set the mode with `{mode}`. |
| `GET /api/sessions/{id}/config`, `PATCH /api/sessions/{id}/config` | Read the options, or set one with `{key, value}`. The `model` option stays with the [agent's provider](./events-and-sessions#the-sessions-model). |
| `GET /api/sessions/{id}/jobs`, `DELETE /api/sessions/{id}/jobs/{job_id}` | List or end background jobs. |
| `DELETE /api/sessions/{id}` | Close the session. Its log stays in the store, see [sessions and replay](./events-and-sessions#sessions-and-replay). With `?stored=true` the stored session is deleted, where the server allows it (`allow_session_delete`, `ISH_ALLOW_SESSION_DELETE`). |

A member of a request body or a query that nothing declares, also in an entry of `mcp_servers` or in a prompt part, is
refused with 400 `invalid_argument` (`unknown option '<name>'; options are [...]`).

A session names at most 16 MCP servers. More are answered 400 with `details.max_mcp_servers`.

The MCP servers and the `cwd` a client chose are checked against the server's options at every load, also when they come
from the stored session. If the server no longer allows them, turn the option on, or load the session with
`{"mcp_servers": []}`; an empty list does not clear a stored `cwd`.

When private addresses are not allowed, the connections to a client's MCP servers do not go through a proxy, because a
proxy would hide the address. Turn on `allow_private_mcp_servers` where a proxy is required.

An error that happens after a prompt's stream has opened is an SSE `error` event carrying the error code, not an HTTP
status, because the status was already sent.

### Requests from browsers, connections and timeouts

`serve_http` serves local clients, not web pages: a page open in the user's browser must not be able to drive a
session. Before reading a body, the server checks the request head with the same rules as
[`HttpServer`](../integrations/server#bind-request-and-route-checks):

- On a loopback bind, `Host` must be `localhost` or a loopback address (`127.0.0.1`, `[::1]`) with the server's port.
- An `Origin` must have the same host name and port as the request's `Host` header. `http://localhost:4100` with
  `Host: 127.0.0.1:4100` is refused. There is no CORS, so a preflight is refused too.
- `Sec-Fetch-Site: cross-site` or `same-site` is refused, and `none` is accepted only on `GET` and `HEAD`.
- A body must be sent with `Content-Type: application/json`.

A refusal is `{"code": "invalid_request"}` with status 403, or 415 for the body type. The bearer token is checked
before these rules, so a request without it still gets 401.

The `auth_token` you give must be non-empty visible ASCII without spaces, or the server does not start. A request
carries exactly one `Authorization: Bearer <token>` header; a second one is answered 401.

`serve_http` serves at most `max_connections` at once, 256 by default; one more is answered 503 (`invalid_request`) and
closed. All but an eighth of them (224 of 256) can be event streams, so short requests such as a cancel always have room; one more stream is answered 503 too. A client must read a whole
response within 30 seconds, and each event of a stream within 30 seconds; a client that reads too slowly is disconnected.
A refusal sent before the request was read whole is delivered before the connection closes.

Requests are read strictly, by the same rules as
[`HttpServer`](../integrations/server#how-requests-are-read). In a path or query, a percent sign must be followed by two
hexadecimal digits; anything else is 400.

### `ish-server`

`ish-server` has the same routes, and its sessions have no `Agent` object behind them, so `POST /api/sessions` options
also carry the model, provider settings and workspace tools, read from the server's configured credentials and never
from a key in the body. `serve_http` rejects those members with `invalid_request`. In `ish-server` a model is a name:
it is sent to the configured provider as written, a colon included, and a blank one is refused.

Five settings of the `ish-server` operator bound what a session request may ask for. The first three are off by default:

| Variable | Effect |
| :--- | :--- |
| `ISH_ALLOW_STDIO_MCP` | `1` or `true` lets `POST /api/sessions` and `POST /api/sessions/{id}/load` name MCP servers with the `stdio` transport, which run a command on the server's host. Without it such a request fails with `invalid_request`. |
| `ISH_ALLOW_PRIVATE_MCP_URLS` | `1` or `true` lets a session name an MCP server over HTTP at a non-public address (loopback, private or link-local, also when a host name resolves to one). Without it such a request fails with `invalid_request`. |
| `ISH_ALLOWED_BASE_URLS` | A comma-separated list of model endpoints a session's `agent.base_url` may name (compared without a trailing `/`). The server sends its own provider key there, so any other `base_url` fails with `invalid_request`; leave `base_url` unset to use the provider's own endpoint. The `mock` provider is not checked. |
| `ISH_MAX_SESSIONS` | Sessions open at once, 64 by default. One more create or load is answered 503. |
| `ISH_SESSION_IDLE_SECONDS` | Seconds after which an unused session is closed, 1800 by default; `0` never closes one. |

`ish-server` sessions run no background jobs: `GET …/jobs` lists none and ending one fails with `job_not_found`.

`ish-server`'s `GET /api/sessions`, `GET /api/sessions/{id}` and `POST /api/sessions/{id}/fork` stay and list, show and
fork the sessions of the new session store. Its `/api/approvals` routes stay for durable snapshot and workflow approvals.

`/api/chat/stream` and the chat-side approvals are **replaced** by `/api/sessions/*`, and the earlier cancel that did
nothing now works. `ish-studio` is not changed in 0.2.1: its chat, which calls `/api/chat/stream`, stops working against
a 0.2.1 `ish-server` until Studio is updated. Its sessions and approvals views keep working.

## Event stream

SSE event names are the core event kinds and payloads are the core event fields, versioned with ish. Each event is sent
with an `id:` line equal to its session `sequence`. Reconnect with `Last-Event-ID: n` to get events `n+1` onward.

```sh
# Follow a session's events, resume after event 120.
curl -N -H "Last-Event-ID: 120" -H "Authorization: Bearer $TOKEN" \
  http://127.0.0.1:8080/api/sessions/$SESSION/events
```

## Error codes

Every control and turn failure has a stable string code. ACP sends it as `error.data.code` with a JSON-RPC code, HTTP
sends it as `{"code": …}` with a status, and each SDK raises its error type with the same `code`.

| `code` | JSON-RPC | HTTP | Meaning |
| :--- | :--- | :--- | :--- |
| `invalid_argument` | -32602 | 400 | The request has a value that cannot be used, for example a prompt image that cannot be decoded (`details.kind` is `invalid_image`). |
| `session_not_found` | -32002 | 404 | The session id is unknown. |
| `job_not_found` | -32602 | 404 | The job id is unknown (also after a restart in the process-group-only fallback). |
| `item_not_found` | -32602 | 404 | The queued item or pending request is no longer available. |
| `job_not_ended` | -32603 | 409 | The job could not be ended; `details.job_id` names it. |
| `unknown_option` | -32602 | 400 | The config key does not exist. |
| `invalid_option_value` | -32602 | 400 | The value is not allowed for that option. |
| `unknown_permission_option` | -32602 | 400 | The option id is not one the request offered. |
| `invalid_request` | -32600 | 400 | A well-formed request ish rejects, for example server-only options sent to `serve_http`. |
| `turn_running` | -32600 | 409 | The operation requires the current turn to have ended. |
| `conflict` | -32010 | 409 | The request conflicts with the current session state. |
| `unavailable` | -32011 | 409 | The requested operation is currently unavailable. |
| `forbidden` | -32012 | 403 | The server does not permit the operation; `details.option` can name the enabling option. |
| `auth_required` | -32000 | 401 | No credential variable is set. |
| `context_overflow` | -32603 | 422 | The system prompt, tools and task do not fit the window. |
| `interrupted` | -32603 | 409 | The turn or call was interrupted by process death. |
| `model_failure` | -32603 | 502 | The provider failed after retries. |

A run and a session prompt refuse bad input with the code `invalid_argument` before any model request.
`details.kind` says what is wrong:

| `details.kind` | Meaning |
| :--- | :--- |
| `invalid_history` | The tool calls and results of the `history` do not pair up. `details.message` names the call. See [the history rules](../primitives/agents#pass-a-history). |
| `invalid_image` | An image in the prompt cannot be decoded, or is still too large after scaling. `details.index` is the part's position, counted from 0, and `details.reason` says why. A session refuses the prompt at the call: no turn starts, nothing is stored, and the next prompt works. |

Protocol-level failures keep the standard codes and are not ish codes: unparseable JSON is -32700, an unknown method
-32601, and parameters that fail the ACP schema -32602. Over HTTP, an unparseable or schema-invalid body is 400 with
`{"code": "invalid_request"}`, and an unknown route is 404. `stream_cancelled` remains for operations that are not agent
runs: `events.poll`, workflows, `model.*` calls and host callbacks.

After any error, the session stays usable.
