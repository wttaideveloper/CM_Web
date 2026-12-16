"use client";

import { useEffect, useState } from "react";

import { BLOG_COVER_IMAGE_MAX_BYTES, resolveBlogCoverImageUrl } from "./blog-authoring-utils";

const ACCEPTED_COVER_TYPES = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);

interface BlogCoverImageFieldProps {
  readonly value: string;
  /** Local Data URL of an in-progress upload; preferred over the stored asset URL. */
  readonly previewUrl?: string | null;
  readonly isUploading: boolean;
  readonly onUpload: (file: File) => Promise<void>;
  readonly onRemove: () => void;
}

/** Renders the Blog cover picker with an immediate thumbnail preview and a remove action. */
export function BlogCoverImageField({ value, previewUrl, isUploading, onUpload, onRemove }: BlogCoverImageFieldProps) {
  const [error, setError] = useState("");
  const [hasPreviewError, setHasPreviewError] = useState(false);
  const renderedUrl = previewUrl || resolveBlogCoverImageUrl(value);

  useEffect(() => {
    setHasPreviewError(false);
  }, [value, previewUrl]);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_COVER_TYPES.has(file.type)) {
      setError("Choose a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > BLOG_COVER_IMAGE_MAX_BYTES) {
      setError("Cover images must be 5MB or smaller.");
      return;
    }
    setError("");
    void onUpload(file);
  };

  return (
    <div>
      <p className="text-sm font-medium text-[#06201c]">Cover image*</p>
      {renderedUrl ? (
        <div className="relative mt-2 overflow-hidden rounded-xl border border-[#b6dfce] bg-[#f8fafc]">
          <div className="relative h-44 w-full">
            {hasPreviewError ? (
              <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-[#f4f7f6] px-6 text-center">
                <span className="text-xs font-semibold text-[#52736a]">Cover preview unavailable</span>
                <span className="text-[11px] text-[#7f9d94]">This image link cannot be opened here. Remove it and upload the image again.</span>
              </div>
            ) : null}
            {/* Cover assets are backend-hosted or local data URLs, so next/image host allowlists do not apply. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={renderedUrl}
              alt="Cover preview"
              className={`h-full w-full object-cover transition-opacity ${hasPreviewError ? "opacity-0" : "opacity-100"}`}
              onError={() => {
                setHasPreviewError(true);
              }}
            />
            <button
              type="button"
              onClick={onRemove}
              disabled={isUploading}
              aria-label="Remove cover image"
              title="Remove image"
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#b42318] shadow-sm transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              ✕
            </button>
            {isUploading ? (
              <span role="status" className="absolute bottom-3 left-3 z-10 rounded-full bg-[#06201c]/80 px-3 py-1 text-xs font-semibold text-white">
                Uploading…
              </span>
            ) : null}
          </div>
        </div>
      ) : (
        <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#b6dfce] bg-[#f8fafc] p-6 text-center text-xs text-[#52736a] transition-colors hover:bg-[#edf7f2] focus-within:ring-2 focus-within:ring-[#1f6a58] focus-within:ring-offset-2">
          <svg aria-hidden="true" className="mb-2 h-8 w-8 text-[#1f6a58]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <span className="font-semibold text-[#1f6a58]">{isUploading ? "Uploading cover image…" : "Click to upload cover image"}</span>
          <span className="mt-1 text-[11px] text-[#7f9d94]">PNG, JPG, or WebP up to 5MB</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/jpg"
            className="sr-only"
            disabled={isUploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              handleFile(file);
            }}
          />
        </label>
      )}
      {error ? <p role="alert" className="mt-2 text-xs font-semibold text-[#b42318]">{error}</p> : null}
    </div>
  );
}
