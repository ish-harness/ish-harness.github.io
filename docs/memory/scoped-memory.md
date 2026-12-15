---
id: scoped-memory
title: Scoped Memory Store (MemoryStore)
description: "Store reusable agent knowledge across conversations with explicit memory scopes."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Scoped Memory Store (`MemoryStore`)

`MemoryStore` holds reusable knowledge for an agent across conversations. The
agent can search existing entries and, when useful, save new facts through its
memory tools.

It is in memory by default. Supply a persistence store and namespace to reload
and save entries through the shared Rust persistence engine. Use the namespace
to isolate an agent, project, or tenant; use scopes to organize categories
inside that namespace. User-specific preferences are an optional use case, not
the default memory model.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import MemoryCreateRequest, MemoryGetRequest, MemorySearchRequest, MemoryStore, MemoryStoreRequest

mem = MemoryStore.create(client, MemoryCreateRequest())

# Store memories by key and scope
mem.store(MemoryStoreRequest(key="deployment_policy", content="Review migrations before rollout", scope="agent"))
mem.store(MemoryStoreRequest(key="primary_region", content="eu-west-1", scope="project"))
mem.store(MemoryStoreRequest(key="rollback_check", content="Verify the previous image remains available", scope="agent"))
mem.store(MemoryStoreRequest(key="service_owner", content="platform-team", scope="project"))

# Retrieve by key and scope
policy = mem.get(MemoryGetRequest(key="deployment_policy", scope="agent"))
print(policy.value)

# Substring search across scopes
for entry in mem.search(MemorySearchRequest(query="rollout")).results:
    print(f"[{entry.scope}] {entry.key} = {entry.content}")

mem.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, MemoryStore } from "ish-harness";

const client = IshClient.open({});
const mem = MemoryStore.create(client, {});

mem.store({ key: "deployment_policy", content: "Review migrations before rollout", scope: "agent" });
mem.store({ key: "primary_region", content: "eu-west-1", scope: "project" });
mem.store({ key: "rollback_check", content: "Verify the previous image remains available", scope: "agent" });
mem.store({ key: "service_owner", content: "platform-team", scope: "project" });

const policy = mem.get({ key: "deployment_policy", scope: "agent" });
console.log(policy.value);
for (const entry of mem.search({ query: "rollout" }).results) {
  console.log(`[${entry.scope}] ${entry.key} = ${entry.content}`);
}

mem.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{MemoryCreateRequest, MemoryGetRequest, MemorySearchRequest, MemoryStore, MemoryStoreRequest};

let mem = MemoryStore::create(&client, MemoryCreateRequest::default())?;
let store = |key: &str, content: &str, scope: &str| {
    mem.store(MemoryStoreRequest {
        key: Some(key.into()),
        content: Some(content.into()),
        scope: Some(scope.into()),
        ..Default::default()
    })
};
store("deployment_policy", "Review migrations before rollout", "agent")?;
store("primary_region", "eu-west-1", "project")?;
store("rollback_check", "Verify the previous image remains available", "agent")?;
store("service_owner", "platform-team", "project")?;

let policy = mem.get(MemoryGetRequest {
    key: Some("deployment_policy".into()),
    scope: Some("agent".into()),
    ..Default::default()
})?;
println!("{:?}", policy.value);
let found = mem.search(MemorySearchRequest {
    query: Some("rollout".into()),
    ..Default::default()
})?;
for entry in found.results {
    println!("[{}] {} = {}", entry.scope, entry.key, entry.content);
}

mem.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
mem, err := ish.CreateMemoryStore(client, ish.MemoryCreateRequest{})
if err != nil {
	panic(err)
}
defer mem.Close()

store := func(key, content, scope string) {
	if err := mem.Store(ish.MemoryStoreRequest{Key: &key, Content: &content, Scope: &scope}); err != nil {
		panic(err)
	}
}
store("deployment_policy", "Review migrations before rollout", "agent")
store("primary_region", "eu-west-1", "project")
store("rollback_check", "Verify the previous image remains available", "agent")
store("service_owner", "platform-team", "project")

key, scope, query := "deployment_policy", "agent", "rollout"
policy, err := mem.Get(ish.MemoryGetRequest{Key: &key, Scope: &scope})
if err != nil {
	panic(err)
}
fmt.Println(*policy.Value)

