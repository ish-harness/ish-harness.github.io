---
id: migration
title: Migration guide
description: "What changed in ish-harness 0.2.3 and 0.2.1 (behaviour defaults, removed options, ish code, ish-server sessions) and what every 0.1.8 symbol became in 0.2.0."
slug: /migration
sidebar_position: 4
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Migration guide

This page lists what changes when you upgrade. The 0.2.3 section comes first, then 0.2.1, then the 0.2.0 section, which replaced the
request API of 0.1.x. Neither release keeps aliases, shims or deprecated names: a search for the old name in your code
finds every place to change.

## 0.2.1 → 0.2.3 \{#023-changes}

No public API was renamed or removed.

- **C ABI 7.0.** `ish_ffi_wire_depth` answers NULL for a text within the wire depth limit, where it answered a success
  envelope. A library and an SDK of different ABI majors refuse each other, so upgrade them together. This matters if you
  build `libish_core` yourself or set `ISH_NATIVE_LIBRARY`, or if you call the C ABI directly.
- **PostgreSQL.** A `postgres://` `path`, which earlier releases refused, now
  [saves to PostgreSQL](./memory/conversation-history#save-to-postgresql). You can drop a save loop or a PostgreSQL
  storage connector; records a connector wrote stay in your own tables and are not moved over.
- **Debug text.** The debug text of every SDK shows the `path` of `Persistence` as `<redacted>`.

## 0.2.0 → 0.2.1 \{#021-changes}

For the complete list of changed facades, operations and declarations, see the [0.2.1 public API reference](./migration-0.2.1-reference).

0.2.1 changes what an agent does by default, removes the request options that those defaults replace, types the usage
record, and moves the coding CLI into the `ish` binary. All six SDKs change together and keep the same generated surface
and the same defaults.

### Upgrading from 0.2.0 \{#021-upgrading}

**Unset and empty values.** A zero value on a plain member (an empty text, `0`, `false`) is not sent and means "not set", so Rust applies its default (for example the configured default model: `model: ""`). This holds in every SDK for an empty text. A value read from the environment that must be present is checked before the configuration is built: an empty one is left out, not refused. Where the empty value is valid with another meaning, or leaving it out would permit more than the caller asked (an empty allow list, an empty token, an empty folder of a sandbox), the member is not plain: a pointer in Go (`new("")`), an `Option` in Rust, and sent as given in every SDK. An empty value of such a member that Rust used to never see is now read or refused by Rust.

**A value of the wrong type.** A caller's value of another type than the operation declares is refused with `invalid_type`, at any depth: `allowed_domains[1] must be a string`. Before, 0.2.0 left some of them out of a list or read the default in their place, among them entries of a guardrail's `denied_commands` and `blocked_keywords`, which then blocked less, and a `bm25` or sanitize setting. Where an operation already refused such a value with `invalid_argument`, the code is now `invalid_type`. A whole number written as a float (`5.0`) is read as the integer where an integer is declared.

**The codes that change.** For a value of the wrong type these now answer `invalid_type`: a member of `model_config`, a `*_handle` of a run, `data_plane_policy` and its members, tool descriptor members (`tool.execution_metadata.normalize` too), `permissions.check_tool_call`'s `input_payload`, the handles of `agent.request.compose`, and an evaluation case's `expected` and its members (before: `invalid_argument` or `unclassified_error`). A model configuration value of the right type that is not accepted, such as `timeout: -1`, is `invalid_argument` (before: `unclassified_error`). No refusal repeats the value.

**More values that are refused.** With `invalid_type`: a `model_config` or a `workflows` entry that is no object, the tool members `operation`, `base_payload`, `arguments_field`, `result_text_field`, `result_parts_field`, `max_result_chars`, `entity_type`, `inputSchema` and `output_schema`, a `host_persistence` or its `hooks`, the models and children of sub-agent definitions, `context_host_entries`, and the options of `agent.options.validate`, which now refuses what a run refuses by its form (except the members of `model_config`: the options do not say whether a model handler of yours serves them, so only the run checks them). A keyword of a `structured_output_schema` that cannot be read (`required: "name"`, `maxLength: "3"`) is a structured-output configuration error.

**An evaluated answer is a record.** The `agent_result` of an evaluation (`evaluate_case`, `record_case`) is the run's result: an object with `content` and, as far as you have them, `history`, `total_tokens`, `total_cost_usd`, `duration_ms`, `cancelled` and `execution_error`. A value of another kind, a bare text included, is `invalid_type`. 0.2.0 read a text as an empty answer, so the case failed whatever the text said: write `{"content": text}`.

**Schemas from a generator.** A `structured_output_schema` may carry `x-` keywords, `$comment`, `discriminator`, `contentEncoding` and `contentMediaType`: they only annotate, and no reply is checked against them (before: refused). A whole number may be written `5.0`, and `exclusiveMinimum` and `exclusiveMaximum` may be booleans. Any other keyword that a reply would not be checked against (`not`, `if`, `prefixItems`) is still refused.

**A caller's mistake has a code.** A wrong value or a missing argument is `invalid_argument`, and a wrong type is `invalid_type` (before: `unclassified_error` for many of them). Among them: an id that names no open handle, a `timeout` or `timeout_seconds` that is not above zero, an unknown `host_persistence` hook, a duplicate tool or sub-agent name, a `context_window_tokens` below 4, a custom mask pattern that is no regular expression, a `run_id` of the wrong form, an id of a job, checkpoint, approval snapshot or side-effect intent that the store does not have, and an evaluation case or artifact that is not valid. A member `delegation` does not have is refused, and a wrong member is `invalid_delegation` naming it. `agent.options.validate` refuses a `delegation`, a `structured_output_schema` and a `host_persistence` as the run does (before: it answered valid).

**What the run's own model is refused for is `invalid_argument`.** In `model_config` (a cascade member too), an unknown `provider`, a `connect_timeout`, `headers_timeout`, `idle_timeout`, `retry_backoff_base` or `retry_backoff_max` that is not above zero, and an `sse_max_line_bytes` of 0 were `unclassified_error` in 0.2.0. A `context_window_tokens` below 4 and a `reasoning_effort` that an `anthropic` or `gemini` model does not take were not refused by 0.2.0. All are now `invalid_argument` in `agent.run`, its stream, `agent.configuration`, `model.generate` and the turn of a session. A session turn answers `invalid_argument` also for `max_output_tokens` of 0, a `timeout` not above zero, a negative `retry_attempts` and a `reasoning_display` other than `summarized` or `omitted`. `agent.options.validate` does not read the members of `model_config`, and `agent.host_runner.prepare` leaves a provider Rust does not run to the host.

**What cannot be decoded.** A decode error is `invalid_argument` only for what the call was given; stored data that does not decode, such as a saved approval snapshot, is `unclassified_error` (before: `invalid_argument`).

**A refused path is `permission_denied`.** `sandbox.resolve` and the context storage operations answer a path that leaves their folder as the other file operations do (before: `unclassified_error`).

**The code `guardrail_configuration` is gone**, with `GuardrailConfigurationError` in every SDK: nothing answers it. A `speculative_draft_model` that is not accepted is `invalid_argument` (before: `guardrail_configuration`). A run refuses a value of the wrong type in `guardrails` (`{"input": 5}`) as `invalid_type`, as at every other member: `guardrails.input must be an array` (before: `guardrail_configuration`). `session.start` refuses them the same way. A key of a structured output that `patternProperties` matches is checked against that pattern and not against `additionalProperties` as well.

**A quoted secret ends at its own quote.** The value after `password=`, `token:` and the like is masked up to the first quote of the kind that opened it that is not escaped (before: up to any quote, so a value that held one was shown from there on). The guardrails' secret masking does the same for a password (before: up to the first space or quote), finds a password or an API key in a JSON member, and keeps the closing quote it used to remove: `password="[REDACTED_PASSWORD]"`. Text between an opening such as `token="` and the next quote of its kind counts as the value, so a piece of source code can be masked there, and a command that never closes the quote can stop appearing live after 64 KiB (its final result is complete).

**A misspelled member of `model_config`.** A plain `model_config` with a key that `ModelConfig` does not have (`{"modle": 1}`) is refused with `invalid_argument`, `unknown option 'modle'; options are [...]`, where the configuration is read: a run or stream, a sub-agent, a draft model, a cascade member, a session, `Model.generate` and an agent's configuration. Before, it was ignored. `model` is still read as `name`, and the options of a host model provider are its own. A member you want carried that this version does not list goes under `extra`.

**`extra` of `model_config` reaches the provider.** The members of `extra` are written into the body of every request of a built-in provider (OpenAI chat and Responses, Anthropic, Gemini), as given: runs and streams, sub-agents, draft models, cascade members, sessions and `Model.generate`. Before, the built-in providers ignored them, so a value that was taken can now be refused or sent; a host model provider got them among its options, as it still does. An endpoint that accepts only known fields answers 400 to one it does not know.

Refused with `invalid_argument`:

- a key that names a member of `ModelConfig`, or `model`, `host` or `extra`, or that `extra_body` sets too;
- a field the provider writes, on every request or only on some. OpenAI chat: `messages`, `stream`, `max_tokens`, `max_completion_tokens`, `reasoning_effort`, `tools`, `parallel_tool_calls`, `response_format`. Responses: `input`, `stream`, `store`, `include`, `reasoning`, `max_output_tokens`, `text`, `tools`, `parallel_tool_calls`. Anthropic: `messages`, `system`, `max_tokens`, `stream`, `tools`, `thinking`, `output_config`. Gemini: `contents`, `systemInstruction`, `system_instruction`, `tools`, `generation_config`. OpenAI chat, Responses and Anthropic also write `model` and `temperature`; Gemini writes its temperature inside `generationConfig` (next point), and `model` and `temperature` are refused for it as members of `ModelConfig` (first point);
- `stream_options.include_usage` and `chat_template_kwargs.preserve_thinking` (OpenAI chat), and Gemini's `generationConfig.temperature`, `maxOutputTokens`, `thinkingConfig`, `responseMimeType` and `responseSchema` (the snake case names too);
- a `stream_options`, `chat_template_kwargs` or `generationConfig` that is no object. Their other options are written one by one (`generationConfig.topK`);
- `extra` beside a cascade's `providers`: set it on each member.

The refusal comes where the configuration is read (a run, a session started or loaded, a sub-agent or draft model, `agent.configuration`, a cascade being built), before any request. `agent.options.validate` leaves the run's own `model_config` to the run, as it does its other members. What `extra_body` may name is as in 0.2.0.

**The values of `extra` and `extra_body` are masked.** In the errors of a provider request and in what a session stores and shows, their texts are replaced by `[redacted]` by the rule for header values: under a name that says it holds a credential (`routing_secret`, `password`, `token`), and any of 16 characters or more. So a long plain value is masked in the conversation too. The ABI trace (`ISH_ABI_TRACE_FILE`) keeps their names and none of their values, and so it does for every secret member of a request and, in the response trace (`ISH_ABI_RESPONSE_TRACE_FILE`), of an answer (`api_key`, `extra_headers`, `known_secrets`, tokens, `env`, `headers` and the others the schemas mark; a URL keeps its origin). The debug text of a model configuration shows the names under `extra` and none of the values in all six SDKs. Before, `extra_body` was in errors, sessions and the trace as written, the traces wrote every credential of a request and of an answer, and debug text showed `extra`.

**A name read from JSON that the type lacks.** Go (`json.Unmarshal`), Rust (`serde_json`), C# and Java read such a name of an open request type (`ModelConfig`, `ModelProvider`, `PlanStepUpdate` and the others that have `extra`) no longer into `extra`: it is written back where it was, so Rust judges it as it does Python's and TypeScript's (`unknown option 'modle'` for a model configuration). Only the member `extra` fills `extra`. An answer's names that the SDK lacks, on the five types that go both ways (`ModelConfig`, `ModelProvider`, `CaseCapture`, `CostRateProvenance`, `PromptPart`), are no longer readable in `extra` either: they are kept and written back where they were.

**A wrong cascade or model is refused, not replaced by the default model.** `model_config={"providers": ["anthropic:claude-sonnet"]}`, or an entry that is a number or null, was taken and ran `gpt-4o-mini` of `openai_chat`, so a prompt could go to a provider nobody named. It is now `invalid_type` (`model_config.providers[0] must be an object`), as are `providers` that is no list and a model configuration that is no object. An empty `providers` and a cascade inside a cascade are `invalid_argument`. This holds for a run, a stream, a session, `Model.generate`, an agent's configuration, and the models of sub-agents and drafts, where a cascade of plain model strings ran those models and is now `invalid_type` too: every entry is an object. A draft model that is neither a name nor a configuration is `invalid_type`. A member beside `providers` was never read and is `invalid_argument`: set it on each member; `extra` too, a cascade takes it on its members only. In Rust, `ish_models::model_backend_from_config` refuses the same, and `ish_models::decisions::decide_from_args_async` refuses a `provider`, `model`, `base_url` or `api_key` that is not a string. The options of a host model provider remain its own.

**A run's `timeout` and a cascade.** A run's `timeout` now limits each member of a cascade that sets none (a limit per member, not for the cascade as a whole); before, it was ignored for a cascade. A member's own `timeout` stays. The `timeout` among a host model provider's options is that provider's: it limits no sub-agent or draft. A host object that names its model as `provider:name` now names that provider and model (the prefix stayed in the model name). One that names no model (`anthropic:`) is refused as `model: "anthropic:"` is; it was sent to OpenAI as a model name.

**A draft model the host serves.** `speculative_draft_model.host` is a boolean (else `invalid_type`); `false` is as if it were not given. Beside `true` only `model` and `images` are read, and anything else is refused; it was ignored or passed on. `agent.configuration` refuses a host draft with no draft handler in `agent_host`, as a run does.

**A sub-agent's model is checked wherever the definition is taken.** `agent.configuration`, `agent.options.validate` and `subagent.definition.normalize` refuse what a run would refuse of it.

**A session of a cascade has no `model` option.** A session of an agent whose model is a cascade has no `model` option; setting it is `invalid_argument`. It was accepted and changed nothing. A choice stored before is ignored, and the session says so (`config_changed` with no value).

**The model of a sub-agent or a draft is read as the run's model is.** `"anthropic:claude-x"` names that provider and model (a string kept the prefix in the model name), and a configuration without a `provider` is inferred from the name (it went to `openai_chat`). So it now also differs in this:
- Without `base_url` or `api_key` (an empty one too), the environment's are used: `OPENAI_BASE_URL`, `AZURE_AI_ENDPOINT`, `ANTHROPIC_BASE_URL`, `GEMINI_BASE_URL`, `AZURE_AI_KEY` and the provider's key variables.
- The defaults of their own are gone. No `temperature` is sent unless the sub-agent's or draft's configuration sets one, `0` included (before: `0.0`); `retry_attempts` is 5 (before: 3; at most 10, as before); prompt caching is on for Anthropic (before: off). Their `timeout`, their provider and their endpoint and key are in the lines around this one.
- A wrong type, an unknown provider, an unsupported `reasoning_effort`, `max_output_tokens: 0` and a wrong `cost_rate_provenance` are refused.
- **`max_tokens` is no longer a name of the reply limit there.** Write `max_output_tokens`, as everywhere. `max_tokens` is an unknown option (`invalid_argument`); 0.2.0 took it. The run's own `model_config` and its cascade members refuse it too; 0.2.0 ignored it there.
- One without a `timeout` takes the run's (the request's, else the run model's), in place of 120 seconds; with none there is no total limit.

**A session refuses at its start what a run refuses of its agent.** `session.start`, `session.load`, `session.serve_acp` and `session.serve_http` read and check the agent as `agent.run` does, before anything opens: a value of the wrong type at any depth (`guardrails`, `structured_output_schema`, `tool_errors`), a member of a nested object that nothing declares (a rule of `guardrails`, a sub-agent definition), a cost cap or price that cannot be used, a model of a child or a draft. Before, the session opened and its first turn failed, or the member was never looked at. A session stored earlier is not changed: its log holds no agent definition, so it loads with a corrected one. `session.list`, `session.search` and `session.delete` run nothing: they refuse only a definition of the wrong form (a wrong type, a nested member nothing declares), never a value a run would refuse.

**A session's agent that holds a member of one run** (`history`, `approved_actions`, `spent`, `user_prompt`, a checkpoint, stream or trace member) is refused with `invalid_argument`; before, `approved_actions` and `spent` applied again at every turn and the others were ignored. Give them to the call that runs: no SDK puts them in an agent.

**A member at the top of an agent that nothing declares** is refused with `invalid_argument`, `unknown option '<name>'`, by `agent.run` and its stream, `agent.configuration`, `agent.host_runner.prepare`, `agent.request.compose`, `agent.options.validate` and a session, as a nested one is. Before, a misspelled limit (`max_turn`) was ignored in a request sent as JSON. The raw request has no member for extra entries any more, so the `extra` member of the run options is gone. A member for the provider goes in `model_config.extra`, as before; nothing else read `extra`.

**The request of every operation is closed; a response is open.** A member that an operation's request does not declare is `invalid_argument`, `unknown option '<name>'`, for every operation; before, 56 of them kept it and ignored it (a misspelled `expected_tool_calls` of an evaluation case checked nothing, a misspelled limit of `server.validate_request` set none). Only the request itself is closed. These types that a request carries stay open, and a member they do not declare is still taken without a word: `ModelConfig` with its `extra`, `ToolDescriptor`, `ToolParameters`, `PlanStepUpdate`, `JsonlCase`, `CaseCapture`, `PromptPart`, `SkillBinding`, `StepResultRecord`, `RunAssignment`, `OperationTool` and `OperationToolDescriptor` (data a caller hands over, with `extra` as its declared place). In the SDKs those request types lose the member that held what they did not declare (`extra`, Go and C# `Extra`, Java `withExtra` and `getExtra`). `agent.request.layer` merges the request of any operation, so the operation that takes its result judges the names. The operations behind ish's own tools declare what those tools take, so a host that calls one itself (the descriptor's `base_payload` and its arguments) is not refused, and a misspelled argument is: `context.tool_action`, `context.blackboard.action` and the flat form of `async_fleet.tool_action` have the tools' arguments as new members of their typed requests, and `server.validate_bind` declares `webhook_max_redirects`. `sandbox.eval_expression` takes `code` alone, as before, so `sandbox.tools` no longer puts the sandbox's `handle` in the `base_payload` of `eval_code`: a descriptor kept from 0.2.0 still runs in an agent, which hands its payload on unchecked, but a host that sends that payload to the operation itself is told `unknown option 'handle'`, and an `eval_code` descriptor no longer names the sandbox an agent works in (give the agent the sandbox itself for that). In the flat form of `context.tool_action` and `context.blackboard.action` a member of another tool of the same operation is taken and ignored, as are the flat members of `async_fleet.tool_action` beside `arguments`. `data_policy.engine.unmask` declares what `security.masker.unmask_nested` does for the same work (`opaque_paths`, `skip_plain_policy_sanitization`, `secret_input_paths`, `tool_schema`). `server.route` answers another method on `/stream` with the action `method_not_allowed` and `allow`, and `server.response_plan` takes both (the outcome of the same name) for a 405 with its Allow header.

**A `host_persistence` with no hooks** asks for nothing; before, the raw request refused it.

**The same through the C ABI, if you call it yourself** (no SDK sends what follows). A member beside `operation` and `payload` of `ish_ffi_call_with_handlers`, `ish_ffi_call_with_completion_handlers` or a call spawned by `ish_ffi_spawn_completion` is `invalid_argument`, `unknown option '<name>'`; 0.2.0 ignored it. `ish_ffi_call_with_completion_handlers` checks `callback_timeout_ms` for every operation, also one that takes no handlers. `ish_ffi_workflow_sequence_run` (each entry of `steps` included) and `ish_ffi_host_stream_wait` refuse an undeclared member and a value of another type too.

**A new `ish-server` session refuses an agent member nothing declares** (`agent`, `agent.budget`, the entries of `mock_responses` and `mock_tools`) with `invalid_argument`, `unknown option '<name>'; options are [...]`; at the top level it was `invalid_request`. A stored session is not asked again: it loads and runs with what it was created with.

**`ish-server` refuses a body member a route does not declare** (400, `unknown option '<name>'; options are [...]`); 0.2.0 ignored it, so a misspelled `role` issued a developer key and a misspelled `status` recorded a side effect as `reconciled`. A body that is not JSON is 400 on every route, an empty one included: `POST /api/skills/{id}/rollback`, `/api/side-effects/{id}/reconcile` and `/api/approvals/{id}/resolve` read it as `{}` before. OTLP ingest stays open, as OTLP/JSON requires of a receiver. The routes under `/api/sessions` refuse such a member too, in the same words (400 `invalid_argument`), for `serve_http` as well: a member of a body or of a query, of a server in `mcp_servers` and of its `env` and `headers` (0.2.0 ignored these), and of a prompt part, also in an SDK's `prompt_parts` and a `_ish/...` request of ACP. What the server cannot serve stays `invalid_request`. ACP's own messages ignore a member they do not know, as that protocol is extended through `_meta`. `POST /api/policy/test-mask` refuses a `patterns` that is not empty (400): it masks with the server's own rules, and 0.2.0 ignored the member. A trace score keeps its `source` (a string) and the lists return it; 0.2.0 dropped it.

**`POST /api/chat`** refuses a `max_output_tokens` that is not a non-negative integer and `extra_headers` that are not an object of strings (400), and sends the headers of a request with your own `api_key` to the provider. A header the client sets itself or one that carries the provider credential, also in a request with your own `api_key`, is a `ModelConfigurationError` with status 400 (before: the header was dropped).

**A string a nested value cannot do without is refused when it is left out or `""`**, with `invalid_argument` and the words of a missing member of the
request (`trace.context.format requires context.trace_id`), the same in all six SDKs; before, the outcome depended on whether the SDK left the member
out or sent its zero value, and several were run with the empty string. The members: `A2aMessageInput.sender` and `recipient`; `BlackboardQuery.query`; `DocumentQuery.query`; `CaseCapture.id`; `ContainerOptions.image`; `ContextBinding.key`; `DecisionQuestion.name` and `instructions`;
`FileEdit.old_string`; `HostEntry.key`; `NameValue.name`; `SandboxFile.path`;
`SandboxMount.source` and `target`; `SideEffectIntent.intent_id`, `step_id`, `idempotency_key` and `tool_name`; `SignatureParameter.name`;
`SubagentSummary.name`; `SubagentDefinition.name`; `HostSubagentDescriptor.name`; `McpServerSpec.name`; `ToolDescriptor.name`; the `operation` of an
operation tool; `ChatMessage.role`; `ImagePart.media_type` and `data`; `LifecycleObserver.handle`; `ConditionalBranch.to`; `TraceParentFields.trace_id`
and `parent_id`; `CostRateProvenance.source` and `revision`; `EvalArtifactCase.id`; `WorkflowSequenceRunStep.handler_id` (C ABI). A value that may be
empty still may (`FileEdit.new_string`, `ContextBinding.value`, `NameValue.value`, `ActionResult.content`, `HostEntry.text`, every free text), and so may
what Rust hands you and takes back, such as the name of a tool call the model made. What 0.2.0 stored is read as before. Two things to check in a program
that worked: an `A2aMessage` you built yourself with an empty sender or recipient can no longer be appended, and a side effect intent with an empty
`intent_id`, `step_id`, `idempotency_key` or `tool_name` can no longer be claimed or saved again.

Messages that change with it, the code `invalid_argument` as before:
- `A2A message needs a string sender` -> `a2a.message.append requires message.sender`, and the same for `recipient` (`route` and `send` name their operation).
- `descriptors[0] requires a non-empty name` -> `tool.from_descriptors requires descriptors[0].name`.

**An access rule of a data policy** still takes `agent_pattern`, `source_tool_pattern` and `mode` left out or null, as 0.2.0 did: `*`, `*` and `allow`.
A pattern given as `""` is now `invalid_argument` (`rules[0].agent_pattern must not be empty`): it named no agent or tool, so a deny rule with it denied
nothing. The same holds for `target_tool_pattern`, and for the three patterns of a run's `data_plane_policy` (`data_plane_policy.rules[0].agent_pattern must not
be empty`). The rules of a
`data_plane_policy` have no defaults: `agent_pattern`, `source_tool_pattern` and `mode` must be given there, as in 0.2.0. 0.2.0 accepted `""` in all of these. No rule is stored: a data policy lives as long as its process, and `data_plane_policy` is a member of each run's
request, so loading a session or other stored state is not affected. A query of `context.blackboard.action` or of a `compare` may leave `label` out or give `""`;
either is named `query` (before: a `""` label stayed empty).

**Answers with fixed members now declare them**, so all six SDKs read them by name instead of from the members they keep by their wire names (`extra` and its
forms): `abi.schema` (`events`, `events_description`, `extra_members`, `json_depth`, `stream_events`), `cycle_detector.before_tool`, `eval.parse_jsonl` (the `id`
and the assertions of a case), `mcp.client.catalog`, `mcp.server.dispatch`, `mcp.transport.call`, `permissions.check_tool_call`, `persistence.plan_run_spans`,
`eval.run.finish` (`run_id`), `eval.validate_cases` (its cases are those of `eval.parse_jsonl`, assertions included; before, the type named members
of an artifact's case, which this operation refuses), the `annotations` of a tool descriptor, `otel.exporter.on_lifecycle` (`dropped`), `sandbox.process.format`, `schema.provider.normalize`, `scratchpad.normalize_entries`, `subagent.task.format_report` and
`subagent.task.virtualized_reference`. What Rust sends is unchanged. An optional member that Rust sends as null (`mime_type` of `mcp.server.dispatch`) reads as unset and is not written back when the answer is
serialized again. A JSON-RPC message (`mcp.server.complete_result`, `complete_tool`, `error`), a tool given back
by `skills.bind_tool` and the keys of `scratchpad.export` stay as they are sent.

**The wrapper of a call with handlers (C ABI)**, `{"operation", "payload"}` and `callback_timeout_ms`, is checked like a request: a member of another type is
`invalid_type`, so is a `payload` that is no object (`payload must be an object`), and `ish_ffi_call_with_handlers` and `ish_ffi_call_with_completion_handlers` without `payload` are `invalid_argument` (0.2.0 read it as `{}`; a spawned `ish_ffi_call` still takes `{}`).
`ish_ffi_host_stream_wait` refuses a negative `ticket` or `cell`, and a `command` beside any other member, with `invalid_argument`.

**`eval.case` refuses a member it does not declare even when its value is `null`**, as `eval.suite` does. It runs the case's `safety_assertions` also
when the run failed or was cancelled, and refuses a `case` with `safety_assertions` and no `agent_result` (the case was not read).

**A negative cost cap or price** is `cost_configuration` from `agent.run` (before: `unclassified_error`), as from a session.

**An empty or blank entry of a guardrail's `denied_commands` or `blocked_keywords`** is refused with `invalid_argument` where the request is read (`guardrails.input[0].denied_commands[0] must not be empty`), by a run, a session, `agent.options.validate` and `guardrail.create`; before, it blocked every input. To block everything, say so with your own guardrail.

**A rule from the root that names no drive, on Windows.** A rule such as `/etc/**`, `/**` or `/Users/me/.ssh/**` now matches drive paths. In 0.2.0 it matched only a path written without a drive, so `C:\etc\hosts` (also as `\\?\C:\etc\hosts`) passed a deny rule for `/etc/**`: if you have such deny rules, upgrade. What it matches now:
- A permission rule that denies: `/etc/...` on every drive, however the drive is written, and in a walk (`grep`, `glob`, `ls`) of a folder on any drive.
- A permission rule that allows: `/etc/...` on the drive of the workspace folder only, and, without a workspace folder, only a path written without a drive. Never another drive or a share.
- A rule naming a drive (`C:/etc/**`): that drive, and, when a permission rule denies and no workspace folder says which drive such a path is on, `/etc/...` too.
- Shares (`\\server\share\...`): as before. A rule from the root matches a share written as such a path only where a deny rule already read it so (`/server/**` denies `\\server\...`); while a deny rule is in force a share outside the workspace is refused whatever its pattern; in a workspace on a share, a rule from the root does not mean the share's root.
- A session's `edit` rule that rejects or asks: the path on every drive. One that allows: the drives of the session's folders, as before.

**`server.notify_webhook` with no slot free.** A URL that needs no name lookup (an address, or a scheme other than `http` and `https`) is now judged first: a wrong one is refused as it is while a slot is free, where it was answered `{"accepted": false, "reason": "saturated"}`; an acceptable address is still answered so. A URL with a host name is still answered so without being looked up. Nothing was sent in either case.

**A session's `model` option chooses a model of the agent's provider.** The agent's definition fixes where the model is called: the provider, the base URL, the key and the headers. The option changes the model's name, from the next turn. A name is always a name of the agent's provider (`claude-x` on an OpenAI agent is sent to OpenAI). A prefix of the agent's provider is taken (`openai:`, and `openai_chat:` or `openai_responses:` to choose the wire). A prefix of another provider is refused with `invalid_argument` where it is set, the same in-process, over ACP and over HTTP. A stored choice or a settings file's `model` that names another provider is not kept; the client gets `config_changed` with the model in force. A settings file's `models` list is shown as the option's values without the entries of another provider. No client and no settings file can move a session to another provider or use another provider's key from the environment. To run a session on another provider, load it with a definition of that provider, or serve the model from the host. A cascade has no `model` option. A host model provider gets the string as written. In `ish-server` and `ish code` a model is a name: it is sent to the configured provider as written, a colon included.

Before, the string was sent to the agent's provider as a model name, a prefix included. An agent without a model reports `gpt-4o-mini`, the one it calls, as the option's value (it reported `""` and refused it). A blank name is refused by `ish-server` too. A settings file's model that is not used, or an entry of `models` that the list leaves out, is told as `settings_file_invalid`, also for an agent whose model is a cascade. A host model provider's choice now also reaches an agent whose options hold `providers`. `agent.host_runner.prepare` keeps a `speculative_draft_model` with `host` as written, so the run judges it.

**A child that says no model.** `"model": null` or `""` of a sub-agent or a draft, at any depth, is as if not given; `null` was refused at the run.

**A bad sub-agent or draft model is refused when a session is opened or served.** `session.start`, `session.load`, `session.serve_acp` and `session.serve_http` answer with the run's code and words; before, the first turn failed.

**Names of ish's own under `extra`.** `host` and `extra` under the `extra` of a model configuration are `invalid_argument`: `{"extra": {"host": true}}` made a draft the host's.

**A host draft in Rust's `RunnerConfig::from_json`** is a configuration error; it built a `gpt-4o-mini` draft of `openai_chat`.

**`model.provider.normalize` keeps `extra` as a member of its answer**, and takes `extra_body`, which its typed request now has. It refuses of both what a run refuses of its `model_config`: under `extra`, `host`, `extra`, a member of `ModelConfig`, a field the provider writes and a name `extra_body` sets too, and an `extra` or `extra_body` that is no object. 0.2.0 wrote the keys of `extra` beside the other members. `ModelProviderNormalizeResponse` declares `extra` and `extra_body`.

**A model configuration is refused where it is checked.** `model.cascade.normalize` (every member), `agent.configuration` and `session.start` refuse what a run refuses of a model configuration, `extra_body` and `extra_headers` included, with the run's code and text. 0.2.0 answered, and the first request of the model failed. The model of a sub-agent is still judged so at its own first request, as in a run. On the run's own model this covers a `base_url` that is no HTTP URL and an API key no header can carry (also in `model.provider.normalize`), and a negative or non-finite cost rate (also in `agent.options.validate`).

**`model.provider.normalize` refuses `max_tokens`** (`invalid_argument`); write `max_output_tokens`. It was taken and dropped.

**Smaller.** `agent.configuration` refuses a `timeout` that a run refuses, also with a host model. `subagent.definition.normalize` returns a model's whole numbers as such (`5.0` as `5`).

**`ModelConfig` has `context_window_tokens`.** The context window of the model in tokens (at least 4), in place of the one Rust knows for it. 0.2.0 read the key of a plain configuration, and the typed `ModelConfig` of no SDK had it; now all six do. An agent's own `context_window_tokens` counts before it.

**One cancelled request of a stream.** A streamed run that ends with `stream_cancelled` because the host cancelled one of its requests records its trace as cancelled in the host persistence, as a cancelled run does. Before, the trace was left without an end.

**A cancellation a sandbox function reports.** `stream_cancelled` from a function of a `SandboxBackend` keeps its code: a call of the `Sandbox` fails with it, and a run whose tool call gets it ends with it. Before, the code was dropped: the call was `unclassified_error`, and a run gave the model the text and went on.

**A failing `storage_close`.** Closing a `Persistence` whose `storage_close` raises now raises that failure, with its code and message (0.2.0 only logged it). The store is closed all the same, and a second close does nothing. One failure is told once: a close that raises it writes no warning, and one nobody can receive (a `Dispose`, a finalizer, a release) is one warning. A store or a sandbox backend with host functions that nobody closes is released when it is collected. A host that opens the connector through the C ABI must answer the request `__ish_storage_close`.

**A store with no `storage_close`.** Rust asks it nothing when it closes: no `__ish_storage_close` is sent, and the close is done at once. A host that opens the connector through the C ABI and has nothing to do at the close says so with `"close_function": false` in the open options; without that member it is asked, as before.

**A store that closes with writes it could not make.** A `tiered` `Persistence` buffers writes until a flush. Releasing one whose flush fails now warns how many writes are lost (0.2.0 said nothing). Once the host runtime is shutting down (`ish_ffi_host_quiesce`), a connector can no longer be called: closing its store succeeds, releases the handle and warns of the lost writes. A SQLite store is written in full.

**A deep request with a cancellation token.** A call sent with a cancellation token reads a request as deep as one sent without (127 levels), and refuses a deeper one with `invalid_argument`.

**An error that quotes the cancellation mark.** An error is `stream_cancelled` when its text begins with `StreamCancelled:` or is Rust's `operation cancelled`, not when it only quotes the mark, and a hook's own code is not replaced by a cancellation read from its text. Before, any text with the mark in it got `stream_cancelled`.

**C ABI, a spawned call without a payload.** A spawned `ish_ffi_call` whose request has no `payload` takes `{}`, as `ish_ffi_call` does (before, `null`). No SDK sends such a request.

**The arguments of a host function.** A workflow step, a graph node and a side effect hand their function a JSON object in every SDK: the object given, or `{}` when none (or blank text) is given. Any other value (a list, a text, a number) fails the call with `tool arguments must be a JSON object`, and the function is not called. Before, Python and TypeScript passed such a value through, Java and Go passed null or nothing for none, and C# and Rust already refused it. A Java tool function is now given an empty object, not `null`, for no arguments.

**A failed close at the end of a scope or a loop.** What the body threw always reaches the caller. In C#, `Close` raises a failure to close; `Dispose`, a `using` block and a stream loop that is left early report it as a warning (C# keeps one exception only, and these cannot see the body's). In Python, a failure to close at the end of a `with` block is the `__cause__` of what the block raised (before, it was raised in its place); a block that raised nothing raises it. Java try-with-resources adds it to the body's exception as suppressed, TypeScript's `using` throws a `SuppressedError` holding both, and a TypeScript `for await` loop left by a throw keeps the thrown error. A loop over a stream that is left early reports a failed close as a warning in every SDK (before, Python and TypeScript raised it).

**A tool handler that closes the stream its own loop reads (TypeScript).** In a blocking `for (const e of agent.stream(...))` loop, `close()` called from a tool handler ended the loop with the error of a missing native answer. It now does what the other five do: the pull that was waiting is answered, and the loop ends, or raises `stream_closed` when it asks for another event; `result()` raises `stream_closed`.

**C# properties of a handle.** A property read from Rust's answer is decoded as every answer is: one that cannot be read is `decode_failed` (before, a `JsonException`). `Persistence` made with `storage` now answers its `Warnings()` (before, `null`).

**An error answer whose cause is null.** It has no cause in every SDK (Java attached an exception with the text `null`).

**A turn cap above 256.** `max_turns` of a run and of a subagent is taken as given. Before, a number above 256 was lowered to 256 without a word, and the run stopped there with `max_turns`.

**Reserved subagent names.** A `Fleet` refuses a subagent whose name begins with `__ish_` with `invalid_argument`, as an agent refuses such a tool name. Before, it took one, and a job of a subagent named `__ish_cancel` called the host as a request to cancel.

**Two functions of one name.** `HttpServer`, `Fleet`, a call of `McpServer` and `A2aRouter.send` that are given two functions of one name now fail with `Duplicate tool name: <name>` (code `unclassified_error`, the error of two tools of one name of an agent), and nothing is registered. Before, a `Fleet` kept one of them, the SDKs differed in the names they registered, and `A2aRouter.send` ran one of them. A function for a name an earlier `McpServer` call registered is still ignored: the server keeps the first.

**A value Go cannot write or read.** It raises Rust's `encode_failed` or `decode_failed`, also from the typed details of an error. Before, Go answered a raw `encoding/json` error with no code, and details that could not be written were silently none.

**A `Cancellation` Go cannot make.** `NewCancellation` answers that failure as its error. Before, it panicked.

**A failure nobody is waiting for.** A close or release whose error no caller can read is a warning of ish in every SDK, not silence: a discarded or finalizer close in C#, a failed stream start's cleanup in C# and Go, the close behind a cancelled subscription in Java, and a handle release that fails in the core. In Go and the Rust SDK an approval or cancel notice that cannot be read is such a warning too (before, a later call of the session failed with it and a new request was refused).

**A cancelled asynchronous open (Java).** Cancelling the future of `streamAsync`, `startSessionAsync`, `loadSessionAsync`, `forkAsync`, `serveHttpAsync` or another call that opens an object closes the object once it is made, a failed close being a warning of ish; a stream that is closed so cancels its run. Before, nothing closed it until a garbage collection.

**A secret Go cannot write.** A redacted member whose value cannot be encoded prints the placeholder Rust gives for it, as in C# and Java (before, Go also reported the encoding error).

**A wrong argument to Python's `ModelConfig`.** A wrong positional argument, a second one, or one beside members given by name is refused by Rust with `invalid_argument` (before, Python raised its own `TypeError` or dropped the extra argument). One object of members, or a `ModelConfig`, is taken as those members.

**An error built with a code outside the catalogue (Rust).** `Error::new` keeps the code, as the constructors of the other five SDKs do; before, it was `unclassified_error` with a warning. Every error Rust answers still carries a catalogue code.

**An error code outside the catalogue (TypeScript).** The `IshError` keeps the cause (before, it was lost). In C#, a `Session` call that fails to start keeps the cause too.

**A request that cannot be routed to a host function** is now failed by Rust, so the call that waits for it ends with that error.

**A loop over a stream that fails.** In Go the stream is closed when the loop reads the error, also for an event that cannot be decoded (before, it was still open there). The Rust SDK now closes the stream for an event it cannot decode (before, it stayed open until dropped). So does every SDK (in Java the stream stayed open before): the loop raises `decode_failed`, the stream is closed once, and a failure of that close is a warning.

**A blocking call inside a blocking call (TypeScript).** A tool or model handler that calls `result()` on a stream while a blocking call of the same stream waits no longer leaves the outer call waiting for ever: each call gets its own answer. Pulls made at once that reach the end of a stream all end (one of them could wait for ever). A handler's error whose class cannot be read is answered like any other (it could end the process).

**When a call into the library itself fails.** It is reported as a failure, not as an answer. In Go, a status the library could not be asked is that error, not a refusal; a library that answers nothing to its ABI check fails to load with the SDK's own wording and is never asked for it (before, the call waited for ever); and a closed or cancelled state, an error's cause and a run's token no longer fall back to a zero value or to the parent's. Without a loaded library no warning is written: the first call that needs the library raises the load error. The Rust SDK's asynchronous stream loop closes its stream when the pull's call fails (before, it stayed open until dropped). The debug text of a secret is `<redacted>` in every SDK when the library cannot be asked (before: empty in Go, an exception in C# and Java).

**A `Cancellation` in Go.** `Cancel()` returns an error. `OnCancel(fn)` returns the unsubscribe function and an error, and the unsubscribe function returns an error (before: neither). `IsCancelled()` is a plain `bool` and cannot fail.

**A cancel callback that fails.** When Rust cancels a request and one of the callbacks on its `Cancellation` throws or panics, it is one warning with the error's text, and the other callbacks run and the cancel goes on, in every SDK (before: dropped in Go, printed by the runtime or unhandled in C#, Java and Python, and the callbacks behind it did not run; TypeScript already warned). In the Rust SDK the line the panic hook of your program prints for a panic comes too. In Python and TypeScript the callback may be async; it is run, and its failure is that warning: Python runs it on the loop it was registered in (a loop closed or stopped by then is one warning), and refuses the registration with `async_handler_in_sync_call` when no loop could run it (before: never run); C# refuses an async lambda on every callback that returns nothing (`OnCancel`, `OnEvent`, `storageClose`, a sandbox's `close`) with `invalid_argument`, which names what to use instead (before: `async void`, whose failure ended the process); in TypeScript its rejection under `cancel()` is the warning too (before: unhandled).

**A bad member in the answer of an open call (C#, Python, Rust).** No SDK decodes that answer when it opens: the object is made, a bad member is `decode_failed` when it is read, and the object still works and can be closed (before: C# and Python failed the open itself). In Rust it no longer fails the reading of another member.

**What happens to your data.** Before 0.2.1 changes a database that an earlier release wrote (a `Persistence` database, the control database of `ish-server`), it
keeps an untouched copy beside it, `<file>.before-0.2.1`, with the file's permissions. The copy is made once and never written again; if the database was
restored and upgraded once more with other content, a further copy is made (`.before-0.2.1.2`). When the copy cannot be made (no permission to write in the
folder, a full disk) the database is not changed and opening it fails with the reason. ish deletes neither the database nor a copy. A database that cannot be written opens as it is: nothing is erased, no copy is made, and
the store says so in a warning.

`ish-server` 0.2.0 listed the messages of its control database as sessions. 0.2.1 keeps sessions in `sessions.db` beside that database, and imports them when it
starts: each keeps its id and its messages, and appears in the session list, search, load, history and fork. The control database stays as the source. A session is
imported once: one you delete does not come back. The server's startup warnings (`session_not_imported`, printed by `ish-server`) name whatever was not imported:
a message that names no session or cannot be read, tool calls that cannot be read, a tool result without its call (shown in the history, not given to the model),
an id that `sessions.db` already has for another session, and messages added to an already imported session (an instance of 0.2.0 that still runs, or one you went
back to). Imported messages are those 0.2.0 stored: what `Persistence` and `/api/chat` of 0.2.1 add to the message table is never imported. A session
that `/api/chat` continued holds its earlier messages more than once, as 0.2.0 showed it.

**Before you upgrade**

- Stop every 0.2.0 process that uses the database, and upgrade all instances that share it together.
- Free disk space of at least the database's size for the copy, and as much again for the imported sessions of `ish-server`.
- Check that the folder of the database can be written.
- Settings files: 0.2.0 read none. A `.ish/settings.json` in a project, or a `settings.json` in ish's data folder, that is already there is now read, and strictly:
  an unknown or repeated key, or text that looks like a secret, is refused. A refused user file stops a session from starting; a refused project file has no effect and
  the session starts asking or read-only. The error names the place in the file. The user file is also refused when others can change it (on Unix
  `chmod go-w settings.json`). ish never rewrites these files: correct the file, or move it aside.
- Folder trust: until you trust a project's folder with exactly the content of its file, the file can only make a session stricter. Its hooks, MCP servers and allowing
  rules stay off and are listed in the session's `trust`. `ish code` asks; an app answers with `set_trust`; `ish-server` allows it over HTTP only with
  `ISH_ALLOW_STDIO_MCP`. A changed file is asked about again.
- MCP servers: 0.2.0 saved no server definitions, so no credential of yours is removed. Give a session's servers, with their `env` and `headers`, again when you load it.

**Going back to 0.2.0.** 0.2.0 cannot use an upgraded database, and does not always say so. Once `Persistence` or `/api/chat` of 0.2.1 has converted its
message table, the `ish-server` of 0.2.0 still lists the sessions but returns an empty history for them and cannot fork them, and `Persistence.session_messages`
of 0.2.0 fails with `no such column: content`. Restore the copy instead:

1. Stop every process that uses the database.
2. Move the database and, where they exist, its `-wal` and `-shm` files into another folder. Do not delete them: they hold what was written since the upgrade.
3. Copy the copy to the database's name, keeping its permissions: `cp -p ish-control-plane.sqlite3.before-0.2.1 ish-control-plane.sqlite3`.
4. Start 0.2.0.

What 0.2.1 wrote is not in the restored database. Messages that 0.2.1 added to `session_messages` can be read from the files you moved aside
(`sqlite3 <moved file> "SELECT session_id, role, content_json, tool_calls_json, created_at FROM session_messages ORDER BY created_at"`); sessions made in 0.2.1 are
in `sessions.db`, which 0.2.0 does not read and which you should keep. Upgrading again imports the sessions 0.2.0 added under new ids.

### Behaviour you will notice

| Area | 0.2.0 | 0.2.1 |
| :--- | :--- | :--- |
| Temperature | Sent by default (0.7 on `agent.run`, 0.2 on `ish-server` chat, 0 on `ish run`, 0.2 in the old `ish-code`) | **Not sent** unless you set one. A value you set is sent whatever the model name (earlier versions silently dropped it for some OpenAI reasoning model names), and a provider that rejects it returns its error. The exception is an Anthropic model that accepts only 1: there it is left out with a warning. |
| Compaction | Off; a 20-message trigger when enabled | **On by default**, triggered only when the next request would no longer fit the model's window. See [compaction](./context/conversation-compaction). |
| Turn cap | 20 in the engine, 25 in `ish-code` | **No cap in the `coding` preset**; set `max_turns` to cap. The last allowed turn asks the model to summarize. The generic default is unchanged. |
| Earlier reasoning | Never sent back; Anthropic thinking never requested | **Sent back on every turn**; effort is sent on every call. See [reasoning and effort](./integrations/reasoning-and-effort). |
| Large tool output | A 120-character preview and a handle, or options that were off | **Head and tail inline** (4,000 + 8,000 characters above 12,000). For sandbox and MCP tools the whole output is in a file the model can read; for a function of your own it is kept in the run's archive, and `max_tool_result_chars` or `max_result_chars` changes the limit. See [the output cap](./context/tool-output-management). |
| Shell | `/bin/sh`, environment cleared, 30 s, whole group killed on timeout | `bash`, a 300 s default timeout, only the call's own process group stopped, background jobs tracked. See [shell, jobs and isolation](./coding/shell-and-jobs). |
| Model calls | A 120 s total deadline; 3 retries | Streaming for every call, connect/headers/idle limits and 5 retries. See [retries and timeouts](./integrations/retries-and-timeouts). |
| Messy replies | Malformed arguments became `{}`, an empty reply ended the run | The model is told what was wrong and the run continues. |
| Cancelling a run | Raises `stream_cancelled` | Returns a result with `stop_reason` `cancelled`. A tool function that ignores the cancel is given 10 seconds, then recorded as failed. Closing or dropping a stream cancels its run. |
| Run totals and budgets | The run's own replies | Also compaction summaries, failed attempts, subagents, host subagents and background jobs that pass on their `delegation` (jobs until the launching run returns). Under `max_cost_usd` an unpriced call is the error `model_usage_error`. |
| `stream_retry` | — | `attempt` is the new attempt's number, counted from 1: the first retry is `attempt` 2. |
| HTTP servers | Any request with the token was served | `serve_http` and `HttpServer` refuse requests from browser pages of other sites (403) and bodies that are not `application/json` (415). Send `Content-Type: application/json` with every body. They also read requests strictly: see [how requests are read](./integrations/server#how-requests-are-read). |
| Redirects from a model or MCP endpoint | Followed | An error that says where the redirect goes. Set the URL it names. See [retries and timeouts](./integrations/retries-and-timeouts#retries). |
| `timeout` on a model configuration | Could be retried as a network error | One limit for the whole call, retries included. When it passes, the call ends with an error and is not retried. |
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
| `auto_virtualize`, `virtualize_threshold`, `context_offload` | The [output cap](./context/tool-output-management) of sandbox and MCP tools, always on |
| `tombstone_observations`, `tombstone_threshold` | Nothing: older tool results are never shortened between compactions |
| `model.supports_temperature` | Nothing: ish decides whether a temperature is sent |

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

### Sandbox network options

For a container or application backend, omit the top-level `network` option. Passing
`network=false` is refused with `invalid_argument` when the backend may reach a network,
including on `execute`. To disable networking in a container, set `container.network` to
false or leave it unset. Go and Rust sandbox request members are optional, so preserve
the difference between omitted and false.

### Session and protocol changes

- Session errors now include `item_not_found`, `turn_running`, `conflict`,
  `unavailable` and `forbidden`. Handle the server's `details.option` when
  a request is forbidden. See [error codes](./ui/http-routes-and-errors).
- A session is non-interactive by default through the SDK or HTTP. A tool
  that needs permission is refused with `not_interactive` unless
  `AgentSessionOptions.interactive` is enabled. ACP clients enable it by default.
  The `allow_always` and `reject_always` answers are gone.
- ACP free-text config options use `_meta.ish.freeText`. The effort option's
  category is `thought_level`; a stored `reasoning_effort` choice is dropped
  on load. Failed prompt events are in `data.details.ext` and successful
  prompt events in `_meta.ish.ext`.
- Compaction events include `context_used_before` and `archive_id`.
  Session MCP servers accept a `timeout` in seconds, greater than zero and
  at most 86400. The default is 30 seconds for requests and 300 for tool calls.
  A `timeout` that is not a number fails with `invalid_type`, and a number outside
  that range with `invalid_argument`.
- The sandbox's `bash` and its background jobs now honor kernel isolation.
  An isolated sandbox's jobs can outlive the session. End jobs explicitly
  when they should stop with the session.

### Other public surface changes

- `ChatMessage.content` is a list of typed parts (`text`, `image`, `reasoning`) instead of a string, and tool results are
  lists of parts. A plain string is no longer accepted.
- `warnings` on a run result is a list of `Warning` values (`code`, `message`) instead of strings, and the result gains
  `stop_reason` and `background_jobs`. `ApprovalRequiredDetails.history` is typed.
- `AcpServer` and `serve_rpc` are replaced by `agent.serve_acp()`, `agent.serve_http(...)` and the `AgentSession` handle
  (`agent.start_session`, `agent.load_session`). See [events and sessions](./ui/events-and-sessions).
- `Context.storage_directory` is the method `storage_directory()` in all six SDKs (Python and TypeScript changed from a
  property). [Other properties](#021-tools) changed the same way.
- Handles you construct directly are created eagerly: construction runs the setup and fails on bad configuration. In Go
  the struct literal becomes `New<Type>`, in Rust `::new()` returns a `Result`, and in Java the `.with<Member>` setters
  on a handle become a `<Type>Options` value. Calls after `close` fail with `HandleClosed`.
- `read_skill` for an unknown skill returns a null `content` through every SDK. The tool response can also include `references` when no file path is given.
- `McpClient.call_tool` returns a `McpTransportCallToolResponse` record instead of a string: read `.text` for the text
  you had before (`.Text` in Go and C#, `getText()` in Java), and `parts` for the content in order, images included.
- New members: `StreamEvent.attempt`; `AsyncJob.usage` (`JobUsage` with `total` and `in_launching_run`, each a
  `UsageCounts`); `DelegationState.usage_scope`; `FleetSubagentRequest.delegation`, which a `Fleet` function passes to
  the agent run it starts; `Tool.result_parts_field`, the operation-result member that holds content parts for the
  model.
- New error codes: `job_not_ended` (HTTP 409, JSON-RPC -32603, `JobNotEndedError`) when a background job cannot be
  ended, and `chunk_refused` (`ChunkRefusedError`) when a chunk your model function streams is refused (`reason`
  `unknown_request`, `request_finished` or `invalid_text`). The session error table has
  seventeen codes: `invalid_argument` is new in it, and `session_not_found` is JSON-RPC -32002.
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

### Changes that need an edit or a new setting

These changes can break code, settings or a deployment that worked with 0.2.0. Each row says what to do.

#### Model calls \{#021-model-calls}

| Change | What to do |
| :--- | :--- |
| A `base_url` without `http://` or `https://` is a configuration error. | Write the whole URL. |
| `timeout` on the model configuration is one limit for the whole call: attempts, waits and the reply. | Raise it when it was chosen for one attempt. |
| A `Retry-After` longer than `retry_backoff_max` (60 seconds by default) ends the call with an error. | Raise `retry_backoff_max`, or set a `timeout` that leaves time for the wait. |
| A 501 or 505 answer is not retried. | Nothing, or handle the error yourself. |
| `Model.generate` with a chunk function ends with an error when the stream breaks after some text; it used to start again and repeat the text. | Call it again and drop the text you already have. |
| A Chat Completions reply that ends with `[DONE]`, no finish reason and a cut-off tool call is retried, and the call never runs. | Nothing. |
| The token counts of `Model.generate` include billed attempts that failed. | Expect higher counts after a retry. |
| A temperature other than 1 is not sent to Claude Opus 4.7 and later, or to a Claude name ish does not know: they accept only 1 (warning `temperature_dropped`). Claude 4.5 and 4.6 accept another value only without thinking; with an effort set as well, both are sent and the provider's error is returned. 0.2.0 sent a temperature to every Anthropic model. | Remove the setting, or leave out the effort on Claude 4.5 and 4.6. |
| The details of `UnclassifiedError` are typed (`UnclassifiedDetails`) instead of a map. | Read `input_tokens` and `output_tokens`, set when a failed `model.decide` was billed. |

See [retries and timeouts](./integrations/retries-and-timeouts) and
[reasoning and effort](./integrations/reasoning-and-effort).

#### Runs, approvals and jobs \{#021-runs}

| Change | What to do |
| :--- | :--- |
| A missing API key is `auth_required` with the variable names in `details.variables`. It was `model_failure` in a run and `unclassified_error` in `Model.generate`. | Catch `AuthRequired`. |
| Failures that were `unclassified_error` have their own codes: `structured_output_invalid`, `lifecycle_hook_failed`, `data_plane_policy_violation`, `checkpoint_error`, `session_history`, and `model_failure` for a failed summary call. | Change code that compares `code`; the messages are the same. See [error codes of a failed run](./primitives/agents#error-codes-of-a-failed-run). |
| A run resumed after an approval can go on from what the paused run used. | Pass `spent` from the error's details or the resume plan. Without it the budgets start from zero, as before. See [resume from a snapshot](./persistence/state-snapshots#resume-from-a-snapshot). |
| In a history to resume an approval with, the tool results follow their calls directly and the warning about a changed workspace comes after them. | Nothing, unless your code reads messages by position. |
| A `Fleet` job that a run launches is a child of that run, so `max_depth` and the cycle rule apply to it. | Raise `max_depth` for deeper chains. A job that launches its own agent again now fails with `subagent_cycle`. |
| `FleetSubagentRequest.delegation` is required. | Set it where your code builds this type, and pass it to the job's agent run. |
| A compaction leaves a message with the `name` `ish_compaction`. | Keep `name` when your application stores the messages. |
| `Evaluation.finish_run` without the run's claim releases no claim. A claim lasts 24 hours, and one left by 0.2.0 never ends. | Release an old claim with the operation `eval.run.release`. |

#### Tools, sandbox and permissions \{#021-tools}

| Change | What to do |
| :--- | :--- |
| An agent's `bash` tool now honors the sandbox's `kernel_isolation`, as does `Sandbox.execute`. | Enable kernel isolation explicitly when using the local backend. |
| An agent with a `sandbox` gets `bash`, `read`, `edit` and `write`. The search, list, delete and code tools are off. | Turn on what you need with `tool_toggles`. |
| Three identical tool calls with the same result get the model a note, by default. The run goes on; 0.2.0 did not run the call when `enable_circuit_breaker` was on. | Set `max_turns` or use a `CycleDetector` to stop such a run. |
| A deny rule on a path denies `grep`, `glob`, `ls` and `delete` on every folder that may contain the path. A rule such as `**/.env` denies every folder search. | Let the call name a file or a narrower folder, or use a rule without a wildcard at its start. See [rules and whole folders](./api-reference/permissions#rules-and-whole-folders). |
| An allow rule decides a folder call only when it covers the whole folder. | Allow the folder, for example with `src/**`. |
| Paths are compared after `.` and `..` are resolved. | Give `Permissions` the workspace as `root_dir`, so absolute paths and links are compared relative to it. |
| `glob` refuses a pattern over 1,024 characters, with braces nested more than 8 deep, or with more than 256 brace combinations. | Split the pattern. |
| `sandbox.read_file` returns at most 16 MiB per call, and past the end of a file it answers `Error: offset N is past the end of …` instead of `(empty file)`. | Read in parts, and change code that looks for the old text. |
| `Sandbox.edit_file` refuses a file over 64 MiB, and it and `write_file` refuse a path that is not a regular file. | Write such targets yourself. |
| A proxy variable of the host is not passed to a shell or a stdio MCP server. | Name what a server needs in its `env`. |
| Java: `Cancellation.wait(...)` is `Cancellation.await(...)`. | Change the call. |
| C#: `cancellation` is the second parameter of `Web.FetchPage`, before `maxChars`. | Name the optional arguments. |

These members of the Python and TypeScript SDKs were properties and are now methods, so add `()`: `AgentsMd.path`,
`EventBus.topic_grammar`, `McpClient.transport`, `Persistence.db_path`, `Sandbox.root_dir`,
`Sandbox.kernel_isolation_backend`, `Scratchpad.node_id`, and `disabled`, `endpoint`, `export_to_memory`,
`genai_enabled`, `preset`, `service_name` and `trace_export_data` of `OtelExporter`.

#### Database files \{#021-databases}

| Change | What to do |
| :--- | :--- |
| 0.2.1 converts a store of 0.2.0 when it opens it, and 0.2.0 cannot use it afterwards. | Back up the store, and upgrade every process that shares it at the same time. |
| A database path must name a regular file. A folder, a special file or a link to a missing file is refused. | Create the target of the link first. |
| ish does not change the mode of a database it reaches through a symbolic link. | Run `chmod 600` on the target yourself. |
| A `file:` URI is treated like a plain path: missing folders are created and, on Unix, a database opened for writing becomes readable by its owner only. | Run every process that uses the file as the same user. |
| A `file:` URI with `mode=rw`, `mode=ro` or `immutable=1` fails when the file is missing. | Use `mode=rwc`, or no `mode`, to create a store. |
| The `db_path` of a `Fleet` understands `~` and `file:` URIs. 0.2.0 created a folder named `~` or `file:`. | Move the database to the home folder, or to the path the URI names. |
| A mailbox path that starts with `~` fails without a home folder. | Give a full path. |
| Rust: `save_session_message`, `RunnerSessionMessage.content` and `SessionMessageRow` hold `MessagePart` values. | Build the message from parts. |

See [choose the database file](./persistence/sqlite-wal#choose-the-database-file).

#### MCP servers \{#021-mcp}

| Change | What to do |
| :--- | :--- |
| Without a `timeout`, a tool call may take 300 seconds (it was 30) and every other request 30 seconds. | Set `timeout` for another limit. It must be above 0 and at most 86,400; anything else is refused. |
| A tool result over 12,000 characters is cut for the model, which reads the rest with the extra tool `read_mcp_output`. `McpClient.call_tool` still returns all of it. | Expect the extra tool in the tool list. |
| `structuredContent` that no text part repeats follows the content as JSON text. | Nothing. |
| Error messages are cut to 4,000 characters, and values of `env` and `headers` in them are replaced by their names. | Do not search an error for such a value. |
| `Accept` and the other headers that ish sets, and names that begin with `Mcp-Param-`, are refused in `headers`. | Remove them. |
| A listing over 10,000 items or 32 MiB fails, and a tool description is cut at 8,192 characters. | Split a server that large. |
| `readOnlyHint` counts only for servers the host configured, not for those an HTTP client names. | Expect a question for each such tool in mode `ask`; it is not offered in `readonly`. |
| An "always" decision about an MCP tool belongs to that tool of that server. Decisions saved by 0.2.0 no longer apply. | Answer once more. |
| The values of a session server's `env` and `headers` are not saved. Loading a session without them is `invalid_request`. | Pass `mcp_servers` again when you load the session. |
| A session database does not keep what looks like a credential in a server's `url` or `args`: the parts left out are replaced or dropped. | Put credentials in `env` and `headers`; the rest of a `url` and of `args` is saved as given. |

See [MCP](./integrations/protocols/mcp).

#### Sessions and HTTP servers \{#021-http}

| Change | What to do |
| :--- | :--- |
| A session is open in one agent or process at a time. A second open is `invalid_request`. | Close it before you load it elsewhere. Do not share one session store between machines. |
| When the store refuses an event, the turn stops and the session closes with the reason `store_failed`. | Load the session again once the store accepts writes. |
| A loaded session takes the option values of the agent definition, except those set with `set_config`. | Set the options of an older session again if you need them. |
| A prompt image that cannot be decoded is refused with `invalid_argument`, and no turn starts. | Handle the error at the call. |
| `HttpServer` accepts `max_connections` from 2 to 10,000 and `request_timeout_seconds` up to 86,400. | Bring larger values into the range. |
| A response must be read within the write timeout as a whole, on every platform. | Raise `request_timeout_seconds` of `HttpServer` for slow clients with large responses. |
| `auth_token` must be visible ASCII and not empty. | Choose such a token. |

See [events and sessions](./ui/events-and-sessions) and
[connections and time limits](./integrations/server#connections-and-time-limits).

#### `ish-server` settings \{#021-ish-server}

| Change | What to do |
| :--- | :--- |
| Keys issued in the tenant `default` stop working. `GET /api/auth/keys` lists them with `"active": false`. | Delete each one and issue a key with a named `tenant`. |
| The admin key is trimmed and needs 32 characters that are not white space. | Set a longer key. |
| `--db :memory:` is refused. | Pass a file path. |
| The database uses a write-ahead log. | Back it up with SQLite's backup, or copy the `-wal` file with it. |
| A client may name stdio MCP servers, private MCP addresses or its own `base_url` only when the server allows it. The check is repeated each time a session is loaded. | Set `ISH_ALLOW_STDIO_MCP`, `ISH_ALLOW_PRIVATE_MCP_URLS` or `ISH_ALLOWED_BASE_URLS`, or load the session with `"mcp_servers": []`. |
| Connections to a client's MCP servers use no proxy while they are limited to public addresses. | Set `ISH_ALLOW_PRIVATE_MCP_URLS` where a proxy is required. |
| At most 64 sessions are live, and a session that is idle for 30 minutes is closed. | Set `ISH_MAX_SESSIONS` and `ISH_SESSION_IDLE_SECONDS` (0 means never). |
| A session names at most 16 MCP servers. | Split a larger set. |
| Reads, decisions and trace ingest have limits per tenant and answer 413, 429 or 503. | Retry later, and send at most 2,000 spans in a request. |

See [the control plane](./integrations/control-plane).

#### The native library \{#021-native}

| Change | What to do |
| :--- | :--- |
| The C ABI is 6.0. An SDK and a library of different major versions are refused with `library_abi_mismatch`. | Update a library you name in `ISH_NATIVE_LIBRARY` together with the SDK. |
| `ish_ffi_agent_run_completion` and `ish_ffi_agent_stream_completion` are removed. | Call `ish_ffi_agent_run_completion_v2` and `ish_ffi_agent_stream_completion_v2`. |
| Rust, the `ish-engine` and `ish-caps` crates (not the SDK): `Agent::sandbox` and `LocalSandbox::agent_tools` give the tools `bash`, `read`, `edit`, `write`, `grep`, `glob`, `ls` and `delete`. | Change prompts and permission rules that use the 0.2.0 names. |

### Further changes in 0.2.1 \{#021-further}

These changes are not in the tables above. Methods are named as in Python and Rust; TypeScript and Java write
`prepare_side_effect` as `prepareSideEffect`, and Go and C# as `PrepareSideEffect`.

#### Agents, tools and runs

- **A tool cannot be bound to an object by its handle id.** No SDK gives the id out, so `operation=` with `base_payload={"handle": ...}` cannot be filled in by hand. Write a function tool that calls the object's method. Go: `ish.Tool{Name: "recall", Description: "Search memory.", Parameters: "query: string", Function: func(args map[string]any, _ *ish.Cancellation) (any, error) { return memory.Search(args["query"].(string)) }}`. Java: `new Tool("recall", "Search memory.", "query: string", (args, cancel) -> memory.search(args.get("query").asText()))`.
- **A tool without a function.** A `Tool` built with no function (`None`, `undefined`, `null`, `nil`, or a builder that sets none) is the same in every SDK: a `Tool` with an `operation` and no function is run by
  Rust (in Python, TypeScript, Java and C# it was reported as a host function, so the operation was not run). Rust refuses a tool or workflow with
  neither a function nor an operation before the model is asked (`no callback registered for tool 'x'`), a `Subagent` without a function, and a
  tool without a function given to `McpServer`. `HttpServer`, `Fleet` and `A2aRouter` serve no name that has no
  function.
- **A cancelled run waits for its file calls.** The built-in file tools stop at their next safe point and the run ends only then (within 10 s, as for a tool that changes state), so nothing is still at work in the workspace once the result is returned; a change that was already made is reported as the call's result. A `bash` call is ended by its job supervisor, as before.
- **A provider failure of `model.generate` is `model_failure`**, as in `agent.run`, with `kind`, `message` and `retry_after_seconds` in its details; a call that ran out its `timeout` is one of these. In 0.2.0 it was `unclassified_error`.
- **A `Model` sends what its constructor was given** in Rust, Python and C#: `messages`, `tools`, `timeout` and `model_config` were ignored. `model_config` beside `model` is now refused with `invalid_argument`, and a call's own option replaces the constructor's.
- **A member of a run that cannot be read:** `data_plane_policy`, `known_secrets`, `max_total_tokens` and every other plainly read member of a run, a fleet's job
  or an async job is refused with its name before any model call. A `known_secrets` or `max_total_tokens` of the wrong type is `invalid_type` (`max_total_tokens must be
  an integer`); a wrong value of the right type is `invalid_argument`. 0.2.0 dropped it
  silently, so the run went on without its data policy, its secrets or its token limit.
- **A schema no reply can be checked against is refused.** A structured-output schema that follows more than 64 `$ref`, `allOf`, `anyOf` and `oneOf` in a row without a step into the value is refused when it is given: no reply could be
  checked against it.
- **Warnings of ish on stderr:** what ish could not do and nobody was waiting for (an approval webhook that was not sent, a failed OTel
  export, a rejected MCP tool, a handle whose release failed) is written to stderr as one line, `ish: warning: ...`, with secrets hidden,
  unless the program sets its own `tracing` subscriber, which then gets it. 0.2.0 said nothing without a subscriber.
- **Links in a folder of skills stay in it.** `Skills.add_search_path` and `skill_paths` do not load a skill folder or `SKILL.md` that a link takes outside the search path, and a workspace's skill folders may link
  anywhere in that workspace, not out of it (0.2.0 followed every link). `add_search_path` names what it left out, and why, in `diagnostics`. A run or a session turn whose `skill_paths` or workspace skills leave one out
  carries the warning `skill_not_loaded` with the path and the reason, as does a `skill_paths` entry that is not a folder or cannot be read (0.2.0 said nothing). `ish-server`, which follows no link in its workspace, warns at start of each
  link that leads out of it to a skill. A `SKILL.md` over 256 KiB is not loaded.
- **Instruction files stay in the workspace.** `ish code` and `preset: "coding"` read `AGENTS.md`, `CLAUDE.md` and `.agents/AGENTS.md` only when each is a regular file in that workspace folder once every link is
  resolved, and take its first 256 KiB at most (0.2.0 followed any link and read the whole file). A link within the folder, such as `AGENTS.md` to `CLAUDE.md`, works as before. The warnings `instructions_not_loaded` and
  `instructions_cut` name a file that is left out or cut.
- **`AgentsMd` reads a file of its own.** It reads only a regular file, at most 1 MiB of it, and leaves a file it did not read whole as it is. For a file named from the current folder (without `..`) a link that leads out of that
  folder is not followed (0.2.0 read and wrote whatever the name led to). `append_pitfall` raises when `AGENTS.md` cannot be read as UTF-8 text or cannot be written; it ignored the failure, and replaced a file it could not read.
- **`SecretMasker.register_capability` refuses an empty `allowed_targets` or `allowed_argument_paths`** with `invalid_argument`; leave the member out to allow any. A value that is not a list of strings, and a
  `secret`, `provenance`, `calling_principal` or `ttl_secs` of the wrong type (`register` too), is `invalid_type`. 0.2.0 dropped such a value and read an empty list as "any", which could lift the restriction.
- A tool argument takes a secret by its name only when it takes text and the name ends in a word for one (`password`, `api_key`, `ssh_key`, `access_token`, `cookie`, `auth_header`). In a path such as `auth.value` the last part decides. In 0.2.0 any part with such a word marked it.
- A grep of the shared context returns at most 100 lines on each side of a match and 1,000 matches; a tool call that asks for more is refused by its schema.
- `Context.read_file` of an artifact over 10 MiB is an error.
- A context tool call that would make the store hold more than 1,000 keys or 64 MiB is refused.
- `eval_code`: the arguments of one call together are held to the size limit of a value.
- Each failed tool call appears in the run's trace as a span of its own that says it failed. In 0.2.0 it was not filed under the run's trace.
- A tool failure no longer ends the run because its text holds `FATAL:`, `ApprovalRequired`, `SecurityPolicyError` or another such word.

#### Sessions and streams

- **Streams:** `StreamEvent.attempt` on token and reasoning chunks (1 for the first attempt); the new `stream_retry` event (a model reply asked again) carries the new
  attempt's number, counted from 1, so the first retry is 2. Closing or dropping the `AgentStream` of an agent run cancels the run (that of a session turn, from `AgentSession.prompt` or `prompt_parts`, cancels nothing: `cancel()` or closing the session does), and `result()` on a closed stream raises
  `stream_closed`. In every SDK a pull that fails (the stream itself, not the run) surfaces its error once and closes the stream; a run that fails
  ends the loop normally, and `result()` reports the failure. A loop over a closed stream, one released by its handle id included, fails with `stream_closed`, as `next` does. When the close after a failed pull fails too, its failure is the cause of the one error raised. A stream that fails to start raises that error (`spawn_failed`, for one), and a failed close of it is a warning. In Go, `AgentStream.Events()` and `SessionEventStream.Events()` are
  `iter.Seq2[event, error]` (`for event, err := range stream.Events()`): a pull error comes once, with the zero event, and ends the loop.
  Generated tool-call ids are `call_` and 24 hex digits, unique in the run. A blocking pull made while an earlier pull of the same stream still waits for the same event
  loop thread is refused in every SDK with `invalid_argument` ("await that pull first"), TypeScript's `next()` included.
- **Session prompts** are `PromptPart`s, both ways (`type`, and `text`, `media_type`, `data`, `uri`, `name`, `description`, `mime_type`, `blob`
  where the kind has them): `prompt_parts`, `enqueue` and `update_queued` take them, and `turn_start`, `queue_changed`,
  `checkpoint_restored`, `queue`, `update_queued` and `restore_checkpoint` tell them, so what a session tells can be sent back as it is. The
  kinds are `text`, `image`, `resource_link` and `resource`; another kind (`reasoning` too) and a member a kind does not have are refused with
  `invalid_request`. `ContentPart` is the type of model messages. New text with an image, in Python:
  `session.prompt_parts([{"type": "text", "text": "What is this?"}, {"type": "image", "media_type": "image/png", "data": png_base64}])`.
- **Session subagents:** a subagent's finished run is one `subagent` event of its session (`SubagentEnded`: `tool_call_id`, `name`, `task`, `content`,
  `stop_reason`, and `compactions` when its conversation was compacted); what it did is told by the events under its tool call, not repeated. An agent
  stream's `subagent` event keeps `history` and `events` (`StreamSubagent`).
- **A session whose folder is gone is loaded with another `cwd`.** `load_session(id, cwd=...)` (over HTTP the member `cwd` of `POST /api/sessions/{id}/load`, over ACP the `cwd` every `session/load` names) is checked as the one of
  `start_session` and saved with the session; a refused load changes nothing. A session that is live moves too: its next turns work there, its MCP servers start again there, and the other handles to it see the move.
  Without `cwd` the saved folder is used. A session imported from 0.2.0 has none: it works in the folder of the host that loads it.

#### Permissions, files, shells and the sandbox

- **Built-in tool names.** Rules apply to the built-in tools under their 0.2.1 names. `Permissions.check_tool_call` and `check_file_tool` map `read`, `ls`,
  `glob` and `grep` to the operation `read`, `write`, `edit` and `delete` to `write`, and `bash` and `eval_code` to `execute`, so a deny rule for one of these
  operations now stops the renamed tools. The 0.2.0 names (`read_file`, `write_file`, `edit_file`, `execute`) are no longer built-in tools. `check_tool_call`
  checks every other tool name as an operation of that name: a rule for that name or for `*` decides it, else the default mode, so with the default mode
  `deny` a tool of your own needs a rule that allows it (0.2.0 allowed it without looking at the rules). `check_file_tool` always returns the same
  decision (0.2.0 returned none for a tool that is not built in). A `path`, `command`, `code` or `pattern` that the call is judged by and that is not a
  string fails `check_tool_call` (0.2.0 read it as absent); what an argument the tool is not judged by holds does not matter.
- A deny rule with `*` matches a command or path that holds a `*` at that place: `rm *` denies `rm *.txt`, `*.env` denies `*x.env`. Before, such a text passed the rule.
- `grep`, `glob` and `ls` of the workspace folder are refused by a deny rule with an absolute path only when the rule can match something in the workspace. Before, any deny rule, `/etc/**` too, refused them.
- A deny rule that names a folder through a link holds for the folder, by either name. Allow rules are compared as written, except that an absolute one written from the workspace folder means the workspace.
- On Windows a permission rule written with `\` means what it means with `/`. In 0.2.0 `secret\**` matched nothing. On Linux and macOS `\` and `c:` are ordinary characters of a name: a rule that denies, asks or rejects and is written with `\` covers both readings (`secret\**` denies `secret/key`), a rule that allows only the literal one. In 0.2.0 `x\y/../secret/key` passed a deny rule for `secret/**`.
- **Windows:** a path such as `C:name` is refused; give a full or a relative path. An allow rule for `/data/**` does not allow the share `\\data\...`.
- A permission check judges `//path`, and on Windows a `\\?\` or `\\.\` form, as the file it opens. With a deny rule, a device path, or a share outside the workspace, is refused, and so is any path of more than 2,048 segments.
- An empty `HOME` counts as unset. In 0.2.0 a database path that starts with `~` then named a folder under the current one.
- On Windows a link whose target is written `\\?\C:\…`, and a relative link in a folder of a share, lead a permission check to the file they open, so a deny rule about that file holds. 0.2.0 judged only the written path and followed no link at all.

- **Security:** a permission check judges what the file tools open: one function resolves a path for both, links followed in the order the system follows them, and a `glob` pattern is split into folder and rest once for both. `link/../x` is judged where it leads, `glob` with `/secret/*` as `secret/*` under the call's `path` (a leading `/` says nothing there), and on Windows `\ws\secret\key` on the workspace's drive. The path as written is judged too. 0.2.0 followed no link and did not look at a glob pattern. The check follows the links of the machine it runs on: for a sandbox elsewhere (a container, one your app supplies) only the text is judged, so what must not be read there is better left out of that sandbox.
- **Security:** a rule's pattern is read like a path (`.`, `..`, empty parts). A rule without `paths`, and a rule for no commands whose pattern no path can match (`../x`, `a/*/../b`), are refused with `invalid_argument`. In 0.2.0 they were accepted and denied nothing, as did `secret//**`.
- A `glob` pattern's literal folder (`vendor/lib/*.rs`) is entered also when it is a link; `**` follows none.
- A folder search of `grep` follows no link, to a file or to a folder, and says nothing about the ones it left out; `**`
  of `glob` follows none either, though `glob` and `ls` still list their names. A link the call names is followed and
  judged by where it leads. Before, `grep` read what a link to a file led to, past a deny rule on it.
- A permission rule whose pattern no path can match is refused unless its operations are `execute` alone; name
  `operations: ["execute"]` for the text of a command. Elsewhere than on Windows a deny rule written with `\` is refused
  when its `/` reading can match nothing.
- An absolute rule from the workspace folder as written means the workspace, also through the links that lead to it.
- Two sessions that change one file take turns, so an `edit` of one no longer takes away what another wrote. `edit` refuses a file that something else (an editor,
  a command) changed while it was being edited, and writes nothing.
- **`Sandbox.execute` leaves nothing running behind a closed sandbox.** Its command runs under the job supervisor, as `Sandbox.bash`'s does. It returns when the
  command ends; before, a background process that kept the output open held the call until its timeout. `Sandbox.close()` ends what a command left running (a
  process in a session of its own too, and on Windows), names what it could not end in `close_warnings()`, and ends a command that still runs, whose call then
  returns its exit code (`-9` on Unix). With `isolated`, background processes outlive the sandbox, as those of `bash` do. The form of the output is unchanged.
  On macOS a program that makes itself a session of its own and whose parent has ended is not found, and outlives the close; on Linux and Windows it is
  ended. On macOS, and on a Linux without pidfds, a process is signalled by its number after a look that it is still the same one, with a short window between
  the two. A process ish did not start, such as one a daemon starts for a command, is never signalled.
  On Windows `execute` now needs the job supervisor and fails where that cannot start.
- Shells that ish starts (the `bash` tool, hooks, sandboxes) get a character set in which `bash` reads a line as ish checked it: the user's when it is UTF-8 or `C`, else `LC_CTYPE=C`. The other language settings stay.
- **`fetch_page` refuses a `timeout_seconds`** that is zero, negative or too large to be a length of time with `invalid_argument`, and one that is not a number with `invalid_type`. In 0.2.0 a
  value of about 1.8e19 or more made the call panic, and the other refusals were `unclassified_error`.
- Windows: a stdio MCP server starts suspended and runs only once it is in its job object, so nothing it starts is left running when it is closed; a server that cannot
  be put in one does not start.

#### Persistence, approvals, events and jobs

- **A pause approved with `POST /api/approvals/{id}/resolve` can now be resumed, once.** In 0.2.0 the approved run could not be resumed. A rejected pause still cannot be. Saving a snapshot over one that was already approved or rejected now fails.
- **A side effect's result is tied to the worker that ran it.** When `Persistence.prepare_side_effect` tells the caller to execute a `status_lookup` side effect, it also answers `claim_token`. Pass it to `finish_side_effect`: the result is refused once another worker has the claim. A `finish_side_effect` without it is checked against the claim of its `Persistence` object, so it cannot tell apart two workers that share the object. `SideEffect.execute` passes the token itself.
- **A `Persistence` or approval resume call refuses a value of the wrong type** with `invalid_type` and writes nothing; `None` or `null` still means not given.
  In 0.2.0 the value was replaced by the default: `save_message` stored an empty message for a `content` that is not a string, filed one under an empty id
  for such a `session_id`, `path` of `Persistence` gave a store in memory, and a resume dropped an `expected_revision` that is not an integer.
- With a host storage connector, a save of an approval snapshot that crosses a resume of it is refused, or the resume is.
- An approval snapshot whose `data_handles` cannot be read is refused when it is resumed.
- A store of async jobs in memory keeps the latest 1,000 jobs that ended, and every running one.
- **An event bus limits the inbox messages that wait for their agent.** It keeps its last 10,000 events for `history` and the inboxes (0.2.0 kept every event), and a message an agent has not read stays in its inbox until it is read. One inbox
  holds at most 1,000 waiting messages and 10 MiB of payloads (the default limits of a mailbox), and all the inboxes of a bus together at most 10,000 messages and 64 MiB. A publish over a limit (`publish`,
  `publish_batch`, the `send_message` and `publish_event` tools) fails with the error of a full mailbox (`Queue capacity reached`), and nothing is kept or delivered; a batch is published whole or not at all.
  A message stops waiting when it is handed to its agent: `inbox` returns it (unread only, `check_inbox`; every message; or those since a time, only the ones returned), `poll` takes it from a subscription whose pattern
  is exactly `inbox.<agent>`, or `callback_plan` is asked for that topic while a callback is registered for exactly that pattern. Wider patterns (`*`, `inbox.*`), `history`, and messages still in a subscription's buffer
  or dropped by a lagging one hand over nothing. A message handed over and not read stays unread; of those older than the events the bus keeps, the oldest are dropped when an inbox holds more than 1,000 or 10 MiB of them,
  or the bus more than 10,000 or 64 MiB. 0.2.0 had no limit.
- **`publish_batch` refuses a member an event draft does not have** (`event_id`, `source`, `timestamp`): `invalid_argument`, unknown option. 0.2.0 ignored them. To publish an event read from the history again, pass its
  `topic` and its `payload` as `payload_text`; it gets a new `event_id`.
- A durable mailbox keeps its tenant's backlog count right while messages are sent, removed and the mailbox is opened at the same time. 0.2.0 could count too little and let a tenant pass its byte limit.
  `max_tenant_backlog_bytes` counts the tenant's mailboxes that this process has open, with the rows of all processes in them; a mailbox that only another
  process has open is not counted. Beside its database (and SQLite's `-wal` and `-shm` files) a durable mailbox with a `tenant_id` now has
  `<file>.send-lock`, with the database's access rights.

#### Errors and values, by language

- **Debug text hides credentials** (0.2.0 hid none). Members that hold a credential, or an object that can hold one, are shown by their names with `<redacted>`: also model configurations, subagents, MCP servers and their `url`, `webhook_url`, and the
  agent inside a session or run request. `base_url`, a remote agent's `url`, an OTLP `endpoint` and an MCP server's `command` and `args` are still shown, so keep credentials out of them. What is sent does not change.
- **A member no one declares** (`A2aRouter(max_mesages=5)`, `Agent(modle="x")`, `new ish.Agent({ modle: "x" })`, an unknown key of a request or of a rule) is refused with `invalid_argument`, `unknown option '<name>'`, in Python and TypeScript alike; Rust refuses it, before anything else of the call. The error's details have the `name` and, where the member is nested, its `path`; the message goes on with `; options are [...]` where the list of names is a public one (a model configuration, a host tool or sub-agent toggle). 0.2.0 ignored some of these silently; a Python keyword or class member it did not declare raised `TypeError`. A workflow node or condition with an unknown member was already `invalid_argument` in 0.2.0, with another message (`node has an unknown member`, `condition has an unexpected member`); all of them now start `unknown option '<name>'`.
- **`null` no longer resets an agent's setting for one run** (TypeScript, in plain JavaScript or without `strictNullChecks`; no declared type allows it).
  0.2.0 laid a `null` of the run's options over the agent's value: `agent.run(prompt, { model: null })` ran with Rust's default model instead of the
  agent's, likewise `model_config: null` and `max_turns: null` (20 turns), and `tools: null` threw a `TypeError`. 0.2.1 reads `null` as not given, so
  the agent's value stays. For another value in one run, give it (`{ max_turns: 20 }`, `{ tools: [] }` for no tools); for the default, use an agent
  built without the setting. Python (`None`), Go, C#, Java and Rust never sent a `null`: nothing changes there. The layers of the C ABI
  (`agent.request.layer`) are read the same way: a `null` in a member the request declares is left out. A member it does not declare, such as
  `temperature` or `source_data`, is kept as written, `null` included, so it still replaces the lower layer's; a run reads neither.
- **`eval.suite` with `captures`** (`Evaluation.suite` in the SDKs) takes its cases as they are declared, with the assertions under `expected` and
  `tags` beside it. 0.2.0 refused `expected` and `tags` there, and took assertions only beside `input`, which the declared case does not have; those are now
  refused. Assertions beside `input` belong to `eval.run.prepare`.
- **A claimed save** (`eval.run.save_claimed`, a raw call) takes a whole artifact: one without `input_sha256`, `report_sha256`, `aggregate` or `cases` is `invalid_argument` naming the member (before: its version and `source_cases` were enough). Their values are still not read.
- **An evaluation artifact stored by 0.2.0** is still taken by save, replay, the quality gate, diff and aggregate: a message whose `content` is text is read as one text part, and one without `content` as no parts. The observed cases given to `eval.suite` and `eval.diff` are read the same way. The artifact is not rewritten and its hashes stay as they
  are.
- **`safety_assertions` are run wherever a case with them is taken.** `eval.suite` (`Evaluation.suite`) evaluates them: a case that fails one has `passed: false`, a `failure_reasons` entry `Safety assertion failed: <description>`, and counts as failed in `aggregate`. 0.2.0 took them there and did not run them, so a case could pass a suite while its check failed; only the quality gate ran them. A check of another kind or with another member is now `invalid_argument` from the suite as well. `EvalCase` declares `safety_assertions`: `eval.replay_artifact` returns them (before, it refused the artifact the suite had made from such a case), and `eval.validate_cases`, `eval.run.prepare`, `eval.case` and a claimed run take and run them. `eval.case` also refuses a member of its `case` that is no assertion (before: ignored).
  An artifact 0.2.0 made with a safety check that fails no longer matches its cases: replay, the quality gate, diff, save and aggregation refuse it. Run `eval.suite` again.
- **A gated tool is not served to an MCP client.** `McpServer` refuses a tool that sets `requires_approval`, `requires_skill` or
  `skills`, or `exposed_to_model` false, with `invalid_argument`. 0.2.0 served it and ran it without the gate. See
  [serve tools](./integrations/protocols/mcp#serve-tools).
- A `*_handle` member of a run or tool written as JSON that is not a string is refused with `invalid_type`; it was read as absent.
- A range, pattern, path, section, content or size that the context store or a document index cannot take is `invalid_argument`
  (0.2.0: `unclassified_error`). The refusal of a value over a key's ceiling now ends `Write less to this key: split the
  content over several keys.`
- In Go, a closed object that a request holds, such as a `Skills` on a `Tool`, fails the call with `handle_closed`. Where the agent and a run's options both hold a closed object, the agent's is reported.
- A typed error a handler raises reports the same details in every SDK: the members of its code's class, so a wrongly typed or unlisted member is dropped. An error whose message cannot be read keeps its details.
- An error a handler raises without a message is named by its class in every SDK.
- The `host_callback_failed` error of a tool failure reported without a `code` no longer carries the report's `details`.
- **Only the declaration makes a function asynchronous** in Python: `async def`, `AsyncTool` or `AsyncSubagent`. An `is_async` attribute set on a function is ignored.
- **Text is sent as it is.** In TypeScript, Go, C# and Rust, a text or a member name such as `"\0ish:NaN\0"` was rewritten on the way to Rust; it no longer is.
- **A property of a handle** (`warnings()`, `close_warnings()`, `id()`) is read in Python and TypeScript from the answer Rust keeps, as in the other SDKs: each read is a new value, and a change to a list read before is not seen by the next read.
- **TypeScript callbacks** of `on_event`, `on_lifecycle`, a model handler and a storage connector get their request as its declared type, as in the other SDKs: a member Rust sent as null and the type calls optional is `undefined` (`chunk` of a lifecycle request was `null`).
- A text with a lone surrogate is refused with the same message in Python, TypeScript, C# and Java, in a request and in what a handler answers. A handler's error whose message holds one is reported with U+FFFD in its place.
- **C#: what an error and a value hold.** An error's typed `Details` are read afresh on each access, as in Java; 0.2.0 kept one record, so what a caller set on it showed again. An explicit `null` of a struct that is a map value is sent again when the value it came in is; it was left out.
- **Java: a failed asynchronous pull.** A subscriber's `onError` and the future of `nextAsync` receive the `IshError` itself; 0.2.0 handed on a `CompletionException` around it.
- **Typed error details are all or nothing for the required members.** When a member an error type requires is missing or of the wrong kind, there are no typed details and reading them raises nothing: `None` in Python,
  `undefined` in TypeScript, `null` in C# and Java, a nil `Details` in Go. In the Rust crate `details` of an error class with documented members is now `Option<...Details>` (for example `BudgetExceededError::details:
  Option<BudgetExceededDetails>`; `BudgetExceededError::new` still takes the record), so read it with `details.as_ref()`. The raw details stay readable on the error (see the next item).
  `details` is the typed record and is only on the classes whose code documents members, in all six SDKs; `IshError.details` is gone (the raw object has its own name, next item). A complete record is as before, optional members left unset. In the Rust crate a required member holding zero or an empty text is now sent
  (`BudgetExceededError::new` with `total_cost_usd: 0.0` used to leave it out). The C function `ish_ffi_error_details` answers `{"details": ...}` with `null` in that case, without `required` and `members`.
- **A typed error you make yourself keeps your record.** `details` of an error you built (`BudgetExceededError("m", details)` and its forms) is that record, as given, also when a required member is missing;
  building it needs no native library. Python, C# and Java used to have Rust write the record in the constructor (with no library it raised the loader's error) and to answer `details` from that writing.
  The raw details are written from the record when they are read, or when the error is raised in a handler, so a change to the record before then is seen.
- **The raw details have a name in all six SDKs:** `error.raw_details` (Python), `error.rawDetails` (TypeScript), `RawDetails` (C#), `RawDetails()` (Go, returning the map and an error),
  `raw_details()` (Rust) and `getRawDetails()` (Java). Every class and the base error have it, and it is the only name of the raw object: `details` is no longer on the base error or on a class without documented members (Python `error.details`, TypeScript `error.details`, the Go field and the Rust `details` of those classes are removed; no alias). In C# `IshException.Details` is renamed to `RawDetails`; the typed `Details` of an error class is unchanged. In Go the field `errors.Error.Details`
  is replaced by the method `RawDetails()`. In Rust `raw_details()` returns `Result<serde_json::Map<String, serde_json::Value>, Error>` (0.2.0 returned a reference; see the next item).
  In Go, assigning a typed error's `Details` replaces its record: raw details and a handler's report are written from what `Details` holds.
- **The raw details of a typed error you made** are what Rust's encoder answers for the record, as in a request: a record that holds `NaN`, an infinity or a lone surrogate is refused with `invalid_argument`
  (0.2.0 wrote its own text for it). In the Rust crate, `raw_details()` carries that refusal in its `Result`: add `?`, and drop a `.clone()` where the map was copied. Raised in a tool, such an error keeps its code and message and
  arrives without details; an `approval_required` one ends the call instead (below). TypeScript is the same: `rawDetails` of an error you made is Rust's writing of the record (it returned the object itself, unchanged).
- **An integer detail that arrives as a whole float** (`7.0`) is the integer `7` in the typed details and in what a failure your host reports carries, inside the records `spent`, `action`, `history` and `approvals` too. The raw details of an error from Rust are what Rust sent. A record you made is returned as you gave it.
- **A host callback that raises `approval_required` with a `spent`, `action`, `history` or `approvals` Rust cannot read**, or with details that cannot be written, ends the call with `host_callback_failed`; the message names the member. No pause is taken, so no budget starts again unseen. A tool's `tool_errors` does not change this. A `spent` with a negative amount cannot be read, as a request's `spent` cannot. An `action` needs a `name`; `arguments` left out or null are none, in `action` and in each entry of `approvals`. An absent or null record is as before. In a record that can be read, an unset member is left out, and so is a member its type does not have, at any depth.
- **The records of an `approval_required` your handler raises** reach ish-server's `202` body, the approval hook and the webhook as the typed details read them (an `action` without `arguments` has `{}`).
- **A stored or rewritten history** (from a session's store, a host persistence object, a checkpoint, a before-model hook, the history of a snapshot being resumed, or a Rust caller of the engine) holds a tool call whose arguments are no object with `{}` (text that holds an object is read as that object), as a run does for its own calls: in the result, the events, a pause and the model's requests. 0.2.0 sent the model the value as it was. The rows a store already holds are not rewritten and not saved again. `runner.transcript.new_run_messages` and `runner.transcript.after_persisted_prefix` read your stored lists the same way. `agent.run` refuses a `history` of yours with such arguments (`invalid_type`). A history whose arguments are objects is unchanged.
- **A workflow run that pauses on a step without an action** raises `approval_required` without `action`; it raised it with an empty object.
- **Loader failures:** a member of an error's details that its type does not document, or one of another kind, is left out of the typed `details` in Python (undocumented) and Go (both); the raw details keep it.
- **The details of a loader failure** (`NativeLibraryError`: `path`, `symbol`, versions) can be read with no library loaded. Python, C# and Java raised the loader failure again on reading them.
- **A model configuration given `null`** (`ModelConfig(None)` in Python, `new ModelConfig(null)` in TypeScript) is given nothing: both make the empty configuration and both still refuse an unknown option. Python raised `TypeError` before. A second argument (`new ModelConfig(null, 123)`) is refused with `invalid_argument` in both.

#### Servers and `ish code`

- **A slow key store is said.** `ish code` says after 3 seconds that it is waiting for the system's key store, and how to go on without it; before, it waited up to 30 seconds (reading) or 2 minutes (changing) without a word.
- **`ish-server` approvals and side effects:** `POST /api/approvals/{id}/resolve` answers 409 when the approved run is being resumed, was already resumed, or must be reconciled first (0.2.0 answered 200). It and `POST /api/side-effects/{id}/reconcile` answer 500 when the database fails (0.2.0 answered 404 and 409). Error bodies carry `error`. The change and its audit entry are saved together, so a refused request leaves no audit entry.
- `/stream` of the agent server answers 405 with `Allow: GET, POST` to any other method; it ran the agent for `PUT` or `DELETE`, and answered `HEAD` with 404.
- A login or logout that the system's credential store did not answer stays pending: a later change of the same key waits for it and fails, saying so, until the
  store has answered, so a late answer cannot bring back a key that was removed.
- **The interactive session of `ish code`** is a client of a stored session, like an editor over ACP:
  - The conversation is stored (`sessions.db`, in `--config-dir` when it is given) and `ish code --resume ID` goes on with it; before, it ended with the process. Delete it with `session/delete` over ACP.
  - `/clear` starts a new session and leaves the old one stored; before, the messages were gone.
  - In `ask` mode the answer is read from the input also when that is not a terminal: the next piped line answers. Before, such a call was always refused. A call that has no preview is shown by its arguments; before, it was refused unseen.
  - The agent can ask a question and, with the new `--mode plan`, present a plan; both are answered at the prompt. A refused `--mode` of `ish code` or `serve-acp` names `plan` among the modes.
  - A turn that failed or was cancelled stays in the conversation as far as it came; before, a failed one was left out. `/undo` still takes it out.
  - A command refuses words after it that it does not take (`/status now`); before, they were ignored. `/clear`, `/help` and `/history` still ignore them.
  - Each turn starts with a new context store and `--planner` plan, so `/context` shows what a turn starts with.
  - The log of a background job is in ish's temporary folder for jobs, not beside the `--db` database.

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

	cancellation := must(ish.NewCancellation())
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
