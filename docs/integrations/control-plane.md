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

The separate `ish` task runner (`cargo install ish-cli`) accepts `--model` and runs one headless task. It is not a full coding-agent application and is not part of the control plane. The Rust SDK is the `ish-harness` crate, which has the same `ControlPlaneServer` as every other SDK.

## In-process control plane

`ish-core` includes the control plane through its default `server` cargo feature. Every SDK exposes it as `ControlPlaneServer`, which you create with `ControlPlaneServer.create(client, request)` and which calls three operations:

| Operation | Request | Response |
| --- | --- | --- |
| `control_plane.start` | `host?`, `port?`, `workspace?`, `database_path?`, `ui_dir?`, `admin_api_key?`, `cors_origin?`, `rate_limit_enabled?`, `default_rate_limit?`, `decisions_rate_limit?`, `max_body_bytes?`, `blob_dir?`, `provider_api_keys?` | `handle`, `host`, `port`, `address`, `url`, `database_path`, `workspace`, `admin_api_key?` |
| `control_plane.status` | `handle` | `handle`, `host`, `port`, `address`, `url`, `running`, `uptime_seconds` |
| `control_plane.stop` | `handle`, `timeout_ms?` | `stopped`, `drained` |

The same three operations are methods of the client (`control_plane_start`, `control_plane_status`, `control_plane_stop`); the class keeps the handle for you, answers the start result through accessor methods (`url`, `address`, `host`, `port`, `database_path`, `workspace`, `admin_api_key`, each spelled in the SDK's naming style), and releases the handle with `close()`.

Unset start options use Rust's defaults:

- `host` is `127.0.0.1`, and `port` 0 binds a free port.
- `workspace` is the current directory, and `database_path` is `ish-control-plane.sqlite3` inside it. Relative paths resolve against the workspace.
- `admin_api_key` falls back to the `ISH_ADMIN_API_KEY` environment variable. A key you supply must contain at least 32 non-whitespace characters; a shorter one fails with code `invalid_argument`.
- With neither set, Rust generates a random 64-character key and returns it as `admin_api_key` in the start response. Every SDK exposes it on the server object: `server.admin_api_key()` (Python), `server.adminApiKey()` (TypeScript), `server.admin_api_key()` (Rust), `server.AdminApiKey()` (Go), `server.AdminApiKey()` (C#), `server.getAdminApiKey()` (Java). A key you supply is never echoed back.
- `cors_origin`, `rate_limit_enabled`, `default_rate_limit`, `decisions_rate_limit`, and `blob_dir` fall back to the `ISH_CORS_ORIGIN`, `ISH_ENABLE_RATE_LIMIT`, `ISH_DEFAULT_RATE_LIMIT`, `ISH_DECISIONS_RATE_LIMIT`, and `ISH_BLOB_DIR` environment variables. `max_body_bytes` defaults to 1 MiB, and larger bodies are answered 413.
- `provider_api_keys` holds server-side model provider keys by provider name; each provider you do not give falls back to its usual environment variable (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, and so on).

`stop` stops accepting connections and drains open ones for up to `timeout_ms` (default 5000). Stopping an unknown or already stopped handle returns `stopped: false`. Calling `status` on such a handle fails with code `invalid_argument`.

The examples below run as written: with no key set, the server generates one. Send it as the `X-Ish-Key` header on admin API requests.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import ControlPlaneServer, ControlPlaneStartRequest, ControlPlaneStatusRequest, ControlPlaneStopRequest

server = ControlPlaneServer.create(client, ControlPlaneStartRequest(port=0, database_path="control.sqlite3"))
print("Control plane at", server.url())
status = server.status(ControlPlaneStatusRequest())
print(status.running, status.uptime_seconds)
print(server.stop(ControlPlaneStopRequest()))  # ControlPlaneStopResult(stopped=True, drained=True)
server.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ControlPlaneServer } from "ish-harness";

const server = ControlPlaneServer.create(
  client,
  { port: 0, database_path: "control.sqlite3" },
);
console.log("Control plane at", server.url());
const status = server.status({});
console.log(status.running, status.uptime_seconds);
console.log(server.stop({})); // { stopped: true, drained: true }
server.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{ControlPlaneServer, ControlPlaneStartRequest, ControlPlaneStatusRequest, ControlPlaneStopRequest};

let server = ControlPlaneServer::create(
    &client,
    ControlPlaneStartRequest {
        port: Some(0),
        database_path: Some("control.sqlite3".into()),
        ..Default::default()
    },
)?;
println!("Control plane at {:?}", server.url());
let status = server.status(ControlPlaneStatusRequest::default())?;
println!("{:?} {:?}", status.running, status.uptime_seconds);
println!("{:?}", server.stop(ControlPlaneStopRequest::default())?);
server.close()?;
```

To embed the server without the SDK, the `ish-server` crate exposes `start_control_plane(ControlPlaneConfig, Arc<dyn CoreHost>)`, which returns a `ServerHandle` with `local_addr()`, `url()`, `uptime()`, and `shutdown(timeout)`.

  </TabItem>
  <TabItem value="go" label="Go">

```go
server, err := ish.ControlPlaneServer{}.Create(client, ish.ControlPlaneStartRequest{
	Port:         new(int64(0)),
	DatabasePath: new("control.sqlite3"),
})
if err != nil {
	panic(err)
}
defer server.Close()

fmt.Println("Control plane at", *server.Url())
status, err := server.Status(ish.ControlPlaneStatusRequest{})
if err != nil {
	panic(err)
}
fmt.Println(*status.Running, *status.UptimeSeconds)
stopped, err := server.Stop(ish.ControlPlaneStopRequest{})
if err != nil {
	panic(err)
}
fmt.Println(*stopped.Stopped, *stopped.Drained)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var server = ControlPlaneServer.Create(client, new ControlPlaneStartRequest
{
    Port = 0,
    DatabasePath = "control.sqlite3",
});
Console.WriteLine($"Control plane at {server.Url()}");

var status = server.Status(new ControlPlaneStatusRequest());
Console.WriteLine($"{status.Running} {status.UptimeSeconds}");

var stopped = server.Stop(new ControlPlaneStopRequest());
Console.WriteLine($"{stopped.Stopped} {stopped.Drained}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.ControlPlaneServer;
import io.github.ishharness.ControlPlaneStartRequest;
import io.github.ishharness.ControlPlaneStatusRequest;
import io.github.ishharness.ControlPlaneStopRequest;

try (var server = ControlPlaneServer.create(client, new ControlPlaneStartRequest().withPort(0L).withDatabasePath("control.sqlite3"))) {
  System.out.println("Control plane at " + server.getUrl());
  var status = server.status(new ControlPlaneStatusRequest());
  System.out.println(status.getRunning() + " " + status.getUptimeSeconds());
  var stopped = server.stop(new ControlPlaneStopRequest());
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

A library built without the `server` feature (`cargo build -p ish-core --no-default-features`) keeps the three operations but fails them with code `feature_disabled`. Each SDK reports that code as its `FeatureDisabled` error class: `FeatureDisabledError` in Python, TypeScript, Rust, and Go, and `FeatureDisabledException` in C# and Java. All of them carry the code and Rust's message.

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

## Operational API

The server exposes authenticated routes under `/api/`. Common route groups include:

| Area | Routes | Purpose |
| --- | --- | --- |
| Status and observability | `GET /api/status`, `GET /api/analytics`, `GET /metrics` | Health, aggregate usage, and Prometheus metrics. `/api/status` and `/metrics` require system-admin access. |
| Traces | `GET /api/traces`, `GET /api/traces/:trace_id`, `GET\|POST /api/traces/:trace_id/scores` | Search and inspect traces, spans, transcripts, and scores. |
| Work and state | `/api/workflows`, `/api/checkpoints`, `/api/side-effects`, `/api/evaluations`, `/api/approvals` | Inspect durable workflow, checkpoint, side-effect, evaluation, and approval records; resolve or reconcile supported records. |
| Context and sessions | `/api/blackboard`, `/api/sessions`, `/api/blobs`, `/api/chat`, `/api/sandbox` | Operate shared context, sessions, stored blobs, chat runs, and sandbox status. |
| Skills and keys | `/api/skills`, `/api/auth/keys`, `/api/tenants/quotas` | Manage tenant-scoped skills and administrator-controlled API keys and quotas. |
| Audit | `GET /api/audit` | Read the persisted audit history. |
| OpenTelemetry trace ingest | `POST /api/otel/v1/traces`, `POST /api/public/otel/v1/traces` | Accept authenticated trace data in the common OpenTelemetry HTTP/JSON format. The `/public/` route is an SDK path alias, not an unauthenticated endpoint. |

Authentication accepts a bearer token or `X-Ish-Key`. Keys map to a tenant and a role (`admin`, `developer`, or `auditor`). Administrative routes require the system administrator identity. The server applies tenant request-rate limits and records supported administrative changes in its audit log.

The audit records are SHA-256 hash-linked in sequence and verified before new entries are appended. The SQLite table keeps the historical name `audit_merkle_chain`, but the current implementation is a linear hash chain, not a Merkle tree.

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
| `memories` | A note that `MemoryStore` records are process-local and not stored in this database. |

`ISH_DB_PATH` supplies the default database when `--db` is omitted.

## Persist SDK telemetry

Configure SDK SQLite persistence to use the same database path as `ISH_DB_PATH`. Open a `PersistenceStore` with `PersistenceStore.create(client, request)` and pass its handle in the agent request as `persistence_handle`; the agent run then writes its traces and spans to the configured file:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig, PersistenceCreateRequest, PersistenceStore, ProviderKind

store = PersistenceStore.create(client, PersistenceCreateRequest(path="./data/traces.sqlite3"))
request = AgentRunRequest(
    agent_name="release_review",
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    system_prompt="Summarize release readiness.",
    user_prompt="Is the release ready?",
    persistence_handle=store.handle_id(),
)
print(client.agent_run(request, AgentHandlers()).content)
store.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { AgentHandlers, PersistenceStore } from "ish-harness";

const store = PersistenceStore.create(
  client,
  { path: "./data/traces.sqlite3" },
);
const handlers = new AgentHandlers();
const response = client.agentRun(
  {
    agent_name: "release_review",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    system_prompt: "Summarize release readiness.",
    user_prompt: "Is the release ready?",
    persistence_handle: store.handleId(),
  },
  handlers,
);
console.log(response.content);
store.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, ProviderKind, PersistenceCreateRequest, PersistenceStore};

let store = PersistenceStore::create(
    &client,
    PersistenceCreateRequest { path: Some("./data/traces.sqlite3".into()), ..Default::default() },
)?;
let request = AgentRunRequest {
    agent_name: Some("release_review".into()),
    model: Some(ModelConfig {
        provider: Some(ProviderKind::OPENAI_CHAT),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    system_prompt: Some("Summarize release readiness.".into()),
    user_prompt: Some("Is the release ready?".into()),
    persistence_handle: Some(store.handle_id()?.to_string()),
    ..Default::default()
};
println!("{}", client.agent_run(request, AgentHandlers::default(), None)?.content.unwrap_or_default());
store.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
store, err := ish.PersistenceStore{}.Create(client, ish.PersistenceCreateRequest{Path: new("./data/traces.sqlite3")})
if err != nil {
	panic(err)
}
defer store.Close()

handle, err := store.HandleID()
if err != nil {
	panic(err)
}
response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:         new("release_review"),
	Model:             &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	SystemPrompt:      new("Summarize release readiness."),
	UserPrompt:        new("Is the release ready?"),
	PersistenceHandle: &handle,
}, ish.AgentHandlers{}, nil)
if err != nil {
	panic(err)
}
fmt.Println(*response.Content)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using System;
using Ish.Harness;

using var store = PersistenceStore.Create(client, new PersistenceCreateRequest { Path = "./data/traces.sqlite3" });
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "release_review",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    SystemPrompt = "Summarize release readiness.",
    UserPrompt = "Is the release ready?",
    PersistenceHandle = store.HandleId(),
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;
import io.github.ishharness.PersistenceCreateRequest;
import io.github.ishharness.PersistenceStore;

try (var store = PersistenceStore.create(client, new PersistenceCreateRequest().withPath("./data/traces.sqlite3"))) {
  var request = new AgentRunRequest()
      .withAgentName("release_review")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withSystemPrompt("Summarize release readiness.")
      .withUserPrompt("Is the release ready?")
      .withPersistenceHandle(store.handleId());
  System.out.println(client.agentRun(request, new AgentHandlers(), null).getContent());
}
```

</TabItem>
</Tabs>

All six SDKs write to the shared persistence contract. The control plane reads those records from SQLite; it does not need to host agent execution.

## Security notes

- Keep the administrator key secret. The standalone `ish-server` binary refuses to start without `ISH_ADMIN_API_KEY`. The in-process `ControlPlaneServer` generates a key when you supply none; any key you supply must contain at least 32 non-whitespace characters.
- The control plane serves plain HTTP. Use a TLS-terminating reverse proxy when exposing it outside a trusted network.
- Add allowed browser origins with `ISH_CORS_ORIGIN` when a separately hosted client must call the API cross-origin.
- API requests, trace ingestion, and `/metrics` use the server's authentication and authorization checks.
- Static serving is optional. Use `--ui-dir <dir>` (or `ui_dir` in `control_plane.start`) only for a directory of assets you intend the server to expose.
