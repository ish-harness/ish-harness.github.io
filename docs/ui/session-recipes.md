---
title: Session controls by task
description: Find the SDK, HTTP and ACP forms of session controls and their events.
---

# Session controls by task

Use one agent and its session store for the lifetime of a session. The calls below use Python spelling.
The other SDKs expose the same operations with their language's spelling. HTTP paths are relative to the
server address. ACP names beginning with `_ish/` are extensions advertised in `initialize` under
`_meta.ish`. Standard ACP requests and updates depend on the client's advertised capabilities.

## Start and configure

| Task | SDK | HTTP or command | ACP |
| --- | --- | --- | --- |
| Start a session | `agent.start_session(cwd=path, interactive=True)` | `POST /api/sessions` | `session/new` |
| Reattach | `agent.load_session(id)` | `POST /api/sessions/{id}/load` | `session/resume` without replay, or `session/load` with replay |
| List or search | `agent.sessions()`, `agent.search_sessions(query, cwd=path, since_ms=start, until_ms=end)` | `GET /api/sessions`, `POST /api/sessions/search` | `session/list`, `_ish/session/search` |
| Inspect settings | `session.config()`, `session.info()` | `GET /api/sessions/{id}/config`, `GET /api/sessions/{id}` | `configOptions` in session creation or reattachment, `_ish/session/info` |
| Change model, effort or available features | `session.set_config(key, value)` | `PATCH /api/sessions/{id}/config` | `session/set_config_option` |
| Change permission mode | `session.set_mode(mode)` | `PUT /api/sessions/{id}/mode` | `session/set_mode` |
| Inspect folder trust | `session.trust()`, `session.set_trust(path, decision, content_hash)` | `GET` or `PUT /api/sessions/{id}/trust` | `_ish/session/trust/get`, `_ish/session/trust/set` |
| Add or remove a workspace folder | `session.register_folder(path)`, `session.unregister_folder(path)` | `POST /api/sessions/{id}/folders`, `POST /api/sessions/{id}/folders/remove` | `_ish/session/folders/add`, `_ish/session/folders/remove` |
| Inspect or remove permission rules | `session.rules()`, `session.delete_rule(rule_id)` | `GET /api/sessions/{id}/rules`, `DELETE /api/sessions/{id}/rules/{rule_id}` | `_ish/session/rules/list`, `_ish/session/rules/remove` |

