"use client";

import { useMemo, useState } from "react";

import {
  buildEbookPageHtml,
  getEbookPageAttachments,
  type EbookPageModel,
} from "./ebook-page-html";

export type { EbookPageModel } from "./ebook-page-html";

/** Props for the shared book-style eBook reader. */
export interface BookStyleEbookViewerProps {
  /** Ordered eBook pages to render in the reader. */
  pages: EbookPageModel[];
  /** Rewrites protected media URLs to the Platform Super Admin asset proxy. */
  allowProxyRewrite?: boolean;
  /** Classes applied to the outer reading easel. */
  className?: string;
}

const EMPTY_PAGE: EbookPageModel = { title: "No pages", content_html: "" };

function pageTitleOf(page: EbookPageModel, index: number): string {
  const title = typeof page.title === "string" ? page.title.trim() : "";
  return title || `Page ${index + 1}`;
}

function buildSafeEbookDocument(content: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data: https:; style-src 'unsafe-inline'; script-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'; font-src 'none'"><style>
    *{box-sizing:border-box}
    html,body{margin:0;padding:0}
    body{
      font-family:'Georgia','Iowan Old Style','Palatino',serif;
      font-size:16px;
      line-height:1.85;
      color:#1a332c;
      background:transparent;
      padding:24px 28px 52px;
      text-align:justify;
      text-justify:inter-word;
      hyphens:auto;
      -webkit-hyphens:auto;
      overflow-wrap:break-word;
      overflow-y:auto;
    }
    h1,h2,h3{font-family:'Trebuchet MS','Segoe UI',Arial,sans-serif;line-height:1.3;color:#06201c;margin:1.5em 0 .6em;text-align:left}
    h1{font-size:28px}h2{font-size:22px}h3{font-size:18px}
    p,ul,ol,pre{margin:0 0 1.15em}
    ul,ol{padding-left:1.5em}
    li{margin:.25em 0}
    a{color:#1f6a58;text-decoration:underline}
    figure{margin:1.25rem auto;text-align:center}
    img{max-width:100%;height:auto}
    figcaption{text-align:center;font-style:italic;font-size:13px;color:#52736a;margin-top:.5em}
    blockquote{margin:1.5em 0;padding:.35em 0 .35em 1.25em;border-left:4px solid #1f6a58;color:#52736a;font-style:italic;text-align:left}
    pre,code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;white-space:pre-wrap;text-align:left}
    pre{background:#f4f7f5;border:1px solid #e2dcd4;border-radius:6px;padding:12px}
    table{width:100%;border-collapse:collapse;margin:1.5em 0;text-align:left}
    th,td{border:1px solid #cfe0d8;padding:8px 10px;vertical-align:top}
    th{background:#edf3f0;color:#06201c;font-family:'Trebuchet MS','Segoe UI',Arial,sans-serif}
    hr{border:0;border-top:1px solid #d5cebf;margin:2em 0}
  </style></head><body>${content || "<p>No page content.</p>"}</body></html>`;
}

/**
 * Renders eBook pages as a paginated, paper-like reading surface.
 *
 * Rich text is sanitized before it reaches the sandboxed iframe, and media URLs are limited to
 * same-origin asset proxies or HTTPS sources. Only local navigation state is kept here; approval,
 * validation, and metadata remain owned by the calling screens.
 */
export function BookStyleEbookViewer({ pages, allowProxyRewrite = false, className = "" }: BookStyleEbookViewerProps) {
  const pageList = useMemo(() => Array.isArray(pages) ? pages : [], [pages]);
  const safePages = useMemo(() => pageList.length > 0 ? pageList : [EMPTY_PAGE], [pageList]);
  const pagesKey = useMemo(() => pageList.map((page, index) => `${page.id ?? ""}:${page.title ?? ""}:${(page.content_html ?? page.content ?? "").slice(0, 80)}:${index}`).join("|"), [pageList]);
  const [pageSelection, setPageSelection] = useState({ key: pagesKey, index: 0 });
  const currentPageIndex = pageSelection.key === pagesKey ? pageSelection.index : 0;

  const setCurrentPageIndex = (update: number | ((index: number) => number)): void => {
    setPageSelection((previous) => {
      const previousIndex = previous.key === pagesKey ? previous.index : 0;
      const requestedIndex = typeof update === "function" ? update(previousIndex) : update;
      return { key: pagesKey, index: Math.min(Math.max(requestedIndex, 0), Math.max(safePages.length - 1, 0)) };
    });
  };

  const activeIndex = Math.min(Math.max(currentPageIndex, 0), safePages.length - 1);
  const activePage = safePages[activeIndex] ?? EMPTY_PAGE;
  const pageTitle = pageTitleOf(activePage, activeIndex);
  const pageHtml = useMemo(() => buildEbookPageHtml(activePage, allowProxyRewrite), [activePage, allowProxyRewrite]);
  const attachments = useMemo(() => getEbookPageAttachments(activePage, allowProxyRewrite), [activePage, allowProxyRewrite]);
  const iframeDocument = useMemo(() => buildSafeEbookDocument(pageHtml), [pageHtml]);

  return (
    <section className={`rounded-2xl bg-[#edf3f0] p-4 sm:p-8 ${className}`} aria-label="eBook reader">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#7f9d94]">eBOOK READER</p>
          <h3 className="mt-1 truncate text-lg font-bold text-[#06201c]">{pageTitle}</h3>
        </div>
        <p aria-live="polite" className="shrink-0 text-sm font-bold text-[#52736a]">Page {activeIndex + 1} / {safePages.length}</p>
      </header>

      <div className="relative mx-auto h-[min(66vh,460px)] min-h-[360px] max-w-xl overflow-hidden rounded-r-xl rounded-l-sm border border-[#e2dcd4] border-l-4 border-l-[#d5cebf] bg-[#fdfcf9] shadow-[0_10px_35px_rgba(0,0,0,0.07),_0_2px_8px_rgba(0,0,0,0.04)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 z-10 h-10 w-10 bg-gradient-to-bl from-[#e5e9e3] via-[#f6f5f0] to-[#fdfcf9] shadow-[-3px_3px_8px_rgba(0,0,0,0.06)]"
          style={{ clipPath: "polygon(100% 0, 100% 100%, 0 0)" }}
        />
        <iframe
          title={`Preview of ${pageTitle}`}
          sandbox="allow-same-origin"
          referrerPolicy="no-referrer"
          srcDoc={iframeDocument}
          className="block h-full w-full border-none bg-transparent"
        />
        <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[11px] tracking-[.18em] text-[#9a9486]">— Page {activeIndex + 1} —</p>
      </div>

      <details className="mx-auto mt-5 max-w-xl rounded-xl border border-[#e2dcd4] bg-white/70 p-4">
        <summary className="cursor-pointer text-sm font-bold text-[#1f6a58]">Page Attachments &amp; Media</summary>
        {attachments.length ? (
          <ul className="mt-3 space-y-3">
            {attachments.map((attachment) => (
              <li key={attachment.id} className="rounded-lg bg-[#f6faf8] px-3 py-2 text-sm text-[#52736a]">
                <a href={attachment.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1f6a58] underline">{attachment.label}</a>
                {attachment.kind === "audio" ? <audio controls preload="metadata" src={attachment.href} className="mt-2 w-full" /> : null}
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-[#7f9d94]">No attachments for this page.</p>}
      </details>

      <nav aria-label="eBook page navigation" className="mx-auto mt-5 flex max-w-xl flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setCurrentPageIndex((index) => Math.max(0, index - 1))}
          disabled={activeIndex === 0}
          className="h-9 rounded-full border border-[#1f6a58] px-4 text-sm font-bold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Previous
        </button>
        <label className="flex items-center gap-2 text-sm font-semibold text-[#52736a]">
          <span className="sr-only">Jump to page</span>
          <select
            aria-label="Jump to page"
            value={activeIndex}
            onChange={(event) => setCurrentPageIndex(Math.max(0, Math.min(Number(event.target.value), safePages.length - 1)))}
            className="h-9 max-w-[18rem] rounded-full border border-[#cfe0d8] bg-white px-3 text-sm font-semibold text-[#06201c] outline-none focus:border-[#1f6a58]"
          >
            {safePages.map((page, index) => (
              <option key={`${page.id ?? "page"}-${index}`} value={index}>Page {index + 1}: {pageTitleOf(page, index)}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setCurrentPageIndex((index) => Math.min(index + 1, safePages.length - 1))}
          disabled={activeIndex >= safePages.length - 1}
          className="h-9 rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
        >
          Next
        </button>
      </nav>
    </section>
  );
}

export default BookStyleEbookViewer;
