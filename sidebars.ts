import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

const sidebars: SidebarsConfig = {
  docsSidebar: [
    {
      type: "category",
      label: "Get Started",
      collapsed: false,
      items: [
        { type: "doc", id: "intro", label: "Overview" },
        { type: "doc", id: "adopter-guide", label: "Start Building" },
        { type: "doc", id: "getting-started/quickstart", label: "Quickstart" },
        { type: "doc", id: "getting-started/sdks", label: "Choose an SDK" },
        { type: "doc", id: "getting-started/rust", label: "Rust Guide" },
        { type: "doc", id: "migration", label: "Migration Guide" },
        { type: "doc", id: "sessions-and-checkpoints", label: "Sessions and Checkpoints" },
        { type: "doc", id: "permissions-and-settings", label: "Permissions and Settings" },
      ],
    },
    {
      type: "category",
      label: "Build Agents",
      items: [
        { type: "doc", id: "primitives/index", label: "Agent Concepts" },
        { type: "doc", id: "primitives/agents", label: "Agents" },
        { type: "doc", id: "integrations/models", label: "Models" },
        { type: "doc", id: "integrations/reasoning-and-effort", label: "Reasoning and Effort" },
        { type: "doc", id: "integrations/retries-and-timeouts", label: "Retries and Timeouts" },
        { type: "doc", id: "primitives/tools", label: "Tools" },
        { type: "doc", id: "primitives/subagents", label: "Subagents" },
        { type: "doc", id: "skills/index", label: "Skills" },
        { type: "doc", id: "skills/authoring-skills", label: "Authoring Skills" },
        { type: "doc", id: "skills/agent-integration", label: "Skills in Agents" },
        { type: "doc", id: "integrations/index", label: "Integrations Summary" },
      ],
    },
    {
      type: "category",
      label: "Context",
      items: [
        { type: "doc", id: "context/index", label: "Context Overview" },
        { type: "doc", id: "context/blackboard", label: "Blackboard" },
        { type: "doc", id: "context/tool-output-management", label: "Tool Output Cap" },
        { type: "doc", id: "context/scratchpad-and-storage", label: "Scratchpad Storage" },
        { type: "doc", id: "events/index", label: "Messaging" },
        { type: "doc", id: "events/event-bus", label: "EventBus" },
      ],
    },
    {
      type: "category",
      label: "Memory",
      items: [
        { type: "doc", id: "memory/index", label: "Memory Overview" },
        { type: "doc", id: "memory/conversation-history", label: "Short-Term Dialogue" },
        { type: "doc", id: "context/conversation-compaction", label: "Dialogue Compaction" },
        { type: "doc", id: "memory/scoped-memory", label: "Scoped Memory" },
        { type: "doc", id: "memory/repository-memory", label: "Repository Memory (AGENTS.md)" },
      ],
    },
    {
      type: "category",
      label: "Persistence",
      items: [
        { type: "doc", id: "persistence/index", label: "Persistence Overview" },
        { type: "doc", id: "persistence/sqlite-wal", label: "SQLite Store" },
        { type: "doc", id: "persistence/enterprise-sql", label: "Storage Connectors" },
      ],
    },
    {
      type: "category",
      label: "Workflows",
      items: [
        { type: "doc", id: "workflows/index", label: "Durable Workflows" },
        { type: "doc", id: "workflows/control-flow", label: "Workflow Control Flow" },
        { type: "doc", id: "workflows/steps", label: "Workflow Steps" },
        { type: "doc", id: "workflows/durable-replay", label: "Crash Replay" },
      ],
    },
    {
      type: "category",
      label: "Safety",
      items: [
        { type: "doc", id: "interceptors/index", label: "Interceptors" },
        { type: "doc", id: "interceptors/guardrails", label: "Guardrails" },
        { type: "doc", id: "persistence/state-snapshots", label: "Human-in-the-Loop (Approvals)" },
        { type: "doc", id: "api-reference/permissions", label: "Permissions" },
      ],
    },
    {
      type: "category",
      label: "Operations",
      items: [
        { type: "doc", id: "integrations/server", label: "HTTP Server" },
        { type: "doc", id: "integrations/sandboxes", label: "Sandboxes" },
        { type: "doc", id: "interceptors/observability", label: "Tracing" },
        { type: "doc", id: "integrations/control-plane", label: "Control Plane (Optional)" },
      ],
    },
    {
      type: "category",
      label: "Protocols",
      items: [
        { type: "doc", id: "integrations/protocols/index", label: "Protocols Overview" },
        { type: "doc", id: "integrations/protocols/mcp", label: "MCP" },
        { type: "doc", id: "integrations/protocols/a2a", label: "A2A" },
        { type: "doc", id: "integrations/protocols/acp", label: "ACP" },
        { type: "doc", id: "integrations/protocols/a2ui-and-agui", label: "Agent event queue" },
      ],
    },
    {
      type: "category",
      label: "Coding Agents",
      items: [
        { type: "doc", id: "coding/preset", label: "The coding Preset" },
        { type: "doc", id: "coding/shell-and-jobs", label: "Shell, Jobs and Isolation" },
      ],
    },
    {
      type: "category",
      label: "ish code",
      items: [
        { type: "doc", id: "ish-code", label: "Install and Run" },
        { type: "doc", id: "ish-code/headless-and-ci", label: "Headless Runs and CI" },
        { type: "doc", id: "ish-code/interactive", label: "Interactive Sessions" },
        { type: "doc", id: "ish-code/ide-integration", label: "Editors: ACP and MCP" },
        { type: "doc", id: "ish-code/sandboxing-and-safety", label: "Sandboxing and Safety" },
        { type: "doc", id: "ish-code/subagents-and-planning", label: "Subagents and Planning" },
        { type: "doc", id: "ish-code/workflows-and-undo", label: "Undo and Recovery" },
        { type: "doc", id: "ish-code/leaderboard-submission", label: "Leaderboard Submission" },
      ],
    },
    {
      type: "category",
      label: "Build a UI",
      items: [
        { type: "doc", id: "ui/session-recipes", label: "Session Controls by Task" },
        { type: "doc", id: "ui/events-and-sessions", label: "Events and Sessions" },
        { type: "doc", id: "ui/http-routes-and-errors", label: "HTTP Routes and Error Codes" },
      ],
    },
    {
      type: "category",
      label: "ISH Projects",
      items: [
        { type: "doc", id: "projects", label: "Projects Overview" },
        { type: "doc", id: "ish-examples", label: "ish-examples" },
        { type: "doc", id: "ish-benchmarks", label: "ish-benchmarks" },
        { type: "doc", id: "ish-studio", label: "ish-studio (Coming soon)" },
      ],
    },
    {
      type: "category",
      label: "Recipes",
      items: [
        { type: "doc", id: "recipes/index", label: "Overview" },
        { type: "doc", id: "recipes/model-cascade-tracing", label: "1. Cascade & Cost Tracing" },
        { type: "doc", id: "recipes/mcp-sandbox", label: "2. Workspace Sandbox" },
        { type: "doc", id: "recipes/mcp-client-tools", label: "3. MCP External Tools" },
        { type: "doc", id: "recipes/guardrails-and-policy", label: "4. Guardrails & Policy" },
        { type: "doc", id: "recipes/human-in-the-loop", label: "5. Human-in-the-Loop" },
        { type: "doc", id: "recipes/skills-and-memory", label: "6. Scoped Memory" },
        { type: "doc", id: "recipes/multi-agent-blackboard", label: "7. Multi-Agent Blackboard" },
        { type: "doc", id: "recipes/event-bus-messaging", label: "8. EventBus Messaging" },
        { type: "doc", id: "recipes/durable-workflow", label: "9. Durable Workflow Replay" },
        { type: "doc", id: "recipes/streaming-http-server", label: "10. HTTP Agent Service" },
      ],
    },
    {
      type: "category",
      label: "Comparisons",
      items: [
        { type: "doc", id: "comparisons/agent-frameworks", label: "vs Agent Frameworks" },
        { type: "doc", id: "comparisons/durable-workflows", label: "vs Durable Workflows" },
        { type: "doc", id: "comparisons/coding-clis", label: "ish code vs Coding CLIs" },
      ],
    },
    {
      type: "category",
      label: "API Reference",
      items: [
        { type: "doc", id: "api-reference/overview", label: "Native Interface (Advanced)" },
        { type: "doc", id: "api-reference/agent", label: "Agent" },
        { type: "doc", id: "api-reference/primitives", label: "Core API" },
        { type: "doc", id: "api-reference/context", label: "Context" },
        { type: "doc", id: "api-reference/models", label: "Models" },
        { type: "doc", id: "api-reference/interceptors", label: "Interceptors" },
        { type: "doc", id: "api-reference/permissions", label: "Permissions" },
        { type: "doc", id: "api-reference/sandboxes", label: "Sandboxes" },
        { type: "doc", id: "api-reference/events", label: "Events" },
        { type: "doc", id: "api-reference/types", label: "Types" },
      ],
    },
    { type: "doc", id: "changelog", label: "Changelog" },
  ],
};

export default sidebars;