The `model` option chooses a model of the agent's own provider; see [the session's model](./events-and-sessions#the-sessions-model).
A session of an agent whose model is a provider cascade has no `model` option: setting it is `invalid_argument`.

Config changes apply to the next turn. Mode changes can also affect the running turn. A project settings file
can request servers, hooks and permission rules. Inspect the trust response and pass its content hash when
recording a decision. A changed file needs a new decision. Enable `settings_files` at session start to read
settings. The user's settings have lower priority than project settings, and explicit client values win.
See [permissions and settings](../permissions-and-settings).

Sign in with `ish code login`, inspect the key source with `ish code status`, and remove the stored key with
`ish code logout`. These are CLI operations. `ish code serve-acp` also handles `auth/status` and `logout`;
a client advertising terminal authentication can run the login command. The SDK and HTTP server do not
provide a sign-in operation.

## During a turn

| Task | SDK | HTTP | ACP |
| --- | --- | --- | --- |
| Prompt and follow output | `session.prompt(text)`, `session.prompt_parts(parts)`, `session.events()` | `POST /api/sessions/{id}/prompt`, `GET /api/sessions/{id}/events` | `session/prompt`, `session/update`, `_ish/session_event` |
| Cancel | `session.cancel()` | `POST /api/sessions/{id}/cancel` | `session/cancel` |
| Queue or steer | `session.enqueue(parts, delivery="queue")` or `delivery="steer"` | `POST /api/sessions/{id}/queue` | `_ish/session/queue/add` |
| Manage waiting messages | `session.queue()`, `session.update_queued(message_id, parts=parts)`, `session.delete_queued(message_id)`, `session.resume_queue()` | `GET /api/sessions/{id}/queue`, `PATCH` or `DELETE /api/sessions/{id}/queue/{message_id}`, `POST /api/sessions/{id}/queue/resume` | `_ish/session/queue/list`, `_ish/session/queue/update`, `_ish/session/queue/remove`, `_ish/session/queue/resume` |
| Answer permission | `session.answer_permission(request_id, option_id)` | `POST /api/sessions/{id}/permissions/{request_id}` | Reply to `session/request_permission` |
| Answer a question | `session.answer_question(request_id, selected=choices, text=text)` | `POST /api/sessions/{id}/questions/{request_id}` | Reply to `elicitation/create` |
| Decide on a plan | `session.answer_plan(request_id, decision, mode=mode)` | `POST /api/sessions/{id}/plans/{request_id}` | Reply to `session/request_permission` or use `_ish/session/plan/answer` |
| Follow background jobs | `session.jobs()`, `session.job_output(job_id, position=position)`, `session.end_job(job_id)` | `GET /api/sessions/{id}/jobs`, `GET /api/sessions/{id}/jobs/{job_id}/output`, `DELETE /api/sessions/{id}/jobs/{job_id}` | `_ish/session/jobs/list`, `_ish/session/jobs/output`, `_ish/session/jobs/end` |

Queue delivery starts a later turn; steering reaches the running turn at its next safe step. A cancelled,
failed or reloaded turn holds waiting messages until resumed. Start an interactive session to offer
questions and plans. Plan mode offers read-only tools until the user approves a mode change. Permission
requests for edits include a diff. Always decisions can store a session or project rule; each part of a
compound command must match the rule.

Read `tool_update` for live command output and `usage` or `session.info().usage` for context and
available cost information. ACP maps these to `tool_call_update` and `usage_update`. Unknown usage
values can be null. Inspect `hook_run` for hook activity and `sandbox_state` for the effective
confinement. A `before_tool` hook can block a call. Hooks come from trusted settings and receive JSON
on stdin. See [events](./events-and-sessions) for payloads and capability-dependent updates.

## Recover and inspect

| Task | SDK | HTTP | ACP |
| --- | --- | --- | --- |
| Read older events | `session.history(limit=50, before=sequence)` | `GET /api/sessions/{id}/history` | `_ish/session/history` |
| Rename | `session.set_title(title)` | `PUT /api/sessions/{id}/title` | `session/set_title` |
| Fork | `session.fork(checkpoint_id=checkpoint_id)` | `POST /api/sessions/{id}/fork` | `_ish/session/fork` |
| Compact | `session.compact(instructions=text)` | `POST /api/sessions/{id}/compact` | `_ish/session/compact` |
| Inspect checkpoints | `session.checkpoints()`, `session.preview_checkpoint(checkpoint_id, restore)` | `GET /api/sessions/{id}/checkpoints`, `POST /api/sessions/{id}/checkpoints/{checkpoint_id}/preview` | `_ish/session/checkpoints/list`, `_ish/session/checkpoints/preview` |
| Restore or clear file copies | `session.restore_checkpoint(checkpoint_id, restore)`, `session.clear_checkpoint_files()` | `POST /api/sessions/{id}/checkpoints/{checkpoint_id}/restore`, `POST /api/sessions/{id}/checkpoints/clear_files` | `_ish/session/checkpoints/restore`, `_ish/session/checkpoints/clear_files` |
| Inspect combined changes | `session.changes()` | `GET /api/sessions/{id}/changes` | `_ish/session/changes` |

After reconnecting, use the last event sequence to resume the stream. Read history backwards using
`first_sequence` while `has_more` is true. A fork does not restore files. Preview a restore and inspect
its conflict and unavailable-file reports before proceeding. Changed-file results can include changes
whose attribution is uncertain.

The terminal's `/status`, `/context`, `/plan`, `/skills`, `/compact` and `/undo` use session
operations. With commands enabled, a prompt such as `/compact` runs as a command; ACP advertises available
commands, including workspace skills. Terminal-only commands are not part of that list. See
[the complete route reference](./http-routes-and-errors) and [session recovery](../sessions-and-checkpoints).

## Settings, hooks and execution

The session's `model`, `effort`, `planner`, `subagents`, `skills` and `sandbox` options
are available when applicable. Read `session.config()` again after a change because available
values can change with the model. A project settings file lives at `.ish/settings.json` in
each workspace folder. Settings can define permission rules, MCP servers and hooks. An
untrusted project cannot start its servers or hooks. Explicit client options take precedence
over project settings, which take precedence over user settings.

A settings hook names an event and a command. For example, a trusted project can request a
pre-command check with the following settings entry.

```json
{
  "hooks": [
    {"event": "before_tool", "command": ["./check.sh"], "tools": ["bash"]}
  ]
}
```

Hooks receive a JSON description on standard input. Hook activity is reported as `hook_run`
in the session stream, including over `GET /api/sessions/{id}/events` and the ACP
`_ish/session_event` extension. A before-tool hook can block a call. Configure settings
loading with `settings_files` at session start; use `session.set_trust` to record a
project decision.

For a local container, pass `Sandbox(container={"image": image})` to
the agent as its sandbox. Set `network` in the container options to enable networking.
For an application-supplied implementation, use the sandbox's `backend` option.
These are SDK construction options. The CLI exposes local containers with
`ish code --sandbox container --sandbox-image IMAGE`; use `container_network` to
enable their network. There is no cloud service. See [sandboxes](../integrations/sandboxes)
for mounts, limits and enforcement caveats. The sandboxes have not been tested against
deliberate breakout attempts.

The release workflow packages `ish` for Linux, macOS and Windows. Archives include a
separate SHA-256 checksum. Signing and notarization depend on release credentials; consult
the release notes for the status of a particular archive. See [installing ish code](../ish-code).
