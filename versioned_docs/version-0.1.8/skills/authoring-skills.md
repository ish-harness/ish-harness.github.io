---
id: authoring-skills
title: Skill Specification
description: "Create a skill folder with instructions, reference material, and optional executable tools."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Skill Specification (`SKILL.md`)

A skill is a folder with a `SKILL.md` file and optional reference material or scripts. ISH follows the [Agent Skills specification](https://agentskills.io/) so the same skill layout can be used across SDKs.

The example below loads a skill folder, registers one more skill from code,
searches the catalog, builds the catalog prompt, and activates one skill. None
of these calls needs a model provider. A search path that does not exist is not
an error: `add_search_path` reports it in `diagnostics` and loads nothing.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import (
    SkillCatalog,
    SkillsActivateRequest,
    SkillsAddSearchPathRequest,
    SkillsCreateRequest,
    SkillsPromptRequest,
    SkillsRegisterRequest,
    SkillsSearchRequest,
)

catalog = SkillCatalog.create(client, SkillsCreateRequest())
result = catalog.add_search_path(SkillsAddSearchPathRequest(path="./skills"))
print("Loaded:", result.loaded)
print("Diagnostics:", result.diagnostics)

# A skill can also be registered from code, without a folder.
catalog.register(
    SkillsRegisterRequest(
        name="pdf-financial-extractor",
        description="Extract balance sheets from quarterly PDFs. Use when handling financial reports.",
        content="# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.",
    )
)

matches = catalog.search(SkillsSearchRequest(query="financial", limit=5))
prompt = catalog.get_catalog_prompt(SkillsPromptRequest(max_items=10))
activation = catalog.activate(SkillsActivateRequest(name="pdf-financial-extractor", max_active=5))
print(matches.skills, activation.active_skills)
print(prompt.prompt)
catalog.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { IshClient, SkillCatalog } from "ish-harness";

const client = IshClient.open({});
const catalog = SkillCatalog.create(client, {});
const result = catalog.addSearchPath({ path: "./skills" });
console.log("Loaded:", result.loaded);
console.log("Diagnostics:", result.diagnostics);

// A skill can also be registered from code, without a folder.
catalog.register({
  name: "pdf-financial-extractor",
  description: "Extract balance sheets from quarterly PDFs. Use when handling financial reports.",
  content: "# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.",
});

const matches = catalog.search({ query: "financial", limit: 5 });
const prompt = catalog.getCatalogPrompt({ max_items: 10 });
const activation = catalog.activate({ name: "pdf-financial-extractor", max_active: 5 });
console.log(matches.skills, activation.active_skills);
console.log(prompt.prompt);
catalog.close();
client.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::{SkillCatalog, SkillsActivateRequest, SkillsAddSearchPathRequest, SkillsCreateRequest};
use ish_harness::{SkillsPromptRequest, SkillsRegisterRequest, SkillsSearchRequest};

let catalog = SkillCatalog::create(&client, SkillsCreateRequest::default())?;
let result = catalog.add_search_path(SkillsAddSearchPathRequest {
    path: Some("./skills".into()),
    ..Default::default()
})?;
println!("Loaded: {:?}", result.loaded);
println!("Diagnostics: {:?}", result.diagnostics);

// A skill can also be registered from code, without a folder.
catalog.register(SkillsRegisterRequest {
    name: Some("pdf-financial-extractor".into()),
    description: Some("Extract balance sheets from quarterly PDFs. Use when handling financial reports.".into()),
    content: Some("# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.".into()),
    ..Default::default()
})?;

let matches = catalog.search(SkillsSearchRequest {
    query: Some("financial".into()),
    limit: Some(5),
    ..Default::default()
})?;
let prompt = catalog.get_catalog_prompt(SkillsPromptRequest {
    max_items: Some(10),
    ..Default::default()
})?;
let activation = catalog.activate(SkillsActivateRequest {
    name: Some("pdf-financial-extractor".into()),
    max_active: Some(5),
    ..Default::default()
})?;
println!("{:?} {:?}", matches.skills, activation.active_skills);
println!("{}", prompt.prompt.unwrap_or_default());
catalog.close()?;
```

</TabItem>
<TabItem value="go" label="Go">

```go
catalog, err := ish.SkillCatalog{}.Create(client, ish.SkillsCreateRequest{})
if err != nil {
	panic(err)
}
defer catalog.Close()

path := "./skills"
result, err := catalog.AddSearchPath(ish.SkillsAddSearchPathRequest{Path: &path})
if err != nil {
	panic(err)
}
fmt.Println("Loaded:", result.Loaded)
fmt.Println("Diagnostics:", result.Diagnostics)

// A skill can also be registered from code, without a folder.
name := "pdf-financial-extractor"
description := "Extract balance sheets from quarterly PDFs. Use when handling financial reports."
content := "# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables."
if err := catalog.Register(ish.SkillsRegisterRequest{Name: &name, Description: &description, Content: &content}); err != nil {
	panic(err)
}

query, limit, maxItems, maxActive := "financial", int64(5), int64(10), int64(5)
matches, err := catalog.Search(ish.SkillsSearchRequest{Query: &query, Limit: &limit})
if err != nil {
	panic(err)
}
prompt, err := catalog.GetCatalogPrompt(ish.SkillsPromptRequest{MaxItems: &maxItems})
if err != nil {
	panic(err)
}
activation, err := catalog.Activate(ish.SkillsActivateRequest{Name: &name, MaxActive: &maxActive})
if err != nil {
	panic(err)
}
fmt.Println(matches.Skills, activation.ActiveSkills)
fmt.Println(*prompt.Prompt)
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var catalog = SkillCatalog.Create(client, new SkillsCreateRequest());
var result = catalog.AddSearchPath(new SkillsAddSearchPathRequest { Path = "./skills" });
Console.WriteLine($"Loaded: {result.Loaded?.Count}");
Console.WriteLine($"Diagnostics: {result.Diagnostics?.Count}");

// A skill can also be registered from code, without a folder.
catalog.Register(new SkillsRegisterRequest
{
    Name = "pdf-financial-extractor",
    Description = "Extract balance sheets from quarterly PDFs. Use when handling financial reports.",
    Content = "# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.",
});

var matches = catalog.Search(new SkillsSearchRequest { Query = "financial", Limit = 5 });
var prompt = catalog.GetCatalogPrompt(new SkillsPromptRequest { MaxItems = 10 });
var activation = catalog.Activate(new SkillsActivateRequest { Name = "pdf-financial-extractor", MaxActive = 5 });
Console.WriteLine($"{string.Join(", ", matches.Skills ?? [])} {string.Join(", ", activation.ActiveSkills ?? [])}");
Console.WriteLine(prompt.Prompt);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.SkillCatalog;
import io.github.ishharness.SkillsActivateRequest;
import io.github.ishharness.SkillsAddSearchPathRequest;
import io.github.ishharness.SkillsCreateRequest;
import io.github.ishharness.SkillsPromptRequest;
import io.github.ishharness.SkillsRegisterRequest;
import io.github.ishharness.SkillsSearchRequest;

try (var catalog = SkillCatalog.create(client, new SkillsCreateRequest())) {
  var result = catalog.addSearchPath(new SkillsAddSearchPathRequest().withPath("./skills"));
  System.out.println("Loaded: " + result.getLoaded());
  System.out.println("Diagnostics: " + result.getDiagnostics());

  // A skill can also be registered from code, without a folder.
  catalog.register(new SkillsRegisterRequest()
      .withName("pdf-financial-extractor")
      .withDescription("Extract balance sheets from quarterly PDFs. Use when handling financial reports.")
      .withContent("# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables."));

  var matches = catalog.search(new SkillsSearchRequest().withQuery("financial").withLimit(5L));
  var prompt = catalog.getCatalogPrompt(new SkillsPromptRequest().withMaxItems(10L));
  var activation = catalog.activate(new SkillsActivateRequest().withName("pdf-financial-extractor").withMaxActive(5L));
  System.out.println(matches.getSkills() + " " + activation.getActiveSkills());
  System.out.println(prompt.getPrompt());
}
```

</TabItem>
</Tabs>

---

## Directory Layout

```text
skills/
└── pdf-financial-extractor/
    ├── SKILL.md
    ├── scripts/
    │   └── parse_tables.py
    └── references/
        ├── gaap-definitions.md
        └── target-schema.json
```

- **`SKILL.md` (Required)**: Structured YAML frontmatter between `---` markers, followed by Markdown instructions loaded at activation time.
- **`references/` (Optional)**: Supplementary documentation or schemas enumerated lazily when `read_skill` is called without `file_path`. Hidden dot-prefixed entries (`.DS_Store`, `.gitkeep`) are skipped, and paths are sorted lexicographically.
- **`scripts/` (Optional)**: Helper files addressable via `read_skill` or invocable through an execution tool supplied by your application. Discovery, listing, reading, and activation do not execute these files.
- **`assets/` (Optional)**: Static templates or sample outputs bundled with the skill directory.

---

## Safe skill discovery

```mermaid
flowchart LR
    Folder["Skill folder with SKILL.md"] --> Parse["Read metadata and instructions"]
    Parse --> Catalog["Register skill"]
    Catalog --> Activate["Agent activates skill"]
    Activate --> Read["Load requested references"]
    Read --> Check["Keep reads in skill folder"]
```

### How the shared loader scans skill folders

`SkillCatalog` preserves registration order and `add_search_path` returns a `SkillLoadResult` with the `loaded` names and the `diagnostics` (each a path and a message):

1. **Deterministic ordering**: When scanning a parent directory, subdirectories containing `SKILL.md` are sorted lexicographically by subdirectory name so `get_catalog_prompt` and `search` results remain deterministic across filesystems.
2. **Fault-tolerant YAML parsing**: `parse_skill_markdown` looks for an opening `---` line and a matching closing `---` line, deserializing the YAML header with `serde_yaml`. If the closing delimiter is missing or YAML deserialization fails, the parser leaves `metadata` empty and treats the full raw text as the body instead of crashing discovery.
3. **Name & description fallbacks**:
   - If `name` is missing or whitespace-only after trimming, it defaults to the parent folder's directory name.
   - If `description` is missing or whitespace-only, it defaults to `"Skill <dir_name>"`.
4. **Non-fatal diagnostics**: Unreadable `SKILL.md` files append `(manifest_path, error_message)` to `diagnostics` without aborting valid sibling skills. Reloading a skill with an existing `name` replaces its `Skill` entry in place without duplicating its key in `order`.

---

## YAML Frontmatter

Place frontmatter at the top of `SKILL.md`:

```yaml
---
name: pdf-financial-extractor
description: Extract balance sheets, income statements, and cash flows from quarterly SEC 10-Q/10-K PDFs. Use when handling corporate financial reports or financial table parsing tasks.
license: Apache-2.0
compatibility: python>=3.10, requires pdfplumber
metadata:
  author: finance-automation-team
  version: "1.2.0"
  category: finance
---
```

### Frontmatter fields

| Field | Spec Status | Spec Limits & Loader Notes | Purpose |
| :--- | :--- | :--- | :--- |
| **`name`** | **Required** (falls back to dir name in loader) | `agentskills.io` spec: max 64 chars, `[a-z0-9-]+` matching parent folder name | Unique lookup key for `activate_skill`, `read_skill`, and `requires_skill` |
| **`description`** | **Required** (falls back to `"Skill <dir_name>"`) | `agentskills.io` spec: max 1024 chars; imperative capabilities and trigger conditions | Surfaced in Tier 1 catalog prompt and matched by `search_skills` |
| **`license`** | Optional | Standard SPDX identifier (`Apache-2.0`, `MIT`) | Licensing metadata |
| **`compatibility`** | Optional | `agentskills.io` spec: max 500 chars | Runtime or dependency expectations |
| **`metadata`** | Optional | Arbitrary YAML key-value mapping | Authoring, versioning, and taxonomy notes |

---

## Write a useful skill description

Because Tier 1 only exposes `(name, description)` entries (up to `max_items`, default `40`, switching to an overflow prompt above `max_items`), the description determines both catalog selection and `search_skills` substring recall:

1. **State concrete artifacts and tasks** (domain nouns, file formats, protocols).
2. **State exact trigger conditions** ("Use when...").

### Good Examples

- _"Extract balance sheets, income statements, and cash flows from quarterly SEC 10-Q/10-K PDFs. Use when handling corporate financial reports or financial table parsing tasks."_
- _"Standard Git hygiene, interactive rebases, cherry-picking, and conventional commit generation. Use when resolving git conflicts, preparing pull requests, or rewriting commits."_

### Bad Examples

- _"Handles PDFs."_ (Too broad; low signal during model selection and `search_skills` queries).
- _"A set of Python scripts for our company."_ (Omits capabilities and trigger phrases).

---

## Add skill instructions

The Markdown body of `SKILL.md` is injected into the tool result only when `activate_skill` runs:

```markdown
# PDF Financial Extractor

Follow these steps when extracting financial statements:

1. **Format Validation**: Verify the document contains selectable text rather than scanned images.
2. **Table Extraction**:
   - Execute the bundled parser script: `python scripts/parse_tables.py --input <path>`
3. **Data Normalization**:
   - Validate extracted column headers against the schema in `references/target-schema.json`.
   - Ensure negative values (enclosed in parentheses `(1,234)`) are converted to `-1234`.
4. **Output Generation**:
   - Write the normalized JSON output to `./workspace/extracted_financials.json`.
```

When the model calls `read_skill(name, file_path)`:

- `read_skill_reference` checks `[file_path, "references/" + file_path, "scripts/" + file_path]` relative to the skill directory.
- Every candidate is validated through both lexical path normalization (`normalize_under`, popping `..` components without escaping `skill_dir`) and filesystem canonicalization (`fs::canonicalize` when the target exists, blocking symlink escapes).
- Traversal outside the skill directory fails with Rust's permission-denied error (`Access denied: '<rel>' outside skill directory.`); valid relative paths that do not exist fail with Rust's not-found error. Both come back with the same code and message in every SDK.

Reading a script returns its text; it does not run it. To run one, the agent needs an execution tool and the script must be present under that tool's workspace root. For example, when `scripts/parse_tables.py` is inside `./workspace`, an application can explicitly run `python scripts/parse_tables.py --input report.pdf` through its sandbox process API.

Choose the execution boundary deliberately:

- The standard workspace `execute` agent tool runs a command with the workspace as its working directory and applies process limits. It does **not** isolate filesystem or network access. Treat it as a convenience for trusted code, not as a security boundary.
- The `Sandbox` process call with `kernel_isolation` set to true (`execute_process` in Python and Rust, `executeProcess` in TypeScript, `ExecuteProcess` in Go and C#, `executeProcess` in Java) uses the shared Rust process implementation with an OS sandbox backend when one is available. Network is disabled by default; explicitly enable it only when needed. The current backend restricts writes but permits host filesystem reads, so use a container or VM with a minimal filesystem for untrusted scripts. The API fails closed when no backend is available; it does not silently fall back to ordinary shell execution.
- WASI is another Rust-backed option for WebAssembly modules, with capability profiles and an instruction fuel limit. It is not a general runner for arbitrary Python, Bash, or JavaScript scripts.

The SDK classes are generated wrappers around these Rust operations. The same boundary applies regardless of the SDK. See [Sandbox execution](../integrations/sandboxes) for per-language examples and platform details. For untrusted skill scripts, expose a tool that calls the kernel-isolated process call; do not route them through the standard workspace `execute` tool.

Skills have the same file-based format in every SDK. Discovery, listing, reading, and activation do not import or execute files in the skill directory; `tools.py` is not a special skill file. Applications may explicitly expose a tool that runs a script, and should choose an execution boundary appropriate to the trust level.

Files under `scripts/` remain ordinary skill resources. Discovery, listing, reading, and activation do not execute them. The skill instructions may tell the agent when a script is useful, but the application decides whether to expose an execution tool. If it does, use the kernel-isolated process API for untrusted scripts and ensure the skill directory is available inside the sandbox workspace.

---

## Skill loading

Once your `SKILL.md` directories are in place, load them with `SkillCatalog` to inspect diagnostics, search entries, generate catalog prompts, or activate a skill directly. The example at the top of this page shows each call.

