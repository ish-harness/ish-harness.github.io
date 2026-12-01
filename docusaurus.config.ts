import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

const config: Config = {
  title: 'ISH — Isolated State Harness',
  tagline: 'A shared Rust runtime for tool-using agents and durable workflows.',
  favicon: 'img/favicon.ico',

  future: {
    v4: true,
  },

  url: 'https://ish-harness.github.io',
  baseUrl: '/',

  organizationName: 'ish-harness',
  projectName: 'ish-harness.github.io',

  onBrokenLinks: 'throw',

  markdown: {
    mermaid: true,
  },
  themes: [
    '@docusaurus/theme-mermaid',
    [
      require.resolve('@easyops-cn/docusaurus-search-local'),
      {
        hashed: true,
        language: ['en'],
        indexDocs: true,
        indexBlog: false,
        indexPages: false,
        docsRouteBasePath: '/docs',
        highlightSearchTermsOnTargetPage: true,
        searchResultLimits: 8,
        searchResultContextMaxLength: 50,
      },
    ],
  ],

  stylesheets: [
    {
      href: 'https://cdn.jsdelivr.net/npm/katex@0.13.24/dist/katex.min.css',
      type: 'text/css',
      integrity: 'sha384-odtC+0UGzzFL/6PNoE8rX/SPcQDXBJ+uRepguP4QkPCm2LBxH3FA3y+fKSiJ+AmM',
      crossorigin: 'anonymous',
    },
  ],

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          routeBasePath: 'docs',
          remarkPlugins: [remarkMath],
          rehypePlugins: [rehypeKatex],
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: 'img/docusaurus-social-card.jpg',
    colorMode: {
      defaultMode: 'dark',
      respectPrefersColorScheme: true,
    },
    mermaid: {
      theme: {light: 'neutral', dark: 'dark'},
    },
    navbar: {
      title: 'ISH — Isolated State Harness',
      logo: {
        alt: 'Ish Logo',
        src: 'img/logo.svg',
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'docsSidebar',
          position: 'left',
          label: 'Docs',
        },
        {
          to: '/docs/getting-started/quickstart',
          position: 'left',
          label: 'Quickstart',
        },
        {
          type: 'dropdown',
          label: 'SDKs',
          position: 'left',
          items: [
            {
              label: 'Python SDK',
              to: '/docs/getting-started/sdks#python-sdk',
            },
            {
              label: 'TypeScript SDK',
              to: '/docs/getting-started/sdks#typescript-sdk',
            },
            {
              label: 'Rust Crate',
              to: '/docs/getting-started/sdks#rust-crate',
            },
            {
              label: 'Go SDK',
              to: '/docs/getting-started/sdks#go-sdk',
            },
            {
              label: 'C# / .NET SDK',
              to: '/docs/getting-started/sdks#c--net-sdk',
            },
            {
              label: 'Java SDK',
              to: '/docs/getting-started/sdks#java-sdk',
            },
            {
              label: 'C ABI / Native Bindings',
              to: '/docs/getting-started/sdks#c-abi--native-bindings',
            },
          ],
        },
        {
          to: '/docs/persistence',
          position: 'left',
          label: 'Persistence',
        },
        {
          to: '/docs/workflows',
          position: 'left',
          label: 'Workflows',
        },
        {
          to: '/docs/api-reference/overview',
          position: 'left',
          label: 'API Reference',
        },
        {
          href: 'https://github.com/ish-harness/ish-harness',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Get Started',
          items: [
            {
              label: 'Overview',
              to: '/docs/intro',
            },
            {
              label: 'Quickstart Guide',
              to: '/docs/getting-started/quickstart',
            },
          ],
        },
        {
          title: 'Build Agents',
          items: [
            {
              label: 'Agents',
              to: '/docs/primitives/agents',
            },
            { label: 'Models, Tools', to: '/docs/primitives/tools' },
            { label: 'Skills', to: '/docs/skills' },
          ],
        },
        {
          title: 'Context',
          items: [
            { label: 'Context Overview', to: '/docs/context' },
            { label: 'Blackboard', to: '/docs/context/blackboard' },
            { label: 'Messaging', to: '/docs/events' },
            { label: 'EventBus', to: '/docs/events/event-bus' },
          ],
        },
        {
          title: 'Memory',
          items: [
            { label: 'Memory Overview', to: '/docs/memory' },
            { label: 'Short-Term Dialogue', to: '/docs/memory/conversation-history' },
            { label: 'Dialogue Compaction', to: '/docs/context/conversation-compaction' },
            { label: 'Repository Memory', to: '/docs/memory/repository-memory' },
          ],
        },
        {
          title: 'Persistence',
          items: [
            { label: 'Persistence Overview', to: '/docs/persistence' },
            { label: 'Storage Connectors', to: '/docs/persistence/enterprise-sql' },
          ],
        },
        {
          title: 'Workflows',
          items: [
            {
              label: 'Durable Workflows',
              to: '/docs/workflows',
            },
            { label: 'Workflow Control Flow', to: '/docs/workflows/control-flow' },
          ],
        },
        {
          title: 'Safety',
          items: [
            { label: 'Interceptors', to: '/docs/interceptors' },
            { label: 'Guardrails', to: '/docs/interceptors/guardrails' },
            { label: 'Approvals', to: '/docs/persistence/state-snapshots' },
          ],
        },
        {
          title: 'Operations',
          items: [
            { label: 'HTTP Server', to: '/docs/integrations/server' },
            { label: 'Tracing', to: '/docs/interceptors/observability' },
          ],
        },
        {
          title: 'Protocols',
          items: [
            { label: 'MCP, A2A, ACP, AG-UI', to: '/docs/integrations/protocols' },
            { label: 'Integrations', to: '/docs/integrations' },
          ],
        },
        {
          title: 'API Reference',
          items: [
            { label: 'API Overview', to: '/docs/api-reference/overview' },
            { label: 'Types', to: '/docs/api-reference/types' },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} Ish (Isolated State Harness). Released under the Apache 2.0 License. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.oneLight,
      darkTheme: prismThemes.oneDark,
      additionalLanguages: [
        'bash',
        'json',
        'yaml',
        'toml',
        'sql',
        'c',
        'python',
        'typescript',
        'rust',
        'go',
        'csharp',
        'java',
      ],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
