import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

const config: Config = {
  title: 'ISH: Isolated State Harness',
  tagline: 'Rust-powered AI agent runtime and durable workflow engine with six-language SDKs.',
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
    image: 'img/ish-logo-social.png',
    metadata: [
      { property: 'og:site_name', content: 'ISH — Isolated State Harness' },
      { name: 'twitter:card', content: 'summary' },
      { property: 'og:image:alt', content: 'ISH (Isolated State Harness) logo' },
      { name: 'twitter:image:alt', content: 'ISH (Isolated State Harness) logo' },
    ],
    colorMode: {
      defaultMode: 'dark',
      respectPrefersColorScheme: true,
    },
    mermaid: {
      theme: {light: 'neutral', dark: 'dark'},
    },
    navbar: {
      title: 'ISH: Isolated State Harness',
      logo: {
        alt: 'Ish Logo',
        src: 'img/logo.svg',
      },
      items: [
        {
          type: 'dropdown',
          position: 'left',
          label: 'Docs',
          items: [
            { label: 'Overview', to: '/docs/intro' },
            { label: 'Quickstart', to: '/docs/getting-started/quickstart' },
            {
              label: 'SDKs and Rust',
              to: '/docs/getting-started/sdks',
            },
            { label: 'ish-code CLI', to: '/docs/ish-code' },
            { label: 'ISH projects', to: '/docs/projects' },
            { label: 'Six-language examples', to: '/docs/ish-examples' },
            { label: 'Benchmark methods', to: '/docs/ish-benchmarks' },
            { label: 'ish-studio — Coming soon', to: '/docs/ish-studio' },
            { label: 'Build Agents', to: '/docs/primitives' },
            { label: 'Context', to: '/docs/context' },
            { label: 'Memory', to: '/docs/memory' },
            { label: 'Events', to: '/docs/events' },
            { label: 'Persistence', to: '/docs/persistence' },
            { label: 'Workflows', to: '/docs/workflows' },
            { label: 'Safety', to: '/docs/interceptors' },
            { label: 'Operations', to: '/docs/integrations' },
            { label: 'Protocols', to: '/docs/integrations/protocols' },
            { label: 'API Reference', to: '/docs/api-reference/overview' },
          ],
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
        {
          title: 'ISH Projects',
          items: [
            { label: 'Project directory', to: '/docs/projects' },
            { label: 'ISH Code CLI', to: '/docs/ish-code' },
            { label: 'Six-language examples', to: '/docs/ish-examples' },
            { label: 'Benchmark suites', to: '/docs/ish-benchmarks' },
            { label: 'Runtime repository', href: 'https://github.com/ish-harness/ish-harness' },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} ISH (Isolated State Harness). Released under the Apache 2.0 License. Built with Docusaurus.`,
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
