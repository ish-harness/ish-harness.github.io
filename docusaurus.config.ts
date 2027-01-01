import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

const config: Config = {
  title: 'ISH (ish-harness) — Isolated State Harness',
  tagline: 'Rust-powered AI agent harness, runtime, and durable workflow engine with six-language SDKs.',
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
    // Lets docs keep `<!-- sdk-example: ... -->` placeholders for SDK code samples.
    mdx1Compat: {comments: true},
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
        indexPages: true,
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
          lastVersion: 'current',
          versions: {
            current: {label: '0.2.3', banner: 'none'},
            '0.2.2': {label: '0.2.2', banner: 'unmaintained'},
            '0.2.1': {label: '0.2.1', banner: 'unmaintained'},
            '0.2.0': {label: '0.2.0', banner: 'unmaintained'},
            '0.1.8': {label: '0.1.8', banner: 'unmaintained'},
            '0.1.7': {label: '0.1.7', banner: 'unmaintained'},
            '0.1.6': {label: '0.1.6', banner: 'unmaintained'},
            '0.1.5': {label: '0.1.5', banner: 'unmaintained'},
            '0.1.4': {label: '0.1.4', banner: 'unmaintained'},
            '0.1.3': {label: '0.1.3', banner: 'unmaintained'},
            '0.1.2': {label: '0.1.2', banner: 'unmaintained'},
            '0.1.1': {label: '0.1.1', banner: 'unmaintained'},
            '0.1.0': {label: '0.1.0', banner: 'unmaintained'},
          },
          editUrl: 'https://github.com/ish-harness/ish-harness.github.io/edit/main/',
          remarkPlugins: [remarkMath],
          rehypePlugins: [rehypeKatex],
        },
        blog: {
          showReadingTime: true,
          blogTitle: 'ISH Engineering Blog',
          blogDescription:
            'Engineering deep dives on the ish-harness Rust agent runtime, token efficiency, durable workflows, and six-language SDK parity.',
          postsPerPage: 'ALL',
          blogSidebarTitle: 'Recent posts',
          blogSidebarCount: 'ALL',
          onInlineTags: 'warn',
          onInlineAuthors: 'ignore',
          onUntruncatedBlogPosts: 'warn',
        },
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  headTags: [
    {
      tagName: 'script',
      attributes: {
        type: 'application/ld+json',
      },
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Organization',
            '@id': 'https://ish-harness.github.io/#organization',
            name: 'ISH (Isolated State Harness)',
            alternateName: ['ish-harness', 'ISH'],
            url: 'https://ish-harness.github.io/',
            logo: 'https://ish-harness.github.io/img/ish-logo-social.png',
            sameAs: [
              'https://github.com/ish-harness',
              'https://github.com/ish-harness/ish-harness',
              'https://github.com/ish-harness/ish-examples',
              'https://pypi.org/project/ish-harness/',
              'https://www.npmjs.com/package/ish-harness',
              'https://www.nuget.org/packages/Ish.Harness',
              'https://crates.io/crates/ish-harness',
              'https://crates.io/crates/ish-core',
              'https://central.sonatype.com/artifact/io.github.ish-harness/ish-harness',
              'https://huggingface.co/spaces/harness-hub/harness-leaderboard',
            ],
          },
          {
            '@type': 'WebSite',
            '@id': 'https://ish-harness.github.io/#website',
            url: 'https://ish-harness.github.io/',
            name: 'ish-harness — ISH (Isolated State Harness) Documentation',
            publisher: {'@id': 'https://ish-harness.github.io/#organization'},
          },
          {
            '@type': 'SoftwareApplication',
            '@id': 'https://ish-harness.github.io/#software',
            name: 'ish-harness',
            alternateName: ['ISH', 'Isolated State Harness'],
            applicationCategory: 'DeveloperApplication',
            operatingSystem: 'Linux, macOS, Windows',
            softwareVersion: '0.2.3',
            license: 'https://www.apache.org/licenses/LICENSE-2.0',
            url: 'https://ish-harness.github.io/',
            codeRepository: 'https://github.com/ish-harness/ish-harness',
            description:
              'Rust-powered AI agent harness, runtime, and durable workflow engine with native SDKs for Rust, Python, TypeScript, Go, C#, and Java.',
            programmingLanguage: ['Rust', 'Python', 'TypeScript', 'Go', 'C#', 'Java'],
            publisher: {'@id': 'https://ish-harness.github.io/#organization'},
          },
          {
            '@type': 'SoftwareApplication',
            '@id': 'https://ish-harness.github.io/docs/ish-code#software',
            name: 'ish code',
            alternateName: ['ish-code', 'ISH Code'],
            applicationCategory: 'DeveloperApplication',
            operatingSystem: 'Linux, macOS',
            softwareVersion: '0.2.3',
            license: 'https://www.apache.org/licenses/LICENSE-2.0',
            url: 'https://ish-harness.github.io/docs/ish-code',
            codeRepository: 'https://github.com/ish-harness/ish-harness',
            description:
              'Rust coding-agent CLI, the `ish code` subcommand of the ish binary in the ish-harness (Isolated State Harness) workspace.',
            programmingLanguage: ['Rust'],
            publisher: {'@id': 'https://ish-harness.github.io/#organization'},
          },
        ],
      }),
    },
  ],

  themeConfig: {
    image: 'img/ish-logo-social.png',
    metadata: [
      { name: 'google-site-verification', content: 'dNSKHy-JgXRZdY8WoV1GkVTL-nQChAjxwIkvPoJm4VA' },
      { property: 'og:site_name', content: 'ish-harness — ISH (Isolated State Harness)' },
      { name: 'description', content: 'ish-harness (Isolated State Harness) is a Rust-powered AI agent harness, runtime, and durable workflow engine with SDKs for Rust, Python, TypeScript, Go, C#, and Java, plus the ish code CLI.' },
      { name: 'twitter:card', content: 'summary' },
      { property: 'og:image:alt', content: 'ish-harness (Isolated State Harness) logo' },
      { name: 'twitter:image:alt', content: 'ish-harness (Isolated State Harness) logo' },
    ],
    colorMode: {
      defaultMode: 'dark',
      respectPrefersColorScheme: true,
    },
    mermaid: {
      theme: {light: 'neutral', dark: 'dark'},
    },
    navbar: {
      title: 'ish-harness',
      logo: {
        alt: 'ish-harness Logo',
        src: 'img/logo.svg',
        srcDark: 'img/logo-dark.svg',
      },
      items: [
        {
          type: 'dropdown',
          position: 'left',
          label: 'Docs',
          items: [
            { label: 'Overview', to: '/docs/intro' },
            { label: 'Recipes & Cookbook', to: '/docs/recipes' },
            { label: 'Quickstart', to: '/docs/getting-started/quickstart' },
            {
              label: 'SDKs and Rust',
              to: '/docs/getting-started/sdks',
            },
            { label: 'ish code CLI', to: '/docs/ish-code' },
            { label: 'Comparisons', to: '/docs/comparisons/agent-frameworks' },
            { label: 'ISH projects', to: '/docs/projects' },
            { label: 'Six-language examples', to: '/docs/ish-examples' },
            { label: 'Benchmark methods', to: '/docs/ish-benchmarks' },
            { label: 'Changelog', to: '/docs/changelog' },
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
        { to: '/docs/getting-started/quickstart', label: 'Quickstart', position: 'left' },
        { to: '/docs/getting-started/sdks', label: 'SDKs', position: 'left' },
        { to: '/docs/ish-code', label: 'ish code', position: 'left' },
        { to: '/docs/ish-benchmarks', label: 'Benchmarks', position: 'left' },
        { to: '/blog', label: 'Blog', position: 'left' },
        { type: 'docsVersionDropdown', position: 'right' },
        {
          href: 'https://github.com/ish-harness/ish-harness',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      logo: {
        alt: 'ish-harness Logo',
        src: 'img/logo.svg',
        srcDark: 'img/logo-dark.svg',
        width: 28,
        height: 28,
      },
      links: [
        {
          title: 'Documentation',
          items: [
            { label: 'Overview', to: '/docs/intro' },
            { label: 'Quickstart', to: '/docs/getting-started/quickstart' },
            { label: 'SDKs & Rust', to: '/docs/getting-started/sdks' },
            { label: 'API Reference', to: '/docs/api-reference/overview' },
          ],
        },
        {
          title: 'Resources',
          items: [
            { label: 'Benchmarks', to: '/docs/ish-benchmarks' },
            { label: 'Comparisons', to: '/docs/comparisons/agent-frameworks' },
            { label: 'Recipes', to: '/docs/recipes' },
            { label: 'Blog', to: '/blog' },
            { label: 'Changelog', to: '/docs/changelog' },
          ],
        },
        {
          title: 'Ecosystem',
          items: [
            { label: 'GitHub', href: 'https://github.com/ish-harness/ish-harness' },
            { label: 'ish code CLI', to: '/docs/ish-code' },
            { label: 'Six-Language Examples', to: '/docs/ish-examples' },
            { label: 'llms.txt', href: 'https://ish-harness.github.io/llms.txt' },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} ISH (Isolated State Harness). Released under the Apache 2.0 License.`,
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
