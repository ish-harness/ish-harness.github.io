---
title: 0.2.1 public API changes
description: Facades, operations and declarations changed since 0.2.0.
---

# 0.2.1 public API changes

Use this reference alongside the [migration guide](./migration). The tables give Python names except where
a language is specified. A dash indicates a new or removed declaration.

## 5. Facades and runtime classes (generated)


### `AgentsMd`

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| `AgentsMd(**options: Unpack[types._AgentsMdCreateRequestOptions])` | `AgentsMd(**options: Unpack[types._AgentsMdCreateRequestOptions])` | unchanged signature; the constructor runs the creator and raises at construction |
| `AgentsMd.append(content: str, /) -> None` | `AgentsMd.append(content: str, /) -> None` | unchanged |
| `AgentsMd.append_pitfall(pitfall: str, /, **options: Unpack[types._AgentsMdAppendPitfallRequestOptions]) -> None` | `AgentsMd.append_pitfall(pitfall: str, /, **options: Unpack[types._AgentsMdAppendPitfallRequestOptions]) -> None` | unchanged |
| `AgentsMd.close() -> None` | `AgentsMd.close() -> None` | unchanged |
| `AgentsMd.load() -> str` | `AgentsMd.load() -> str` | unchanged |
| `AgentsMd.path -> str \| None` | `AgentsMd.path() -> str \| None` | now a method (was a property) |

### `Context`

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| `Context(**options: Unpack[types._ContextCreateRequestOptions])` | `Context(**options: Unpack[types._ContextCreateRequestOptions])` | unchanged signature; the constructor runs the creator and raises at construction |
| `Context.append(key: str, content: str, /, **options: Unpack[types._ContextAppendRequestOptions]) -> int` | `Context.append(key: str, content: str, /, **options: Unpack[types._ContextAppendRequestOptions]) -> int` | unchanged |
| `Context.check_storage_path(filename: str, /, **options: Unpack[types._ContextCheckStoragePathRequestOptions]) -> str` | `Context.check_storage_path(filename: str, /, **options: Unpack[types._ContextCheckStoragePathRequestOptions]) -> str` | unchanged |
| `Context.clear() -> None` | `Context.clear() -> None` | unchanged |
| `Context.close() -> None` | `Context.close() -> None` | unchanged |
| `Context.compare_document(key: str, queries: list[types.DocumentQuery], /, **options: Unpack[types._ContextDocumentCompareRequestOptions]) -> str` | `Context.compare_document(key: str, queries: list[types.DocumentQuery], /, **options: Unpack[types._ContextDocumentCompareRequestOptions]) -> str` | unchanged |
| `Context.delete(key: str, /, **options: Unpack[types._ContextDeleteRequestOptions]) -> types.ContextDeleteResponse` | `Context.delete(key: str, /, **options: Unpack[types._ContextDeleteRequestOptions]) -> types.ContextDeleteResponse` | unchanged |
| `Context.document_stats(key: str, /) -> types.ContextDocumentStatsResponse` | `Context.document_stats(key: str, /) -> types.ContextDocumentStatsResponse` | unchanged |
| `Context.get(key: str, /) -> types.ContextEntry \| None` | `Context.get(key: str, /) -> types.ContextEntry \| None` | unchanged |
| `Context.grep(key: str, pattern: str, /, **options: Unpack[types._ContextGrepRequestOptions]) -> list[types.GrepMatch]` | `Context.grep(key: str, pattern: str, /, **options: Unpack[types._ContextGrepRequestOptions]) -> list[types.GrepMatch]` | unchanged |
| `Context.has(key: str, /) -> bool` | `Context.has(key: str, /) -> bool` | unchanged |
| `Context.inspect_document(key: str, /) -> str` | `Context.inspect_document(key: str, /) -> str` | unchanged |
| `Context.list() -> list[types.ContextEntry]` | `Context.list() -> list[types.ContextEntry]` | unchanged |
| `Context.list_text() -> str` | `Context.list_text() -> str` | unchanged |
| `Context.patch(key: str, path: str, content: Any, /, **options: Unpack[types._ContextPatchRequestOptions]) -> int` | `Context.patch(key: str, path: str, content: Any, /, **options: Unpack[types._ContextPatchRequestOptions]) -> int` | unchanged |
| `Context.project(key: str, path: str, /) -> str` | `Context.project(key: str, path: str, /) -> str` | unchanged |
| `Context.prompt_text(**options: Unpack[types._ContextPromptRequestOptions]) -> str` | `Context.prompt_text(**options: Unpack[types._ContextPromptRequestOptions]) -> str` | unchanged |
| `Context.read_bytes(key: str, /, **options: Unpack[types._ContextReadBytesRequestOptions]) -> types.ByteSlice \| None` | `Context.read_bytes(key: str, /, **options: Unpack[types._ContextReadBytesRequestOptions]) -> types.ByteSlice \| None` | unchanged |
| `Context.read_document(key: str, /, **options: Unpack[types._ContextDocumentReadRequestOptions]) -> str` | `Context.read_document(key: str, /, **options: Unpack[types._ContextDocumentReadRequestOptions]) -> str` | unchanged |
| `Context.read_file(filename: str, /, **options: Unpack[types._ContextFileReadRequestOptions]) -> types.ContextFileReadResponse` | `Context.read_file(filename: str, /, **options: Unpack[types._ContextFileReadRequestOptions]) -> types.ContextFileReadResponse` | unchanged |
| `Context.read_lines(key: str, /, **options: Unpack[types._ContextReadLinesRequestOptions]) -> types.LineSlice \| None` | `Context.read_lines(key: str, /, **options: Unpack[types._ContextReadLinesRequestOptions]) -> types.LineSlice \| None` | unchanged |
| `Context.read_text(key: str, /, **options: Unpack[types._ContextReadFormattedRequestOptions]) -> str` | `Context.read_text(key: str, /, **options: Unpack[types._ContextReadFormattedRequestOptions]) -> str` | unchanged |
| `Context.replace_lines(key: str, replacement: str, /, **options: Unpack[types._ContextReplaceLinesRequestOptions]) -> int` | `Context.replace_lines(key: str, replacement: str, /, **options: Unpack[types._ContextReplaceLinesRequestOptions]) -> int` | unchanged |
| `Context.search_document(key: str, query: str, /, **options: Unpack[types._ContextDocumentSearchRequestOptions]) -> str` | `Context.search_document(key: str, query: str, /, **options: Unpack[types._ContextDocumentSearchRequestOptions]) -> str` | unchanged |
| `Context.search_text(key: str, query: str, /, **options: Unpack[types._ContextSearchFormattedRequestOptions]) -> str` | `Context.search_text(key: str, query: str, /, **options: Unpack[types._ContextSearchFormattedRequestOptions]) -> str` | unchanged |
| `Context.section(key: str, /, **options: Unpack[types._ContextSectionRequestOptions]) -> str` | `Context.section(key: str, /, **options: Unpack[types._ContextSectionRequestOptions]) -> str` | unchanged |
| `Context.sections(key: str, /) -> str` | `Context.sections(key: str, /) -> str` | unchanged |
| `Context.set(key: str, value: Any, /, **options: Unpack[types._ContextSetRequestOptions]) -> types.ContextSetResponse` | `Context.set(key: str, value: Any, /, **options: Unpack[types._ContextSetRequestOptions]) -> types.ContextSetResponse` | unchanged |
| `Context.storage_directory -> str \| None` | `Context.storage_directory() -> str \| None` | now a method (was a property): `storage_directory()` in every SDK |
| `Context.write_file(filename: str, content: str, /, **options: Unpack[types._ContextFileWriteRequestOptions]) -> types.ContextFileWriteResponse` | `Context.write_file(filename: str, content: str, /, **options: Unpack[types._ContextFileWriteRequestOptions]) -> types.ContextFileWriteResponse` | unchanged |

### `EventBus`

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| `EventBus(**options: Unpack[types._EventsCreateRequestOptions])` | `EventBus(**options: Unpack[types._EventsCreateRequestOptions])` | unchanged signature; the constructor runs the creator and raises at construction |
| `EventBus.callback_plan(topic: str, /) -> list[types.CallbackPlan]` | `EventBus.callback_plan(topic: str, /) -> list[types.CallbackPlan]` | unchanged |
| `EventBus.clear_history() -> None` | `EventBus.clear_history() -> None` | unchanged |
| `EventBus.close() -> None` | `EventBus.close() -> None` | unchanged |
| `EventBus.history() -> list[types.BusEvent]` | `EventBus.history() -> list[types.BusEvent]` | unchanged |
| `EventBus.inbox(agent: str, /, **options: Unpack[types._EventsInboxRequestOptions]) -> list[types.BusEvent]` | `EventBus.inbox(agent: str, /, **options: Unpack[types._EventsInboxRequestOptions]) -> list[types.BusEvent]` | unchanged |
| `EventBus.matches_topic(topic: str, pattern: str, /) -> bool` | `EventBus.matches_topic(topic: str, pattern: str, /) -> bool` | unchanged |
| `EventBus.poll(subscription: str, /, *, cancellation: Cancellation \| None=None, **options: Unpack[types._EventsPollRequestOptions]) -> types.EventsPollResponse` | `EventBus.poll(subscription: str, /, *, cancellation: Cancellation \| None=None, **options: Unpack[types._EventsPollRequestOptions]) -> types.EventsPollResponse` | unchanged |
| `EventBus.publish(topic: str, payload: Any, /, **options: Unpack[types._EventsPublishRequestOptions]) -> types.EventsPublishResponse` | `EventBus.publish(topic: str, payload: Any, /, **options: Unpack[types._EventsPublishRequestOptions]) -> types.EventsPublishResponse` | unchanged |
| `EventBus.publish_batch(events: list[types.EventDraft], /, **options: Unpack[types._EventsPublishBatchRequestOptions]) -> types.EventsPublishBatchResponse` | `EventBus.publish_batch(events: list[types.EventDraft], /, **options: Unpack[types._EventsPublishBatchRequestOptions]) -> types.EventsPublishBatchResponse` | unchanged |
| `EventBus.register_callback(callback_id: str, /, **options: Unpack[types._EventsCallbackRegisterRequestOptions]) -> str` | `EventBus.register_callback(callback_id: str, /, **options: Unpack[types._EventsCallbackRegisterRequestOptions]) -> str` | unchanged |
| `EventBus.subscribe(pattern: str, /) -> str` | `EventBus.subscribe(pattern: str, /) -> str` | unchanged |
| `EventBus.topic_grammar -> types.TopicGrammar \| None` | `EventBus.topic_grammar() -> types.TopicGrammar \| None` | now a method (was a property) |
| `EventBus.unregister_callback(registration_id: str, /) -> bool` | `EventBus.unregister_callback(registration_id: str, /) -> bool` | unchanged |
| `EventBus.unsubscribe(subscription: str, /) -> bool` | `EventBus.unsubscribe(subscription: str, /) -> bool` | unchanged |

