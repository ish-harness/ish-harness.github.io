---
id: control-plane
slug: /integrations/control-plane
title: Control Plane Server
description: "Run the optional ISH control plane in-process with ControlPlaneServer or as the standalone ish-server binary for authenticated operational APIs and SQLite inspection."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Control Plane Server

The control plane is an optional HTTP/SSE service for operational APIs, authentication, metrics, an audit chain, and a central view of saved SQLite data. It does not run a model against a task or act as an agent harness. Agents, tools, workflows, context, and persistence run in your application without it.

You can run the same control plane in two ways:

| Option | How | When to use it |
| --- | --- | --- |
| In-process | `ControlPlaneServer` in any SDK (the `control_plane.*` operations of `ish-core`) | Your application should serve the control plane itself, with no extra binary. |
| Standalone | The `ish-server` binary | You want a separate daemon and the SQLite inspection commands. |

Both serve plain HTTP from Rust-owned threads. Neither adds a TLS stack, so put a TLS-terminating reverse proxy in front of the service before exposing it beyond the local machine.

The separate `ish` command (`cargo install ish-cli`) is not part of the control plane. Its `ish run` runs one headless task, and [`ish code`](../ish-code) is a coding agent. The Rust SDK is the `ish-harness` crate, which has the same `ControlPlaneServer` as every other SDK.

## In-process control plane

`ish-core` includes the control plane through its default `server` cargo feature. Every SDK exposes it as `ControlPlaneServer`, which you build from its start options (`ControlPlaneServer(port=0)` in Python) and which calls three operations:

| Operation | Request | Response |
| --- | --- | --- |
| `control_plane.start` | `host?`, `port?`, `workspace?`, `database_path?`, `ui_dir?`, `admin_api_key?`, `cors_origin?`, `rate_limit_enabled?`, `default_rate_limit?`, `decisions_rate_limit?`, `max_body_bytes?`, `blob_dir?`, `provider_api_keys?` | `handle`, `host`, `port`, `address`, `url`, `database_path`, `workspace`, `admin_api_key?`, `warnings` |
| `control_plane.status` | `handle` | `handle`, `host`, `port`, `address`, `url`, `running`, `uptime_seconds` |
| `control_plane.stop` | `handle`, `timeout_ms?` | `stopped`, `drained` |

The start options are the named options of the constructor. The object keeps the handle for you: `status()` reports the bound `url`, `address`, `host`, and `port` with `running` and `uptime_seconds`, `warnings()` returns what the start warned about, `stop()` takes the optional `timeout_ms`, and `close()` releases the handle.

Unset start options use Rust's defaults:

- `host` is `127.0.0.1`, and `port` 0 binds a free port.
- `workspace` is the current directory, and `database_path` is `ish-control-plane.sqlite3` inside it. Relative paths resolve against the workspace. See [the database](#the-database).
- `admin_api_key` falls back to the `ISH_ADMIN_API_KEY` environment variable. A key you supply must contain at least 32 non-whitespace characters; a shorter one fails with code `invalid_argument`. Spaces around the key are ignored.
- With neither set, Rust generates a random 64-character key for the server. A key you supply is never echoed back. To call the admin API, supply the key yourself, through `admin_api_key` or `ISH_ADMIN_API_KEY`.
- `cors_origin`, `rate_limit_enabled`, `default_rate_limit`, `decisions_rate_limit`, and `blob_dir` fall back to the `ISH_CORS_ORIGIN`, `ISH_ENABLE_RATE_LIMIT`, `ISH_DEFAULT_RATE_LIMIT`, `ISH_DECISIONS_RATE_LIMIT`, and `ISH_BLOB_DIR` environment variables. `max_body_bytes` defaults to 1 MiB, and larger bodies are answered 413. The prompt route, `POST /api/sessions/{id}/prompt`, accepts at least 8 MiB, whatever `max_body_bytes` says, so a prompt can carry images.
- `provider_api_keys` holds server-side model provider keys by provider name; each provider you do not give falls back to its usual environment variable (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, and so on).
- Two session limits are read only from the environment: `ISH_MAX_SESSIONS` (64 live sessions; one more is answered 503) and `ISH_SESSION_IDLE_SECONDS` (an idle session is closed after 1800 seconds and stays stored; `0` closes none).

`stop` stops accepting connections and drains open ones for up to `timeout_ms` (default 5000). It then closes the live sessions and returns when they are closed, up to 25 seconds after the drain. Stopping a server that is already stopped returns `stopped: false`. Calling `status` on a stopped server fails with code `invalid_argument`.

The examples below run as written: with no key set, the server generates one. Send the administrator key as the `X-Ish-Key` header on admin API requests.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import ControlPlaneServer

server = ControlPlaneServer(port=0, database_path="control.sqlite3")
status = server.status()
print("Control plane at", status.url)
print(status.running, status.uptime_seconds)
print(server.stop())  # stopped=True, drained=True
server.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ControlPlaneServer } from "ish-harness";

