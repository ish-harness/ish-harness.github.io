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

- **Path permissions** with `Permissions`.
- **Data access and redaction policies** with `DataPolicy`.
- **Hostname allowlist decisions** with the static `Security.check_domain`
  method (`Security.checkDomain` in TypeScript and Java, `Security.CheckDomain`
  in Go and C#).
- **Credential tokenization** with `SecretMasker` in every SDK, which issues
  `[SECRET:...]` references.

These APIs do not automatically intercept arbitrary network or filesystem calls
inside custom application code.

## Path permissions (`Permissions`)

`Permissions` is built from a `default_mode`, an ordered list of
`PermissionRule` items (`paths`, `operations`, `mode`) and, for path rules, the
workspace folder `root_dir`.
`check(path, operation=...)` answers whether an operation on a path is allowed
and why; `check_file_tool(tool_name, path)` and
`check_tool_call(tool_name, input_payload)` return the decision for a named
file tool or a proposed tool call, and `describe()` returns the configured
rules. See [Deterministic guardrails](../interceptors/guardrails#filesystem-permission-decisions)
for a complete example in all six SDKs.

### Operations of the built-in tools

`check_file_tool` and `check_tool_call` give the same decision for the same tool
and path. They map each built-in tool to the operation a rule names:

| Operation | Tools |
| --- | --- |
| `read` | `read`, `ls`, `glob`, `grep` |
| `write` | `write`, `edit`, `delete` |
| `execute` | `bash`, `eval_code` |

Any other tool is checked as an operation with the tool's own name. A rule for
that name or for `*` decides it, else the default mode, so with the default mode
`deny` a tool of your own needs a rule that allows it. Every rule names at least
one pattern in `paths`; use `**` for every path.

### How a path is matched

Rules are tried in order. The first one that names the operation and matches the
path decides; when none does, `default_mode` decides. A pattern also matches
everything under it and every path that starts with it: `secret` matches
`secret/a.txt` and also `secretary.txt`. On Windows and macOS a deny rule ignores
letter case.

A path is compared after `.` and `..` are resolved. A rule's pattern is read the
same way, so `secret//**` and `/ws/project/../shared/**` mean what they say. Give
`Permissions` the workspace folder as `root_dir`: every path in the workspace is
then compared relative to it, whether a call writes it relative, absolute or
through a link, and an absolute rule written from that folder means the workspace,
also when the folder is, or lies behind, a link. Without `root_dir`, an absolute
path is denied when a relative deny rule matches it from any of its folders on. A
path that leads above the workspace with `..` is always denied.

The command of `bash` is matched as text, so the pattern `rm *` matches commands
that start with `rm `. A deny rule with `*` also matches a command or path that
holds a `*` itself at that place: `rm *` denies `rm *.txt`, and `*.env` denies
`*x.env`. A rule for a command prefix also checks a value attached to a one-dash
option, so `curl -ohook.sh` is judged like `curl -o hook.sh`. A path inside a
command is not looked at; use a sandbox to keep commands away from files.

### Links

- With `root_dir`, a path is judged both as written and as what it opens, the way
  the file tools open it: links are followed in the order the system follows them,
  so `link/..` is the parent of where the link leads. Both readings must be
  allowed.
- A deny rule names a place. The leading segments without `*` or `?` are compared
  as written and as the links in them resolve, so the rule holds for the folder by
  either name. A link that only a wildcard matches is not followed for the rule. An
  allow rule is compared as written.
- `grep` searching a folder follows no link, to a file or to a folder, and says
  nothing about the ones it left out. `**` in `glob` follows none either, though
  `glob` and `ls` still list their names. A folder written literally before the
  first wildcard (`vendor/lib/*.rs`) is entered also when it is a link. A link that
  a call names is followed and judged by where it leads.
- The check follows the links of the machine it runs on. For a sandbox elsewhere
  (a container, or one your application supplies) only the text of a path is
  judged, so keep what must not be read there out of that sandbox.

### Shares and Windows paths

- `//path` is judged like `/path`, and on Windows a `\\?\` or `\\.\` form of a
  drive or share is judged like the plain path.
- With a deny rule, a device path, or a share outside the workspace, is refused.
- A rule for a folder such as `/data/**` does not allow the share `\\data\...`;
  name the share (`//server/share/**`) to allow it. A deny rule covers both.
- On Windows a rule written with `\` means what it means with `/`.
- On Windows a rule written from the root without a drive, such as `/etc/**` or `/**`, holds on every drive when it
  denies, and in a `grep`, `glob` or `ls` walk of a folder on any drive. When it allows, it holds on the drive of the
  workspace folder only; without a workspace folder it allows only a path written without a drive. A rule that names a
  drive (`C:/etc/**`) is for that drive; a deny rule of this kind also covers `/etc/...` when no workspace folder says which
  drive such a path is on.
- On Linux and macOS `\` and `c:` in a path are ordinary characters of a name. A rule that denies, asks or
  rejects and is written with `\` covers both readings, as a character of a name and as a separator; a rule that
  allows covers only the literal one.
- On Windows a path relative to the current folder of a drive, such as `C:name`,
  is denied when a rule names the operation, and a path rule written that way is
  refused.
- A path of more than 2,048 segments is refused.

### What is refused

A rule with an unknown member fails with `invalid_argument`
(`unknown option '<name>'`), and so does a misspelled `mode`. A value of the wrong type fails with `invalid_type`,
as does a `check_tool_call` whose arguments are not an object. A `path`, `command`, `code` or `pattern` that the call is judged by
and that is not a string fails the check.

`Permissions` also refuses, with `invalid_argument`, a rule without `paths`, and a
rule whose pattern no path can match (such as `../x` or `a/*/../b`). On Linux and
macOS that includes a deny rule written with `\` whose `/` reading can match
nothing. Only the patterns of a rule whose operations are `execute` alone are read
as command text; name `operations` as `["execute"]` for that.

### Rules and whole folders

`grep`, `glob`, `ls` and `delete` act on a whole folder: the one the call names,
the fixed start of a `glob` pattern, or the workspace. `check_tool_call` judges
such a call by everything that may lie under the folder:

- A deny rule that covers the folder, or anything that may lie under it, denies
  the call. The call is refused as a whole, not run without the denied part. A
  pattern that starts with a wildcard, such as `**/.env`, therefore denies every
  folder search. A search of a folder the rule cannot reach still works. So does
  a search of one named file, when `root_dir` is set: without it, ish cannot tell
  a file from a folder.
- An allow rule decides the call only when it covers the whole folder.

## Data-plane policy (`DataPolicy`)

`DataPolicy` restricts `$DATA:` / `$SOURCE_DATA:` cross-tool transfers and
can mask secrets or PII in handled payloads. `check(source_tool, target_tool)`
returns the decision for one transfer; `sanitize(payload)`, `describe()` and
`payload_length(payload)` cover the rest of the policy:

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Agent, DataPolicy

policy = DataPolicy(
    rules=[
        {
            "agent_pattern": "public_*",
            "source_tool_pattern": "*",
            "target_tool_pattern": "private_*",
            "mode": "deny",
        }
    ],
    default_mode="allow",
    mask_secrets=True,
)
print("Decision:", policy.check("read_logs", "private_sink", agent_name="public_worker"))

agent = Agent(name="reviewer", model="openai:gpt-4o-mini", data_policy=policy)
print(agent.run("Review the latest logs.").content)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Agent, DataPolicy } from "ish-harness";

const policy = new DataPolicy({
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
console.log("Decision:", policy.check("read_logs", "private_sink", { agent_name: "public_worker" }));

const agent = new Agent({ name: "reviewer", model: "openai:gpt-4o-mini", data_policy: policy });
console.log(agent.run("Review the latest logs.").content);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{DataPolicyEngineCheckRequest, RegisterAccessRule};
use ish_harness::{Agent, DataPolicy, DataPolicyOptions};

fn main() -> Result<(), Error> {
    let policy = DataPolicy::new(DataPolicyOptions::new()
        .rules([RegisterAccessRule::new()
            .agent_pattern("public_*")
            .source_tool_pattern("*")
            .target_tool_pattern("private_*")
            .mode("deny")])
        .default_mode("allow")
        .mask_secrets(true))?;
    let decision = policy.check_with(
        "read_logs",
        "private_sink",
        DataPolicyEngineCheckRequest::new().agent_name("public_worker"),
    )?;
    println!("Decision: {decision:?}");

    let agent = Agent::new().name("reviewer").model("openai:gpt-4o-mini").data_policy(&policy);
    println!("{}", agent.run("Review the latest logs.")?.content);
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
	policy := must(ish.NewDataPolicy(ish.DataPolicyOptions{
		Rules: []types.RegisterAccessRule{{
			AgentPattern:      new("public_*"),
			SourceToolPattern: new("*"),
			TargetToolPattern: new("private_*"),
			Mode:              new("deny"),
		}},
		DefaultMode: new("allow"),
		MaskSecrets: true,
	}))
	decision := must(policy.CheckWith("read_logs", "private_sink",
		types.DataPolicyEngineCheckRequest{AgentName: new("public_worker")}))
	fmt.Println("Decision:", decision)

	agent := ish.Agent{Name: new("reviewer"), Model: "openai:gpt-4o-mini", DataPolicy: policy}
	fmt.Println(must(agent.Run("Review the latest logs.")).Content)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;
using Ish.Harness.Types;

var policy = new DataPolicy(rules: [
        new RegisterAccessRule
        {
            AgentPattern = "public_*",
            SourceToolPattern = "*",
            TargetToolPattern = "private_*",
            Mode = "deny",
        },
    ], defaultMode: "allow", maskSecrets: true);
Console.WriteLine($"Decision: {policy.Check("read_logs", "private_sink", agentName: "public_worker")}");

var agent = new Agent { Name = "reviewer", Model = "openai:gpt-4o-mini", DataPolicy = policy };
Console.WriteLine(agent.Run("Review the latest logs.").Content);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;
import java.util.List;

public final class DataPolicyExample {
    public static void main(String[] argv) throws Exception {
        var policy = new DataPolicy(new DataPolicyOptions()
            .withRules(List.of(new RegisterAccessRule()
                .withAgentPattern("public_*")
                .withSourceToolPattern("*")
                .withTargetToolPattern("private_*")
                .withMode("deny")))
            .withDefaultMode("allow")
            .withMaskSecrets(true));
        var decision = policy.check("read_logs", "private_sink",
            new DataPolicyEngineCheckRequest().withAgentName("public_worker"));
        System.out.println("Decision: " + decision);

        var agent = new Agent().withName("reviewer").withModel("openai:gpt-4o-mini").withDataPolicy(policy);
        System.out.println(agent.run("Review the latest logs.").getContent());
    }
}
```

</TabItem>
</Tabs>

Review rule precedence and defaults for your use case. A policy that defaults
to `allow` needs explicit `deny` rules for restricted paths.

To enforce a policy during an agent run, set it as the agent's `data_policy`
member: `data_policy` in Python, TypeScript, and Rust, `DataPolicy` in Go and
C#, and `withDataPolicy(...)` in Java. The agent takes the object itself; there
is no handle to pass.

## Network checks and secret masking

Use the hostname check to evaluate an HTTP(S) URL or hostname against host
patterns. Use the secret masker to issue capability-bound `[SECRET:...]`
references.

:::warning[This check does not filter network traffic]
The domain check returns a decision for the parsed hostname. It ignores the URL
port and does not make a request, resolve DNS, or enforce the decision on later
requests. Your application must check the result before connecting.

The helper is not a substitute for an egress firewall or the separate SSRF
protections in `Web.fetch_page`. That Rust-managed fetch path:

- resolves and pins destination addresses and validates each redirect;
- rejects non-public and reserved-use address ranges by default, also when a
  host name or a redirect leads to one or the address is written in another
  notation (direct callers of `Web.fetch_page` can set `allow_private_hosts`; the model-facing
  tool does not expose that option);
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
from ish import SecretMasker, Security

allowed = Security.check_domain("https://api.example.com/v1/status", ["api.example.com"])

masker = SecretMasker()
reference = masker.register("example-secret")
masked = masker.mask("credential: example-secret")
print(allowed, reference, masked)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { SecretMasker, Security } from "ish-harness";

const allowed = Security.checkDomain("https://api.example.com/v1/status", ["api.example.com"]);

const masker = new SecretMasker();
const reference = masker.register("example-secret");
const masked = masker.mask("credential: example-secret");
console.log(allowed, reference, masked);
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::{SecretMasker, SecretMaskerOptions, Security};

fn main() -> Result<(), Error> {
    let allowed = Security::check_domain("https://api.example.com/v1/status", ["api.example.com"])?;

    let masker = SecretMasker::new(SecretMaskerOptions::new())?;
    let reference = masker.register("example-secret")?;
    let masked = masker.mask("credential: example-secret")?;
    println!("{allowed} {reference} {masked}");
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

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}

func main() {
	allowed := must(ish.Security.CheckDomain("https://api.example.com/v1/status", []string{"api.example.com"}))

	masker := must(ish.NewSecretMasker(ish.SecretMaskerOptions{}))
	reference := must(masker.Register("example-secret"))
	masked := must(masker.Mask("credential: example-secret"))
	fmt.Println(allowed, reference, masked)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

var allowed = Security.CheckDomain("https://api.example.com/v1/status", ["api.example.com"]);

var masker = new SecretMasker();
var reference = masker.Register("example-secret");
var masked = masker.Mask("credential: example-secret");
Console.WriteLine($"{allowed} {reference} {masked}");
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import java.util.List;

public final class DomainAndMasking {
    public static void main(String[] argv) throws Exception {
        var allowed = Security.checkDomain("https://api.example.com/v1/status", List.of("api.example.com"));

        var masker = new SecretMasker(new SecretMaskerOptions());
        var reference = masker.register("example-secret");
        var masked = masker.mask("credential: example-secret");
        System.out.println(allowed + " " + reference + " " + masked);
    }
}
```

</TabItem>
</Tabs>

`Security.check_domain` returns the decision as a boolean. It does not filter
outbound traffic. `SecretMasker.register` returns the `[SECRET:...]` reference
and `mask` returns the masked text.

A secret placeholder expires only when it was given a time: `ttl_secs` of
`register_capability`, or `default_ttl_secs` of the masker.
`register_capability` refuses an empty `allowed_targets` or
`allowed_argument_paths` with `invalid_argument` (leave the member out to allow
any), and a value that is not a list of strings with `invalid_type`. The masker
also masks a value of eight characters or more that stands, quoted, after a name
that ends in `api_key`, `apikey`, `secret`, `password` or `token`, also when the
name is a JSON key, as in `{"password": "..."}`. A secret whose token is revoked
stays masked.

See [Deterministic guardrails](../interceptors/guardrails) for `Permissions`
filesystem rules across all six SDKs, and each SDK README for error types and
secret restoration parameters.
