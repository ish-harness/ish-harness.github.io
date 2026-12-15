---
id: tools
title: Tools
description: "Give an ISH agent tools: named actions that the model can request and your application can execute."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Tools

Tools are the actions an agent can request, such as looking up an order or
reading a file. Each tool has a name, a description, an input schema, and an
implementation. Before running it, ISH checks the arguments and configured
permissions; after it runs, ISH checks the result and returns it to the model.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, HostTool, ModelConfig, ToolDescriptor, ToolHandler


def double(name, arguments, cancellation):
    return arguments["value"] * 2


double_tool = HostTool(
    descriptor=ToolDescriptor(
        name="double",
        description="Double an integer.",
        parameters={
            "type": "object",
            "properties": {"value": {"type": "integer"}},
            "required": ["value"],
        },
        read_only=True,
        parallel_safe=True,
    ),
    handler=ToolHandler.blocking(double),
)
request = AgentRunRequest(
    agent_name="math_agent",
    model=ModelConfig(provider="openai_chat", name="gpt-4o-mini"),
    instructions="Use the supplied tool when it helps answer.",
    user_prompt="Double 21.",
)
response = client.agent_run(request, AgentHandlers(tools=[double_tool]))
print(response.content)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { ToolHandler } from "ish-harness";

const doubleTool = {
  descriptor: {
    name: "double",
    description: "Double an integer.",
    parameters: {
      type: "object",
      properties: { value: { type: "integer" } },
      required: ["value"],
    },
    read_only: true,
    parallel_safe: true,
  },
  handler: ToolHandler.blocking((_name, args) => (args as { value: number }).value * 2),
};
const handlers = { tools: [doubleTool], workflows: [], hostSubagents: [], hostPersistence: {} };
const request = {
  agent_name: "math_agent",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  instructions: "Use the supplied tool when it helps answer.",
  user_prompt: "Double 21.",
};

const response = await client.agentRunAsync(request, handlers);
console.log(response.content);
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, HostTool, Json, ModelConfig, ToolDescriptor, ToolHandler};
use serde_json::json;

