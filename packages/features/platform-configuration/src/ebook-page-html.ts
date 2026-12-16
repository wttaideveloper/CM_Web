import { sanitizeEbookInlineStyle, sanitizeEbookViewerHtml } from "@ihp/shared";

/** A single page of eBook content, including structured blocks and legacy image records. */
export interface EbookPageModel {
  id?: string;
  title?: string;
  content_html?: string;
  content?: string;
  blocks?: Array<{
    id?: string | number;
    type?: string;
    url?: string;
    caption?: string;
    alt_text?: string;
    altText?: string;
    asset_id?: string;
    assetId?: string;
    title?: string;
    name?: string;
    file_name?: string;
    content?: string;
    content_html?: string;
  }>;
  images?: Array<Record<string, unknown>>;
}

/** A supplementary file or media link attached to an eBook page. */
export interface EbookPageAttachment {
  id: string;
  label: string;
  href: string;
  kind: "audio" | "link";
}

const PLATFORM_MEDIA_ASSET_PATH = "/api/platform-super-admin/media-asset";
const ENTERPRISE_MEDIA_PATH = "/api/v1/media";
const SAFE_ASSET_ID = /^[A-Za-z0-9_-]{1,128}$/;
const IMAGE_MARKER_PATTERN = /\[\[EBOOK_IMAGE:([A-Za-z0-9_-]+)\]\]/g;
const ATTACHMENT_TYPES = new Set(["pdf", "document", "audio", "video", "link", "download", "file"]);
const ALLOWED_POSITIONS = new Set(["center", "top", "bottom", "left", "right", "top left", "top right", "bottom left", "bottom right"]);

