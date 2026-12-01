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
      ],
    },
    {
      type: "category",
      label: "Build Agents",
      items: [
        { type: "doc", id: "primitives/index", label: "Agent Concepts" },
        { type: "doc", id: "primitives/agents", label: "Agents" },
        { type: "doc", id: "integrations/models", label: "Models" },
        { type: "doc", id: "primitives/tools", label: "Tools" },
        { type: "doc", id: "primitives/subagents", label: "Subagents" },
        { type: "doc", id: "skills/index", label: "Skills" },
        { type: "doc", id: "integrations/index", label: "Integrations Summary" },
      ],
    },
    {
      type: "category",
      label: "Context",
      items: [
        { type: "doc", id: "context/index", label: "Context Overview" },
        { type: "doc", id: "context/blackboard", label: "Blackboard" },
        { type: "doc", id: "context/tool-output-management", label: "Tool Output Offloading" },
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
        { type: "doc", id: "integrations/protocols/a2ui-and-agui", label: "AG-UI" },
      ],
    },
    {
      type: "category",
      label: "ISH Projects",
      items: [
        { type: "doc", id: "ish-code", label: "ish-code (Coming soon)" },
        { type: "doc", id: "ish-studio", label: "ish-studio (Coming soon)" },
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
  ],
};

export default sidebars;
