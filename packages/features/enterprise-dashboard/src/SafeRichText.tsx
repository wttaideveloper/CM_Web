"use client";

import { createElement, type ElementType, type ReactNode } from "react";
import { plainTextFromHtml, sanitizeBlogPostHtml } from "@ihp/shared";

interface SafeRichTextProps {
  /** Stored HTML from Blog content or a rich-text custom field. */
  readonly html: string | null | undefined;
  /** Tailwind classes applied to the rendered article container. */
  readonly className?: string;
  /** Shown when the sanitized value has no visible content. */
  readonly fallback?: ReactNode;
}

const ALLOWED_TAGS = new Set([
  "p", "b", "i", "u", "em", "strong", "a", "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote", "code", "pre", "hr", "br", "img", "span",
  "figure", "figcaption", "table", "thead", "tbody", "tr", "th", "td", "sub",
  "sup", "del", "s", "strike",
]);
const VOID_TAGS = new Set(["br", "hr", "img"]);
const HTTP_URL = /^https?:\/\//i;

function safeUrl(value: string | null, allowMailAndTel: boolean): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^\/(?!\/)/.test(trimmed)) return trimmed;
  if (allowMailAndTel && /^(mailto|tel):/i.test(trimmed)) return trimmed;
  if (!HTTP_URL.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function nodeAttributes(element: Element): Record<string, string> {
  const attributes: Record<string, string> = {};
  const isAnchor = element.tagName.toLocaleLowerCase() === "a";
  const isImage = element.tagName.toLocaleLowerCase() === "img";

  for (const attribute of Array.from(element.attributes)) {
    const name = attribute.name.toLocaleLowerCase();
    if (name.startsWith("on") || name === "style") continue;
    if (name === "href") {
      const href = safeUrl(attribute.value, isAnchor);
      if (href) attributes.href = href;
      continue;
    }
    if (name === "src") {
      const src = safeUrl(attribute.value, false);
      if (src) attributes.src = src;
      continue;
    }
    if (["alt", "title", "width", "height", "loading", "rel"].includes(name)) {
      attributes[name] = attribute.value;
    }
    if (name === "target" && attribute.value === "_blank") attributes.target = "_blank";
  }

  if (isAnchor && attributes.target === "_blank") {
    const rel = (attributes.rel ?? "").toLocaleLowerCase();
    if (!rel.includes("noopener")) attributes.rel = "noopener noreferrer";
  }
  if (isImage && !attributes.loading) attributes.loading = "lazy";
  if (typeof attributes.class === "string") delete attributes.class;
  return attributes;
}

function convertNode(node: Node, key: string): ReactNode {
  if (node.nodeType === 3) return node.textContent ?? "";
  if (node.nodeType !== 1) return null;

  const element = node as Element;
  const tag = element.tagName.toLocaleLowerCase();
  const children = Array.from(element.childNodes).map((child, index) => convertNode(child, `${key}-${index}`));
  if (!ALLOWED_TAGS.has(tag)) return children.length === 1 ? children[0] : children;

  const props: Record<string, unknown> = { key };
  const attributes = nodeAttributes(element);
  for (const [name, value] of Object.entries(attributes)) {
    props[name === "class" ? "className" : name] = value;
  }
  if (VOID_TAGS.has(tag)) return createElement(tag as ElementType, props);
  return createElement(tag as ElementType, props, ...children);
}

/**
 * Renders sanitized Blog HTML as React nodes. DOMPurify removes unsafe markup first, and the
 * node parser deliberately allowlists tags/attributes again, so no raw HTML is injected.
 */
export function SafeRichText({ html, className, fallback = null }: SafeRichTextProps) {
  const clean = sanitizeBlogPostHtml(html);
  if (!clean) return <>{fallback}</>;

  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    const text = plainTextFromHtml(clean);
    return <div className={className}>{text || fallback}</div>;
  }

  const documentNode = new DOMParser().parseFromString(clean, "text/html");
  const children = Array.from(documentNode.body.childNodes).map((node, index) => convertNode(node, `rich-${index}`));
  if (children.length === 0) return <>{fallback}</>;
  return <div className={className}>{children}</div>;
}