found, err := mem.Search(ish.MemorySearchRequest{Query: &query})
if err != nil {
	panic(err)
}
for _, entry := range found.Results {
	fmt.Printf("[%s] %s = %s\n", entry.Scope, entry.Key, entry.Content)
}
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var mem = MemoryStore.Create(client, new MemoryCreateRequest());

mem.Store(new MemoryStoreRequest { Key = "deployment_policy", Content = "Review migrations before rollout", Scope = "agent" });
mem.Store(new MemoryStoreRequest { Key = "primary_region", Content = "eu-west-1", Scope = "project" });
mem.Store(new MemoryStoreRequest { Key = "rollback_check", Content = "Verify the previous image remains available", Scope = "agent" });
mem.Store(new MemoryStoreRequest { Key = "service_owner", Content = "platform-team", Scope = "project" });

var policy = mem.Get(new MemoryGetRequest { Key = "deployment_policy", Scope = "agent" });
Console.WriteLine(policy.Value);
foreach (var entry in mem.Search(new MemorySearchRequest { Query = "rollout" }).Results)
{
    Console.WriteLine($"[{entry.Scope}] {entry.Key} = {entry.Content}");
}
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.MemoryCreateRequest;
import io.github.ishharness.MemoryGetRequest;
import io.github.ishharness.MemorySearchRequest;
import io.github.ishharness.MemoryStore;
import io.github.ishharness.MemoryStoreRequest;

try (var mem = MemoryStore.create(client, new MemoryCreateRequest())) {
  mem.store(new MemoryStoreRequest().withKey("deployment_policy").withContent("Review migrations before rollout").withScope("agent"));
  mem.store(new MemoryStoreRequest().withKey("primary_region").withContent("eu-west-1").withScope("project"));
  mem.store(new MemoryStoreRequest().withKey("rollback_check").withContent("Verify the previous image remains available").withScope("agent"));
  mem.store(new MemoryStoreRequest().withKey("service_owner").withContent("platform-team").withScope("project"));

  var policy = mem.get(new MemoryGetRequest().withKey("deployment_policy").withScope("agent"));
  System.out.println(policy.value().orElse(""));
  for (var entry : mem.search(new MemorySearchRequest().withQuery("rollout")).results()) {
    System.out.printf("[%s] %s = %s%n", entry.scope(), entry.key(), entry.content());
  }
}
```

  </TabItem>
</Tabs>

A store created from an empty `MemoryCreateRequest` stays in memory unless
persistence is explicitly supplied (`persistence_handle` and `namespace`).
Durable stores use the same SQLite WAL or `StorageConnector` backend as agent
traces. Recreate a store with the same namespace after restart to recover its
entries. Context entries and memories are stored separately even when they
share one persistence handle.

```mermaid
flowchart LR
    App["Application"] --> Save["Save memory with scope and key"]
    Save --> Store["Shared MemoryStore"]
    Agent["Agent"] --> Query["Recall or search within a scope"]
    Query --> Store
    Store --> Result["Matching memory entries"]
    Result --> Agent