### `McpClient`

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| `McpClient(**options: Unpack[types._McpTransportStartRequestOptions])` | `McpClient(**options: Unpack[types._McpTransportStartRequestOptions])` | unchanged signature; the constructor runs the creator and raises at construction |
| `McpClient.call_tool(name: str, /, **options: Unpack[types._McpTransportCallToolRequestOptions]) -> str` | `McpClient.call_tool(name: str, /, **options: Unpack[types._McpTransportCallToolRequestOptions]) -> types.McpTransportCallToolResponse` | returns a record (`text`, the tool's text as before; `parts`, its content in order, images included) instead of a string, in every SDK |
| `McpClient.close() -> None` | `McpClient.close() -> None` | unchanged |
| `McpClient.notify(method: str, /, *, cancellation: Cancellation \| None=None, **options: Unpack[types._McpTransportNotifyRequestOptions]) -> None` | `McpClient.notify(method: str, /, *, cancellation: Cancellation \| None=None, **options: Unpack[types._McpTransportNotifyRequestOptions]) -> None` | unchanged |
| `McpClient.prompt(name: str, /, **options: Unpack[types._McpTransportGetPromptRequestOptions]) -> Any` | `McpClient.prompt(name: str, /, **options: Unpack[types._McpTransportGetPromptRequestOptions]) -> Any` | unchanged |
| `McpClient.prompts() -> list[Any]` | `McpClient.prompts() -> list[Any]` | unchanged |
| `McpClient.read_resource(uri: str, /) -> Any` | `McpClient.read_resource(uri: str, /) -> Any` | unchanged |
| `McpClient.request(method: str, /, **options: Unpack[types._McpTransportRequestRequestOptions]) -> Any` | `McpClient.request(method: str, /, **options: Unpack[types._McpTransportRequestRequestOptions]) -> Any` | unchanged |
| `McpClient.resources() -> list[Any]` | `McpClient.resources() -> list[Any]` | unchanged |
| `McpClient.tools() -> list[Any]` | `McpClient.tools() -> list[Any]` | unchanged |
| `McpClient.transport -> types.McpTransportKind \| None` | `McpClient.transport() -> types.McpTransportKind \| None` | now a method (was a property) |

### `OtelExporter`

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| `OtelExporter(**options: Unpack[types._OtelExporterCreateRequestOptions])` | `OtelExporter(**options: Unpack[types._OtelExporterCreateRequestOptions])` | unchanged signature; the constructor runs the creator and raises at construction |
| `OtelExporter.close() -> None` | `OtelExporter.close() -> None` | unchanged |
| `OtelExporter.describe() -> types.OtelExporterDescribeResponse` | `OtelExporter.describe() -> types.OtelExporterDescribeResponse` | unchanged |
| `OtelExporter.disabled -> bool \| None` | `OtelExporter.disabled() -> bool \| None` | now a method (was a property) |
| `OtelExporter.endpoint -> str \| None` | `OtelExporter.endpoint() -> str \| None` | now a method (was a property) |
| `OtelExporter.export_to_memory -> bool \| None` | `OtelExporter.export_to_memory() -> bool \| None` | now a method (was a property) |
| `OtelExporter.exported_spans() -> types.OtelExporterSpansResponse` | `OtelExporter.exported_spans() -> types.OtelExporterSpansResponse` | unchanged |
| `OtelExporter.genai_enabled -> bool \| None` | `OtelExporter.genai_enabled() -> bool \| None` | now a method (was a property) |
| `OtelExporter.observer(**options: Unpack[types._OtelExporterObserverRequestOptions]) -> types.LifecycleObserver` | `OtelExporter.observer(**options: Unpack[types._OtelExporterObserverRequestOptions]) -> types.LifecycleObserver` | unchanged |
| `OtelExporter.preset -> str \| None` | `OtelExporter.preset() -> str \| None` | now a method (was a property) |
| `OtelExporter.service_name -> str \| None` | `OtelExporter.service_name() -> str \| None` | now a method (was a property) |
| `OtelExporter.trace_export_data -> str \| None` | `OtelExporter.trace_export_data() -> str \| None` | now a method (was a property) |

### `Persistence`

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| `Persistence(**options: Unpack[types._PersistenceCreateRequestOptions])` | `Persistence(**options: Unpack[types._PersistenceCreateRequestOptions])` | unchanged signature; the constructor runs the creator and raises at construction |
| `Persistence.await_durable_ack(seq: int, /, **options: Unpack[types._PersistenceAwaitDurableAckRequestOptions]) -> types.PersistenceAwaitDurableAckResponse` | `Persistence.await_durable_ack(seq: int, /, **options: Unpack[types._PersistenceAwaitDurableAckRequestOptions]) -> types.PersistenceAwaitDurableAckResponse` | unchanged |
| `Persistence.close() -> None` | `Persistence.close() -> None` | unchanged |
| `Persistence.db_path -> str \| None` | `Persistence.db_path() -> str \| None` | now a method (was a property) |
| `Persistence.finish_side_effect(intent_id: str, /, **options: Unpack[types._PersistenceSideEffectFinishRequestOptions]) -> None` | `Persistence.finish_side_effect(intent_id: str, /, **options: Unpack[types._PersistenceSideEffectFinishRequestOptions]) -> None` | unchanged |
| `Persistence.finish_trace(trace_id: str, /, **options: Unpack[types._PersistenceTraceFinishRequestOptions]) -> None` | `Persistence.finish_trace(trace_id: str, /, **options: Unpack[types._PersistenceTraceFinishRequestOptions]) -> None` | unchanged |
| `Persistence.flush() -> int` | `Persistence.flush() -> int` | unchanged |
| `Persistence.intent(intent_id: str, /) -> types.StoredSideEffectIntent \| None` | `Persistence.intent(intent_id: str, /) -> types.StoredSideEffectIntent \| None` | unchanged |
| `Persistence.intent_by_idempotency_key(idempotency_key: str, /) -> types.StoredSideEffectIntent \| None` | `Persistence.intent_by_idempotency_key(idempotency_key: str, /) -> types.StoredSideEffectIntent \| None` | unchanged |
| `Persistence.journal_mode() -> types.WalMode` | `Persistence.journal_mode() -> types.WalMode` | unchanged |
| `Persistence.prepare_side_effect(intent: Any, /) -> types.PersistenceSideEffectPrepareResponse` | `Persistence.prepare_side_effect(intent: Any, /) -> types.PersistenceSideEffectPrepareResponse` | unchanged |
| `Persistence.save_intent(intent: types.SideEffectIntent, /) -> int` | `Persistence.save_intent(intent: types.SideEffectIntent, /) -> int` | unchanged |
| `Persistence.save_session_message(session_id: str, /, **options: Unpack[types._PersistenceSessionSaveMessageRequestOptions]) -> None` | `Persistence.save_session_message(session_id: str, /, **options: Unpack[types._PersistenceSessionSaveMessageRequestOptions]) -> None` | unchanged |
| `Persistence.save_snapshot(snapshot_id: str, payload: Any, /, **options: Unpack[types._PersistenceSnapshotSaveRequestOptions]) -> None` | `Persistence.save_snapshot(snapshot_id: str, payload: Any, /, **options: Unpack[types._PersistenceSnapshotSaveRequestOptions]) -> None` | unchanged |
| `Persistence.save_span(span_id: str, trace_id: str, name: str, /, **options: Unpack[types._PersistenceSpanLogRequestOptions]) -> None` | `Persistence.save_span(span_id: str, trace_id: str, name: str, /, **options: Unpack[types._PersistenceSpanLogRequestOptions]) -> None` | unchanged |
| `Persistence.save_step(workflow_id: str, step_name: str, /, **options: Unpack[types._PersistenceStepSaveRequestOptions]) -> str` | `Persistence.save_step(workflow_id: str, step_name: str, /, **options: Unpack[types._PersistenceStepSaveRequestOptions]) -> str` | unchanged |
| `Persistence.session_messages(session_id: str, /) -> list[types.StoredMessage]` | `Persistence.session_messages(session_id: str, /) -> list[types.StoredMessage]` | unchanged |
| `Persistence.snapshot(snapshot_id: str, /) -> types.PersistenceSnapshotGetResponse` | `Persistence.snapshot(snapshot_id: str, /) -> types.PersistenceSnapshotGetResponse` | unchanged |
| `Persistence.spans(trace_id: str, /) -> list[types.Span]` | `Persistence.spans(trace_id: str, /) -> list[types.Span]` | unchanged |
| `Persistence.spans_by_trace() -> list[types.TraceSpans]` | `Persistence.spans_by_trace() -> list[types.TraceSpans]` | unchanged |
| `Persistence.start_trace(trace_id: str, /, **options: Unpack[types._PersistenceTraceStartRequestOptions]) -> None` | `Persistence.start_trace(trace_id: str, /, **options: Unpack[types._PersistenceTraceStartRequestOptions]) -> None` | unchanged |
| `Persistence.step(snapshot_id: str, /) -> types.StepRecord \| None` | `Persistence.step(snapshot_id: str, /) -> types.StepRecord \| None` | unchanged |
| `Persistence.step_result(workflow_id: str, step_name: str, /, **options: Unpack[types._PersistenceStepResultRequestOptions]) -> types.StepResultRecord \| None` | `Persistence.step_result(workflow_id: str, step_name: str, /, **options: Unpack[types._PersistenceStepResultRequestOptions]) -> types.StepResultRecord \| None` | unchanged |
| `Persistence.traces(**options: Unpack[types._PersistenceTraceListRequestOptions]) -> list[types.TraceSummary]` | `Persistence.traces(**options: Unpack[types._PersistenceTraceListRequestOptions]) -> list[types.TraceSummary]` | unchanged |
| `Persistence.update_intent_status(intent_id: str, status: types.SideEffectStatus, /, **options: Unpack[types._PersistenceIntentUpdateRequestOptions]) -> int` | `Persistence.update_intent_status(intent_id: str, status: types.SideEffectStatus, /, **options: Unpack[types._PersistenceIntentUpdateRequestOptions]) -> int` | unchanged |
| `Persistence.workflows(**options: Unpack[types._PersistenceWorkflowListRequestOptions]) -> list[types.WorkflowSummary]` | `Persistence.workflows(**options: Unpack[types._PersistenceWorkflowListRequestOptions]) -> list[types.WorkflowSummary]` | unchanged |
| — | `Persistence.warnings() -> list[types.Warning] \| None` | new: what opening the store could not do to keep its files readable by their owner only (`store_not_private`); empty when nothing went wrong |

### `Sandbox`

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| `Sandbox(**options: Unpack[types._SandboxCreateRequestOptions])` | `Sandbox(**options: Unpack[types._SandboxCreateRequestOptions])` | new options `container` (a container on this machine) and `backend` (a `SandboxBackend`); the constructor runs the creator and raises at construction |
| `Sandbox.assess_profile(profile: Any, capabilities: Any, /) -> types.SandboxAssessResponse` | `Sandbox.assess_profile(profile: Any, capabilities: Any, /) -> types.SandboxAssessResponse` | unchanged |
| `Sandbox.close() -> None` | `Sandbox.close() -> None` | unchanged |
| — | `Sandbox.close_warnings() -> list[types.Warning] \| None` | new: what closing the sandbox could not clean up (the `warnings` of `HandleCloseResponse`, such as a process it left running); None before the close and when there is none |
| `Sandbox.delete(path: str, /, **options: Unpack[types._SandboxDeleteRequestOptions]) -> str` | `Sandbox.delete(path: str, /, **options: Unpack[types._SandboxDeleteRequestOptions]) -> str` | unchanged |
| — | `Sandbox.download_files(paths: list[str], /, **options: Unpack[types._SandboxDownloadFilesRequestOptions]) -> list[types.SandboxFile]` | new: reads files out of the sandbox as bytes, one entry per path, each with its own `error` |
| `Sandbox.edit_file(path: str, target: str, /, **options: Unpack[types._SandboxEditFileRequestOptions]) -> str` | `Sandbox.edit_file(path: str, target: str, /, **options: Unpack[types._SandboxEditFileRequestOptions]) -> str` | unchanged |
| `Sandbox.execute(command: str, /, *, cancellation: Cancellation \| None=None, **options: Unpack[types._SandboxExecuteRequestOptions]) -> str` | `Sandbox.execute(command: str, /, *, cancellation: Cancellation \| None=None, **options: Unpack[types._SandboxExecuteRequestOptions]) -> str` | new option `session_id`: whose sandbox is meant when each session has one |
| `Sandbox.glob(**options: Unpack[types._SandboxGlobRequestOptions]) -> str` | `Sandbox.glob(**options: Unpack[types._SandboxGlobRequestOptions]) -> str` | unchanged |
| `Sandbox.grep(query: str, /, **options: Unpack[types._SandboxGrepRequestOptions]) -> str` | `Sandbox.grep(pattern: str, /, **options: Unpack[types._SandboxGrepRequestOptions]) -> str` | the parameter is named `pattern` |
| `Sandbox.kernel_isolation_backend -> str \| None` | `Sandbox.kernel_isolation_backend() -> str \| None` | now a method (was a property) |
| `Sandbox.list(**options: Unpack[types._SandboxLsRequestOptions]) -> str` | `Sandbox.list(**options: Unpack[types._SandboxLsRequestOptions]) -> str` | unchanged |
| `Sandbox.process_options(**options: Unpack[types._SandboxProcessOptionsRequestOptions]) -> types.SandboxProcessOptionsResponse` | `Sandbox.process_options(**options: Unpack[types._SandboxProcessOptionsRequestOptions]) -> types.SandboxProcessOptionsResponse` | unchanged |
| `Sandbox.process_output_text(**options: Unpack[types._SandboxProcessFormatRequestOptions]) -> types.SandboxProcessFormatResponse` | `Sandbox.process_output_text(**options: Unpack[types._SandboxProcessFormatRequestOptions]) -> str` | returns the text itself, as every answer with only a `text` does |
| `Sandbox.read_file(path: str, /, **options: Unpack[types._SandboxReadFileRequestOptions]) -> str` | `Sandbox.read_file(path: str, /, **options: Unpack[types._SandboxReadFileRequestOptions]) -> str` | unchanged |
| `Sandbox.resolve(path: str, /) -> str` | `Sandbox.resolve(path: str, /) -> str` | unchanged |
| `Sandbox.root_dir -> str \| None` | `Sandbox.root_dir() -> str \| None` | now a method (was a property); None for a container and an application's sandbox |
| `Sandbox.run_wasi_module(module: bytes, /, **options: Unpack[types._SandboxWasmExecuteRequestOptions]) -> types.SandboxWasmExecuteResponse` | `Sandbox.run_wasi_module(module: bytes, /, **options: Unpack[types._SandboxWasmExecuteRequestOptions]) -> types.SandboxWasmExecuteResponse` | unchanged |
| — | `Sandbox.upload_files(files: list[types.SandboxFile], /, **options: Unpack[types._SandboxUploadFilesRequestOptions]) -> list[types.SandboxFile]` | new: writes bytes into the sandbox, with the folders they lie in, one entry per file, each with its own `error` |
| — | `Sandbox.working_dir() -> str \| None` | new: where relative paths and commands start, inside the sandbox; of a folder of this machine the same as `root_dir()` |
| `Sandbox.write_file(path: str, content: str, /) -> str` | `Sandbox.write_file(path: str, content: str, /) -> str` | unchanged |

### `Scratchpad`

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| `Scratchpad(**options: Unpack[types._ScratchpadCreateRequestOptions])` | `Scratchpad(**options: Unpack[types._ScratchpadCreateRequestOptions])` | unchanged signature; the constructor runs the creator and raises at construction |
| `Scratchpad.close() -> None` | `Scratchpad.close() -> None` | unchanged |
| `Scratchpad.entries() -> types.ScratchpadExportResponse` | `Scratchpad.entries() -> types.ScratchpadExportResponse` | unchanged |
| `Scratchpad.get(key: str, /) -> types.ScratchpadGetResponse` | `Scratchpad.get(key: str, /) -> types.ScratchpadGetResponse` | unchanged |
| `Scratchpad.merge(entries: Any, /, **options: Unpack[types._ScratchpadMergeRequestOptions]) -> types.ScratchpadMergeResponse` | `Scratchpad.merge(entries: Any, /, **options: Unpack[types._ScratchpadMergeRequestOptions]) -> types.ScratchpadMergeResponse` | unchanged |
| `Scratchpad.node_id -> str \| None` | `Scratchpad.node_id() -> str \| None` | now a method (was a property) |
| `Scratchpad.set(key: str, value: Any, /, **options: Unpack[types._ScratchpadSetRequestOptions]) -> None` | `Scratchpad.set(key: str, value: Any, /, **options: Unpack[types._ScratchpadSetRequestOptions]) -> None` | unchanged |

### `AcpServer` (removed)

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| `AcpServer()` | — | removed: `Agent.serve_acp()` and `AgentSession` |
| `AcpServer.close() -> None` | — | removed with the class |
| `AcpServer.complete_turn(response: Any, /, **options: Unpack[types._AcpCompleteTurnRequestOptions]) -> types.AcpCompleteTurnResponse` | — | removed: the session runtime in Rust completes turns |
| `AcpServer.serve_rpc(request: str, tools: list[Tool], /, *, cancellation: Cancellation \| None=None) -> Any` | — | removed: `Agent.serve_acp()` serves ACP on stdin/stdout |
| `AcpServer.session_status(session_id: str, /) -> str \| None` | — | removed: `AgentSession` |

### `SandboxBackend` (new)

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| — | `SandboxBackend(**options: Unpack[types._SandboxOpenBackendRequestOptions])` | new: a sandbox the application supplies; `execute`, `upload_files` and `download_files` are required, `close`, `working_dir` and `scope` are optional |
| — | `SandboxBackend.close() -> None` | new: closes the object; a `Sandbox` made with it keeps the functions until it is closed itself |

### `AgentSession` (new)

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| — | `AgentSession.id` | new: the session id |
| — | `AgentSession.prompt` | new: `prompt(text)` returns an `AgentStream`; a prompt while a turn runs raises `turn_running` |
| — | `AgentSession.prompt_parts` | new: `prompt_parts(parts: list[PromptPart])` returns an `AgentStream` |
| — | `AgentSession.cancel` | new: cancels the running turn; the turn returns a result with `stop_reason` `cancelled` |
| — | `AgentSession.answer_permission` | new: `answer_permission(request_id, option_id)` |
| — | `AgentSession.set_mode` | new |
| — | `AgentSession.set_config` | new: returns the changed `ConfigOption` |
| — | `AgentSession.config` | new: the `ConfigOption`s of the session |
| — | `AgentSession.jobs` | new: the background jobs of the session (`list[JobInfo]`) |
| — | `AgentSession.end_job` | new: `end_job(job_id)` returns a `SessionEndJobResponse` (`job_id`, `exit_code`, `signal`) or raises `job_not_found` |
| — | `AgentSession.events` | new: `events(after_sequence=None)` returns a `SessionEventStream` |
| — | `AgentSession.answer_plan(request_id: str, decision: types.PlanDecision, /, **options: Unpack[types._SessionAnswerPlanRequestOptions]) -> types.PlanOutcome` | new: answer a presented plan: `approved`, `rejected` or `changes_requested` |
| — | `AgentSession.answer_question(request_id: str, /, **options: Unpack[types._SessionAnswerQuestionRequestOptions]) -> types.QuestionOutcome` | new: answer a question of the model with selected options, a text, or `declined` |
| — | `AgentSession.changes(**options: Unpack[types._SessionChangesRequestOptions]) -> types.SessionChangesResponse` | new: the files the session changed, all or since a checkpoint, with their diffs when `diff` is set |
| — | `AgentSession.checkpoints() -> types.SessionCheckpointsResponse` | new: the points of the conversation that can be gone back to |
| — | `AgentSession.clear_checkpoint_files(**options: Unpack[types._SessionClearCheckpointFilesRequestOptions]) -> types.SessionClearCheckpointFilesResponse` | new: delete the kept file contents of the checkpoints; the conversation stays |
| — | `AgentSession.compact(**options: Unpack[types._SessionCompactRequestOptions]) -> types.SessionCompactResponse` | new: shorten the conversation now, with optional instructions |
| — | `AgentSession.delete_queued(message_id: str, /) -> None` | new: take a waiting message out of the queue |
| — | `AgentSession.delete_rule(rule_id: str, /) -> None` | new: remove a permission rule by its id |
| — | `AgentSession.enqueue(parts: list[types.PromptPart], /, **options: Unpack[types._SessionEnqueueRequestOptions]) -> types.SessionEnqueueResponse` | new: send a message while a turn runs: `steer` at the next safe point, `queue` as the next turn |
| — | `AgentSession.fork(**options: Unpack[types._SessionForkRequestOptions]) -> AgentSession` | new: a new session with a copy of this one, whole or up to a checkpoint; files stay as they are |
| — | `AgentSession.history(**options: Unpack[types._SessionHistoryRequestOptions]) -> types.SessionHistoryResponse` | new: a page of the stored conversation, the newest first |
| — | `AgentSession.info() -> types.SessionInfoResponse` | new: title, mode, options, folders, usage, queue length and open requests of the session |
| — | `AgentSession.job_output(job_id: str, /, **options: Unpack[types._SessionJobOutputRequestOptions]) -> types.SessionJobOutputResponse` | new: a part of a background job's output |
| — | `AgentSession.preview_checkpoint(checkpoint_id: str, restore: types.RestoreScope, /, **options: Unpack[types._SessionPreviewCheckpointRequestOptions]) -> types.SessionPreviewCheckpointResponse` | new: what a restore of a checkpoint would do to each file |
| — | `AgentSession.queue() -> types.SessionQueueResponse` | new: the waiting messages, and whether the queue is held |
| — | `AgentSession.register_folder(path: str, /) -> types.SessionAddFolderResponse` | new: let the session work in one more folder |
| — | `AgentSession.restore_checkpoint(checkpoint_id: str, restore: types.RestoreScope, /, **options: Unpack[types._SessionRestoreCheckpointRequestOptions]) -> types.CheckpointRestored` | new: go back to a checkpoint: files, conversation, or both |
| — | `AgentSession.resume_queue() -> types.SessionResumeQueueResponse` | new: go on with a queue that is held |
| — | `AgentSession.rules() -> list[types.SessionRule]` | new: the permission rules that apply to the session |
| — | `AgentSession.set_title(title: str, /) -> str` | new: set the session's title |
| — | `AgentSession.set_trust(path: str, decision: types.TrustDecision, content_hash: str, /) -> types.SessionSetTrustResponse` | new: trust a folder's settings, or decline; `content_hash` is the one of what was shown |
| — | `AgentSession.trust() -> list[types.FolderTrust]` | new: each folder's trust and what its settings ask for |
| — | `AgentSession.unregister_folder(path: str, /) -> types.SessionRemoveFolderResponse` | new: take an added folder away again |
| — | `AgentSession.update_queued(message_id: str, /, **options: Unpack[types._SessionUpdateQueuedRequestOptions]) -> types.SessionUpdateQueuedResponse` | new: change the text, the delivery or the position of a waiting message |
| — | `AgentSession.trajectory` | new: `trajectory(path=None)` returns the session as an ATIF v1.7 trajectory and writes it to `path` when given |
| — | `AgentSession.close` | new: idempotent; a later call raises `handle_closed` |

### `AgentHttpServer` (new)

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| — | `AgentHttpServer.address` | new: the bound address, a `SessionHttpAddressResponse` (`host`, `port`, `url`) |
| — | `AgentHttpServer.close` | new: stops the server; idempotent |

### `SessionEventStream` (new)

| Before (0.2.0) | After (0.2.1) | Change |
|---|---|---|
| — | `SessionEventStream.next` | new: the next `CoreEvent`, or none when the session closes (`next_async` is its async form) |
| — | `SessionEventStream.close` | new: iterates with `for` / `async for` (Go `Events() iter.Seq2[types.CoreEvent, error]`, or `Next()` / `NextAsync()`) and closes |

## 6. Operations (generated)

The operations 0.2.1 removes. Operations that 0.2.1 adds (the session and server operations behind `AgentSession`, `serve_acp` and `serve_http`) are internal: they are reached through the classes of section 5.

| Before (0.2.0) | After (0.2.1) |
|---|---|
| `acp_complete_turn` | removed: the ACP server class is gone |
| `acp_create` | removed |
| `acp_handle_rpc` | removed |
| `acp_session_status` | removed |
| `model_supports_temperature` | removed: Rust decides whether a temperature is sent |

## 7. Every other public declaration that is gone or changed

The declarations of the 0.2.0 API locks that 0.2.1 does not have in the same form, and that no row above names. `*` is any text. A name is written
once for all six languages (`get_x`, `X`, `withX`, `x_async` and `XWith` are the member `x`; `X()` is the constructor of `X`). Text with a space is a line of that language's
lock. `sdks/conformance/check_design_surface.py` compares the six locks with those of 0.2.0 and fails on a line that no row names.

`<handle>` stands for `A2aRouter`, `AgentsMd`, `AguiStream`, `ApprovalSession`, `BlobTable`, `Context`, `ControlPlaneServer`, `CycleDetector`, `DataPolicy`, `DocumentIndex`, `EventBus`, `Fleet`, `Graph`, `Guardrail`, `HttpServer`, `Mailbox`, `McpClient`, `McpServer`, `Memory`, `Metrics`, `ObjectTable`, `OtelExporter`, `Permissions`, `Persistence`, `Plan`, `Sandbox`, `Scratchpad`, `SecretMasker`, `Skills` and `Workflow`.

| Languages | Before (0.2.0) | After (0.2.1) |
|---|---|---|
| all | `Acp*`, `Acp*.*` | removed with the ACP operations: `Agent.serve_acp()` and `AgentSession` |
| Python, TypeScript | `HandlerOperation` | the value `acp.serve_rpc` is gone |
| TypeScript, C#, Java, Rust | `HandlerOperation.acp_serve_rpc` | removed |
| Python, TypeScript | `ResponseOutcome`, `RouteAction` | each has the new value `method_not_allowed`: the answer of `server.route` to another method on `/stream`, and the outcome that plans its 405 |
| C# | `DataPolicy.unmask` | new optional parameters (`opaquePaths`, `secretInputPaths`, `toolSchema`, `skipPlainPolicySanitization`): name the optional arguments. Code compiled against 0.2.0 must be compiled again |
| Go | `HandlerOperationAcpServeRpc` | removed |
| all | `GuardrailConfiguration*`, `GuardrailConfiguration*.*` | removed with the code `guardrail_configuration` |
| all | `Evaluation.validate_cases`, `EvalValidateCasesResponse.cases` | the cases are `JsonlCase` (`id`, `input` and the assertions), which is what Rust always answered; before, `EvalArtifactCase`, whose other members this operation refuses |
| all | `Sandbox.process_output_text` | every form of it returns the text itself (before: `SandboxProcessFormatResponse`, which held it as its only member) |
| Python, TypeScript, Go, C#, Rust | `RegisterAccessRule.agent_pattern`, `RegisterAccessRule.source_tool_pattern`, `RegisterAccessRule.mode` | optional, with the defaults `*`, `*` and `allow` that Rust gives a member left out. A program that reads them handles an unset value; in Go they are `*string`, in Rust `Option<String>` |
| Rust | `Error.GuardrailConfiguration*` | the variant is removed with its class |
| all | `*Request.extra` | removed: every request is closed, a member it does not declare is refused |
| Python | `_*Options.extra` | removed with the request's `extra` |
| Go | `*Request.MarshalJSON`, `*Request.UnmarshalJSON` | removed with a request's `Extra` |
| Go | `ModelProviderNormalizeResponse.MarshalJSON` | removed: the answer declares `extra` and `extra_body` and holds no name besides its members |
| Python | `ModelProviderNormalizeResponse` | no longer derives from `_Open`, for the same reason |
| all | `ModelSupportsTemperature*`, `ModelSupportsTemperature*.*` | removed: Rust decides whether a temperature is sent |
| all | `Agent*.auto_virtualize`, `Agent*.virtualize_threshold`, `Agent*.tombstone_observations`, `Agent*.tombstone_threshold`, `Agent*.context_compaction`, `Agent*.compaction_turn_threshold`, `Agent*.context_offload` | removed from `Agent` and `AgentRunRequest`: `compaction` and `compaction_ceiling` |
| Python, C# | `Agent()` | the constructor has no parameters for the seven removed options; new ones are `spent`, `compaction`, `compaction_ceiling`, `tool_toggles`, `finish_gate` and `max_tool_result_chars` |
| C# | `Agent.run`, `Agent.stream` | the same parameters are gone and new; name the optional arguments, because the later ones have other positions |
| C# | `Sandbox.execute` | new optional parameter `sessionId` before the cancellation token of the async form: name the optional arguments |
| C# | `Persistence.finish_side_effect` | new optional parameter `claimToken` after `error` (before the cancellation token of the async form): name the optional arguments. Code compiled against 0.2.0 must be compiled again |
| C# | `Tool()`, `AsyncTool()`, `HttpServer()`, `Sandbox()`, `Permissions()`, `ApprovalSession.settle`, `Decisions.decide` | new optional parameters, for most of them between the old ones: name the optional arguments (`HttpServer` has `maxConnections` after `requestTimeoutSeconds`, `Decisions.Decide` has `headersTimeout`, `idleTimeout`, `preserveThinking` and `images` after `connectTimeout`, `Tool` has `maxResultChars` and `resultPartsField`). Code compiled against 0.2.0 must be compiled again |
| Python | `Tool()` | new keyword arguments `max_result_chars` and `result_parts_field` |
| Python, TypeScript, C# | `Tool.function` | optional, and a `Tool` may be built without it (Java has a second constructor; Go could already leave it nil, Rust has `Tool::default()`): a `Tool` with an `operation` needs none. `AsyncTool` and `Subagent` still require one |
| Go, Rust | `Agent*.enable_circuit_breaker` | optional (`*bool`, `Option<bool>`), because the guard is on when it is not set |
| Go, Rust | `ModelDecideRequest.temperature` | optional (`*float64`, `Option<f64>`), so 0 can be told from unset |
| Go, Rust | `AgentRunRequest.artifact_barrier`, `AgentRunRequest.cost_rate_provenance`, `AgentRunRequest.guardrails`, `AgentRunRequest.pass_by_reference`, `AgentRunRequest.sanitize_literal_arguments`, `AgentRunRequest.skip_rust_deref`, `AgentRunRequest.sovereign`, `AgentRunRequest.speculative_draft_model`, `AgentRunRequest.web` | optional (a pointer, `Option<…>`): a run can now give `false` or an empty object over what the agent has; the Rust setters take what they took |
| Python | `SubagentDefinition.pass_by_reference` | `bool \| None`: unset, the subagent does as the agent that delegates |
| Go, Rust | `ContextAgentToolsRequest.blackboard_only`, `SandboxCreateRequest.network`, `SandboxExecuteRequest.kernel_isolation`, `SandboxExecuteRequest.network`, `SandboxExecuteRequest.process_sandbox`, `SandboxProcessExecuteRequest.kernel_isolation`, `SandboxProcessExecuteRequest.network`, `SubagentDefinition.pass_by_reference`, `WorkflowGraphConfigureRequest.compensate_on_failure` | optional (`*bool`, `Option<bool>`): `false` replaces what the context, sandbox, graph or delegating agent has; before it was left out, so one command could not be refused the network its sandbox has; at `Sandbox(...)` an explicit `network: false` now reaches Rust, which refuses it for a sandbox with a network |
| Go | `Sandbox.Network` | optional (`*bool`): an explicit `false` reaches Rust, which refuses it for a sandbox with a network |
| Rust | `Agent.context_host_entries`, `Agent.context_keys`, `Agent.context_projections`, `Agent.context_tools`, `Agent.expected_artifacts`, `Agent.host_warnings`, `Agent.inherited_source_data`, `Agent.initial_source_data`, `Agent.known_secrets`, `Agent.lifecycle_observers`, `Agent.mcp_servers`, `Agent.registered_tools`, `Agent.skill_paths`, `Agent.subagent_definitions`, `AgentRunRequest.context_host_entries`, `AgentRunRequest.context_keys`, `AgentRunRequest.context_projections`, `AgentRunRequest.context_tools`, `AgentRunRequest.expected_artifacts`, `AgentRunRequest.host_warnings`, `AgentRunRequest.inherited_source_data`, `AgentRunRequest.initial_source_data`, `AgentRunRequest.known_secrets`, `AgentRunRequest.lifecycle_observers`, `AgentRunRequest.mcp_clients`, `AgentRunRequest.mcp_servers`, `AgentRunRequest.registered_tools`, `AgentRunRequest.skill_paths`, `AgentRunRequest.subagent_definitions`, `ApprovalResumeHistoryRequest.actions`, `ApprovalResumeSessionSettleRequest.history`, `ApprovalResumeSettleRequest.history`, `DecisionQuestion.choices`, `DecisionQuestion.levels`, `EvalAssertRequest.expected_tool_calls`, `EvalAssertRequest.expected_tool_sequence`, `EvalCaseRequest.expected_tool_calls`, `EvalCaseRequest.expected_tool_sequence`, `EvalDiffRequest.after_cases`, `EvalDiffRequest.before_cases`, `EvalRunFinishRequest.captures`, `EvalRunFinishRequest.cases`, `EvalSuiteRequest.captures`, `McpTransportStartRequest.env`, `McpTransportStartRequest.headers`, `MetricsObserverRequest.entity_types`, `MetricsObserverRequest.events`, `Model.messages`, `Model.tools`, `ModelGenerateRequest.messages`, `ModelGenerateRequest.tools`, `OtelExporterObserverRequest.entity_types`, `OtelExporterObserverRequest.events`, `PersistenceOpenConnectorRequest.connector_methods`, `SecurityMaskerUnmaskNestedHostRequest.secret_input_paths`, `SecurityMaskerUnmaskNestedRequest.secret_input_paths`, `ToolNamesValidateRequest.names`, `ToolNamesValidateRequest.tools`, `WorkflowConditionBuildRequest.conditions` | optional (`Option<Vec<…>>`, `Option<BTreeMap<…>>`): an empty list or map means something other than a missing one, so it can now be given; the setters take what they took |
| Go, Rust | `Agent.cost_rate_provenance`, `AgentRunRequest.trace_context`, `ApprovalResumeSessionSettleRequest.action`, `ApprovalResumeSettleRequest.action`, `ApprovalSnapshotPrepareRequest.action`, `EvalDiffRequest.after_artifact`, `EvalDiffRequest.before_artifact`, `HostDescription.context`, `McpServerCompleteResultRequest.action`, `McpServerCompleteToolRequest.tool_error` | optional (a pointer, `Option<…>`): an object with a required member is left out until it is given, as in the other SDKs, instead of being sent empty |
| all | `HostStateRequireResponse` | removed: `host.state.require` always fails, so it has no result |
| Java | `HostStateRequireResponse()`, `HostStateRequireResponse.toString`, `HostStateRequireResponse.equals`, `HostStateRequireResponse.hashCode` | removed with the type |
| Rust | `fn ish.types.HostStateRequireResponse::new() -> types.HostStateRequireResponse` | removed with the type |
| Go | `func ops.HostStateRequire(request any) (types.HostStateRequireResponse, error)` | returns `any`: the operation has no result |
| Python, TypeScript, Go, C#, Rust | `SandboxCreateResponse.root_dir` | null for a sandbox that is no folder of this machine |
| Go | `Sandbox.GetRootDir` | returns `*string`: nil for a sandbox that is no folder of this machine |
| Rust | `Agent.context_host_entries`, `Agent.context_keys`, `Agent.context_projections`, `Agent.context_tools`, `Agent.expected_artifacts`, `Agent.host_warnings`, `Agent.inherited_source_data`, `Agent.initial_source_data`, `Agent.known_secrets`, `Agent.lifecycle_observers`, `Agent.mcp_servers`, `Agent.registered_tools`, `Agent.skill_paths`, `Agent.subagent_definitions`, `AgentRunRequest.context_host_entries`, `AgentRunRequest.context_keys`, `AgentRunRequest.context_projections`, `AgentRunRequest.context_tools`, `AgentRunRequest.expected_artifacts`, `AgentRunRequest.host_warnings`, `AgentRunRequest.inherited_source_data`, `AgentRunRequest.initial_source_data`, `AgentRunRequest.known_secrets`, `AgentRunRequest.lifecycle_observers`, `AgentRunRequest.mcp_servers`, `AgentRunRequest.registered_tools`, `AgentRunRequest.skill_paths`, `AgentRunRequest.subagent_definitions`, `ApprovalResumeHistoryRequest.actions`, `ApprovalResumeSessionSettleRequest.history`, `ApprovalResumeSettleRequest.history`, `DecisionQuestion.choices`, `DecisionQuestion.levels`, `EvalAssertRequest.expected_tool_calls`, `EvalAssertRequest.expected_tool_sequence`, `EvalCaseRequest.expected_tool_calls`, `EvalCaseRequest.expected_tool_sequence`, `EvalDiffRequest.after_cases`, `EvalDiffRequest.before_cases`, `EvalRunFinishRequest.captures`, `EvalRunFinishRequest.cases`, `EvalSuiteRequest.captures`, `McpTransportStartRequest.env`, `McpTransportStartRequest.headers`, `MetricsObserverRequest.entity_types`, `MetricsObserverRequest.events`, `Model.messages`, `Model.tools`, `ModelGenerateRequest.messages`, `ModelGenerateRequest.tools`, `OtelExporterObserverRequest.entity_types`, `OtelExporterObserverRequest.events`, `PersistenceOpenConnectorRequest.connector_methods`, `SecurityMaskerUnmaskNestedHostRequest.secret_input_paths`, `SecurityMaskerUnmaskNestedRequest.secret_input_paths`, `ToolNamesValidateRequest.names`, `ToolNamesValidateRequest.tools`, `WorkflowConditionBuildRequest.conditions` | optional (`Option<Vec<…>>`, `Option<BTreeMap<…>>`): an empty list or map means something other than a missing one, so it can now be given; the setters take what they took |
| Go | `SubagentDefinition.Tools` | a plain slice (was `*[]string`): nil is "not given", an empty slice is no tools |
| Python | `SubagentDefinition.tools` | `list[str]` (was `list[str] \| None`): leave the member out to inherit the tools |
| all | `AgentStreamResultResponse.warnings` | a list of `Warning` (`code`, `message`), like `AgentRunResponse.warnings` |
| all | `CancelledError()`, `InvalidArgumentError()`, `UnclassifiedError()` | the constructor takes the message and a details record: `CancelledDetails`, `InvalidArgumentDetails`, `UnclassifiedDetails`. `InvalidRequestError` is new and takes `InvalidRequestDetails` |
| Go, Rust | `CancelledError.details`, `InvalidArgumentError.details`, `UnclassifiedError.details` | the field has the type of the details record (was `map[string]any`, `serde_json::Map<String, Json>`) |
| TypeScript | `ApprovalRequiredDetails`, `ModelFailureDetails` | `ApprovalRequiredDetails.history` is `ChatMessage[]` and it has `spent`; `ModelFailureDetails` has `stop_reason`, `event` and `ext` |
| all | `SandboxGrepRequest.query` | `pattern` |
| Python, TypeScript, Go, C#, Rust | `Permissions.check_file_tool` | always returns a decision, so the result is no longer optional |
| Python, TypeScript, Go, C#, Rust | `PermissionsCheckFileToolResponse.decision` | always set |
| Python, TypeScript, Go, C#, Rust | `AgentResumePlanRequest.approved`, `ApprovalResumeBeginRequest.approved`, `ApprovalResumeSaveProgressRequest.approved`, `ApprovalResumeSessionBeginRequest.approved` | required: a missing answer no longer approves |
| Rust | `fn ish.types.AgentResumePlanRequest::new() -> types.AgentResumePlanRequest`, `fn ish.types.AgentSubagentRequireExecutorRequest::new() -> types.AgentSubagentRequireExecutorRequest`, `fn ish.types.ApprovalResumeBeginRequest::new() -> types.ApprovalResumeBeginRequest`, `fn ish.types.ApprovalResumeSaveProgressRequest::new() -> types.ApprovalResumeSaveProgressRequest`, `fn ish.types.ApprovalResumeSessionBeginRequest::new() -> types.ApprovalResumeSessionBeginRequest`, `fn ish.types.ExecutorSupport::new() -> types.ExecutorSupport`, `fn ish.types.HostModelArgument::new() -> types.HostModelArgument`, `fn ish.types.McpServerRegisterRequest::new() -> types.McpServerRegisterRequest`, `fn ish.types.ModelArgumentCheckRequest::new() -> types.ModelArgumentCheckRequest`, `fn ish.types.PersistenceSnapshotReconcileResumeRequest::new() -> types.PersistenceSnapshotReconcileResumeRequest`, `impl ish.types.AgentResumePlanRequest: Default`, `impl ish.types.AgentSubagentRequireExecutorRequest: Default`, `impl ish.types.ApprovalResumeBeginRequest: Default`, `impl ish.types.ApprovalResumeSaveProgressRequest: Default`, `impl ish.types.ApprovalResumeSessionBeginRequest: Default`, `impl ish.types.ExecutorSupport: Default`, `impl ish.types.HostModelArgument: Default`, `impl ish.types.McpServerRegisterRequest: Default`, `impl ish.types.ModelArgumentCheckRequest: Default`, `impl ish.types.PersistenceSnapshotReconcileResumeRequest: Default` | removed: a required yes or no has no value that stands for "not answered", so `new(..)` takes the required members (`ApprovalResumeSessionBeginRequest::new(persistence, snapshot_id, approved)`: a required object the host keeps is the caller's too), and there is no `Default` |
| Go | `SubagentTaskPrepareRequest.Executor` | `*ExecutorSupport` (was `ExecutorSupport`): nil is not given |
| Rust | `SubagentTaskPrepareRequest.executor` | optional (`Option<ExecutorSupport>`): an `ExecutorSupport` is built with its answers or is not there; the setter takes what it took |
| Python, TypeScript, C# | `ApprovalSession()` | takes `approved` as its third parameter; it is no option any more |
| Python | `_ApprovalResumeSessionBeginRequestOptions.approved` | removed: a parameter of `ApprovalSession` |
| Go | `ApprovalSession.approved` | a `bool`, always set |
| Go | `ApprovalResumeSaveProgressRequest.UnmarshalJSON` | removed: the type needs no decoder of its own |
| Go | `PermissionsCheckFileToolResponse.UnmarshalJSON` | removed: the type needs no decoder of its own |
| Python, C# | `Web.fetch_page` | takes a `cancellation`; in C# it is the second parameter |
| Python, TypeScript, C# | `AgentStream.next` | takes a cancellation |
| Python, C# | `Fleet.drain` | takes a cancellation; in C# it is the first parameter |
| Python, TypeScript | `HostOptionKind` | new value `model_config` |
| Python, TypeScript | `HostState` | new value `stopped` |
| Python, TypeScript | `HostSubject` | new value `event_loop` |
| Python | `AgentStream.__iter__`, `AgentStream.__aiter__` | annotated `Iterator[StreamEvent]` and `AsyncIterator[StreamEvent]` |
| Go | `AgentStream.events` | `iter.Seq2[types.StreamEvent, error]` |
| Java | `Cancellation.wait` | `Cancellation.await` |
| C# | `Classes.g/<handle>: public * { get; set; }*` | the members of a handle are read-only (`{ get; internal set; }`): pass them to the constructor |
| Java | `<handle>: public <handle> with*(*)`, `<handle>: public <handle>(*)` | the constructor takes the required members and then an options value (`<handle>Options`; `HttpServerOptionsInit` for `HttpServer`), which has the setters |
| Rust | `fn ish.<handle>::*(mut self, *) -> <handle>`, `fn ish.<handle>::new(*) -> <handle>`, `field ish.<handle>.*` | `<handle>::new(required..., options)` returns a `Result`; the setters and the public fields are on the options type |
| Rust | `AgentsMd.path`, `OtelExporter.*`, `Sandbox.root_dir`, `Scratchpad.node_id` | the readers `get_path`, `get_disabled`, `get_endpoint`, `get_export_to_memory`, `get_preset`, `get_service_name`, `get_trace_export_data`, `get_root_dir` and `get_node_id` are named without `get_`, now that the setters have left the handle |
| Rust | `EvalRun()` | removed: `Evaluation::prepare_run` returns an `EvalRun` |
| Go | `ControlPlaneServer.rate_limit_enabled` | optional (`*bool`): `false` is now told from unset and sent; write `new(true)` or `new(false)` |
| Go | `BlobTable.directory`, `ControlPlaneServer.admin_api_key`, `ControlPlaneServer.blob_dir`, `ControlPlaneServer.ui_dir`, `ControlPlaneServer.workspace`, `HttpServer.auth_token`, `Mailbox.tenant_id`, `McpClient.cwd`, `OtelExporter.api_key`, `OtelExporter.secret_key`, `SecretMasker.session_id` | optional (`*string`): an empty text means something other than a missing one, so the two are now told apart and an empty text is sent; write `new("x")` where you wrote `"x"`, and test for nil before you read |
| Go, Rust | `Agent.sovereign`, `ControlPlaneStartRequest.rate_limit_enabled`, `ModelProviderNormalizeRequest.defer_runtime_validation`, `Tool.unfoldable` | optional (`*bool`, `Option<bool>`): `false` is now told from unset and sent. In Go write `new(true)` or `new(false)`; in Rust the setters take what they took |
| Go, Rust | `EvalCaseRequest.duration_ms` | optional (`*float64`, `Option<f64>`): 0 is now told from unset and sent. In Go write `new(1.5)`; in Rust the setters take what they took |
| Go, Rust | `A2aHistoryRequest.correlation_id`, `A2aMessageCreateRequest.correlation_id`, `A2aMessageInput.correlation_id`, `Agent.context_default_key`, `Agent.context_storage_dir`, `AgentHostRunnerPrepareRequest.config_text`, `AgentRunRequest.context_default_key`, `AgentRunRequest.context_storage_dir`, `ApprovalResumeHistoryRequest.warning`, `ApprovalResumePersistReapprovalRequest.trace_id`, `ApprovalResumeSessionSettleRequest.previous_snapshot_id`, `ApprovalResumeSessionSettleRequest.trace_id`, `ApprovalResumeSettleRequest.previous_snapshot_id`, `ApprovalResumeSettleRequest.trace_id`, `AsyncJobFormatRequest.subagent_name`, `AsyncJobsCallbackResultRequest.error`, `ContextAgentToolsRequest.agent_name`, `ContextAgentToolsRequest.default_key`, `ContextAgentToolsRequest.storage_dir`, `ContextBlackboardActionRequest.agent_name`, `ContextCheckStoragePathRequest.storage_dir`, `ContextFileReadRequest.storage_dir`, `ContextFileWriteRequest.storage_dir`, `ContextOffloadOutputRequest.directory`, `ContextOffloadOutputRequest.entity_name`, `ContextOffloadOutputRequest.span_id`, `ContextPromptRequest.storage_dir`, `ContextSetRequest.author`, `ContextToolActionRequest.agent_name`, `ControlPlaneStartRequest.admin_api_key`, `ControlPlaneStartRequest.blob_dir`, `ControlPlaneStartRequest.ui_dir`, `ControlPlaneStartRequest.workspace`, `DataBlobCreateRequest.directory`, `DataBlobStoreRequest.filename`, `DataBlobStoreRequest.text`, `DataObjectStoreRequest.text`, `EnvFingerprintRequest.base_dir`, `EvalCaseIdRequest.id`, `EvalCaseIdRequest.text`, `EvalCaseRequest.case_id`, `EvalCaseRequest.content`, `EvalCaseRequest.execution_error`, `EvalRunPrepareRequest.run_id`, `EvalRunRecordCaseRequest.assignment_id`, `EvalRunRecordCaseRequest.timer_handle`, `EvalSuiteRequest.handle`, `EventDraft.payload_text`, `EventsAgentToolsRequest.agent_name`, `EventsCallbackRegisterRequest.pattern`, `EventsMailboxCreateRequest.tenant_id`, `EventsPublishRequest.payload_text`, `HostContextStore.storage_dir`, `HttpServerOptions.auth_token`, `McpClientCatalogContinueRequest.next_cursor`, `McpClientRequestRequest.client_version`, `McpClientRequestRequest.protocol_version`, `McpResultAction.prompt_description`, `McpResultAction.uri`, `McpServerCompleteResultRequest.prompt_description`, `McpServerCompleteResultRequest.resource_uri`, `McpServerConfigureRequest.instructions`, `McpServerConfigureRequest.server_name`, `McpServerConfigureRequest.server_version`, `McpServerDispatchRequest.instructions`, `McpServerErrorRequest.message`, `McpTransportStartRequest.cwd`, `McpTransportStartStdioRequest.cwd`, `MemoryGetRequest.scope`, `MemoryRecallRequest.scope`, `MemorySearchRequest.scope`, `ModelConfigRequest.api_key`, `ModelConfigRequest.base_url`, `ModelConfigRequest.reasoning_effort`, `ModelDecideRequest.base_url`, `ModelProviderResolveRequest.base_url`, `OperationResultTool.result_text_field`, `OtelBuildSpanRequest.error`, `OtelBuildSpanRequest.parent_span_id`, `OtelExporterCreateRequest.api_key`, `OtelExporterCreateRequest.endpoint`, `OtelExporterCreateRequest.secret_key`, `OtelExporterCreateRequest.service_name`, `OtelResolveExporterRequest.api_key`, `OtelResolveExporterRequest.endpoint`, `OtelResolveExporterRequest.langfuse_host`, `OtelResolveExporterRequest.secret_key`, `PersistenceIntentUpdateRequest.error`, `PersistenceSessionSaveMessageRequest.content`, `PersistenceSessionSaveMessageRequest.name`, `PersistenceSessionSaveMessageRequest.tool_call_id`, `PersistenceSessionSaveMessageRequest.tool_calls_text`, `PersistenceSideEffectFinishRequest.error`, `PersistenceSideEffectResolveStatusRequest.error`, `PersistenceSnapshotSaveClaimedRequest.payload_text`, `PersistenceSnapshotSaveRequest.payload_text`, `PersistenceSpanLogRequest.entity_type`, `PersistenceSpanLogRequest.output_text`, `PersistenceSpanLogRequest.parent_span_id`, `PersistenceStepResultRequest.step_key`, `PersistenceStepSaveRequest.error`, `PersistenceStepSaveRequest.snapshot_id`, `PersistenceStepSaveRequest.step_key`, `PersistenceTelemetryRequest.error_type`, `PersistenceTelemetryRequest.message`, `PersistenceTelemetryRequest.operation`, `PromptAssembleRequest.context_block`, `RunnerCheckpointValidateControlsRequest.execution_fingerprint`, `SandboxProcessFormatRequest.error_message`, `SandboxProcessFormatRequest.error_type`, `ScratchpadMergeRequest.node_id`, `ScratchpadNormalizeEntriesRequest.node_id`, `SecurityMaskerCreateRequest.session_id`, `ServerNotifyWebhookRequest.host`, `ServerResponsePlanRequest.error`, `ServerResponsePlanRequest.path`, `ServerResponsePlanRequest.reason`, `ServerResponsePlanRequest.resume_url`, `ServerResponsePlanRequest.snapshot_id`, `ServerSseFrameRequest.comment`, `ServerStreamRecordRequest.comment`, `ServerValidateRequestRequest.auth_token`, `SideEffectIntent.error_message`, `SignatureParameter.default_repr`, `SkillsGetRequest.file_path`, `SkillsGetRequest.skill_dir`, `Tool.arguments_field`, `Tool.requires_skill`, `Tool.result_text_field`, `ToolSchemaFromSignatureRequest.description`, `ToolSchemaFromSignatureRequest.name`, `WorkflowCallbackStepFinishRequest.error`, `WorkflowGraphAddNodeRequest.compensate`, `WorkflowGraphAddNodeRequest.output_key`, `WorkflowPositionsNextRequest.step_name`, `WorkflowRunStepRequest.step_key` | optional (`*string`, `Option<String>`): an empty text means something other than a missing one, so the two are now told apart and an empty text is sent. In Go write `new("x")` where you wrote `"x"` and test for nil before you read; in Rust the setters take what they took, and code that reads or builds the field names `Some(..)` |
| Rust | `CryptoSha256Request.data`, `DataBlobStoreRequest.data`, `DataObjectStoreRequest.data` | optional (`Option<Vec<u8>>`): no bytes are a value of their own, apart from none given; the setters take what they took |
| Rust | `HostDescription.layers`, `SecurityMaskerRegisterCapabilityRequest.allowed_argument_paths`, `SecurityMaskerRegisterCapabilityRequest.allowed_targets` | optional (`Option<Vec<…>>`): an empty list means something other than a missing one, so it can now be given; the setters take what they took |
| Python | `McpResultAction.uri` | `str \| None` (was `str`): an empty text is a value of its own, apart from None, and is sent as given. Test for None before you use it |
| Go | `A2aRouter.A2aRouterHandle`, `AgentsMd.AgentsMdHandle`, `AguiStream.AguiStreamHandle`, `ApprovalSession.ApprovalSessionHandle`, `BlobTable.BlobTableHandle`, `Context.ContextHandle`, `ControlPlaneServer.ControlPlaneServerHandle`, `CycleDetector.CycleDetectorHandle`, `DataPolicy.DataPolicyHandle`, `DocumentIndex.DocumentIndexHandle`, `EvalRun.EvalRunHandle`, `EventBus.EventBusHandle`, `Fleet.FleetHandle`, `Graph.GraphHandle`, `Guardrail.GuardrailHandle`, `HttpServer.HttpServerHandle`, `Mailbox.MailboxHandle`, `McpClient.McpClientHandle`, `McpServer.McpServerHandle`, `Memory.MemoryHandle`, `Metrics.MetricsHandle`, `ObjectTable.ObjectTableHandle`, `OtelExporter.OtelExporterHandle`, `Permissions.PermissionsHandle`, `Persistence.PersistenceHandle`, `Plan.PlanHandle`, `Sandbox.SandboxHandle`, `Scratchpad.ScratchpadHandle`, `SecretMasker.SecretMaskerHandle`, `Skills.SkillsHandle`, `Workflow.WorkflowHandle` | removed: the handle id is Rust's own and no other SDK gave it out. Pass the object itself where another one needs it (`Persistence: store`) |
| Java | `A2aRouter.handleId`, `AgentsMd.handleId`, `AguiStream.handleId`, `ApprovalSession.handleId`, `BlobTable.handleId`, `Context.handleId`, `ControlPlaneServer.handleId`, `CycleDetector.handleId`, `DataPolicy.handleId`, `DocumentIndex.handleId`, `EvalRun.handleId`, `EventBus.handleId`, `Fleet.handleId`, `Graph.handleId`, `Guardrail.handleId`, `HttpServer.handleId`, `Mailbox.handleId`, `McpClient.handleId`, `McpServer.handleId`, `Memory.handleId`, `Metrics.handleId`, `ObjectTable.handleId`, `OtelExporter.handleId`, `Permissions.handleId`, `Persistence.handleId`, `Plan.handleId`, `Sandbox.handleId`, `Scratchpad.handleId`, `SecretMasker.handleId`, `SideEffect.handleId`, `Skills.handleId`, `Workflow.handleId` | removed: the handle id is Rust's own and no other SDK gave it out. Pass the object itself where another one needs it |
| Java | `A2aRouter`, `AgentsMd`, `AguiStream`, `ApprovalSession`, `BlobTable`, `Context`, `ControlPlaneServer`, `CycleDetector`, `DataPolicy`, `DocumentIndex`, `EvalRun`, `EventBus`, `Fleet`, `Graph`, `Guardrail`, `HttpServer`, `Mailbox`, `McpClient`, `McpServer`, `Memory`, `Metrics`, `ObjectTable`, `Permissions`, `Persistence`, `Plan`, `Sandbox`, `Scratchpad`, `SecretMasker`, `SideEffect`, `Skills`, `Workflow` | the classes extend the internal `Handled`, and the interface `HandleOwner` is gone. They are still `AutoCloseable` where they were; code that declared a `HandleOwner` names the class itself |
| Go | `Cancellation()` | `NewCancellation` returns `(*Cancellation, error)`: write `cancel, err := ish.NewCancellation()` |
| Python | `A2aRouter.__aexit__`, `AgentsMd.__aexit__`, `AguiStream.__aexit__`, `ApprovalSession.__aexit__`, `BlobTable.__aexit__`, `Context.__aexit__`, `ControlPlaneServer.__aexit__`, `CycleDetector.__aexit__`, `DataPolicy.__aexit__`, `DocumentIndex.__aexit__`, `EvalRun.__aexit__`, `EventBus.__aexit__`, `Fleet.__aexit__`, `Graph.__aexit__`, `Guardrail.__aexit__`, `HttpServer.__aexit__`, `Mailbox.__aexit__`, `McpClient.__aexit__`, `McpServer.__aexit__`, `Memory.__aexit__`, `Metrics.__aexit__`, `ObjectTable.__aexit__`, `OtelExporter.__aexit__`, `Permissions.__aexit__`, `Persistence.__aexit__`, `Plan.__aexit__`, `Sandbox.__aexit__`, `Scratchpad.__aexit__`, `SecretMasker.__aexit__`, `Skills.__aexit__`, `Workflow.__aexit__`, `A2aRouter.__exit__`, `AgentsMd.__exit__`, `AguiStream.__exit__`, `ApprovalSession.__exit__`, `BlobTable.__exit__`, `Context.__exit__`, `ControlPlaneServer.__exit__`, `CycleDetector.__exit__`, `DataPolicy.__exit__`, `DocumentIndex.__exit__`, `EvalRun.__exit__`, `EventBus.__exit__`, `Fleet.__exit__`, `Graph.__exit__`, `Guardrail.__exit__`, `HttpServer.__exit__`, `Mailbox.__exit__`, `McpClient.__exit__`, `McpServer.__exit__`, `Memory.__exit__`, `Metrics.__exit__`, `ObjectTable.__exit__`, `OtelExporter.__exit__`, `Permissions.__exit__`, `Persistence.__exit__`, `Plan.__exit__`, `Sandbox.__exit__`, `Scratchpad.__exit__`, `SecretMasker.__exit__`, `Skills.__exit__`, `Workflow.__exit__`, `AgentStream.__aexit__`, `AgentStream.__exit__` | take the three arguments of the context manager protocol, because the close now keeps what the block raised. A `with` block needs no change; code that calls one of them itself passes `None, None, None` |
| Python | `A2aRouter`, `AgentsMd`, `AguiEvent`, `ApprovalSession`, `BlobTable`, `Context`, `ControlPlaneServer`, `CycleDetector`, `DataPolicy`, `DocumentIndex`, `EventBus`, `Fleet`, `Graph`, `Guardrail`, `HttpServer`, `Mailbox`, `McpClient`, `McpServer`, `Memory`, `Model`, `ObjectTable`, `Permissions`, `Persistence`, `RemoteAgent`, `Sandbox`, `Scratchpad`, `SecretMasker`, `SideEffect`, `Workflow`, `Subagent`, `Tool` | the same classes, now decorated with `@declares`: a keyword argument that the constructor does not declare is refused by Rust with `invalid_argument` (was `TypeError`), as for every other member no one declares. Nothing to change where the arguments are spelled right |
| Go | `types.CaseCapture.Extra`, `types.CostRateProvenance.Extra`, `types.FunctionSignature.Extra`, `types.McpResultAction.Extra`, `types.ModelConfig.Extra`, `types.ModelProvider.Extra`, `types.OperationResultTool.Extra`, `types.OperationTool.Extra`, `types.PendingAction.Extra`, `types.PlanStepUpdate.Extra`, `types.SignatureParameter.Extra`, `types.StreamFailure.Extra` | the field is the member `extra` now (`json:"extra,omitempty"`, was `json:"-"`): only that member fills it. A name the type lacks is kept beside it and written back |
| Python | `types.ModelConfig` | a name of an answer that the class lacks is kept and written back. Nothing to change |
| all | `Tool.skills` | takes the `Skills` object, as `Agent.skills` does, not a handle id. A tool that holds a catalog is gated by that catalog rather than the agent's |
| all | `EvalSuiteRequest.handle` | `persistence` takes the `Persistence` object, as in `Memory(persistence=...)`, not a handle id |
| C# | `Evaluation.build_suite` | the same parameter of the method is `persistence`, and takes the object: name it |
| Python | `_EvalSuiteRequestOptions.handle`, `_AgentRunRequestOptions.stream_handle` | the same two, as named options of the calls: `persistence`, and no `stream_handle` |
| all | `AgentRunRequest.stream_handle` | removed: `Agent.stream` opens and owns its stream |
| C# | `IshException.Details` | renamed to `RawDetails` |
| Python, TypeScript, C#, Rust | `AmbiguityError.details`, `ApprovalRequiredError.details`, `BudgetExceededError.details`, `CheckpointError.details`, `CircularDelegationError.details`, `ContextKeyNotFoundError.details`, `CostConfigurationError.details`, `DataPlanePolicyError.details`, `DataPlanePolicyViolationError.details`, `FileNotFoundError.details`, `GuardrailViolationError.details`, `HostCallbackFailedError.details`, `InvalidDelegationError.details`, `InvalidTypeError.details`, `LifecycleHookFailedError.details`, `MissingHandleError.details`, `ModelFailureError.details`, `ModelUsageError.details`, `NativeCallError.details`, `NativeLibraryError.details`, `PermissionDeniedError.details`, `RecursionDepthExceededError.details`, `SecurityPolicyError.details`, `SessionPersistenceError.details`, `StructuredOutputConfigurationError.details`, `ToolDispatchError.details`, `ToolExecutionError.details`, `TraceError.details` | the typed record is now optional (`None`, `undefined`, `null`, `Option`): absent when a member the class requires was not sent |
| Go | `Error.Details` | removed: read `RawDetails()` |
| Go, Rust | `AsyncHandlerInSyncCallError.details`, `BlobNotFoundError.details`, `CodecError.details`, `FeatureDisabledError.details`, `HandleClosedError.details`, `HandlerTimeoutError.details`, `HostCallbackNotRegisteredError.details`, `ManualReconciliationRequiredError.details`, `McpCatalogError.details`, `RevisionConflictError.details`, `RunnerClosedError.details`, `StatusLookupNotProvidedError.details`, `StreamClosedError.details`, `StreamHandlerFailedError.details`, `StreamNotFinishedError.details`, `StreamNotOpenError.details`, `UnimplementedError.details` | removed: the class documents no members. The raw object is `RawDetails()` (Go) and `raw_details()` (Rust) |
| Python, TypeScript, Rust | `IshError.details` | removed: `details` is only on classes with documented members. The raw object is `raw_details` (Python), `rawDetails` (TypeScript), `raw_details()` (Rust) |
| Rust | `AmbiguityError.raw_details`, `ApprovalRequiredError.raw_details`, `AsyncHandlerInSyncCallError.raw_details`, `BlobNotFoundError.raw_details`, `BudgetExceededError.raw_details`, `CancelledError.raw_details`, `CheckpointError.raw_details`, `CircularDelegationError.raw_details`, `CodecError.raw_details`, `ContextKeyNotFoundError.raw_details`, `CostConfigurationError.raw_details`, `DataPlanePolicyError.raw_details`, `DataPlanePolicyViolationError.raw_details`, `Error.raw_details`, `FeatureDisabledError.raw_details`, `FileNotFoundError.raw_details`, `GuardrailViolationError.raw_details`, `HandleClosedError.raw_details`, `HandlerTimeoutError.raw_details`, `HostCallbackFailedError.raw_details`, `HostCallbackNotRegisteredError.raw_details`, `InvalidArgumentError.raw_details`, `InvalidDelegationError.raw_details`, `InvalidTypeError.raw_details`, `IshError.raw_details`, `LifecycleHookFailedError.raw_details`, `ManualReconciliationRequiredError.raw_details`, `McpCatalogError.raw_details`, `MissingHandleError.raw_details`, `ModelFailureError.raw_details`, `ModelUsageError.raw_details`, `NativeCallError.raw_details`, `NativeLibraryError.raw_details`, `PermissionDeniedError.raw_details`, `RecursionDepthExceededError.raw_details`, `RevisionConflictError.raw_details`, `RunnerClosedError.raw_details`, `SecurityPolicyError.raw_details`, `SessionPersistenceError.raw_details`, `StatusLookupNotProvidedError.raw_details`, `StreamClosedError.raw_details`, `StreamHandlerFailedError.raw_details`, `StreamNotFinishedError.raw_details`, `StreamNotOpenError.raw_details`, `StructuredOutputConfigurationError.raw_details`, `ToolDispatchError.raw_details`, `ToolExecutionError.raw_details`, `TraceError.raw_details`, `UnclassifiedError.raw_details`, `UnimplementedError.raw_details` | returns `Result<serde_json::Map<String, Json>, Error>` (was a reference): add `?`, borrow the map where a reference was passed on, and drop a `.clone()` |
| `ish_core::ffi::stream_cursor::disposition` | returned the answer; an unknown outcome released nothing | returns `Result<Value, String>`: an unknown outcome is refused |

The workspace crates below the SDKs are not in the API locks. None of these items was in 0.2.0; the table is for code that was built against 0.2.1
before its release.

| Rust item | Earlier | In 0.2.1 |
|---|---|---|
| `ish_engine::atif` | `ish_code::atif` | the trajectory writer, moved |
| `ish_caps::coding_tools::read_only_foreign_tools`, `ish_caps::coding_tools::declares_read_only` | public functions | removed: `ToolBackend::declared_read_only` |
| `ish_engine::presets::DeclaredTool`, `ish_engine::presets::read_only_external_tools` | a public struct and function | removed: `ToolBackend::declared_read_only` |
| `ish_engine::presets::Preset::parse` | returned a `Preset` | returns `Result<Preset, String>`: an unknown name is refused |
| `ish_models::images::omitted_note` | `(media_type, data_base64)` | a third parameter, `path: Option<&str>` |
| `ish_engine::session::SessionFactory::admit` | `(agent, mcp_servers)` | also takes the session's `cwd` and answers it resolved |
| `ish_engine::session::TurnAgent`, `ish_engine::session::TurnBuild`, `ish_engine::session::FnSessionFactory` | public structs | new public fields: `host`; `cancel`; `functions` and `folder` |
| `ish_engine::session::SessionHost::load_session_held`, `ish_engine::session::SessionHost::load_session_for_client` | no `cwd` | take the `cwd` to move the session to, or `None` |
