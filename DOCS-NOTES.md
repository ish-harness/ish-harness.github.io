# Notes for the documentation (delete this file in your first commit)
## Docs to write at the end (site: wt-021-site)
- serve_http and HttpServer refuse browser requests from other sites: Host must be a loopback name on a loopback
  bind, a foreign Origin or `Sec-Fetch-Site` is refused, bodies must be `application/json` (403 / 415).
- ish-server settings `ISH_ALLOW_STDIO_MCP` and `ISH_ALLOWED_BASE_URLS`; connection cap 256 and write timeout.
- MCP: `http` is Streamable HTTP (revision 2025-11-25); `sse` is refused; tool errors and image results.
- Tool-call ids: generated ids are `call_` plus 24 hex digits and never repeat.
- Run totals include compaction and Rust-run subagents; what is not included.
- Files are owner-only: session stores, tool output (`<temp>/ish-<uid>/tool-output`), `--trajectory`.
- File tools: links leading outside are refused, `read` needs a regular file, paging reads only what it needs.
- Background job `command`; `supervisor_fallback` warning; job that can't be ended is an error.
- Installer: `scripts/install_ish.sh`; the tarball's top folder.
- Handle lifetime: closing versus garbage collection (`handle.release` is internal; nothing for users to do).
- ish-server roles: developer keys call `/api/decide`, `/api/policy/test-mask` and OTLP ingest; auditor keys call
  `/api/policy/test-mask` and read `GET /api/audit` (their own tenant's entries); everything else needs the admin key.
- ish-server `/api/decide`: caller timing fields capped (timeout 60 s, retry_attempts 2, connect 10 s, headers 60 s,
  idle 60 s, backoff base 1 s / max 5 s); 32 calls at once (503), reply within 200 s (504); provider error text cut to
  512 characters; `extra_headers` refused with the server's key; a non-admin `base_url` must be on
  `ISH_ALLOWED_BASE_URLS`; a blank `base_url` is absent.
- ish-server OTLP ingest: developer writes only into its tenant's traces, never takes another trace's span id, 600
  requests a minute; reply has `spans_rejected`.
- ish-server `ISH_ALLOW_PRIVATE_MCP_URLS`: a session's HTTP MCP server at a non-public address is refused by default.
- ish-server connections: HTTP/1.1 only, 256 at once (503), 30 s head timeout (also keep-alive idle), 60 s body
  timeout (408); body limit 8 MiB on `/api/sessions...` (as serve_http), 1 MiB elsewhere; an oversized declared
  length is refused before the body is read.
- ish-server stop: Ctrl-C or SIGTERM (Windows: Ctrl-Break, console close, shutdown) drains 10 s and closes live
  sessions; `ServerHandle::shutdown` / `control_plane.stop` return only after the sessions are closed (up to 15 s
  after the drain). Admin key is trimmed and needs 32 non-whitespace characters. Audit chain verified in full at
  start and on `GET /api/audit`, incrementally on append.

## Docs to write (added 2026-12-22 10:00)
- Headless tool-output layout: `--log-dir` → `<log dir>/tool-output/`; else `--trajectory` → `<trajectory file name>.tool-output/` beside it; else the per-user temp folder, removed at the end (kept in isolated runs). Modes follow the umask in the first two cases.
- Interactive `--db PATH`: `<db>.tool-output` by the same rule (being fixed).
- SDK: stored full outputs live in the sandbox's output folder and are deleted when the sandbox handle is closed or released; read or copy before closing.
- `write`/`edit` keep a file's owner, group, mode (Unix) and ACL (Windows) when replacing it.
- (10:30) Redirects: a model, MCP or decisions endpoint that answers 3xx is a final error; ish never follows a redirect with credentials.
- MCP over HTTP: an ended session (404) is replaced once; reads are replayed, a `tools/call` is not and fails with a recoverable error.
- MCP tools on an agent never replace a built-in or user tool; a clashing name is offered under a unique name.
- MCP stdio servers: `npx`/`uvx` work on Windows; the server's environment is an allowlist without ish's provider keys; the spec's `env` wins.
- `bash` on Windows: variable names match without case (a host `Path` now reaches the shell).
- Go: stream loops are `for event, err := range stream.Events()`; an error closes the stream (API change, migration note).
- Fast CI lane: scratchpad `snap-fast.sh` pushes the working tree to wip/snapshot-0.2.1 with macOS legs and the all-platform package jobs removed from the workflow COPIES only; the release branch's workflows are unchanged. The final run before the PR must be the full CI, macOS included.
- serve_http and HttpServer read requests the same way: lines end in CRLF only (a LF or CR on its own is 400, in the head and in a chunked body); around a header value only spaces and tabs are optional (a vertical tab, form feed, no-break space or NEL is 400); a header name is a token and a value has no control characters but tab; a chunk size is hex digits with an optional `;extension` (a sign, other whitespace or a control character is 400); every Transfer-Encoding and Content-Length header is judged together, and HTTP/1.0 with Transfer-Encoding is 400.
- serve_http and HttpServer: an `Expect` other than `100-continue` is 417; `100 Continue` is sent only after auth, the browser guard, framing and the declared length have passed; a HEAD request gets the head only (with the length the body would have).
- serve_http and HttpServer `auth_token`: must be visible ASCII (no spaces or control characters) and non-empty, refused at start otherwise; a request must carry exactly one `Authorization: Bearer <token>` header (the scheme name in any case); a repeated Authorization header is 401 on both servers (HttpServer used to take the first).
- serve_http and HttpServer browser guard: a request's Origin must be the authority its Host header names, same host name and same port (`http://localhost:4100` with `Host: 127.0.0.1:4100` is refused); an origin with no port is its scheme's default (80 for http, 443 for https behind a proxy); a Host with no port is still accepted on a loopback bind.
- HttpServer over its connection cap answers 503 with the session server's body: `{"code":"invalid_request","error":"the server is serving its maximum number of connections"}` (it had no `code`); the same for the stream cap.
- RemoteAgent: a response over 8 MiB is an error, and a failed response's error quotes at most the first 512 bytes of its body.
- serve_http session API: a percent sign in a path or query takes exactly two hex digits (`%+f` is 400).
- (ACP, 14:00) `ish code serve-acp --mode auto|ask|readonly`: every new session starts in that mode (`session/new` answers it as `currentModeId`); an unknown mode stops the server at start with exit 1.
- ACP file delegation: `read`/`write`/`edit` go to the client's `fs/*` only for paths the tool's own workspace rule accepts, sent absolute; a path outside the workspace (or a stored full output in ish's folder) is handled by ish itself, which refuses it or reads its own output.
- ACP terminal delegation: `bash` runs in the client's terminal with the shell the local `bash` uses (`ISH_BASH`, else `bash` on PATH, else the usual places) — the client is the editor that started ish on the same machine; with no such shell the call runs locally. Same limits as the local tool: default timeout 300 s (or the sandbox's), output over 12,000 characters capped with the full output stored, `outputByteLimit` 16 MiB. The call shows the live terminal (`{"type":"terminal"}` content); a cancel, a timeout, an error or `session/close` stops the command (`terminal/kill`) and releases the terminal.
- ACP: `session/close` (cancels the turn, ends background jobs unless isolated, stops MCP servers; the log stays for `session/load`) and `session/delete` (also removes the log and the session's tool-output folder) are supported and advertised in `sessionCapabilities`. When the editor disconnects, `ish code serve-acp` closes its sessions the same way before it exits.
- ACP: a subagent's text and thoughts are not `agent_message_chunk`s; they travel as ish extension events (`_meta.ish.ext` / `_ish/session_event`) carrying `parent_tool_call_id`.
- ACP: tool-call `locations` and diff `path`s are absolute (resolved against the session's `cwd`, `.`/`..` folded).
- ACP prompts: an `image` block needs base64 `data` and an `image/…` `mimeType` (else invalid request); a `session/load` replay sends the prompt's images back as `user_message_chunk`s.

- Unused-method warning in crates/ish-caps/tests/file_tool_safety.rs on the Windows cross-check.

- Docs: a request deadline you set (`timeout` on the model config or per request) is one limit per attempt; when it passes, the call ends with `request exceeded the configured deadline of N s` and is not retried (before, a race could make it a retried network error). Retries-and-timeouts page and the migration note.

- Docs: proxy variables (`HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY` and lower-case forms) are not passed to a stdio MCP server or a non-isolated shell, because a proxy URL can contain a password; give a server the ones it needs in its spec's `env`.
- Docs: MIGRATING-0.2.1.md, stdio servers' environment: named conda variables plus certificate-bundle paths (not `CONDA_*`).
- Conformance: cases.json ~24140 description "(by name and by value)" → add "values of 16+ characters".
- Docs (decided 2026-12-22): a standard provider key variable is matched by value only from 16 characters up (placeholders like `1` or `ollama` match nothing); a variable declared in `secret_env_vars` is matched by value at any length, so a copy of it under another name is removed too (a declared secret of `dev` also removes `NODE_ENV=dev`). Conformance: cases.json ~24140 description should say this.

- Freeze: CI runs clippy on Linux only, so Windows-only warnings hide (found twice today). Add `cargo clippy --workspace --all-targets --locked -- -D warnings` to the Windows Rust job in ci.yml.
- Docs: `write`/`edit` keep a file's owner, group, mode, ACLs and extended attributes; when a safe replace is not possible (file owned by someone else, has ACLs or extended attributes, read-only or busy mount) the file is written in place. `glob`/`grep` from the workspace leave out ish's own output folder when it is inside the workspace.

## Docs to write (added 2026-12-22 14:00, handles and cancellation)
- Handle ids carry a whole random UUID: `<kind>_` plus 32 hex digits (was 8), so an id is never reused while the process lives.
- A plain `agent.run` called with a cancellation token (`ish_ffi_call_with_completion_handlers`, a spawned `ish_ffi_call`) stops when the token is cancelled and returns the run with stop reason `cancelled`.
- `handle.close` and `handle.release` are never stopped half-way by a cancelled token: an agent that closes a handle as an operation tool in a cancelled run still closes it completely.
- A store backed by a host connector that was released while still in use is flushed and closed on a background thread when its last user ends, not on the thread of the call that ended it.
- `http_server.stop` remembers the latest 4096 stopped servers: stopping one of them again answers `stopped`, an older one is an unknown handle.
- A run that names an agent stream another run is already using fails without touching that stream (its result and its cancellation stay the first run's); a run payload that is not UTF-8 still ends the stream it names.

## Docs to write (added 2026-12-22, agent run loop)
- A cancelled turn answers every tool call it leaves behind: a call that finished keeps its real result, one that did not gets "The call was cancelled before it finished: it may not have run, or may have run in part. Check its effects before you rely on them." The history of a cancelled run can be sent again as it is.
- A history passed to a run must pair its tool calls and results: each assistant message with calls is followed by one tool message per call, in the order of the calls. Anything else fails before the first request with `invalid_argument` (`details.kind` is `invalid_history`) and says which call is wrong.
- When a reply asks for several tools, each call behaves as a single call does: a cancel ends the running ones and starts no other, a call that must not be interrupted gets its grace period, and tools get the run's registers and trace context.
- `tool_end` events carry the inline result and `raw_output_path`. The whole stored output (`full_result`) is added only for a run that asks for it (`ish code` with a trajectory), up to 16 MiB; it is masked like the text the model sees, and left out when the output guardrail rejects it.
- `tool_start` events no longer carry `history`.
- One `usage` event is sent for every billed model call: replies, summary calls and billed attempts that failed. Their sum is the result's own usage (subagents report theirs in their own events).
- A `session_id` run goes on from the last compaction's summary instead of loading every stored message again, and can still read the archived messages with `read_context_archive`. A session keeps its archives across turns and loads.
- Compaction makes at most 16 chunk summaries and one join call; when the conversation needs more, or the window is too small for useful chunks, the earlier turns are replaced by a pointer to the archive without any summary call. The first request of a run is compacted first when the history it was given is clearly over the trigger.
- A subagent that stops at its turn limit, at the reply length limit or with an empty reply is a failed `task` call that says so.
- What a background job spends counts in the nearest enclosing run that is still going, also when the nested run that launched it has returned.
- The attempts of a model call that failed before the run was cancelled count in the run's usage and cost when the provider reported them. `cost_estimate_complete` is false only when an attempt was still under way at the cancel (its cost is unknown), not when the call was waiting to try again.
- A background job (`launch_subagent`) that a run launches is that run's child: the same depth limit (`max_depth`) and cycle guard as a subagent apply, with the codes `subagent_depth_exceeded` and `subagent_cycle`. A launch that would close a cycle is refused before a job exists and ends the run. A job that the host launches outside any run starts at depth 0. Pass the handler's `delegation` to its nested run unchanged.
- A history may carry `content: null` on an assistant message that calls tools (as providers return it); it means no text. On any other message it is refused with `invalid_argument`.
- Every way a run can fail has its own code: a failed summary call is the model's failure (`model_failure`, `auth_required`), an answer that never matched the schema after the repairs is `structured_output_invalid`, a failed lifecycle hook is `lifecycle_hook_failed`, a data-plane control that failed is `data_plane_policy_violation`, a checkpoint or history that cannot be saved or read is `checkpoint_error` or `session_history`.
- An approval pause says what the run had used: `spent` in the `approval_required` error's details and in the resume plan (turns, tool calls, tokens, cost, time and the run's caps). Pass it unchanged as `spent` to the run that resumes: it counts on from there, and the original caps hold even when the resume asks for higher ones or none. Without `spent` a resumed run starts its budgets from zero.
- A host that runs agents without a `session_id` or a session must keep the `context_archives` itself for the summary's pointer to an archive to work in a later run.
- A resumed run whose cost cap could not be enforced (`max_cost_usd` with a call that has no price) fails again with the same kind of error.

## Docs to write (added 2026-12-22, sandbox, web tools and permissions)
- Permissions: the operations of the built-in tools are `read` (`read`, `ls`, `glob`, `grep`), `write` (`write`, `edit`, `delete`) and `execute` (`bash`, `eval_code`); a rule names the operation. Any other tool is checked as an operation with the tool's own name, so with the default mode `deny` it needs a rule. `check_file_tool` and `check_tool_call` give the same decision for the same tool and path.
- Tools: a model can set only the parameters a tool declares; anything else is refused with a message that lists them. Host settings (`base_payload`, for example `allow_private_hosts` of `fetch_page`) come only from the host. A tool of your own with an `operation` must declare its parameters.
- `fetch_page` never reaches a private address (loopback, link-local, private ranges, also by name, by redirect or in another notation) unless the host allows it; cancelling the run ends the call at once.
- Read-only sandbox: every operation that writes or runs a command is refused, the direct calls as well as the tools.
- `read` of an image gives the model the image; images over 20 MiB are refused. A `byte_offset` past the end of the line is refused.
- `grep`: a file you name is always searched, dotfiles too; binary files and `.git`, `.hg`, `.svn` folders are skipped and listed; it stops at 20,000 files, 256 MiB or 30 seconds and says so.
- `glob`: `*` and `?` match within one path segment, `**` any number of segments, `[...]` a character class, `{a,b}` alternatives.
- Windows without isolation: a path to a network share or a device is refused before it is opened, unless the workspace is on that share.
- The message a compaction leaves in the history (the summary, or the pointer to the archive) has `name` `ish_compaction`. A host that stores and returns a session's messages must keep `name`: ish finds the summary by it, not by its text.
- A stored session whose tool call lost its result (the process ended while the run was being saved) goes on: the call gets the "cancelled before it finished" result each time the session is loaded; the stored rows are not changed.
- A model call with no API key (none given, none of the provider's environment variables set, provider's own endpoint) fails with code `auth_required`, and `details.variables` names the variables: the same in `agent.run`, `model.generate`, a session turn (the `error` event, `agent.stream.result`), ACP (JSON-RPC -32000) and the HTTP session API.
- A session's `error` event has the code and `details` the same run fails with in `agent.run` (`budget_exceeded`, `guardrail_violation`, ...); `model_failure` is only a failed model call. `turn_end` of a failed turn has the same object in `error`.
- Resuming a checkpoint that stopped during a tool call, after it was reconciled unchanged: the call gets the same result and the run goes on. A checkpoint, or a before-model hook, with a history that does not pair up fails with `invalid_argument` / `invalid_history` before any request.

### Docs to write: permissions, search and tool arguments, second round (2026-12-22)
- Permissions, a deny rule on a path: it stops every tool call that can reach the path. `grep`, `glob`, `ls` and `delete` act on a whole folder (the one they name, the literal start of a `glob` pattern, or the workspace), so they are denied when a deny rule covers that folder or anything that may lie under it. The call is refused, not run without the denied part, because the rules are asked before the tool runs. An allow rule decides such a call only when it covers the whole folder. A deny pattern that starts with a wildcard (`**/.env`) therefore denies every folder search; a search of one named file still works.
- Permissions, `root_dir`: give `Permissions` the workspace folder. Paths are then compared relative to it whether the call writes them relative, absolute, with `..` or through a link. Without it an absolute path is denied when a relative deny rule matches from any of its folders on.
- Permissions, commands: the command of `bash` is matched as text, so `rm *` matches commands that start with `rm `. A path in a command is not looked at: use the sandbox to keep commands away from files.
- `glob`: a pattern has at most 1,024 characters, braces nested at most 8 deep and at most 256 brace combinations; a larger one is refused with an error. `path` (default: the workspace) is the folder it searches. `grep` takes `case_sensitive` (default true).
- `grep`, the 256 MiB limit: in a folder search a file larger than what is left of the limit is left out and counted in the last line; a file you name is searched up to the limit and the answer names the line where it stopped.
- Tool arguments: the CLI, a Rust host and the SDKs answer the same call the same way. The same argument under two spellings is accepted only when both have the same value. The wide list of spellings (`text`, `query`, `filename`, ...) is only for ish's own tools.
- A reply with many parallel calls runs at most 32 of them at the same time.
- Windows: on a volume that cannot rename over an open file (some network shares, FAT, older Windows), `write` and `edit` write an existing file in place, so a crash in the middle of the write can leave it cut short. On NTFS of a current Windows, and on Linux and macOS, the file is replaced in one step.
- Stored tool output: the folder of a sandbox whose process died is removed by a later ish process of the same user, once no process uses it any more (a background job that still writes there keeps it). Folders without a lock file, from an earlier version, are removed when they are older than 24 hours. The folder of a stored session is never removed this way; deleting the session removes it.

### Docs to write: prompt images (decided 2026-12-22)
- A prompt can carry images (ACP image blocks; `run_with_parts...` in the Rust core). Images are scaled to the model's limits once.
- Guardrails (`blocked_keywords`, `denied_commands`) check the text of a prompt, tool arguments, tool results and replies. They do not inspect images.
- An image in the prompt that cannot be decoded fails the request with `invalid_argument` (`details.kind` `invalid_image`, the part's index and the reason) before any model call; nothing is stored and the session can take the next prompt.
- Error table: add `invalid_argument` / `invalid_image`. Conformance: one case (bad base64 image part -> error, zero model requests).

## Docs to write: HTTP servers (from the HTTP nits fix, 2026-12-22)
- `max_connections` accepts 2 to 10,000; `request_timeout_seconds` and `keepalive_seconds` at most 86,400; larger is `invalid_argument`.
- A whole response must be read within the write timeout (`request_timeout_seconds` on `HttpServer`, 30 s on `serve_http`); an event stream has that limit per frame (integrations/server.md ~499 says "each write": fix).
- A request head may be up to 64 KiB (431 above) and a chunk-size line up to 1 KiB. Methods must be uppercase; a target with a control character or a fragment is 400.
- The host of an absolute request target replaces the `Host` header. A client that stops sending inside a head or body is answered 400.
- An HTTP/1.0 client gets a stream without chunking, ended by the connection closing. The token is checked before anything else in a request.
- Release builds use panic = abort: a panic on a connection thread ends the process (thread-start failures return errors instead).

## Docs to write: stores (from the storage fixes, 2026-12-22)
- The async job database takes a path, `~` or a `file:` URI; its files are owner-only. Migration: a job database opened by URI used to be created under a folder named `file:`; move it.
- A `file:` URI with `mode=rw`, `mode=ro` or `immutable=1` never creates the file; a missing file is an error. Migration: use `mode=rwc` or no mode to create.
- A store whose files ish cannot make private still opens and reports the warning `store_not_private` (run results, session turns, open answers, `warnings` accessors).
- All instances on one store must run the same version: 0.2.0 fails on session messages written by 0.2.1 (upgrade together).
- (HTTP follow-ups) A response to a HEAD request has no body; its Content-Length is that of the full response. `HEAD /stream` answers 404.
  The request timeout covers a request's head and body together, from its first byte. An NDJSON stream keeps an HTTP/1.1 connection open unless the
  client asks to close it. On every system, a response that a client reads too slowly ends at the write timeout.

## docs-acp
# ACP: docs sentences to add at the merge (docs site and docs/design/0.2.1-before-after.md where behaviour changed)
- If the client refuses `terminal/create`, the command runs locally.
- An unknown session is error -32002; a refused prompt image is `invalid_argument`.
- `session/list` returns the agent's own sessions, 100 per page.
- A message over 128 MiB is refused; a client that reads nothing for 5 minutes while output is backed up is disconnected.

Merge work of mine: add the MCP result removal next to `factory.session_deleted` (session/mod.rs:953 on the ACP merge), the one path used by delete and prune.
Tests to check on GitHub Linux after the merge: `cancelling_a_run_stops_its_sandbox_bash_call_and_the_command`; the engine timing test that failed once under load there.

## docs-models
Docs and migration sentences for the model provider (check which rows are already in docs/design/0.2.1-before-after.md):
- `reasoning_display` defaults to `summarized` and applies only when `reasoning_effort` is set.
- A refused optional field is dropped and the request sent again, including `thinking.display`.
- `thinking_dropped` and `temperature_dropped` are told once a run.
- A failed decision reports what was billed; both hosts return `code` and `details`.
- Decisions are not retried after 501, 505 or a headers timeout.
- More forms of a credential are redacted from error texts.
- A cascade repeats a member whose stream broke after text, and hands on one reply.
Still to check here: Gemini model names against Google's pages; `gemini-3-pro` with effort medium (sent as high now; Google's cookbook lists medium as accepted); tests of ish-models that wait in real time.

## docs-server
# ish-server: text for docs/design/0.2.1-before-after.md (add at the merge, then regenerate the migration guide)

**Keys issued in the `default` tenant stop working.** 0.2.0 let `POST /api/auth/keys` issue a key in `default`, the administrator's own tenant. Auditors can now read audit entries and traces, so such a key would gain the administrator's data. 0.2.1 does not load these keys: the server warns at start-up with their number, and `GET /api/auth/keys` lists them with `"active": false`. To replace one, delete it and call `POST /api/auth/keys` with a named `tenant`; `default` is refused (400). The server also now answers 413 for an ingest request with more than 2,000 spans, 429 when a tenant has too many reads, decide calls or ingest requests in progress or exceeds a request rate, and 503 when a server-wide limit or the database queue is full or a tenant's read takes too long.

Left for the merge: MCP address pinning and the shared address table (with the session lifecycle branch).

## docs-sessions
# Session lifecycle: sentences NOT yet in docs/design/0.2.1-before-after.md (add at the merge). D = docs, M = migration.
1. D: A session is open in one host at a time; a second open is `invalid_request`. M: Close it in the first agent or process before loading it elsewhere.
2. D: If the store refuses an event, the turn stops and the session closes (`store_failed`). M: Load the session again once the store accepts writes.
3. D: A turn that hits an internal error ends with `turn_end`, stop reason `error`.
4. D: On load, the agent definition's option values win, except options set with `set_config`. M: Sessions stored earlier take the definition's values; set them again if needed.
5. D: A server session names at most 16 MCP servers. M: Split larger sets.
6. D: Client-chosen servers and `cwd` are rechecked against the server's opt-ins at every load. M: Turn the opt-in on, or load with `"mcp_servers": []` (this does not clear `cwd`).
7. D: Client MCP connections limited to public addresses use no proxy. M: Allow private servers if a proxy is required.
8. D: `ish-server` reads `ISH_MAX_SESSIONS` (64) and `ISH_SESSION_IDLE_SECONDS` (1800; 0 means never). M: Raise or disable them for long-idle sessions.
9. Known limit: the owner check uses process id plus start time, so it does not work across machines that share one store.
Conformance: session.load of a session live under another definition -> invalid_request; POST /api/sessions with 17 mcp_servers -> 400, details.max_mcp_servers 16; an http server without url -> 400 "lacks its url".

## docs-storage
# Storage docs and migration sentences (storage agent, 2026-12-22). D = docs, M = migration.
1. Path. D: A database path must name a regular file; a folder, a special file or a link to a missing file is refused. ish never changes the mode of a file reached through a symbolic link. M: Create the target of a dangling link first, and restrict a linked database yourself (`chmod 600`).
2. `file:` URIs. D: A `file:` URI is treated like a plain path: missing folders are created and, on Unix, the file is owner-only. With `mode=rw`, `mode=ro` or `immutable=1` a missing file is an error. M: Databases opened by URI for writing become mode 0600. Use `mode=rwc`, or no `mode`, to create a store.
3. Server `--db`. D: takes a path or a `file:` URI; relative files are in the workspace, URI query parameters are ignored and in-memory stores are refused. M: `--db :memory:` used to create a file of that name; pass a file path.
4. Mailbox `~`. D: A mailbox path starting with `~` needs a home folder. M: Without one, opening now fails instead of creating a folder named `~`.
5. Job database. D: takes a path, `~` or a `file:` URI; on Unix its files are owner-only. M: A job database opened by URI or with `~` used to be created under a folder named `file:` or `~`; move it to the path the URI names, or to the home folder.
6. Session messages. D: Stored session messages keep text, images and reasoning. All instances on one store must run the same version. M: Opening a 0.2.0 store converts it; 0.2.0 cannot use it afterwards, so upgrade every instance together. In Rust, `save_session_message`, `RunnerSessionMessage.content` and `SessionMessageRow` use `MessagePart` values.
7. Warnings. D: A store whose files ish cannot make private still opens and reports `store_not_private`.
8. Workflow retries. D: Workflow step inputs are compared as JSON values; key order does not matter.
9. Mailbox byte count. D: All handles of one mailbox file in a process share one byte count, on every platform.
10. Session server write timeout. D: The write timeout bounds a whole response on every platform. M: On Windows, a client that reads a large response too slowly is now disconnected at the timeout.
