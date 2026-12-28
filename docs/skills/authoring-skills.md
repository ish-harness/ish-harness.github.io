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
searches the catalog, builds the catalog prompt (`prompt_text`), and
activates one skill. None of these calls needs a model provider. A search path that does not exist is not
an error: `add_search_path` reports it in `diagnostics` and loads nothing.

<Tabs groupId="language" queryString>
<TabItem value="python" label="Python" default>

```python
from ish import Skills

catalog = Skills()
result = catalog.add_search_path("./skills")
print("Loaded:", result.loaded)
print("Diagnostics:", result.diagnostics)

# A skill can also be registered from code, without a folder.
catalog.register(
    "pdf-financial-extractor",
    "# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.",
    description="Extract balance sheets from quarterly PDFs. Use when handling financial reports.",
)

matches = catalog.search("financial", limit=5)
prompt = catalog.prompt_text(max_items=10)
activation = catalog.activate("pdf-financial-extractor", max_active=5)
print(matches.skills, activation.active_skills)
print(prompt)
catalog.close()
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import { Skills } from "ish-harness";

const catalog = new Skills();
const result = catalog.addSearchPath("./skills");
console.log("Loaded:", result.loaded);
console.log("Diagnostics:", result.diagnostics);

// A skill can also be registered from code, without a folder.
catalog.register(
  "pdf-financial-extractor",
  "# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.",
  { description: "Extract balance sheets from quarterly PDFs. Use when handling financial reports." },
);

const matches = catalog.search("financial", { limit: 5 });
const prompt = catalog.promptText({ max_items: 10 });
const activation = catalog.activate("pdf-financial-extractor", { max_active: 5 });
console.log(matches.skills, activation.active_skills);
console.log(prompt);
catalog.close();
```

</TabItem>
<TabItem value="rust" label="Rust">

```rust
use ish_harness::errors::Error;
use ish_harness::types::{SkillsActivateRequest, SkillsPromptRequest, SkillsRegisterRequest, SkillsSearchRequest};
use ish_harness::Skills;

fn main() -> Result<(), Error> {
    let catalog = Skills::new()?;
    let result = catalog.add_search_path("./skills")?;
    println!("Loaded: {:?}", result.loaded);
    println!("Diagnostics: {:?}", result.diagnostics);

    // A skill can also be registered from code, without a folder.
    catalog.register_with(
        "pdf-financial-extractor",
        "# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.",
        SkillsRegisterRequest::new().description("Extract balance sheets from quarterly PDFs. Use when handling financial reports."),
    )?;

    let matches = catalog.search_with("financial", SkillsSearchRequest::new().limit(5))?;
    let prompt = catalog.prompt_text_with(SkillsPromptRequest::new().max_items(10))?;
    let activation = catalog.activate_with("pdf-financial-extractor", SkillsActivateRequest::new().max_active(5))?;
    println!("{:?} {:?}", matches.skills, activation.active_skills);
    println!("{prompt}");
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

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	catalog := must(ish.NewSkills())
	defer catalog.Close()

	result := must(catalog.AddSearchPath("./skills"))
	fmt.Println("Loaded:", result.Loaded)
	fmt.Println("Diagnostics:", result.Diagnostics)

	// A skill can also be registered from code, without a folder.
	check(catalog.RegisterWith("pdf-financial-extractor",
		"# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.",
		types.SkillsRegisterRequest{Description: "Extract balance sheets from quarterly PDFs. Use when handling financial reports."}))

	matches := must(catalog.SearchWith("financial", types.SkillsSearchRequest{Limit: new(5)}))
	prompt := must(catalog.PromptTextWith(types.SkillsPromptRequest{MaxItems: new(10)}))
	activation := must(catalog.ActivateWith("pdf-financial-extractor", types.SkillsActivateRequest{MaxActive: new(5)}))
	fmt.Println(matches.Skills, activation.ActiveSkills)
	fmt.Println(prompt)
}
```

</TabItem>
<TabItem value="csharp" label="C#">

```csharp
using Ish.Harness;

using var catalog = new Skills();
var result = catalog.AddSearchPath("./skills");
Console.WriteLine($"Loaded: {result.Loaded.Count}");
Console.WriteLine($"Diagnostics: {result.Diagnostics.Count}");

// A skill can also be registered from code, without a folder.
catalog.Register(
    "pdf-financial-extractor",
    "# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.",
    description: "Extract balance sheets from quarterly PDFs. Use when handling financial reports.");

var matches = catalog.Search("financial", limit: 5);
var prompt = catalog.PromptText(maxItems: 10);
var activation = catalog.Activate("pdf-financial-extractor", maxActive: 5);
Console.WriteLine($"{string.Join(", ", matches.Skills)} {string.Join(", ", activation.ActiveSkills)}");
Console.WriteLine(prompt);
```

</TabItem>
<TabItem value="java" label="Java">

