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
- **Data access and redaction policies** with `DataPlanePolicy`
  (`NativeDataPlanePolicy` in Rust).
- **Hostname allowlist decisions** with the `security.check_domain`
  operation: `SecurityClient.check_domain` in every SDK (`CheckDomain` in Go
  and C#, `checkDomain` in TypeScript and Java), and the `check_network_domain`
  function in Rust.
- **Credential tokenization** with `SecretMasker` in every SDK, which issues
  `[SECRET:...]` references.

These APIs do not automatically intercept arbitrary network or filesystem calls
inside custom application code. Python does not currently expose a
`NetworkPolicy` class.

## Data-plane policy (`DataPlanePolicy`)

`DataPlanePolicy` restricts `$DATA:` / `$SOURCE_DATA:` cross-tool transfers and
can mask secrets or PII in handled payloads:

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import Agent, DataPlanePolicy, RegisterAccessRule

policy = DataPlanePolicy(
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
)

agent = Agent(
    name="reviewer",
    model="gpt-4o-mini",
    data_plane_policy=policy,
)
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { DataPlanePolicy, IshClient, type AgentOptions } from "ish-harness";

const client = new IshClient();
const policy = new DataPlanePolicy(client, {
  rules: [
    {
      agent_pattern: "public_*",
      source_tool_pattern: "*",
      target_tool_pattern: "private_*",
      mode: "deny",
    },
  ],
  defaultMode: "allow",
  maskSecrets: true,
});
console.log("Allowed:", policy.check({ agentName: "public_worker", sourceTool: "read_logs", targetTool: "private_sink" }));

// Pass these options to agent.runAsync(prompt, options).
const options: AgentOptions = {
  name: "reviewer",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  data_policy_handle: policy.handle,
};
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{NativeDataPlanePolicy, RegisterAccessRule};

let policy = NativeDataPlanePolicy::with_sanitization(
    vec![RegisterAccessRule {
        agent_pattern: "public_*".to_string(),
        source_tool_pattern: "*".to_string(),
        target_tool_pattern: Some("private_*".to_string()),
        mode: "deny".to_string(),
    }],
    "allow",
    true,  // mask_secrets
    false, // mask_pii
    vec![],
);
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
policy, err := ish.NewDataPlanePolicy(client, ish.DataPolicyCreateRequest{
	Rules: []ish.DataPolicyCreateRequestRulesItem{{
		AgentPattern:      new("public_*"),
		SourceToolPattern: new("*"),
		TargetToolPattern: new("private_*"),
		Mode:              new("deny"),
	}},
	DefaultMode: new("allow"),
	MaskSecrets: new(true),
	MaskPii:     new(false),
})
if err != nil {
	panic(err)
}
defer policy.Close()

allowed, err := policy.Check(ish.DataPolicyCheckRequest{
	AgentName:  new("public_worker"),
	SourceTool: new("read_logs"),
	TargetTool: new("private_sink"),
})
if err != nil {
	panic(err)
}
fmt.Println("Allowed:", allowed)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
using var policy = new DataPlanePolicy(ish, new DataPolicyCreateRequest
{
    Rules =
    [
        new DataPolicyCreateRequestRulesItem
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

bool allowed = policy.Check(new DataPolicyCheckRequest
{
    AgentName = "public_worker",
    SourceTool = "read_logs",
    TargetTool = "private_sink",
});
Console.WriteLine($"Allowed: {allowed}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.DataPlanePolicy;
import io.github.ishharness.DataPolicyCheckRequest;
import io.github.ishharness.DataPolicyCreateRequest;
import io.github.ishharness.DataPolicyCreateRequestRulesItem;
import java.util.List;

var rule = DataPolicyCreateRequestRulesItem.builder()
    .agentPattern("public_*")
    .sourceToolPattern("*")
    .targetToolPattern("private_*")
    .mode("deny")
    .build();

try (var policy = new DataPlanePolicy(client.ops(), DataPolicyCreateRequest.builder()
    .rules(List.of(rule))
    .defaultMode("allow")
    .maskSecrets(true)
    .maskPii(false)
    .build())) {
  boolean allowed = policy.check(DataPolicyCheckRequest.builder()
      .agentName("public_worker")
      .sourceTool("read_logs")
      .targetTool("private_sink")
      .build());
  System.out.println("Allowed: " + allowed);
}
```

  </TabItem>
</Tabs>

Review rule precedence and defaults for your use case. A policy that defaults
to `allow` needs explicit `deny` rules for restricted paths.

To enforce a policy during an agent run, pass it to the agent:
`data_plane_policy=` in Python, `data_policy_handle` in TypeScript, the policy
handle on the run request in Go and C# (`DataPolicyHandle`), and
`dataPolicyHandle(...)` in Java.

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

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import SecretMasker, SecurityClient

domain = SecurityClient().check_domain(
    url="https://api.example.com/v1/status",
    allowed_domains=["api.example.com"],
    default_allow=False,
)

masker = SecretMasker()
token = masker.register(secret="example-secret", provenance="application")
masked_text = masker.mask(text="credential: example-secret", provenance="application")
print(domain, token, masked_text)
masker.close()
```

`SecurityClient.check_domain` returns the decision as a `bool`. Neither it nor
the equivalent helpers in other SDKs filters outbound traffic.

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, SecretMasker, SecurityClient } from "ish-harness";

const client = new IshClient();
const security = new SecurityClient(client);
console.log(security.checkDomain({
  url: "https://api.example.com/v1/status",
  allowedDomains: ["api.example.com"],
  defaultAllow: false,
}));

const masker = new SecretMasker(client);
const token = masker.register({ secret: "example-secret", provenance: "application" });
const maskedText = masker.mask({ text: "credential: example-secret", provenance: "application" });
console.log(token, maskedText);

masker.close();
client.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{check_network_domain, SecretMasker};

let allowed = check_network_domain(
    "https://api.example.com/v1/status",
    &["api.example.com".to_string()],
    false,
);

let masker = SecretMasker::default();
let token = masker.register_with_provenance("example-secret", "application");
let masked_text = masker.mask_with_provenance("credential: example-secret", "application");
println!("{allowed} {token} {masked_text}");
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
domain, err := ish.NewSecurityClient(client).CheckDomain(ish.SecurityCheckDomainRequest{
	Url:            new("https://api.example.com/v1/status"),
	AllowedDomains: []string{"api.example.com"},
	DefaultAllow:   new(false),
})
if err != nil {
	panic(err)
}

masker, err := ish.NewSecretMasker(client, ish.SecurityMaskerCreateRequest{})
if err != nil {
	panic(err)
}
defer masker.Close()

token, err := masker.Register(ish.SecurityMaskerRegisterRequest{Secret: new("example-secret"), Provenance: new("application")})
if err != nil {
	panic(err)
}
masked, err := masker.Mask(ish.SecurityMaskerMaskRequest{Text: new("credential: example-secret"), Provenance: new("application")})
if err != nil {
	panic(err)
}
fmt.Println(domain, token, masked)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var ish = new IshClient();
var domain = new SecurityClient(ish).CheckDomain(new SecurityCheckDomainRequest
{
    Url = "https://api.example.com/v1/status",
    AllowedDomains = ["api.example.com"],
    DefaultAllow = false,
});

using var masker = new SecretMasker(ish, new SecurityMaskerCreateRequest());
var token = masker.Register(new SecurityMaskerRegisterRequest { Secret = "example-secret", Provenance = "application" });
var masked = masker.Mask(new SecurityMaskerMaskRequest { Text = "credential: example-secret", Provenance = "application" });
Console.WriteLine($"{domain} {token} {masked}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.SecretMasker;
import io.github.ishharness.SecurityCheckDomainRequest;
import io.github.ishharness.SecurityClient;
import io.github.ishharness.SecurityMaskerCreateRequest;
import io.github.ishharness.SecurityMaskerMaskRequest;
import io.github.ishharness.SecurityMaskerRegisterRequest;
import java.util.List;

var ops = client.ops();
var domain = new SecurityClient(ops).checkDomain(SecurityCheckDomainRequest.builder()
    .url("https://api.example.com/v1/status")
    .allowedDomains(List.of("api.example.com"))
    .defaultAllow(false)
    .build());

try (var masker = new SecretMasker(ops, SecurityMaskerCreateRequest.builder().build())) {
  var token = masker.register(SecurityMaskerRegisterRequest.builder()
      .secret("example-secret").provenance("application").build());
  var masked = masker.mask(SecurityMaskerMaskRequest.builder()
      .text("credential: example-secret").provenance("application").build());
  System.out.println(domain + " " + token + " " + masked);
}
```

  </TabItem>
</Tabs>

See [Deterministic guardrails](../interceptors/guardrails) for `PermissionsManager`
filesystem rules across all six SDKs, and each SDK README for error types and
secret restoration parameters.