type PageBlock = NonNullable<EbookPageModel["blocks"]>[number];

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function displayValue(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

function extractAssetId(value: string): string {
  const match = value.match(/(?:\/api\/v1\/media|\/api\/platform-super-admin\/media-asset)\/([^/?#]+)\/file(?:[?#]|$)/)?.[1] ?? "";
  return SAFE_ASSET_ID.test(match) ? match : "";
}

function mediaAssetUrl(assetId: string, allowProxyRewrite: boolean): string {
  const path = allowProxyRewrite ? PLATFORM_MEDIA_ASSET_PATH : ENTERPRISE_MEDIA_PATH;
  return `${path}/${encodeURIComponent(assetId)}/file`;
}

function isSafeMediaUrl(value: string): boolean {
  if (!value || value.startsWith("//")) return false;
  if (value.startsWith("/")) return true;
  if (/^data:image\//i.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function safeImageSrc(value: string, allowProxyRewrite: boolean): string {
  const assetId = extractAssetId(value);
  if (assetId) return mediaAssetUrl(assetId, allowProxyRewrite);
  return isSafeMediaUrl(value) ? value : "";
}

function safeAttachmentHref(value: string): string {
  if (!value || value.startsWith("//")) return "";
  if (value.startsWith("/")) return value;
  if (!/^https:\/\//i.test(value)) return "";
  try {
    const url = new URL(value);
    return url.username || url.password ? "" : url.href;
  } catch {
    return "";
  }
}

function blockAssetId(block: Record<string, unknown>): string {
  const assetId = displayValue(block.asset_id ?? block.assetId ?? extractAssetId(displayValue(block.url)));
  return SAFE_ASSET_ID.test(assetId) ? assetId : "";
}

function imageAssetId(image: Record<string, unknown>): string {
  const assetId = displayValue(image.asset_id ?? image.assetId ?? extractAssetId(displayValue(image.url)));
  return SAFE_ASSET_ID.test(assetId) ? assetId : "";
}

function normalisePosition(value: unknown): string {
  const position = displayValue(value).toLowerCase().replace(/\s+/g, " ");
  const aliases: Record<string, string> = { "center center": "center", "top center": "top", "bottom center": "bottom", "center left": "left", "center right": "right" };
  const normalised = aliases[position] ?? position;
  return ALLOWED_POSITIONS.has(normalised) ? normalised : "center";
}

function hasStyleProperty(style: string, property: string): boolean {
  return new RegExp(`(?:^|;)\\s*${property}\\s*:`, "i").test(style);
}

function cssDimension(value: unknown): string {
  const text = displayValue(value);
  if (!text) return "";
  if (/^\d+(?:\.\d+)?$/.test(text)) return `${text}px`;
  if (/^\d+(?:\.\d+)?(?:px|%|em|rem|vw|vh)$/i.test(text)) return text;
  if (text === "small") return "45%";
  if (text === "medium") return "70%";
  if (text === "large" || text === "full") return "100%";
  return "";
}

function imageAlignment(record: Record<string, unknown>): "left" | "right" | "center" {
  const hints = [
    record["data-align"], record.dataAlign, record["text-align"], record.textAlign, record.align,
    record.class, record.className,
  ].map(displayValue).join(" ").toLowerCase();
  if (/\bleft\b|\balign-left\b|\btext-left\b|\bfloat-left\b/.test(hints)) return "left";
  if (/\bright\b|\balign-right\b|\btext-right\b|\bfloat-right\b/.test(hints)) return "right";
  return "center";
}

function wrapperMargin(alignment: "left" | "right" | "center"): string {
  if (alignment === "left") return "margin:1.25rem auto 1.25rem 0";
  if (alignment === "right") return "margin:1.25rem 0 1.25rem auto";
  return "margin:1.25rem auto";
}

function imageStyle(record: Record<string, unknown>): string {
  const preserved = sanitizeEbookInlineStyle(displayValue(record.style));
  const declarations: string[] = preserved ? [preserved] : [];
  const add = (property: string, value: string): void => {
    if (value && !hasStyleProperty(preserved, property)) declarations.push(`${property}:${value}`);
  };
  const fit = displayValue(record.fit).toLowerCase();
  add("max-width", "100%");
  add("width", cssDimension(record.width ?? record.css_width) || "100%");
  add("height", cssDimension(record.height) || (fit === "cover" ? "260px" : "auto"));
  add("object-fit", fit === "cover" ? "cover" : "contain");
  add("object-position", normalisePosition(record.position ?? record.object_position));
  return declarations.join(";");
}

function figureStyle(record: Record<string, unknown>): string {
  const preserved = sanitizeEbookInlineStyle(displayValue(record.figure_style ?? record.wrapper_style));
  const declarations: string[] = preserved ? [preserved] : [];
  const alignment = imageAlignment(record);
  if (!hasStyleProperty(preserved, "text-align")) declarations.push(`text-align:${alignment}`);
  if (!hasStyleProperty(preserved, "margin")) declarations.push(wrapperMargin(alignment));
  return declarations.join(";");
}

function preservedImageAttributes(record: Record<string, unknown>): string {
  const parts: string[] = [];
  const className = displayValue(record.class ?? record.className);
  if (className) parts.push(`class="${escapeHtml(className)}"`);
  const width = displayValue(record.width ?? record.css_width);
  if (/^\d+(?:\.\d+)?%?$/.test(width)) parts.push(`width="${escapeHtml(width)}"`);
  const height = displayValue(record.height);
  if (/^\d+(?:\.\d+)?%?$/.test(height)) parts.push(`height="${escapeHtml(height)}"`);
  const align = displayValue(record.align ?? record["text-align"] ?? record.textAlign);
  if (align) parts.push(`align="${escapeHtml(align)}"`);
  const excludedDataAttributes = new Set(["data-asset-id", "data-asset-url", "data-local-display-url", "data-uploading", "data-upload-error"]);
  for (const [key, value] of Object.entries(record)) {
    if (!key.startsWith("data-") && key !== "data_align") continue;
    const name = key === "data_align" ? "data-align" : key;
    if (excludedDataAttributes.has(name)) continue;
    const text = displayValue(value);
    if (text) parts.push(`${escapeHtml(name)}="${escapeHtml(text)}"`);
  }
  return parts.length ? ` ${parts.join(" ")}` : "";
}

function renderImage(source: string, altText: string, caption: string, record: Record<string, unknown>): string {
  const safeSource = escapeHtml(source);
  const safeAlt = escapeHtml(altText || "eBook image");
  const safeCaption = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
  const alignment = imageAlignment(record);
  const figureClass = displayValue(record.figure_class ?? record.figureClass) || `ebook-figure ebook-figure-${alignment}`;
  const preservedAttributes = preservedImageAttributes(record);
  return `<figure class="${escapeHtml(figureClass)}" data-align="${alignment}" style="${escapeHtml(figureStyle(record))}"><img src="${safeSource}" alt="${safeAlt}" loading="lazy" style="${escapeHtml(imageStyle(record))}"${preservedAttributes}>${safeCaption}</figure>`;
}

function renderImageRecord(image: Record<string, unknown>, allowProxyRewrite: boolean): string {
  const assetId = imageAssetId(image);
  const source = assetId ? mediaAssetUrl(assetId, allowProxyRewrite) : safeImageSrc(displayValue(image.url), allowProxyRewrite);
  if (!source) return "";
  return renderImage(source, displayValue(image.alt_text ?? image.altText), displayValue(image.caption), image);
}

function renderImageBlock(block: Record<string, unknown>, allowProxyRewrite: boolean): string {
  const assetId = blockAssetId(block);
  const source = assetId ? mediaAssetUrl(assetId, allowProxyRewrite) : safeImageSrc(displayValue(block.url), allowProxyRewrite);
  if (!source) return "";
  return renderImage(source, displayValue(block.alt_text ?? block.altText), displayValue(block.caption), block);
}

function replacePlaceholdersWithMarkers(content: string, imagesById: Map<string, Record<string, unknown>>): string {
  if (typeof DOMParser === "undefined") {
    return content.replace(/<div\b[^>]*\bdata-image-id=["']([^"']+)["'][^>]*>[\s\S]*?<\/div>/gi, (_match, id: string) =>
      imagesById.has(id) && SAFE_ASSET_ID.test(id) ? `[[EBOOK_IMAGE:${id}]]` : "",
    );
  }
  const pageDocument = new DOMParser().parseFromString(content, "text/html");
  pageDocument.querySelectorAll<HTMLElement>("[data-image-id]").forEach((placeholder) => {
    const imageId = placeholder.dataset.imageId ?? "";
    placeholder.textContent = imagesById.has(imageId) && SAFE_ASSET_ID.test(imageId) ? `[[EBOOK_IMAGE:${imageId}]]` : "";
  });
  return pageDocument.body.innerHTML;
}

function routeImagesInHtml(html: string, allowProxyRewrite: boolean): string {
  if (typeof DOMParser === "undefined") return html;
  const pageDocument = new DOMParser().parseFromString(html, "text/html");
  pageDocument.querySelectorAll<HTMLImageElement>("img").forEach((image) => {
    const source = image.getAttribute("src") ?? "";
    const assetId = displayValue(image.dataset.assetId ?? image.getAttribute("data-asset-id") ?? image.getAttribute("asset_id") ?? extractAssetId(source));
    const resolved = SAFE_ASSET_ID.test(assetId)
      ? mediaAssetUrl(assetId, allowProxyRewrite)
      : safeImageSrc(source, allowProxyRewrite);
    if (!resolved) {
      image.remove();
      return;
    }
    image.setAttribute("src", resolved);
    image.setAttribute("loading", "lazy");
    image.removeAttribute("srcset");
    image.removeAttribute("sizes");
    image.removeAttribute("data-asset-id");
    image.removeAttribute("asset_id");
  });
  return pageDocument.body.innerHTML;
}

function renderSanitizedContent(content: string, images: Record<string, unknown>[], allowProxyRewrite: boolean): { html: string; renderedImageIds: Set<string> } {
  const imagesById = new Map(images.flatMap((image) => {
    const id = displayValue(image.id);
    return SAFE_ASSET_ID.test(id) ? [[id, image] as const] : [];
  }));
  const withMarkers = replacePlaceholdersWithMarkers(content, imagesById);
  const clean = sanitizeEbookViewerHtml(withMarkers);
  const routed = routeImagesInHtml(clean, allowProxyRewrite);
  const renderedImageIds = new Set<string>();
  const html = routed.replace(IMAGE_MARKER_PATTERN, (_match, imageId: string) => {
    const image = imagesById.get(imageId);
    if (!image) return "";
    renderedImageIds.add(imageId);
    return renderImageRecord(image, allowProxyRewrite);
  });
  return { html, renderedImageIds };
}

/** Builds sanitized, proxy-safe HTML for one eBook page. */
export function buildEbookPageHtml(page: EbookPageModel, allowProxyRewrite: boolean): string {
  const images = Array.isArray(page.images) ? page.images.map(asRecord) : [];
  const blocks = Array.isArray(page.blocks) ? page.blocks.map(asRecord) : [];
  const imageBlocks = blocks.filter((block) => displayValue(block.type).toLowerCase() === "image");
  const hasOrderedTextBlocks = blocks.some((block) =>
    displayValue(block.type).toLowerCase() !== "image"
    && (typeof block.content_html === "string" || typeof block.content === "string"),
  );
  const renderedImageIds = new Set<string>();
  let html = "";

  if (hasOrderedTextBlocks) {
    html = blocks.map((block) => {
      if (displayValue(block.type).toLowerCase() === "image") return renderImageBlock(block, allowProxyRewrite);
      const raw = typeof block.content_html === "string"
        ? block.content_html
        : typeof block.content === "string" ? `<p>${escapeHtml(block.content)}</p>` : "";
      const rendered = renderSanitizedContent(raw, images, allowProxyRewrite);
      rendered.renderedImageIds.forEach((id) => renderedImageIds.add(id));
      return rendered.html;
    }).join("");
  } else {
    const raw = typeof page.content_html === "string" ? page.content_html : typeof page.content === "string" ? page.content : "";
    const rendered = renderSanitizedContent(raw, images, allowProxyRewrite);
    rendered.renderedImageIds.forEach((id) => renderedImageIds.add(id));
    html = rendered.html;
  }

  const representedAssetIds = new Set(imageBlocks.flatMap((block) => {
    const assetId = blockAssetId(block);
    return assetId ? [assetId] : [];
  }));
  const remainingImages = images.filter((image) => {
    const id = displayValue(image.id);
    const assetId = imageAssetId(image);
    return !renderedImageIds.has(id) && !(assetId && representedAssetIds.has(assetId));
  });
  const trailingHtml = remainingImages.map((image) => renderImageRecord(image, allowProxyRewrite)).join("");
  const detachedBlocks = hasOrderedTextBlocks ? "" : imageBlocks.map((block) => renderImageBlock(block, allowProxyRewrite)).join("");
  return html + detachedBlocks + trailingHtml;
}

/** Returns safe, same-origin or HTTPS links for a page's supplementary media and files. */
export function getEbookPageAttachments(page: EbookPageModel, allowProxyRewrite: boolean): EbookPageAttachment[] {
  if (!Array.isArray(page.blocks)) return [];
  return page.blocks.flatMap((raw, index) => {
    const block = asRecord(raw) as Record<string, unknown> & PageBlock;
    const type = displayValue(block.type).toLowerCase();
    if (!ATTACHMENT_TYPES.has(type)) return [];
    const assetId = blockAssetId(block);
    const href = safeAttachmentHref(assetId ? mediaAssetUrl(assetId, allowProxyRewrite) : displayValue(block.url));
    if (!href) return [];
    const label = displayValue(block.caption) || displayValue(block.title ?? block.name ?? block.file_name) || `${type} attachment`;
    return [{
      id: displayValue(block.id) || `${type}-${index}`,
      label,
      href,
      kind: type === "audio" ? "audio" as const : "link" as const,
    }];
  });
}
