---
id: permissions
title: Permission Policies
description: "Reference for path permissions, data access rules, domain checks, and tool-call decisions."
slug: /api-reference/permissions
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Permission Policies

The SDKs expose four policy helpers:

- **Path permissions** with `PermissionsManager`.
- **Data access and redaction policies** with `DataPlanePolicy`.
- **Hostname allowlist decisions** with the `security.check_domain`
  operation: `client.security_check_domain(...)` in every SDK
  (`SecurityCheckDomain` in Go and C#, `securityCheckDomain` in TypeScript and
  Java).
- **Credential tokenization** with `SecretMasker` in every SDK, which issues
  `[SECRET:...]` references.

These APIs do not automatically intercept arbitrary network or filesystem calls
inside custom application code.

## Path permissions (`PermissionsManager`)

`PermissionsManager.create(client, request)` takes a `default_mode` and an
ordered list of `PermissionRule` items (`paths`, `operations`, `mode`).
`explain(...)` answers whether an operation on a path is allowed and why;
`check_file_tool(...)`, `explain_file_tool(...)`, and `check_tool_call(...)` decide
for a named file tool or a proposed tool call, and `describe(...)` returns the
configured rules. See [Deterministic guardrails](../interceptors/guardrails#filesystem-permission-decisions)
for a complete example in all six SDKs.

## Data-plane policy (`DataPlanePolicy`)

`DataPlanePolicy` restricts `$DATA:` / `$SOURCE_DATA:` cross-tool transfers and
can mask secrets or PII in handled payloads:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, DataPlanePolicy, DataPolicyCheckRequest, DataPolicyCreateRequest
from ish import ModelConfig, RegisterAccessRule, ProviderKind

policy = DataPlanePolicy.create(
    client,
    DataPolicyCreateRequest(
        rules=[
            RegisterAccessRule(
                agent_pattern="public_*",
                source_tool_pattern="*",
                target_tool_pattern="private_*",
                mode="deny",
            )
        ],
        default_mode="allow",
        mask_secrets=True,
    ),
)
check = DataPolicyCheckRequest(agent_name="public_worker", source_tool="read_logs", target_tool="private_sink")
print("Allowed:", policy.check(check).allowed)

request = AgentRunRequest(
    agent_name="reviewer",
    model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
    user_prompt="Review the latest logs.",
    data_policy_handle=policy.handle_id(),
)
print(client.agent_run(request, AgentHandlers()).content)
policy.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { DataPlanePolicy, IshClient } from "ish-harness";

const client = IshClient.open({});
const policy = DataPlanePolicy.create(client, {
  rules: [
    {
      agent_pattern: "public_*",
      source_tool_pattern: "*",
      target_tool_pattern: "private_*",
      mode: "deny",
    },
  ],
  default_mode: "allow",
  mask_secrets: true,
});
console.log("Allowed:", policy.check({ agent_name: "public_worker", source_tool: "read_logs", target_tool: "private_sink" }).allowed);

const response = client.agentRun(
  {
    agent_name: "reviewer",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    user_prompt: "Review the latest logs.",
    data_policy_handle: policy.handleId(),
  },
  {},
);
console.log(response.content);
policy.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{AgentHandlers, AgentRunRequest, DataPlanePolicy, DataPolicyCheckRequest, DataPolicyCreateRequest};
use ish_harness::{ModelConfig, RegisterAccessRule};

let policy = DataPlanePolicy::create(
    &client,
    DataPolicyCreateRequest {
        rules: Some(vec![RegisterAccessRule {
            agent_pattern: Some("public_*".into()),
            source_tool_pattern: Some("*".into()),
            target_tool_pattern: Some("private_*".into()),
            mode: Some("deny".into()),
        }]),
        default_mode: Some("allow".into()),
        mask_secrets: Some(true),
        ..Default::default()
    },
)?;
let check = policy.check(DataPolicyCheckRequest {
    agent_name: Some("public_worker".into()),
    source_tool: Some("read_logs".into()),
    target_tool: Some("private_sink".into()),
    ..Default::default()
})?;
println!("Allowed: {:?}", check.allowed);

let request = AgentRunRequest {
    agent_name: Some("reviewer".into()),
    model: Some(ModelConfig {
        provider: Some("openai_chat".into()),
        name: Some("gpt-4o-mini".into()),
        ..Default::default()
    }),
    user_prompt: Some("Review the latest logs.".into()),
    data_policy_handle: Some(policy.handle_id()?.to_string()),
    ..Default::default()
};
println!("{}", client.agent_run(request, AgentHandlers::default(), None)?.content.unwrap_or_default());
policy.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
policy, err := ish.DataPlanePolicy{}.Create(client, ish.DataPolicyCreateRequest{
	Rules: []ish.RegisterAccessRule{{
		AgentPattern:      new("public_*"),
		SourceToolPattern: new("*"),
		TargetToolPattern: new("private_*"),
		Mode:              new("deny"),
	}},
	DefaultMode: new("allow"),
	MaskSecrets: new(true),
})
if err != nil {
	panic(err)
}
defer policy.Close()
check, err := policy.Check(ish.DataPolicyCheckRequest{
	AgentName:  new("public_worker"),
	SourceTool: new("read_logs"),
	TargetTool: new("private_sink"),
})
if err != nil {
	panic(err)
}
fmt.Println("Allowed:", *check.Allowed)

handle, err := policy.HandleID()
if err != nil {
	panic(err)
}
response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:        new("reviewer"),
	Model:            &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	UserPrompt:       new("Review the latest logs."),
	DataPolicyHandle: &handle,
}, ish.AgentHandlers{}, nil)
if err != nil {
	panic(err)
}
if response.Content != nil {
	fmt.Println(*response.Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var policy = DataPlanePolicy.Create(client, new DataPolicyCreateRequest
{
    Rules =
    [
        new RegisterAccessRule
        {
            AgentPattern = "public_*",
            SourceToolPattern = "*",
            TargetToolPattern = "private_*",
            Mode = "deny",
        },
    ],
    DefaultMode = "allow",
    MaskSecrets = true,
});
var check = policy.Check(new DataPolicyCheckRequest
{
    AgentName = "public_worker",
    SourceTool = "read_logs",
    TargetTool = "private_sink",
});
Console.WriteLine($"Allowed: {check.Allowed}");

var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "reviewer",
    Model = new ModelConfig { Provider = "openai_chat", Name = "gpt-4o-mini" },
    UserPrompt = "Review the latest logs.",
    DataPolicyHandle = policy.HandleId(),
}, new AgentHandlers());
Console.WriteLine(response.Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var policy = DataPlanePolicy.create(client, new DataPolicyCreateRequest()
    .withRules(List.of(new RegisterAccessRule()
        .withAgentPattern("public_*")
        .withSourceToolPattern("*")
        .withTargetToolPattern("private_*")
        .withMode("deny")))
    .withDefaultMode("allow")
    .withMaskSecrets(true))) {
  var check = policy.check(new DataPolicyCheckRequest()
      .withAgentName("public_worker")
      .withSourceTool("read_logs")
      .withTargetTool("private_sink"));
  System.out.println("Allowed: " + check.getAllowed());

  var request = new AgentRunRequest()
      .withAgentName("reviewer")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withUserPrompt("Review the latest logs.")
      .withDataPolicyHandle(policy.handleId());
  System.out.println(client.agentRun(request, new AgentHandlers(), null).getContent());
}
```

</TabItem>
</Tabs>

Review rule precedence and defaults for your use case. A policy that defaults
to `allow` needs explicit `deny` rules for restricted paths.

To enforce a policy during an agent run, pass its handle on the run request:
`data_policy_handle` in Python, TypeScript, and Rust, `DataPolicyHandle` in Go and
C#, and `withDataPolicyHandle(...)` in Java.

## Network checks and secret masking

Use the hostname check to evaluate an HTTP(S) URL or hostname against host
patterns. Use the secret masker to issue capability-bound `[SECRET:...]`
references.

:::warning[This check does not filter network traffic]
The domain check returns a decision for the parsed hostname. It ignores the URL
port and does not make a request, resolve DNS, or enforce the decision on later
requests. Your application must check the result before connecting.

The helper is not a substitute for an egress firewall or the separate SSRF
protections in `web.fetch_page`. That Rust-managed fetch path:

- resolves and pins destination addresses and validates each redirect;
- rejects non-public and reserved-use address ranges by default (direct
  operation callers can set `allow_private_hosts`; the model-facing tool does
  not expose that option);
- bypasses environment-configured proxies to preserve the pinned destination
  address, but accepts any valid destination port.

It does not enforce an application hostname/port allowlist or constrain
arbitrary process traffic.
:::

Patterns are case-insensitive hostname patterns:

- A `*.example.com` pattern matches both `example.com` and its subdomains.
- `*` and `?` use simple glob matching within the hostname.
- A URL's port does not affect the decision. Allowlist hosts separately if the
  application needs port restrictions.
- Malformed URLs and URLs containing user information are rejected.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    SecretMasker,
    SecurityCheckDomainRequest,
    SecurityMaskerCreateRequest,
    SecurityMaskerMaskRequest,
    SecurityMaskerRegisterRequest,
)

domain = client.security_check_domain(
    SecurityCheckDomainRequest(
        url="https://api.example.com/v1/status",
        allowed_domains=["api.example.com"],
        default_allow=False,
    )
)

masker = SecretMasker.create(client, SecurityMaskerCreateRequest())
reference = masker.register(SecurityMaskerRegisterRequest(secret="example-secret", provenance="application"))
masked = masker.mask(SecurityMaskerMaskRequest(text="credential: example-secret", provenance="application"))
print(domain.allowed, reference.reference, masked.text)
masker.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, SecretMasker } from "ish-harness";

const client = IshClient.open({});
const domain = client.securityCheckDomain({
  url: "https://api.example.com/v1/status",
  allowed_domains: ["api.example.com"],
  default_allow: false,
});

const masker = SecretMasker.create(client, {});
const reference = masker.register({ secret: "example-secret", provenance: "application" });
const masked = masker.mask({ text: "credential: example-secret", provenance: "application" });
console.log(domain.allowed, reference.reference, masked.text);
masker.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{SecretMasker, SecurityCheckDomainRequest, SecurityMaskerCreateRequest};
use ish_harness::{SecurityMaskerMaskRequest, SecurityMaskerRegisterRequest};

let domain = client.security_check_domain(SecurityCheckDomainRequest {
    url: Some("https://api.example.com/v1/status".into()),
    allowed_domains: Some(vec!["api.example.com".into()]),
    default_allow: Some(false),
})?;

let masker = SecretMasker::create(&client, SecurityMaskerCreateRequest::default())?;
let reference = masker.register(SecurityMaskerRegisterRequest {
    secret: Some("example-secret".into()),
    provenance: Some("application".into()),
    ..Default::default()
})?;
let masked = masker.mask(SecurityMaskerMaskRequest {
    text: Some("credential: example-secret".into()),
    provenance: Some("application".into()),
    ..Default::default()
})?;
println!("{:?} {:?} {:?}", domain.allowed, reference.reference, masked.text);
masker.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
domain, err := client.SecurityCheckDomain(ish.SecurityCheckDomainRequest{
	Url:            new("https://api.example.com/v1/status"),
	AllowedDomains: []string{"api.example.com"},
	DefaultAllow:   new(false),
})
if err != nil {
	panic(err)
}

masker, err := ish.SecretMasker{}.Create(client, ish.SecurityMaskerCreateRequest{})
if err != nil {
	panic(err)
}
defer masker.Close()
reference, err := masker.Register(ish.SecurityMaskerRegisterRequest{Secret: new("example-secret"), Provenance: new("application")})
if err != nil {
	panic(err)
}
masked, err := masker.Mask(ish.SecurityMaskerMaskRequest{Text: new("credential: example-secret"), Provenance: new("application")})
if err != nil {
	panic(err)
}
fmt.Println(*domain.Allowed, *reference.Reference, *masked.Text)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var domain = client.SecurityCheckDomain(new SecurityCheckDomainRequest
{
    Url = "https://api.example.com/v1/status",
    AllowedDomains = ["api.example.com"],
    DefaultAllow = false,
});

using var masker = SecretMasker.Create(client, new SecurityMaskerCreateRequest());
var reference = masker.Register(new SecurityMaskerRegisterRequest { Secret = "example-secret", Provenance = "application" });
var masked = masker.Mask(new SecurityMaskerMaskRequest { Text = "credential: example-secret", Provenance = "application" });
Console.WriteLine($"{domain.Allowed} {reference.Reference} {masked.Text}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

try (var masker = SecretMasker.create(client, new SecurityMaskerCreateRequest())) {
  var domain = client.securityCheckDomain(new SecurityCheckDomainRequest()
      .withUrl("https://api.example.com/v1/status")
      .withAllowedDomains(List.of("api.example.com"))
      .withDefaultAllow(false));
  var reference = masker.register(new SecurityMaskerRegisterRequest()
      .withSecret("example-secret")
      .withProvenance("application"));
  var masked = masker.mask(new SecurityMaskerMaskRequest()
      .withText("credential: example-secret")
      .withProvenance("application"));
  System.out.println(domain.getAllowed() + " " + reference.getReference() + " " + masked.getText());
}
```

</TabItem>
</Tabs>

`security_check_domain` answers with a response whose `allowed` member is the
decision. Neither it nor the equivalent helpers in other SDKs filters outbound
traffic.

See [Deterministic guardrails](../interceptors/guardrails) for `PermissionsManager`
filesystem rules across all six SDKs, and each SDK README for error types and
secret restoration parameters.