let double_tool = HostTool {
    descriptor: ToolDescriptor {
        name: Some("double".into()),
        description: Some("Double an integer.".into()),
        parameters: serde_json::from_value(json!({
            "type": "object",
            "properties": { "value": { "type": "integer" } },
            "required": ["value"]
        }))
        .ok(),
        read_only: Some(true),
        parallel_safe: Some(true),
        ..Default::default()
    },
    handler: ToolHandler::blocking(|_name, arguments, _cancel| {
        let value = arguments["value"].as_i64().unwrap_or(0);
        Ok(Json::from(value * 2))
    }),
};
let request = AgentRunRequest {
    agent_name: Some("math_agent".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    instructions: Some("Use the supplied tool when it helps answer.".into()),
    user_prompt: Some("Double 21.".into()),
    ..Default::default()
};
let handlers = AgentHandlers { tools: vec![double_tool], ..Default::default() };
let response = client.agent_run(request, handlers, None)?;
println!("{}", response.content);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
name, description, readOnly, parallelSafe := "double", "Double an integer.", true, true
doubleTool := ish.HostTool{
	Descriptor: ish.ToolDescriptor{
		Name:         &name,
		Description:  &description,
		ReadOnly:     &readOnly,
		ParallelSafe: &parallelSafe,
		Parameters: map[string]any{
			"type":       "object",
			"properties": map[string]any{"value": map[string]any{"type": "integer"}},
			"required":   []string{"value"},
		},
	},
	Handler: ish.BlockingToolHandler(func(ctx context.Context, name string, arguments any) (any, error) {
		args, _ := arguments.(map[string]any)
		number, _ := args["value"].(json.Number) // JSON numbers arrive as json.Number
		value, err := number.Int64()
		if err != nil {
			return nil, err
		}
		return value * 2, nil
	}),
}
agentName, instructions, prompt := "math_agent", "Use the supplied tool when it helps answer.", "Double 21."
provider, model := ish.ModelConfigProviderOpenaiChat, "gpt-4o-mini"
response, err := client.AgentRun(context.Background(), ish.AgentRunRequest{
	AgentName:    &agentName,
	Model:        &ish.ModelConfig{Provider: &provider, Name: &model},
	Instructions: &instructions,
	UserPrompt:   &prompt,
}, ish.AgentHandlers{Tools: []ish.HostTool{doubleTool}})
if err != nil {
	panic(err)
}
fmt.Println(response.Content)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var schema = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(
    """{"type":"object","properties":{"value":{"type":"integer"}},"required":["value"]}""");
var doubleTool = new HostTool
{
    Descriptor = new ToolDescriptor
    {
        Name = "double",
        Description = "Double an integer.",
        Parameters = schema,
        ReadOnly = true,
        ParallelSafe = true,
    },
    Handler = ToolHandler.Blocking((name, arguments, cancellationToken) =>
        JsonSerializer.SerializeToElement(arguments.GetProperty("value").GetInt64() * 2)),
};
var request = new AgentRunRequest
{
    AgentName = "math_agent",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    Instructions = "Use the supplied tool when it helps answer.",
    UserPrompt = "Double 21.",
};
var response = client.AgentRun(request, new AgentHandlers { Tools = [doubleTool] });
Console.WriteLine(response.Content);
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.HostTool;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ModelConfigProvider;
import io.github.ishharness.ToolDescriptor;
import io.github.ishharness.ToolHandler;
import java.util.List;
import java.util.Map;

ObjectMapper mapper = new ObjectMapper();
ToolDescriptor descriptor = new ToolDescriptor()
    .withName("double")
    .withDescription("Double an integer.")
    .withReadOnly(true)
    .withParallelSafe(true)
    .withParameters(Map.<String, JsonNode>of(
        "type", mapper.valueToTree("object"),
        "properties", mapper.readTree("{\"value\":{\"type\":\"integer\"}}"),
        "required", mapper.valueToTree(List.of("value"))));
HostTool doubleTool = new HostTool(descriptor, ToolHandler.blocking(
    (name, arguments, cancel) -> mapper.valueToTree(arguments.path("value").asLong() * 2)));
AgentRunRequest request = new AgentRunRequest()
    .withAgentName("math_agent")
    .withModel(new ModelConfig().withProvider(ModelConfigProvider.OPENAI_CHAT).withName("gpt-4o-mini"))
    .withInstructions("Use the supplied tool when it helps answer.")
    .withUserPrompt("Double 21.");
var response = client.agentRun(request, new AgentHandlers().withTools(List.of(doubleTool)), null);
System.out.println(response.content());
```

  </TabItem>
</Tabs>

## Build a schema from a function

Every SDK declares a tool's JSON Schema explicitly, as in the example above.
When you would rather derive it from a function's facts, every SDK exposes the
same Rust operation, `tool_schema_from_signature`
(`client.tool_schema_from_signature(request)` in Python and Rust,
`client.toolSchemaFromSignature(request)` in TypeScript and Java, and
`client.ToolSchemaFromSignature(request)` in Go and C#). The request carries the
function's name, docstring, and parameters (each with a type descriptor and an
optional default); the response returns the tool's `name`, `description`, and
`parameters_schema`:

- **Name**: the function name.
- **Description**: the docstring, or `tool: <name>` when there is none.
- **Schema**: one property per parameter. Parameters without a default are
  required; other defaults become the property's `default`.
- **Secrets**: a parameter whose name contains `token`, `secret`, `key`,
  `password`, `auth`, or `credential` is marked `x-ish-secret-input`.

Explicit `name`, `description`, and `parameters_schema` members of the request
always win. Pass the response members to a `ToolDescriptor`. Every SDK uses the
same Rust execution and policy rules.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import (
    ToolSchemaFromSignatureRequest,
    ToolSchemaFromSignatureRequestFunction,
    ToolSchemaFromSignatureRequestFunctionParametersItem as Parameter,
)

schema = client.tool_schema_from_signature(
    ToolSchemaFromSignatureRequest(
        function=ToolSchemaFromSignatureRequestFunction(
            name="get_weather",
            doc="Get weather for a city.",
            parameters=[
                Parameter(name="city", annotation={"type": "str"}),
                Parameter(name="days", annotation={"type": "int"}, has_default=True, default=3),
            ],
        )
    )
)
print(schema.name)  # get_weather
print(schema.description)  # Get weather for a city.
print(schema.parameters_schema)  # city is required; days defaults to 3
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
const schema = client.toolSchemaFromSignature({
  function: {
    name: "get_weather",
    doc: "Get weather for a city.",
    parameters: [
      { name: "city", annotation: { type: "str" } },
      { name: "days", annotation: { type: "int" }, has_default: true, default: 3 },
    ],
  },
});
console.log(schema.name); // get_weather
console.log(schema.description); // Get weather for a city.
console.log(JSON.stringify(schema.parameters_schema)); // city is required; days defaults to 3
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::ToolSchemaFromSignatureRequestFunctionParametersItem as Parameter;
use ish_harness::{ToolSchemaFromSignatureRequest, ToolSchemaFromSignatureRequestFunction};
use serde_json::json;

let schema = client.tool_schema_from_signature(ToolSchemaFromSignatureRequest {
    function: Some(ToolSchemaFromSignatureRequestFunction {
        name: Some("get_weather".into()),
        doc: Some("Get weather for a city.".into()),
        parameters: Some(vec![
            Parameter {
                name: Some("city".into()),
                annotation: Some(json!({ "type": "str" })),
                ..Default::default()
            },
            Parameter {
                name: Some("days".into()),
                annotation: Some(json!({ "type": "int" })),
                has_default: Some(true),
                default: Some(json!(3)),
                ..Default::default()
            },
        ]),
        ..Default::default()
    }),
    ..Default::default()
})?;
println!("{:?}", schema.name); // Some("get_weather")
println!("{:?}", schema.description); // Some("Get weather for a city.")
println!("{:?}", schema.parameters_schema); // city is required; days defaults to 3
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
name, doc, city, days := "get_weather", "Get weather for a city.", "city", "days"
hasDefault := true
schema, err := client.ToolSchemaFromSignature(ish.ToolSchemaFromSignatureRequest{
	Function: &ish.ToolSchemaFromSignatureRequestFunction{
		Name: &name,
		Doc:  &doc,
		Parameters: []ish.ToolSchemaFromSignatureRequestFunctionParametersItem{
			{Name: &city, Annotation: map[string]any{"type": "str"}},
			{Name: &days, Annotation: map[string]any{"type": "int"}, HasDefault: &hasDefault, Default: 3},
		},
	},
})
if err != nil {
	panic(err)
}
fmt.Println(*schema.Name)        // get_weather
fmt.Println(*schema.Description) // Get weather for a city.
fmt.Println(schema.ParametersSchema)  // city is required; days defaults to 3
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var schema = client.ToolSchemaFromSignature(new ToolSchemaFromSignatureRequest
{
    Function = new ToolSchemaFromSignatureRequestFunction
    {
        Name = "get_weather",
        Doc = "Get weather for a city.",
        Parameters =
        [
            new ToolSchemaFromSignatureRequestFunctionParametersItem
            {
                Name = "city",
                Annotation = JsonSerializer.SerializeToElement(new { type = "str" }),
            },
            new ToolSchemaFromSignatureRequestFunctionParametersItem
            {
                Name = "days",
                Annotation = JsonSerializer.SerializeToElement(new { type = "int" }),
                HasDefault = true,
                Default = JsonSerializer.SerializeToElement(3),
            },
        ],
    },
});
Console.WriteLine(schema.Name); // get_weather
Console.WriteLine(schema.Description); // Get weather for a city.
Console.WriteLine(JsonSerializer.Serialize(schema.ParametersSchema)); // city is required; days defaults to 3
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.ToolSchemaFromSignatureRequest;
import io.github.ishharness.ToolSchemaFromSignatureRequestFunction;
import io.github.ishharness.ToolSchemaFromSignatureRequestFunctionParametersItem;
import java.util.List;
import java.util.Map;

ObjectMapper mapper = new ObjectMapper();
var schema = client.toolSchemaFromSignature(new ToolSchemaFromSignatureRequest()
    .withFunction(new ToolSchemaFromSignatureRequestFunction()
        .withName("get_weather")
        .withDoc("Get weather for a city.")
        .withParameters(List.of(
            new ToolSchemaFromSignatureRequestFunctionParametersItem()
                .withName("city")
                .withAnnotation(mapper.valueToTree(Map.of("type", "str"))),
            new ToolSchemaFromSignatureRequestFunctionParametersItem()
                .withName("days")
                .withAnnotation(mapper.valueToTree(Map.of("type", "int")))
                .withHasDefault(true)
                .withDefault(mapper.valueToTree(3))))));
System.out.println(schema.name()); // Optional[get_weather]
System.out.println(schema.description()); // Optional[Get weather for a city.]
System.out.println(schema.parametersSchema()); // city is required; days defaults to 3
```

  </TabItem>
</Tabs>

## How tool calls are checked

Before a tool runs, the runtime checks its arguments against the declared schema and applies configured permissions and guardrails. If an argument contains an authorized data reference, the runtime resolves it before calling the tool. It checks the result before returning it to the model and can save large output outside the prompt.

Tools that read without changing state may run concurrently when a model requests them together. Tools that write, need approval, or rely on ordered checks run in sequence. For sensitive tools, declare the schema precisely and apply least-privilege permissions.

## Choose tool behavior

| Behavior | Use it for |
| --- | --- |
| Read-only | Looking up data without changing it |
| Parallel-safe | Independent reads that can run together |
| Approval required | Actions that need a person to confirm |
| Skill-gated | Tools that should appear only for an active skill |
| Direct return | A tool whose result should end the agent turn |

Declare the input schema and side effects honestly. The runtime uses those declarations to decide which tools to expose and whether they may run concurrently. See the [API reference](../api-reference/primitives) for advanced tool options and staged execution.

## Tool errors, staged results

A recoverable error is returned to the model as a tool result so it can adjust its next action. A fatal error stops the run when continuing would be unsafe. Staged changes are published only when the result passes configured checks.

Tool callbacks execute in your application. Pair them with [Guardrails](../interceptors/guardrails), [Tool Output Management](../context/tool-output-management), and [skill gating](../skills/agent-integration) when they access sensitive resources.
