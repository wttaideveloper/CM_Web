import DOMPurify, { type UponSanitizeAttributeHook } from "isomorphic-dompurify";

const ALLOWED_TAGS = [
  "a", "b", "blockquote", "br", "caption", "code", "dd", "del", "div", "dl", "dt", "em", "figcaption", "figure", "font",
  "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "ins", "li", "mark", "ol", "p", "pre", "s", "small", "span", "strike",
  "strong", "sub", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul",
];

const ALLOWED_ATTRIBUTES = [
  "href", "src", "alt", "title", "target", "rel", "class", "width", "height", "style", "align", "colspan", "rowspan", "scope",
  "loading", "color", "face", "size", "asset_id", "data-image-id", "data-align", "data-asset-id", "data-caption", "data-order",
  "data-ebook-editor-image-id",
];

const ALLOWED_STYLE_PROPERTIES = new Set([
  "color", "background-color", "font-family", "font-size", "font-style", "font-weight", "line-height", "letter-spacing",
  "text-align", "text-decoration", "text-indent", "margin", "margin-top", "margin-right", "margin-bottom", "margin-left",
  "padding", "padding-top", "padding-right", "padding-bottom", "padding-left", "width", "max-width", "min-width",
  "height", "max-height", "min-height", "object-fit", "object-position", "display", "float", "vertical-align", "list-style-type",
  "white-space", "overflow-wrap", "word-break", "text-transform", "box-sizing", "border", "border-top", "border-right",
  "border-bottom", "border-left", "border-color", "border-style", "border-width", "border-radius",
]);

const ALLOWED_DISPLAY_VALUES = new Set(["block", "inline", "inline-block"]);
const UNSAFE_STYLE_VALUE = /url\s*\(|expression\s*\(|javascript:|@import|[\\<>]/i;

/**
 * Keeps only presentational declarations that cannot load resources or escape the reader page.
 *
 * The eBook editor persists inline width, height, alignment and crop values on images and their
 * wrappers. Those declarations must survive sanitization so the reviewer sees the author's layout.
 */
export function sanitizeEbookInlineStyle(style: string): string {
  const kept: string[] = [];
  for (const declaration of style.split(";")) {
    const separator = declaration.indexOf(":");
    if (separator === -1) continue;
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();
    if (!property || !value || !ALLOWED_STYLE_PROPERTIES.has(property) || UNSAFE_STYLE_VALUE.test(value)) continue;
    if (property === "display" && !ALLOWED_DISPLAY_VALUES.has(value.toLowerCase())) continue;
    kept.push(`${property}:${value}`);
  }
  return kept.join(";");
}

const filterEbookStyleAttribute: UponSanitizeAttributeHook = (_node, data) => {
  if (data.attrName !== "style") return;
  const filtered = sanitizeEbookInlineStyle(data.attrValue);
  if (filtered) data.attrValue = filtered;
  else data.keepAttr = false;
};

/**
 * Sanitizes stored eBook rich text for the sandboxed reader without discarding author layout.
 *
 * `class`, `width`, `height`, safe inline `style`, and `data-*` alignment attributes are kept;
 * event handlers, resource-loading CSS, scripts and unsafe URLs are removed by DOMPurify.
 */
export function sanitizeEbookViewerHtml(html: string | null | undefined): string {
  if (!html || typeof html !== "string") return "";
  DOMPurify.addHook("uponSanitizeAttribute", filterEbookStyleAttribute);
  try {
    const clean = DOMPurify.sanitize(html, {
      ALLOWED_TAGS,
      ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
      ALLOW_DATA_ATTR: true,
      ALLOW_ARIA_ATTR: true,
      ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
      FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "applet", "base", "link", "form", "input", "button", "svg", "math"],
      FORBID_ATTR: ["srcset", "sizes"],
    });
    if (typeof clean !== "string") return "";
    return clean.replace(/<a\s+([^>]*?)>/gi, (match, attrs: string) => {
      if (/target\s*=\s*["']_blank["']/i.test(attrs) && !/rel\s*=/i.test(attrs)) {
        return `<a ${attrs} rel="noopener noreferrer">`;
      }
      return match;
    });
  } finally {
    DOMPurify.removeHook("uponSanitizeAttribute", filterEbookStyleAttribute);
  }
}