```

---

## Find saved entries

`search` (a `MemorySearchRequest` with `query` and an optional `scope`) performs
case-insensitive substring matching against each entry's key and content. A
`scope` limits results to that exact
scope; results follow insertion order. Short queries work, but search does not
rank by meaning or infer related terms. Store concise notes with useful keys,
then search with words likely to appear in the note. For passage retrieval over
a larger value stored in context, use the `ContextStore` document operations
described in the [Blackboard guide](../context/blackboard).

---

## Keep memories separate by scope

`scope` is a free-form category matched by exact equality, defaulting to
`"agent"` when omitted. It separates categories of knowledge, not access or
retention: persistence is controlled by the configured backend and
authorization remains the application's responsibility. Two entries may share
the same `key` under different scopes without overwriting one another. A
lookup without a scope returns the most recently stored entry for that key.

| Scope | Common use |
| :--- | :--- |
| **`agent`** | Agent-owned operating rules, learned tool notes, and reusable heuristics. This is the default scope. |
| **`project`** | Decisions, environment facts, and conventions shared by agents working on one project. |
| **`domain`** | Knowledge reused by agents with the same specialist role. |
| **`global`** | Shared rules or constants when broad access is intentional. |
| **`user`** | Individual preferences when an application explicitly needs user-specific memory. |

### Isolate Memory Namespaces

Use a distinct `namespace` for each agent or project that must have isolated
long-term memory. `scope` is an exact-match category inside one namespace; it
is not an authorization boundary. Enforce tenant access in the application and
use distinct namespaces when separate tenants must not see one another's
memory.

---

## Memory APIs Across SDKs

Every SDK has the same `MemoryStore` operations, each taking one request object
(`MemoryStoreRequest`, `MemoryGetRequest`, `MemorySearchRequest`, ...). Only
the casing and the creation call differ:

| SDK | Create | Store call |
| --- | --- | --- |
| Python | `MemoryStore.create(client, MemoryCreateRequest())` | `mem.store(MemoryStoreRequest(key=..., content=..., scope=...))` |
| TypeScript | `MemoryStore.create(client, {})` | `mem.store({ key, content, scope })` |
| Rust | `MemoryStore::create(&client, MemoryCreateRequest::default())?` | `mem.store(MemoryStoreRequest { key: Some(..), content: Some(..), scope: Some(..), ..Default::default() })?` |
| Go | `ish.CreateMemoryStore(client, ish.MemoryCreateRequest{})` | `mem.Store(ish.MemoryStoreRequest{Key: &key, Content: &content, Scope: &scope})` |
| C# | `MemoryStore.Create(client, new MemoryCreateRequest())` | `mem.Store(new MemoryStoreRequest { Key = ..., Content = ..., Scope = ... })` |
| Java | `MemoryStore.create(client, new MemoryCreateRequest())` | `mem.store(new MemoryStoreRequest().withKey(..).withContent(..).withScope(..))` |

`MemoryStore.attach(client, handle)` (`ish.AttachMemoryStore` in Go) wraps a
memory handle that already exists, and `close()` releases it. `get` answers a
`MemoryGetResponse` whose `value` is empty when no entry matches.

An unscoped `get` (a `MemoryGetRequest` without `scope`) returns the value from
the most recently written scope for that key. Pass `scope` when the exact scope
matters; scoped lookups never fall through to another scope.

---

## Agent Memory Tools

When used with an agent, `MemoryStore` avoids injecting full entry payloads
into every prompt. Instead, `get_system_prompt_block()` emits only a compact
index header:

```text
[Available Memories (N items): `key1`, `key2`. Use `recall_memory` to fetch details.]
```

Two Rust-backed tools let the agent manage reusable knowledge during a run:

- **`recall_memory(query, scope?)`** (`read_only = true`, `parallel_safe = true`):
  Runs `recall_formatted` and returns `[SCOPE] key: content` lines joined by
  newlines.
- **`persist_memory(key, content, scope?)`** (`mutates = true`,
  `parallel_safe = false`): Writes into `MemoryStore` under `scope` (or
  `default_scope`, `"agent"`).

This makes long-term memory agent-managed in normal use: the model can recall
relevant notes and proactively save stable findings without a person manually
writing each entry. Saving still happens through an explicit tool call. The
runtime does not silently turn every message into a memory, and durable storage
still requires a persistence store and namespace. The model may decide not to
save a particular fact, so provide clear instructions or approval rules when
your application requires predictable memory updates.

In every SDK, put the prompt block in the instructions and pass the memory
tools on the run: `get_system_prompt_block` returns the prompt block, and
`agent_tools` returns one entry per tool (name, description, parameters, and the
operation that Rust runs). Copy those members into the `ToolDescriptor`s of
`AgentRunRequest.tools`; no host handler is needed because Rust runs the
operations itself.

| SDK | Prompt block | Tools |
| --- | --- | --- |
| Python | `mem.get_system_prompt_block(MemoryPromptRequest()).prompt_block` | `mem.agent_tools(MemoryAgentToolsRequest()).tools` |
| TypeScript | `mem.getSystemPromptBlock({}).prompt_block` | `mem.agentTools({}).tools` |
| Rust | `mem.get_system_prompt_block(MemoryPromptRequest::default())?.prompt_block` | `mem.agent_tools(MemoryAgentToolsRequest::default())?.tools` |
| Go | `mem.GetSystemPromptBlock(ish.MemoryPromptRequest{})` then `.PromptBlock` | `mem.AgentTools(ish.MemoryAgentToolsRequest{})` then `.Tools` |
| C# | `mem.GetSystemPromptBlock(new MemoryPromptRequest()).PromptBlock` | `mem.AgentTools(new MemoryAgentToolsRequest()).Tools` |
| Java | `mem.getSystemPromptBlock(new MemoryPromptRequest()).promptBlock()` | `mem.agentTools(new MemoryAgentToolsRequest()).tools()` |

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import (
    AgentHandlers,
    AgentRunRequest,
    MemoryAgentToolsRequest,
    MemoryCreateRequest,
    MemoryPromptRequest,
    MemoryStore,
    MemoryStoreRequest,
    ModelConfig,
    ToolDescriptor,
)

mem = MemoryStore.create(client, MemoryCreateRequest())
mem.store(MemoryStoreRequest(key="deployment_policy", content="Review migrations before rollout", scope="agent"))

tools = [
    ToolDescriptor(
        name=tool.name,
        description=tool.description,
        operation=tool.operation,
        parameters=tool.parameters,
        base_payload=tool.base_payload,
        read_only=tool.read_only,
        parallel_safe=tool.parallel_safe,
        mutates=tool.mutates,
        result_text_field=tool.result_text_field,
    )
    for tool in mem.agent_tools(MemoryAgentToolsRequest()).tools
]
prompt_block = mem.get_system_prompt_block(MemoryPromptRequest()).prompt_block

response = client.agent_run(
    AgentRunRequest(
        agent_name="assistant",
        model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
        system_prompt="Use saved deployment guidance. Save stable new rollout rules when useful.\n\n" + prompt_block,
        tools=tools,
        user_prompt="What should be checked before deployment?",
    ),
    AgentHandlers(),
)
print(response.content)
mem.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, MemoryStore } from "ish-harness";

const client = IshClient.open({});
const mem = MemoryStore.create(client, {});
mem.store({ key: "deployment_policy", content: "Review migrations before rollout", scope: "agent" });

const tools = mem.agentTools({}).tools.map((tool) => ({
  name: tool.name,
  description: tool.description,
  operation: tool.operation,
  parameters: tool.parameters,
  base_payload: tool.base_payload,
  read_only: tool.read_only,
  parallel_safe: tool.parallel_safe,
  mutates: tool.mutates,
  result_text_field: tool.result_text_field ?? undefined,
}));
const promptBlock = mem.getSystemPromptBlock({}).prompt_block;
const response = client.agentRun(
  {
    agent_name: "assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    system_prompt: `Use saved deployment guidance. Save stable new rollout rules when useful.\n\n${promptBlock}`,
    tools,
    user_prompt: "What should be checked before deployment?",
  },
  { tools: [], workflows: [], hostSubagents: [], hostPersistence: {} },
);
console.log(response.content);
mem.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, MemoryAgentToolsRequest, MemoryCreateRequest};
use ish_harness::{MemoryPromptRequest, MemoryStore, MemoryStoreRequest, ModelConfig, ToolDescriptor};

let mem = MemoryStore::create(&client, MemoryCreateRequest::default())?;
mem.store(MemoryStoreRequest {
    key: Some("deployment_policy".into()),
    content: Some("Review migrations before rollout".into()),
    scope: Some("agent".into()),
    ..Default::default()
})?;

let tools: Vec<ToolDescriptor> = mem
    .agent_tools(MemoryAgentToolsRequest::default())?
    .tools
    .into_iter()
    .map(|tool| ToolDescriptor {
        name: Some(tool.name),
        description: Some(tool.description),
        operation: Some(tool.operation),
        parameters: Some(tool.parameters),
        base_payload: Some(tool.base_payload),
        read_only: Some(tool.read_only),
        parallel_safe: Some(tool.parallel_safe),
        mutates: Some(tool.mutates),
        result_text_field: tool.result_text_field,
        ..Default::default()
    })
    .collect();
let prompt_block = mem.get_system_prompt_block(MemoryPromptRequest::default())?.prompt_block;

let response = client.agent_run(
    AgentRunRequest {
        agent_name: Some("assistant".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        system_prompt: Some(format!(
            "Use saved deployment guidance. Save stable new rollout rules when useful.\n\n{prompt_block}"
        )),
        tools: Some(tools),
        user_prompt: Some("What should be checked before deployment?".into()),
        ..Default::default()
    },
    AgentHandlers::default(),
    None,
)?;
println!("{}", response.content);
mem.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
mem, err := ish.CreateMemoryStore(client, ish.MemoryCreateRequest{})
if err != nil {
	panic(err)
}
defer mem.Close()

key, content, scope := "deployment_policy", "Review migrations before rollout", "agent"
if err := mem.Store(ish.MemoryStoreRequest{Key: &key, Content: &content, Scope: &scope}); err != nil {
	panic(err)
}

memTools, err := mem.AgentTools(ish.MemoryAgentToolsRequest{})
if err != nil {
	panic(err)
}
var tools []ish.ToolDescriptor
for _, tool := range memTools.Tools {
	tools = append(tools, ish.ToolDescriptor{
		Name:            &tool.Name,
		Description:     &tool.Description,
		Operation:       &tool.Operation,
		Parameters:      tool.Parameters,
		BasePayload:     tool.BasePayload,
		ReadOnly:        &tool.ReadOnly,
		ParallelSafe:    &tool.ParallelSafe,
		Mutates:         &tool.Mutates,
		ResultTextField: tool.ResultTextField,
	})
}
block, err := mem.GetSystemPromptBlock(ish.MemoryPromptRequest{})
if err != nil {
	panic(err)
}

name, prompt := "assistant", "What should be checked before deployment?"
system := "Use saved deployment guidance. Save stable new rollout rules when useful.\n\n" + block.PromptBlock
provider, model := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini"
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:    &name,
	Model:        &ish.ModelConfig{Provider: &provider, Name: &model},
	SystemPrompt: &system,
	Tools:        tools,
	UserPrompt:   &prompt,
}, ish.AgentHandlers{})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var mem = MemoryStore.Create(client, new MemoryCreateRequest());
mem.Store(new MemoryStoreRequest { Key = "deployment_policy", Content = "Review migrations before rollout", Scope = "agent" });

var tools = mem.AgentTools(new MemoryAgentToolsRequest()).Tools
    .Select(tool => new ToolDescriptor
    {
        Name = tool.Name,
        Description = tool.Description,
        Operation = tool.Operation,
        Parameters = tool.Parameters,
        BasePayload = tool.BasePayload,
        ReadOnly = tool.ReadOnly,
        ParallelSafe = tool.ParallelSafe,
        Mutates = tool.Mutates,
        ResultTextField = tool.ResultTextField,
    })
    .ToList();
var promptBlock = mem.GetSystemPromptBlock(new MemoryPromptRequest()).PromptBlock;

var response = client.AgentRun(
    new AgentRunRequest
    {
        AgentName = "assistant",
        Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
        SystemPrompt = $"Use saved deployment guidance. Save stable new rollout rules when useful.\n\n{promptBlock}",
        Tools = tools,
        UserPrompt = "What should be checked before deployment?",
    },
    new AgentHandlers());
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.MemoryAgentToolsRequest;
import io.github.ishharness.MemoryCreateRequest;
import io.github.ishharness.MemoryPromptRequest;
import io.github.ishharness.MemoryStore;
import io.github.ishharness.MemoryStoreRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.ToolDescriptor;

try (var mem = MemoryStore.create(client, new MemoryCreateRequest())) {
  mem.store(new MemoryStoreRequest().withKey("deployment_policy").withContent("Review migrations before rollout").withScope("agent"));

  var tools = mem.agentTools(new MemoryAgentToolsRequest()).tools().stream()
      .map(tool -> {
        var descriptor = new ToolDescriptor()
            .withName(tool.name())
            .withDescription(tool.description())
            .withOperation(tool.operation())
            .withParameters(tool.parameters())
            .withBasePayload(tool.basePayload())
            .withReadOnly(tool.readOnly())
            .withParallelSafe(tool.parallelSafe())
            .withMutates(tool.mutates());
        return tool.resultTextField().map(descriptor::withResultTextField).orElse(descriptor);
      })
      .toList();
  var promptBlock = mem.getSystemPromptBlock(new MemoryPromptRequest()).promptBlock();

  var request = new AgentRunRequest()
      .withAgentName("assistant")
      .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withSystemPrompt("Use saved deployment guidance. Save stable new rollout rules when useful.\n\n" + promptBlock)
      .withTools(tools)
      .withUserPrompt("What should be checked before deployment?");
  var response = client.agentRun(request, new AgentHandlers(), null);
  System.out.println(response.content());
}
```

  </TabItem>
</Tabs>