const server = new ControlPlaneServer({ port: 0, database_path: "control.sqlite3" });
const status = server.status();
console.log("Control plane at", status.url);
console.log(status.running, status.uptime_seconds);
console.log(server.stop()); // { stopped: true, drained: true }
server.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{ControlPlaneServer, ControlPlaneServerOptions};

let server = ControlPlaneServer::new(ControlPlaneServerOptions::new().port(0).database_path("control.sqlite3"))?;
let status = server.status()?;
println!("Control plane at {:?}", status.url);
println!("{:?} {:?}", status.running, status.uptime_seconds);
println!("{:?}", server.stop()?);
server.close()?;
```

To embed the server without the SDK, the `ish-server` crate exposes `start_control_plane(ControlPlaneConfig, Arc<dyn CoreHost>)`, which returns a `ServerHandle` with `local_addr()`, `url()`, `uptime()`, and `shutdown(timeout)`.

  </TabItem>
  <TabItem value="go" label="Go">

```go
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

server := must(ish.NewControlPlaneServer(ish.ControlPlaneServerOptions{Port: 0, DatabasePath: new("control.sqlite3")}))
defer server.Close()

status, err := server.Status()
if err != nil {
	panic(err)
}
fmt.Println("Control plane at", status.URL)
fmt.Println(status.Running, status.UptimeSeconds)
stopped, err := server.Stop()
if err != nil {
	panic(err)
}
fmt.Println(stopped.Stopped, stopped.Drained)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var server = new ControlPlaneServer(port: 0, databasePath: "control.sqlite3");
var status = server.Status();
Console.WriteLine($"Control plane at {status.Url}");
Console.WriteLine($"{status.Running} {status.UptimeSeconds}");

