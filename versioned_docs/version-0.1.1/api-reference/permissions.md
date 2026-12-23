---
id: permissions
title: Permission Policies
description: "Reference for path permissions, data access rules, domain checks, and tool-call decisions."
slug: /api-reference/permissions
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Permission Policies

The SDKs expose path permissions (`PermissionsManager`), data access and
redaction policies (`DataPlanePolicy`), hostname allowlist decision helpers
(`SecurityClient.checkDomain` in TypeScript, Go, C#, and Java; the Rust
`check_network_domain` function), and credential tokenization (`SecretMasker`).
These APIs do not automatically intercept arbitrary network or filesystem calls
inside custom application code. Python does not currently expose a
`NetworkPolicy` class.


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
import { Agent, DataPlanePolicy, IshClient } from "ish-harness";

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

const agent = new Agent({
  name: "reviewer",
  model: { provider: "openai_chat", name: "gpt-4o-mini" },
  data_policy_handle: policy.handle,
});
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use ish_harness::{DataPlanePolicy, RegisterAccessRule};

let policy = DataPlanePolicy::with_sanitization(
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
policy, err := ish.NewDataPlanePolicy(
	client,
	[]ish.RegisterAccessRule{
		{
			AgentPattern:      "public_*",
			SourceToolPattern: "*",
			TargetToolPattern: "private_*",
			Mode:              "deny",
		},
	},
	"allow",
	true,  // maskSecrets
	false, // maskPII
	nil,
	nil,
)
if err != nil {
	panic(err)
}
defer policy.Close()

allowed, err := policy.Check("public_worker", "read_logs", "private_sink", "")
fmt.Println("Allowed:", allowed)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
using var policy = new DataPlanePolicy(
    client,
    rules:
    [
        new RegisterAccessRule(
            AgentPattern: "public_*",
            SourceToolPattern: "*",
            TargetToolPattern: "private_*",
            Mode: "deny"),
    ],
    defaultMode: "allow",
    maskSecrets: true);

bool allowed = policy.Check("public_worker", "read_logs", "private_sink");
Console.WriteLine($"Allowed: {allowed}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.DataPlanePolicy;
import java.util.List;

try (var policy = new DataPlanePolicy(
    client,
    List.of(new DataPlanePolicy.Rule("public_*", "*", "private_*", "deny")),
    "allow",
    true,
    false,
    List.of(),
    null)) {
  boolean allowed = policy.check("public_worker", "read_logs", "private_sink");
  System.out.println("Allowed: " + allowed);
}
```

  </TabItem>
</Tabs>

## Data-plane policy (`DataPlanePolicy`)

`DataPlanePolicy` restricts `$DATA:` / `$SOURCE_DATA:` cross-tool transfers and
can mask secrets or PII in handled payloads:



Review rule precedence and defaults for your use case. A policy that defaults
to `allow` needs explicit `deny` rules for restricted paths.

## Network checks, secret masking

Use the hostname check helper to evaluate an HTTP(S) URL or hostname against
host patterns, and use `SecretMasker` to issue capability-bound `[SECRET:...]`
references:

:::warning[This check does not filter network traffic]
`checkDomain` / `check_network_domain` returns a decision for the parsed
hostname. It ignores the URL port and does not make a request, resolve DNS, or
enforce the decision on later requests. Your application must check the result
before connecting. The helper is not a substitute for an egress firewall or the
separate SSRF protections in `web.fetch_page`. That Rust-managed fetch path
resolves and pins destination addresses and validates each redirect, rejecting
non-public and reserved-use address ranges by default. Direct operation callers
can explicitly set `allow_private_hosts`; the model-facing tool does not expose
that option. It bypasses environment-configured proxies to preserve the pinned
destination address, but accepts any valid destination port. It does not enforce
an application hostname/port allowlist or constrain arbitrary process traffic.
:::

Patterns are case-insensitive hostname patterns. A `*.example.com` pattern
matches both `example.com` and its subdomains; `*` and `?` use simple glob
matching within the hostname. A URL's port does not affect the decision;
allowlist hosts separately if the application needs port restrictions.
Malformed URLs and URLs containing user information are rejected.

<Tabs groupId="language">
  <TabItem value="python" label="Python" default>

```python
from ish import SecretMasker

masker = SecretMasker()
token = masker.register("example-secret", provenance="application")
masked_text = masker.mask("credential: example-secret")
print(token, masked_text)
```

Python currently has no typed network-domain helper; `abi_invoke("security.check_domain", ...)`
can call the shared Rust operation directly. Neither that generic call nor the
typed helpers in other SDKs filters outbound traffic.

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, SecretMasker, SecurityClient } from "ish-harness";

const client = new IshClient();
const security = new SecurityClient(client);
console.log(security.checkDomain("https://api.example.com/v1/status", ["api.example.com"], false));

const masker = new SecretMasker(client);
const token = masker.register("example-secret", "application");
const maskedText = masker.mask("credential: example-secret", "application");
console.log(token, maskedText);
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
let (masked_text, _) = masker.mask_text_with_provenance("credential: example-secret", "application");
println!("{allowed} {token} {masked_text}");
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
security := ish.NewSecurityClient(client)
allowed, err := security.CheckDomain("https://api.example.com/v1/status", []string{"api.example.com"}, false)

masker, err := ish.NewSecretMasker(client, nil, "", "", 0)
defer masker.Close()

token, err := masker.Register("example-secret", "application")
maskedText, err := masker.Mask("credential: example-secret", "application")
fmt.Println(allowed, token, maskedText)
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var client = new IshClient();
var security = new SecurityClient(client);
bool allowed = security.CheckDomain("https://api.example.com/v1/status", ["api.example.com"], defaultAllow: false);

using var masker = new SecretMasker(client);
string token = masker.Register("example-secret", provenance: "application");
string maskedText = masker.Mask("credential: example-secret", provenance: "application");
Console.WriteLine($"{allowed} {token} {maskedText}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import io.github.ishharness.SecretMasker;
import io.github.ishharness.SecurityClient;
import java.util.List;

var security = new SecurityClient(client);
boolean allowed = security.checkDomain(
    "https://api.example.com/v1/status",
    List.of("api.example.com"),
    false);

try (var masker = new SecretMasker(client)) {
  String token = masker.register("example-secret", "application");
  String maskedText = masker.mask("credential: example-secret", "application");
  System.out.println(allowed + " " + token + " " + maskedText);
}
```

  </TabItem>
</Tabs>

See [Deterministic guardrails](../interceptors/guardrails) for `PermissionsManager`
filesystem rules across all six SDKs and each SDK README for error types and
secret restoration parameters.
