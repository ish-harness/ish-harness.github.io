import React, {useEffect, useRef, useState} from 'react';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import styles from './styles.module.css';

function extractArticleFallback(): string {
  const article = document.querySelector('article .markdown');
  if (!article) {
    return document.title;
  }
  return article.textContent?.trim() ?? document.title;
}

export default function DocPageActions(): React.JSX.Element {
  const {metadata} = useDoc();
  const {siteConfig} = useDocusaurusContext();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const relativeSource = metadata.source.replace(/^@site\//, '');
  const rawMarkdownUrl = `https://raw.githubusercontent.com/ish-harness/ish-harness.github.io/main/${relativeSource}`;
  const canonicalUrl = `${siteConfig.url}${metadata.permalink}`;
  const llmPrompt = encodeURIComponent(
    `Read from ${canonicalUrl} so I can ask questions about it.`,
  );

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleCopyPage() {
    let text = '';
    try {
      const response = await fetch(rawMarkdownUrl);
      if (response.ok) {
        text = await response.text();
      }
    } catch {
      // Fall back to visible article text when offline or on an unpublished branch.
    }
    if (!text) {
      text = extractArticleFallback();
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors in restricted contexts.
    }
    setOpen(false);
  }

  return (
    <div className={styles.actionsRow}>
      <div className={styles.splitButton} ref={containerRef}>
        <button
          type="button"
          className={styles.mainButton}
          onClick={handleCopyPage}
          aria-label="Copy page as Markdown">
          <span>{copied ? '✓' : '⧉'}</span>
          <span>{copied ? 'Copied' : 'Copy page'}</span>
        </button>
        <button
          type="button"
          className={styles.toggleButton}
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="More page actions">
          <span>{open ? '▴' : '▾'}</span>
        </button>

        {open && (
          <div className={styles.menu} role="menu">
            <button
              type="button"
              className={styles.menuItem}
              role="menuitem"
              onClick={handleCopyPage}>
              <span className={styles.menuIcon}>⧉</span>
              <span className={styles.menuText}>
                <span className={styles.menuTitle}>Copy page</span>
                <span className={styles.menuSubtitle}>
                  Copy page as Markdown for LLMs
                </span>
              </span>
            </button>

            <a
              className={styles.menuItem}
              role="menuitem"
              href={rawMarkdownUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}>
              <span className={styles.menuIcon}>M↓</span>
              <span className={styles.menuText}>
                <span className={styles.menuTitle}>View as Markdown ↗</span>
                <span className={styles.menuSubtitle}>
                  View this page as plain text
                </span>
              </span>
            </a>

            <a
              className={styles.menuItem}
              role="menuitem"
              href="/llms.txt"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}>
              <span className={styles.menuIcon}>📄</span>
              <span className={styles.menuText}>
                <span className={styles.menuTitle}>llms.txt ↗</span>
                <span className={styles.menuSubtitle}>
                  Open llms.txt for this site
                </span>
              </span>
            </a>

            <a
              className={styles.menuItem}
              role="menuitem"
              href={`https://chatgpt.com/?q=${llmPrompt}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}>
              <span className={styles.menuIcon}>AI</span>
              <span className={styles.menuText}>
                <span className={styles.menuTitle}>Open in ChatGPT ↗</span>
                <span className={styles.menuSubtitle}>
                  Ask questions about this page
                </span>
              </span>
            </a>

            <a
              className={styles.menuItem}
              role="menuitem"
              href={`https://claude.ai/new?q=${llmPrompt}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}>
              <span className={styles.menuIcon}>✦</span>
              <span className={styles.menuText}>
                <span className={styles.menuTitle}>Open in Claude ↗</span>
                <span className={styles.menuSubtitle}>
                  Ask questions about this page
                </span>
              </span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