```java
import io.github.ishharness.*;
import io.github.ishharness.types.*;

try (var catalog = new Skills()) {
  var result = catalog.addSearchPath("./skills");
  System.out.println("Loaded: " + result.getLoaded());
  System.out.println("Diagnostics: " + result.getDiagnostics());

  // A skill can also be registered from code, without a folder.
  catalog.register(
      "pdf-financial-extractor",
      "# PDF Financial Extractor\n\nVerify the PDF has selectable text, then extract the tables.",
      new SkillsRegisterRequest().withDescription("Extract balance sheets from quarterly PDFs. Use when handling financial reports."));

  var matches = catalog.search("financial", new SkillsSearchRequest().withLimit(5));
  var prompt = catalog.promptText(new SkillsPromptRequest().withMaxItems(10));
  var activation = catalog.activate("pdf-financial-extractor", new SkillsActivateRequest().withMaxActive(5));
  System.out.println(matches.getSkills() + " " + activation.getActiveSkills());
  System.out.println(prompt);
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

`Skills` preserves registration order and `add_search_path(path)` returns a `SkillLoadResult` with the `loaded` names and the `diagnostics` (each a path and a message):

1. **Deterministic ordering**: When scanning a parent directory, subdirectories containing `SKILL.md` are sorted lexicographically by subdirectory name so `prompt_text` and `search` results remain deterministic across filesystems.
2. **Fault-tolerant YAML parsing**: the parser (also available as `Skills.parse_markdown(content)`) looks for an opening `---` line and a matching closing `---` line, deserializing the YAML header with `serde_yaml`. If the closing delimiter is missing or YAML deserialization fails, the parser leaves `metadata` empty and treats the full raw text as the body instead of crashing discovery.
3. **Name & description fallbacks**:
   - If `name` is missing or whitespace-only after trimming, it defaults to the parent folder's directory name.
   - If `description` is missing or whitespace-only, it defaults to `"Skill <dir_name>"`.
4. **Links and size**: a skill folder or `SKILL.md` that a link takes outside the search path, and a `SKILL.md` over 256 KiB, are left out and reported in `diagnostics`.
5. **Non-fatal diagnostics**: Unreadable `SKILL.md` files append `(manifest_path, error_message)` to `diagnostics` without aborting valid sibling skills. Reloading a skill with an existing `name` replaces its `Skill` entry in place without duplicating its key in `order`.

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

- The reference reader (also available as `Skills.read_reference(skill_dir, skill_name, relative_path)`) checks `[file_path, "references/" + file_path, "scripts/" + file_path]` relative to the skill directory.
- Every candidate is validated through both lexical path normalization (`normalize_under`, popping `..` components without escaping `skill_dir`) and filesystem canonicalization (`fs::canonicalize` when the target exists, blocking symlink escapes).
- Traversal outside the skill directory fails with Rust's permission-denied error (`Access denied: '<rel>' outside skill directory.`); valid relative paths that do not exist fail with Rust's not-found error. Both come back with the same code and message in every SDK.

Reading a script returns its text; it does not run it. To run one, the agent needs an execution tool and the script must be present under that tool's workspace root. For example, when `scripts/parse_tables.py` is inside `./workspace`, an application can explicitly run `python scripts/parse_tables.py --input report.pdf` with `execute` on a `Sandbox` rooted there.

Choose the execution boundary deliberately:

- The standard workspace `execute` agent tool runs a command with the workspace as its working directory and applies process limits. It does **not** isolate filesystem or network access. Treat it as a convenience for trusted code, not as a security boundary.
- A `Sandbox` built with its `kernel_isolation` member set to true runs `execute` (`Execute` in Go and C#) through the shared Rust process implementation with an OS sandbox backend when one is available. Network is disabled by default; explicitly enable it only when needed. The current backend restricts writes but permits host filesystem reads, so use a container or VM with a minimal filesystem for untrusted scripts. The API fails closed when no backend is available; it does not silently fall back to ordinary shell execution.
- WASI is another Rust-backed option for WebAssembly modules, with capability profiles and an instruction fuel limit. It is not a general runner for arbitrary Python, Bash, or JavaScript scripts.

The SDK classes are generated wrappers around these Rust operations. The same boundary applies regardless of the SDK. See [Sandbox execution](../integrations/sandboxes) for per-language examples and platform details. For untrusted skill scripts, expose a tool that runs them on a kernel-isolated `Sandbox`; do not route them through the standard workspace `execute` tool of an ordinary sandbox.

Skills have the same file-based format in every SDK. Discovery, listing, reading, and activation do not import or execute files in the skill directory; `tools.py` is not a special skill file. Applications may explicitly expose a tool that runs a script, and should choose an execution boundary appropriate to the trust level.

Files under `scripts/` remain ordinary skill resources. Discovery, listing, reading, and activation do not execute them. The skill instructions may tell the agent when a script is useful, but the application decides whether to expose an execution tool. If it does, use a kernel-isolated `Sandbox` for untrusted scripts and ensure the skill directory is available inside the sandbox workspace.

---

## Skill loading

Once your `SKILL.md` directories are in place, load them with `Skills` to inspect diagnostics, search entries, generate catalog prompts, or activate a skill directly. The example at the top of this page shows each call.

