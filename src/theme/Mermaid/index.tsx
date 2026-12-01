import React, { useState, useEffect, useRef } from 'react';
import { useColorMode, useThemeConfig } from '@docusaurus/theme-common';
import ErrorBoundary from '@docusaurus/ErrorBoundary';
import { ErrorBoundaryErrorMessageFallback } from '@docusaurus/theme-common';
import mermaid from 'mermaid';

// Global promise queue so concurrent mermaid.render calls run sequentially
let renderQueue: Promise<any> = Promise.resolve();

function enqueueRender(fn: () => Promise<any>): Promise<any> {
  const result = renderQueue.then(() => fn());
  renderQueue = result.catch(() => {});
  return result;
}

let mermaidInitialized = false;

function MermaidRenderer({ value }: { value: string }) {
  const [svgHtml, setSvgHtml] = useState<string | null>(null);
  const [error, setError] = useState<any>(null);
  const { colorMode } = useColorMode();
  const themeConfig = (useThemeConfig() as any).mermaid || {};
  const currentTheme = (themeConfig.theme && themeConfig.theme[colorMode]) || (colorMode === 'dark' ? 'dark' : 'neutral');

  // Generate unique ID per render instance
  const [diagramId] = useState(() => `ish-mmd-${Math.random().toString(36).substring(2, 9)}`);

  useEffect(() => {
    let isMounted = true;

    enqueueRender(async () => {
      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'loose',
          theme: currentTheme,
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          themeVariables: {
            fontSize: '14px',
            noteBkgColor: colorMode === 'dark' ? '#1e1b4b' : '#f5f3ff',
            noteTextColor: colorMode === 'dark' ? '#f8fafc' : '#0f172a',
            edgeLabelBackground: colorMode === 'dark' ? '#1e293b' : '#ffffff',
          },
          flowchart: {
            htmlLabels: true,
            curve: 'basis',
            nodeSpacing: 40,
            rankSpacing: 48,
            padding: 16,
            useMaxWidth: true,
          },
          sequence: {
            actorFontSize: 13,
            messageFontSize: 13,
            noteFontSize: 12,
            mirrorActors: false,
            useMaxWidth: true,
          },
          ...themeConfig.options,
        });

        // Use mermaid.render
        const { svg } = await mermaid.render(diagramId, value);
        if (isMounted) {
          setSvgHtml(svg);
        }
      } catch (err: any) {
        // Clean up temporary DOM node if created
        const tempNode = document.querySelector(`#d${diagramId}`);
        if (tempNode) tempNode.remove();

        if (isMounted) {
          console.error(`Mermaid render failed for ${diagramId}:`, err);
          setError(err);
        }
      }
    });

    return () => {
      isMounted = false;
    };
  }, [value, currentTheme, diagramId]);

  if (error) {
    return (
      <div style={{ color: '#ef4444', padding: '1rem', border: '1px solid #ef4444', borderRadius: '8px' }}>
        Failed to render Mermaid diagram: {error?.message || String(error)}
      </div>
    );
  }

  if (!svgHtml) {
    return <div className="docusaurus-mermaid-container" style={{ minHeight: '120px' }} />;
  }

  return (
    <div
      className="docusaurus-mermaid-container"
      dangerouslySetInnerHTML={{ __html: svgHtml }}
    />
  );
}

export default function MermaidWrapper(props: any) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scale, setScale] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);

  const zoomIn = (e: React.MouseEvent) => {
    e.stopPropagation();
    setScale((prev) => Math.min(prev + 0.25, 2.5));
  };

  const zoomOut = (e: React.MouseEvent) => {
    e.stopPropagation();
    setScale((prev) => Math.max(prev - 0.25, 0.5));
  };

  const resetZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    setScale(1);
  };

  const toggleFullscreen = () => {
    if (isFullscreen) {
      setScale(1);
    }
    setIsFullscreen(!isFullscreen);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        setScale(1);
      }
    };
    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  return (
    <div
      ref={containerRef}
      className={`mermaid-interactive-wrapper ${isFullscreen ? 'mermaid-modal-fullscreen' : ''}`}
    >
      <div className="mermaid-actions-bar">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className="mermaid-zoom-btn"
            onClick={zoomIn}
            title="Zoom In"
            aria-label="Zoom In"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              <line x1="11" y1="8" x2="11" y2="14"></line>
              <line x1="8" y1="11" x2="14" y2="11"></line>
            </svg>
            <span>+</span>
          </button>
          <button
            type="button"
            className="mermaid-zoom-btn"
            onClick={zoomOut}
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              <line x1="8" y1="11" x2="14" y2="11"></line>
            </svg>
            <span>−</span>
          </button>
          {scale !== 1 && (
            <button
              type="button"
              className="mermaid-zoom-btn"
              onClick={resetZoom}
              title="Reset Zoom"
              aria-label="Reset Zoom"
            >
              <span>Fit (100%)</span>
            </button>
          )}
          <button
            type="button"
            className="mermaid-zoom-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Expand Fullscreen'}
          >
            {isFullscreen ? (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
                <span>Close</span>
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 3 21 3 21 9"></polyline>
                  <polyline points="9 21 3 21 3 15"></polyline>
                  <line x1="21" y1="3" x2="14" y2="10"></line>
                  <line x1="3" y1="21" x2="10" y2="14"></line>
                </svg>
                <span>Expand</span>
              </>
            )}
          </button>
        </div>
      </div>
      <div
        className="mermaid-scroll-canvas"
        style={scale === 1 ? undefined : { zoom: scale }}
      >
        <ErrorBoundary fallback={(params) => <ErrorBoundaryErrorMessageFallback {...params} />}>
          <MermaidRenderer value={props.value} />
        </ErrorBoundary>
      </div>
    </div>
  );
}
