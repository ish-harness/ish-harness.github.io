---
title: Permissions, settings and folder trust
description: Configure session modes, permission decisions, project settings and workspace trust.
---

# Permissions, settings and folder trust

A session can run in `auto`, `ask`, `readonly` or `plan` mode. In `ask`, a tool that changes
files or processes needs a permission answer. In `readonly` and `plan`, only tools declared
read-only are offered. Plan mode lets an interactive agent present a plan before changing anything.
Tools that require approval ask even in auto mode. Start a session with `interactive` enabled if
someone can answer requests. Otherwise calls that need an answer are refused.

The host can answer a pending request with `answer_permission`, inspect rules with `rules`, and
remove a rule with `delete_rule`. An “always” answer stores the stated rule for the session or project.
A compound command is covered only when each of its commands matches. Edit requests include a diff.
For MCP tools, decisions are scoped to the server and its own tool name.

On Windows no command line is read into rules, so a command `allow` rule never applies there. In `ask` mode each command
is asked about, and no answer allows it again. `reject` and `ask` rules still hold: a command they name is refused or
asked about, and any other is asked about too.

Enable `settings_files` to read user settings and the workspace's `.ish/settings.json`. Settings
can select models, modes, features, MCP servers, permission rules and hooks. Project settings can
make a session stricter before the folder is trusted. Use `trust` to inspect the requested settings
and `set_trust` to accept or decline them. A changed file requires a new decision. Trusted hooks and
MCP servers start from the next turn. A `before_tool` hook can block a call.

A file's `model` and `models` name models of the agent's own provider; they cannot move a session to another one. A
model of another provider, or one that is otherwise not used, is reported as a `warning` with the code
`settings_file_invalid`. See [the session's model](./ui/events-and-sessions#the-sessions-model).

Settings files are read strictly: an unknown or repeated key, or text that looks like a secret, is refused. A refused
user file stops a session from starting; a refused project file has no effect and the session starts asking or
read-only. The user file is also refused when anyone but you and the system's administrator can change it (on Unix,
`chmod go-w settings.json`). Until a folder is trusted, its file can only make a session stricter.

The session's `sandbox` setting can be a single mode or a mode-specific map. Local `workspace`
limits writes to workspace folders and disables network for commands where the OS backend is available.
`workspace_network` permits network access; `off` disables confinement. Inspect `info().sandbox`,
`sandbox_state` and `tool_start.confinement` for what is actually enforced. Windows and Linux before
5.19 may run without OS confinement. For an agent whose sandbox is a container or your application's own, the mode is
`container`, `container_network` or `app`. Application tools, hooks and MCP servers run outside that
confinement. It has not been tested against deliberate breakout attempts.

Use `register_folder` and `unregister_folder` to change additional workspace folders for a later
turn. Container workspace mounts cannot be changed after startup. See [events and sessions](./ui/events-and-sessions)
and [sandboxes](./integrations/sandboxes) for the adapter forms and limitations.