var stopped = server.Stop();
Console.WriteLine($"{stopped.Stopped} {stopped.Drained}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ControlPlaneServer;
import io.github.ishharness.ControlPlaneServerOptions;

try (var server = new ControlPlaneServer(new ControlPlaneServerOptions().withPort(0).withDatabasePath("control.sqlite3"))) {
  var status = server.status();
  System.out.println("Control plane at " + status.getUrl());
  System.out.println(status.getRunning() + " " + status.getUptimeSeconds());
  var stopped = server.stop();
  System.out.println(stopped.getStopped() + " " + stopped.getDrained());
}
```

  </TabItem>
  <TabItem value="c" label="C">

```c
#include <stdio.h>
#include "ish.h"

int main(void) {
    char *started = ish_ffi_call("control_plane.start",
        "{\"port\":0,\"database_path\":\"control.sqlite3\"}");
    /* {"ok":true,"data":{"handle":"cp_...","url":"http://127.0.0.1:54321",...}} */
    printf("%s\n", started);
    ish_ffi_free(started);

    /* Pass data.handle from the start response to control_plane.status and control_plane.stop:
       ish_ffi_call("control_plane.stop", "{\"handle\":\"cp_...\",\"timeout_ms\":5000}"); */
    return 0;
}
```

  </TabItem>
</Tabs>

A library built without the `server` feature (`cargo build -p ish-core --no-default-features`) keeps the three operations but fails them with code `feature_disabled`. Each SDK reports that code as the `FeatureDisabledError` of its `errors` namespace (in Rust, a variant of `errors::Error`), which carries the code and Rust's message.

## Check that the service is running

The root route answers without authentication. Ask for JSON to get a small status object instead of the default HTML page:

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

{/* ish:no-run: needs a control plane already listening on 127.0.0.1:8080 (the standalone ish-server) */}
```python
from urllib.request import Request, urlopen

request = Request("http://127.0.0.1:8080/", headers={"Accept": "application/json"})
with urlopen(request) as response:
    print(response.status, response.read().decode())
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

{/* ish:no-run: needs a control plane already listening on 127.0.0.1:8080 (the standalone ish-server) */}
```typescript
const response = await fetch("http://127.0.0.1:8080/", {
  headers: { Accept: "application/json" },
});
console.log(response.status, await response.text());
```

  </TabItem>
  <TabItem value="rust" label="Rust">

{/* ish:no-run: needs a control plane already listening on 127.0.0.1:8080 (the standalone ish-server) */}
```rust
use std::io::{Read, Write};
use std::net::TcpStream;

fn main() -> std::io::Result<()> {
    let mut stream = TcpStream::connect("127.0.0.1:8080")?;
    stream.write_all(
        b"GET / HTTP/1.1\r\nHost: 127.0.0.1\r\nAccept: application/json\r\nConnection: close\r\n\r\n",
    )?;
    let mut response = String::new();
    stream.read_to_string(&mut response)?;
    println!("{response}");
    Ok(())
}
```

  </TabItem>
  <TabItem value="go" label="Go">

{/* ish:no-run: needs a control plane already listening on 127.0.0.1:8080 (the standalone ish-server) */}
```go
package main

import (
	"fmt"
	"io"
	"net/http"
)

func main() {
	request, err := http.NewRequest("GET", "http://127.0.0.1:8080/", nil)
	if err != nil { panic(err) }
	request.Header.Set("Accept", "application/json")
	response, err := http.DefaultClient.Do(request)
	if err != nil { panic(err) }
	defer response.Body.Close()
	body, err := io.ReadAll(response.Body)
	if err != nil { panic(err) }
	fmt.Println(response.StatusCode, string(body))
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

{/* ish:no-run: needs a control plane already listening on 127.0.0.1:8080 (the standalone ish-server) */}
```csharp
using System;
using System.Net.Http;

using var http = new HttpClient();
http.DefaultRequestHeaders.Add("Accept", "application/json");
using var response = await http.GetAsync("http://127.0.0.1:8080/");
Console.WriteLine($"{(int)response.StatusCode} {await response.Content.ReadAsStringAsync()}");
```

  </TabItem>
  <TabItem value="java" label="Java">

{/* ish:no-run: needs a control plane already listening on 127.0.0.1:8080 (the standalone ish-server) */}
```java
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

var http = HttpClient.newHttpClient();
var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:8080/"))
    .header("Accept", "application/json")
    .GET()
    .build();
var response = http.send(request, HttpResponse.BodyHandlers.ofString());
System.out.println(response.statusCode() + " " + response.body());
```

  </TabItem>
</Tabs>

The response is `{"service":"ish-server","status":"ok","ui":"not_configured"}` when no UI directory is configured. Every `/api/` route and `/metrics` require authentication; `GET /api/status` returns the detailed status to a system administrator.

```mermaid
flowchart LR
    SDK[Six ISH SDKs] -->|SQLite WAL| DB[(SQLite database)]
    Server[Control plane] -->|reads and manages| DB
    Client[Operations client] -->|authenticated HTTP| Server
    Server -->|Prometheus metrics| Monitor[Metrics collector]
    Server -->|optional static assets| Browser[Browser]
```

## Start the standalone server

The `ish-server` binary always requires `ISH_ADMIN_API_KEY`, with at least 32 non-whitespace characters:

```bash
export ISH_ADMIN_API_KEY="replace-with-a-random-secret-of-32-or-more-characters"
export ISH_STUDIO_HOST="127.0.0.1"
export ISH_STUDIO_PORT="8080"
export ISH_DB_PATH="./data/traces.sqlite3"

cargo run -p ish-server --release -- serve
```

`serve` is also the default when no subcommand is supplied. Without the environment variables, the server binds `127.0.0.1:8080` and uses `ish-control-plane.sqlite3` in the workspace. Options can be passed directly:

```bash
cargo run -p ish-server --release -- serve \
  --host 127.0.0.1 --port 8080 --db ./data/traces.sqlite3 \
  --workspace ./workspace --ui-dir ./public
```

`--ui-dir <dir>` and `ISH_STUDIO_UI_DIR` point to an optional directory of static web assets. The server validates resolved asset paths. When no directory is configured, `/` returns the headless status response shown above. API access does not require a frontend or a JavaScript runtime.

Stop the server with Ctrl-C or SIGTERM. On Windows, Ctrl-Break, closing the console and a system shutdown stop it too. The server drains open requests for 10 seconds, then closes the live sessions, for at most 25 seconds more. When a Windows console closes or the system shuts down, it drains for 1 second only, because Windows leaves a process little time.

### The database

`--db`, `ISH_DB_PATH` and `database_path` take a path or a `file:` URI. A relative file is in the workspace, and the query parameters of a URI are ignored. An in-memory database is refused.

The database is in SQLite's write-ahead-log mode, so recent changes can be in the `-wal` file beside it. A copy of the database file alone is not a backup: use SQLite's backup, or copy the `-wal` file with it.

The start can report these warnings. `ControlPlaneServer` returns them from `warnings()`; `ish-server` prints them on standard error.

| Code | Meaning |
| --- | --- |
| `store_not_private` | The database files could not be made readable by their owner only. |
| `database_not_wal` | The file system does not support the write-ahead-log mode. |
| `mcp_values_not_erased` | MCP server credentials that 0.2.0 stored in the database could not be erased yet. A later start tries again. |
| `api_keys_disabled` | The database holds API keys of the `default` tenant, issued by 0.2.0. They no longer work; the message says how many. See [keys](#operational-api). |

### Connections

The server speaks HTTP/1.1 only and has fixed limits:

| Limit | Value | When it is passed |
| --- | --- | --- |
| Open connections | 256 | The next one is answered 503. |
| Open event streams | 224 | The next one is answered 503. |
| Time a client may leave a response unread | 30 seconds | The connection closes. |
| Time to send a request head | 30 seconds, also between two requests on one connection | The connection closes. |
| Time to send a request body | 60 seconds | 408 |
| Body size | 1 MiB (`max_body_bytes`); at least 8 MiB on `POST /api/sessions/{id}/prompt` | 413. A declared length over the limit is refused before the body is read. |

## Operational API

The server exposes authenticated routes under `/api/`. A body member that a route does not declare is refused with 400
(`unknown option '<name>'; options are [...]`), and a body that is not JSON is answered 400. The OpenTelemetry ingest routes
ignore members they do not know. `POST /api/policy/test-mask` refuses a `patterns` that is not empty, and a trace score
keeps its `source`.

Common route groups include:

| Area | Routes | Purpose |
| --- | --- | --- |
| Status and observability | `GET /api/status`, `GET /api/analytics`, `GET /metrics` | Health, aggregate usage, and Prometheus metrics. `/api/status` and `/metrics` require system-admin access. |
| Traces | `GET /api/traces`, `GET /api/traces/:trace_id`, `GET\|POST /api/traces/:trace_id/scores` | Search and inspect traces, spans, transcripts, and scores. |
| Work and state | `/api/workflows`, `/api/checkpoints`, `/api/side-effects`, `/api/evaluations`, `/api/approvals` | Inspect durable workflow, checkpoint, side-effect, evaluation, and approval records; resolve or reconcile supported records. |
| Context and sessions | `/api/blackboard`, `/api/sessions`, `/api/blobs`, `/api/chat`, `/api/sandbox` | Operate shared context, sessions, stored blobs, chat runs, and sandbox status. `POST /api/chat` keeps no history between calls. |
| Skills and keys | `/api/skills`, `/api/auth/keys`, `/api/tenants/quotas` | Manage tenant-scoped skills and administrator-controlled API keys and quotas. |
| Audit | `GET /api/audit` | Read the newest 100 audit entries and the result of checking the whole chain. |
| Decisions | `POST /api/decide` | Run one structured decision. See [Decisions](#decisions). |
| OpenTelemetry trace ingest | `POST /api/otel/v1/traces`, `POST /api/public/otel/v1/traces` | Accept authenticated trace data in the common OpenTelemetry HTTP/JSON format. The `/public/` route is an SDK path alias, not an unauthenticated endpoint. |

A pause approved with `POST /api/approvals/{id}/resolve` can be resumed once; a rejected pause cannot be. The route
answers 409 when the approved run is being resumed, was already resumed, or must be reconciled first. It and
`POST /api/side-effects/{id}/reconcile` answer 500 when the database fails. Error bodies carry `error`.

Authentication accepts a bearer token or `X-Ish-Key`. Keys map to a tenant and a role (`admin`, `developer`, or `auditor`):

| Key | May call |
| --- | --- |
| The administrator key, or an `admin` key of the `default` tenant (the system administrator) | Every route |
| `developer`, or `admin` of another tenant | `POST /api/decide`, `/api/policy/test-mask`, and the OpenTelemetry ingest routes |
| `auditor` | `/api/policy/test-mask`, and `GET /api/audit` and `GET /api/traces` (with one trace and its scores) for its own tenant's data |

Every other `/api/` route and `/metrics` need the system administrator.

`POST /api/auth/keys` issues a key for a named `tenant`. The `default` tenant is the administrator's own, so it is refused (400). Release 0.2.0 allowed it; such keys no longer work, and `GET /api/auth/keys` lists them with `"active": false`. To replace one, delete it and issue a key for a named tenant.

Keys other than the system administrator's have these limits. Beyond them a request is answered 429:

| Requests of one tenant | A minute | At once |
| --- | --- | --- |
| `GET /api/audit` | 30 | 2 reads |
| `GET /api/traces` | 120 | 2 reads |
| `/api/policy/test-mask` | 120 | |
| Trace ingest | 600 | 2 |
| `POST /api/decide` | 60 (`decisions_rate_limit`) | 8 |

A request is answered 503 when the whole server is busy (4 such reads, 4 ingest requests or 32 decisions at once, or a full database queue) or when a read takes longer than 5 seconds. The client can try again later.

The limits of `POST /api/decide` and the 2 trace ingest requests at once hold for the system administrator too.

A general limit on the requests a tenant may send in a minute is off by default. `rate_limit_enabled` (`ISH_ENABLE_RATE_LIMIT`) turns it on, with `default_rate_limit` (`ISH_DEFAULT_RATE_LIMIT`, 10,000) requests a minute. A quota set with `POST /api/tenants/quotas` applies to its tenant either way. One request more is answered 429.

The server records supported administrative changes in its audit log.

The audit records are SHA-256 hash-linked in sequence. The whole chain is verified when the server starts and on every `GET /api/audit`; a new entry is checked against the entries added since the last check. The SQLite table keeps the historical name `audit_merkle_chain`, but the current implementation is a linear hash chain, not a Merkle tree.

### Decisions

`POST /api/decide` runs a [structured decision](./models#decisions-api-modeldecide) for a developer or administrator key. The server bounds what one request may ask for:

- **Provider key and endpoint:** without its own `api_key`, a request uses the server's key, and only the system administrator may do that. A `base_url` must be listed in `ISH_ALLOWED_BASE_URLS` when the caller is not the system administrator, or when the server's key is used. `extra_headers` are refused in a request without its own `api_key`. A blank `api_key` or `base_url` counts as not given.
- **Timing:** a value that is absent or larger than the maximum becomes the maximum.

  | Field | Maximum |
  | --- | --- |
  | `timeout` | 60 seconds |
  | `retry_attempts` | 2 |
  | `connect_timeout` | 10 seconds |
  | `headers_timeout` | 60 seconds |
  | `idle_timeout` | 60 seconds |
  | `retry_backoff_base` | 1 second |
  | `retry_backoff_max` | 5 seconds |

- **Load:** 32 decisions run at once, 8 of one tenant; one more is answered 503, or 429 for the tenant's limit. A decision that takes longer than 200 seconds is answered 504. Each tenant may send `decisions_rate_limit` requests a minute (60 by default); one more is answered 429.
- **Errors:** the text of a provider's error is cut to 512 characters.

### Trace ingest

A developer key writes spans only into its own tenant's traces. A span for another tenant's trace, or one whose span id already belongs to another trace, is not written. The reply is 202 with both counts: `{"ok":true,"spans_ingested":2,"spans_rejected":0}`. Each tenant may send 600 ingest requests a minute (429 beyond that); the system administrator has no limit.

One request holds at most 2,000 spans (413 beyond that), and one trace at most 5,000. A span is rejected when its trace is full, when it is more than 48 levels deep, or when an id is longer than 128 bytes. The input and the output of a span are cut at 32 KiB each, attributes over 16 KiB are left out, and a time outside 0 to 10^12 seconds is replaced by the time of the request. When the database is too busy to store a request within a second, the reply is 503 and nothing of it is stored.

`GET /metrics` returns Prometheus text metrics for server status, trace and span totals, active Blackboard entries, and audit event totals. It is restricted to system administrators.

## SQLite inspection CLI

The same binary can inspect the database without starting the HTTP service:

```bash
ish-server logs --db ./data/traces.sqlite3 --limit 20
ish-server inspect <trace_id> --db ./data/traces.sqlite3
ish-server workflows --db ./data/traces.sqlite3 --limit 20
ish-server inspect-workflow <workflow_id> --db ./data/traces.sqlite3
ish-server memories --db ./data/traces.sqlite3
```

| Command | Shows |
| --- | --- |
| `logs` | Recent traces: agent, status, duration, and prompt. |
| `inspect` | The spans of one trace. |
| `workflows` | Workflow snapshots with step counts and last activity. |
| `inspect-workflow` | The steps of one workflow: status, duration, and output. |
| `memories` | A note that `Memory` records are process-local and not stored in this database. |

`ISH_DB_PATH` supplies the default database when `--db` is omitted.

## Persist SDK telemetry

Configure SDK SQLite persistence to use the same database path as `ISH_DB_PATH`. Build a `Persistence` with that `path` and make it the agent's `persistence` member; the agent run then writes its traces and spans to the configured file:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, Persistence

persistence = Persistence(path="./data/traces.sqlite3")
agent = Agent(
    name="release_review",
    model="openai:gpt-4o-mini",
    instructions="Summarize release readiness.",
    persistence=persistence,
)
print(agent.run("Is the release ready?").content)
persistence.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, Persistence } from "ish-harness";

const persistence = new Persistence({ path: "./data/traces.sqlite3" });
const agent = new Agent({
  name: "release_review",
  model: "openai:gpt-4o-mini",
  instructions: "Summarize release readiness.",
  persistence,
});
console.log(agent.run("Is the release ready?").content);
persistence.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{Agent, Persistence, PersistenceOptions};

let persistence = Persistence::new(PersistenceOptions::new().path("./data/traces.sqlite3"))?;
let agent = Agent::new()
    .name("release_review")
    .model("openai:gpt-4o-mini")
    .instructions("Summarize release readiness.")
    .persistence(&persistence);
println!("{}", agent.run("Is the release ready?")?.content);
persistence.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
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

persistence := must(ish.NewPersistence(ish.PersistenceOptions{Path: "./data/traces.sqlite3"}))
defer persistence.Close()

agent := ish.Agent{
	Name:         new("release_review"),
	Model:        "openai:gpt-4o-mini",
	Instructions: new("Summarize release readiness."),
	Persistence:  persistence,
}
result, err := agent.Run("Is the release ready?")
if err != nil {
	panic(err)
}
fmt.Println(result.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var persistence = new Persistence(path: "./data/traces.sqlite3");
var agent = new Agent
{
    Name = "release_review",
    Model = "openai:gpt-4o-mini",
    Instructions = "Summarize release readiness.",
    Persistence = persistence,
};
Console.WriteLine(agent.Run("Is the release ready?").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.Agent;
import io.github.ishharness.Persistence;
import io.github.ishharness.PersistenceOptions;

try (var persistence = new Persistence(new PersistenceOptions().withPath("./data/traces.sqlite3"))) {
  var agent = new Agent()
      .withName("release_review")
      .withModel("openai:gpt-4o-mini")
      .withInstructions("Summarize release readiness.")
      .withPersistence(persistence);
  System.out.println(agent.run("Is the release ready?").getContent());
}
```

</TabItem>
</Tabs>

All six SDKs write to the shared persistence contract. The control plane reads those records from SQLite; it does not need to host agent execution.

## Security notes

- Keep the administrator key secret. The standalone `ish-server` binary refuses to start without `ISH_ADMIN_API_KEY`. The in-process `ControlPlaneServer` generates a key when you supply none; any key you supply must contain at least 32 non-whitespace characters.
- The control plane serves plain HTTP. Use a TLS-terminating reverse proxy when exposing it outside a trusted network.
- Add allowed browser origins with `ISH_CORS_ORIGIN` when a separately hosted client must call the API cross-origin.
- Session requests cannot start `stdio` MCP servers (commands on the server's host) unless `ISH_ALLOW_STDIO_MCP` is `1`
  or `true`, and a session's `base_url` must be listed in `ISH_ALLOWED_BASE_URLS`, because the server sends its own
  provider key there. A session's MCP server over HTTP must be at a public address unless
  `ISH_ALLOW_PRIVATE_MCP_URLS` is `1` or `true`. See [HTTP routes](../ui/http-routes-and-errors#ish-server).
- API requests, trace ingestion, and `/metrics` use the server's authentication and authorization checks.
- Static serving is optional. Use `--ui-dir <dir>` (or the `ui_dir` option of `ControlPlaneServer`) only for a directory of assets you intend the server to expose.
