"use client";

import { useEffect, useState } from "react";
import { extractBlogFileId } from "@ihp/shared";

import { resolveBlogCoverImageUrl } from "./blog-authoring-utils";
import { useBlogSignedUrlQuery } from "./useBlogQueries";

export type BlogCoverStatus =
  | "draft"
  | "pending_review"
  | "changes_requested"
  | "rejected"
  | "published"
  | "unpublished";

interface BlogCoverImageProps {
  readonly imageUrl: string | null | undefined;
  readonly title: string;
  readonly type?: "blog" | "news" | "both";
  readonly status?: BlogCoverStatus | string | null;
  /** Local Data URL from an in-progress upload; takes priority over the stored asset. */
  readonly previewUrl?: string | null;
  readonly label?: string;
  readonly imageClassName?: string;
  readonly containerClassName?: string;
}

interface BlogImageSource {
  readonly resolvedUrl: string;
  readonly isLoading: boolean;
}

/** Resolves one image URL through the same local-preview, public, and protected-asset rules. */
function useBlogImageSource(
  imageUrl: string | null | undefined,
  status?: BlogCoverStatus | string | null,
  previewUrl?: string | null,
): BlogImageSource {
  const fileId = extractBlogFileId(imageUrl);
  const isPublished = status === "published";
  const signedUrlQuery = useBlogSignedUrlQuery(fileId, Boolean(fileId && !previewUrl && !isPublished));
  // Blog file assets on non-public posts need a signed URL; other URLs (data, blob, external)
  // are safe to render directly because they are not served by the protected file endpoint.
  const directUrl = isPublished || !fileId ? resolveBlogCoverImageUrl(imageUrl) : "";
  return {
    resolvedUrl: previewUrl || signedUrlQuery.data?.url || directUrl || "",
    isLoading: Boolean(!previewUrl && !isPublished && fileId && signedUrlQuery.isPending),
  };
}

/** Renders a Blog cover with the right access strategy: local preview, public asset, or signed URL. */
export function BlogCoverImage({
  imageUrl,
  title,
  type = "blog",
  status,
  previewUrl,
  label,
  imageClassName = "h-full w-full object-cover",
  containerClassName = "h-full w-full",
}: BlogCoverImageProps) {
  const { resolvedUrl, isLoading } = useBlogImageSource(imageUrl, status, previewUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedUrl]);

  if (isLoading) {
    return <div role="status" aria-label="Loading cover image" className={`${containerClassName} animate-pulse bg-gradient-to-r from-[#e8f6ee] via-[#f4faf7] to-[#e8f6ee]`} />;
  }

  const placeholderLabel = label ?? (type === "news" ? "News Bulletin" : type === "both" ? "Blog & News" : "Blog Article");
  if (!resolvedUrl || failed) {
    return (
      <div className={`${containerClassName} flex flex-col items-center justify-center bg-gradient-to-br from-[#f4faf7] via-[#e8f6ee] to-[#d8ede3] text-[#1f6a58]/60`}>
        <svg aria-hidden="true" className="h-8 w-8 text-[#1f6a58]/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
        <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[#1f6a58]/70">{placeholderLabel}</span>
      </div>
    );
  }

  return (
    /* Cover assets are backend-hosted or local data URLs, so next/image host allowlists do not apply. */
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={resolvedUrl}
      alt={title || "Cover image"}
      className={imageClassName}
      onError={() => setFailed(true)}
    />
  );
}

/** Props for a reusable Blog media thumbnail with optional removal control. */
export interface BlogMediaThumbnailProps {
  readonly url: string;
  readonly alt?: string;
  readonly className?: string;
  readonly status?: BlogCoverStatus | string | null;
  readonly onRemove?: () => void;
}

/** Renders one Blog media URL as a thumbnail, using a signed URL for protected draft assets. */
export function BlogMediaThumbnail({
  url,
  alt = "Media thumbnail",
  className = "h-20 w-20 rounded-xl border border-[#d7e5df] object-cover",
  status,
  onRemove,
}: BlogMediaThumbnailProps) {
  const { resolvedUrl, isLoading } = useBlogImageSource(url, status);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedUrl]);

  return (
    <div className="relative inline-block group">
      {isLoading ? (
        <div role="status" aria-label="Loading media thumbnail" className={`${className} animate-pulse bg-gradient-to-r from-[#e8f6ee] via-[#f4faf7] to-[#e8f6ee]`} />
      ) : !resolvedUrl || failed ? (
        <div className={`${className} flex items-center justify-center bg-gradient-to-br from-[#f4faf7] to-[#d8ede3] text-[10px] font-semibold uppercase tracking-wider text-[#52736a]`}>
          Image
        </div>
      ) : (
        /* Media assets are backend-hosted or local data URLs, so next/image host allowlists do not apply. */
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={resolvedUrl}
          alt={alt}
          className={className}
          onError={() => setFailed(true)}
        />
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${alt}`}
          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[11px] font-bold text-white shadow-md hover:bg-red-700"
        >
          ×
        </button>
      )}
    </div>
  );
}
