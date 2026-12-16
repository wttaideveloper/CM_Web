"use client";

/* eslint-disable @next/next/no-img-element -- The preview also supports local blob URLs before upload completes. */

import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { uploadServiceBannerImage } from "../services/service.service";
import {
  resolveServiceBannerImageUrl,
  validateServiceBannerFile,
} from "../service-media";
import { serviceMediaCopy } from "../service-media-copy.en";

export interface ServiceBannerImageFieldProps {
  /** Persisted or successfully uploaded Service banner URL. */
  value: string | null | undefined;
  /** Receives the uploaded URL, or null when the banner is removed. */
  onChange: (value: string | null) => void;
  /** Receives the upload lifecycle so the parent can guard Service submission. */
  onUploadingChange?: (isUploading: boolean) => void;
  /** Optional upload path used by an application-specific BFF. */
  uploadApiPath?: string;
  label?: string;
}

function fallbackPreview() {
  return (
    <div className="flex h-[110px] w-[160px] max-w-full items-center justify-center rounded-xl border border-dashed border-[#d7e5df] bg-[#f9fcfa] px-3 text-center text-xs text-[#52736a]">
      {serviceMediaCopy.noImageSelected}
    </div>
  );
}

/** Provides accessible selection, preview, replacement, retry, and removal for one Service banner. */
export function ServiceBannerImageField({
  value,
  onChange,
  onUploadingChange,
  uploadApiPath,
  label = serviceMediaCopy.bannerLabel,
}: ServiceBannerImageFieldProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);
  const uploadMutation = useMutation({ mutationFn: (file: File) => uploadServiceBannerImage(file, uploadApiPath) });
  const persistedUrl = useMemo(() => resolveServiceBannerImageUrl(value), [value]);
  const displayedUrl = previewUrl ?? persistedUrl;

  useEffect(() => {
    onUploadingChange?.(uploadMutation.isPending);
  }, [onUploadingChange, uploadMutation.isPending]);

  useEffect(() => {
    return () => {
      if (previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  async function upload(file: File) {
    const validation = validateServiceBannerFile(file);
    if (!validation.isValid) {
      setLocalError(validation.error);
      return;
    }

    setLocalError(null);
    setLastFile(file);
    setFailedPreviewUrl(null);
    setPreviewUrl(URL.createObjectURL(file));

    try {
      const uploaded = await uploadMutation.mutateAsync(file);
      onChange(uploaded.url);
      setPreviewUrl(null);
    } catch (uploadError) {
      setLocalError(uploadError instanceof Error ? uploadError.message : serviceMediaCopy.uploadFallback);
    }
  }

  function remove() {
    if (uploadMutation.isPending) return;
    setLocalError(null);
    setLastFile(null);
    setPreviewUrl(null);
    setFailedPreviewUrl(null);
    onChange(null);
  }

  return (
    <div className="md:col-span-2 rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h4 className="text-sm font-bold text-[#06201c]">{label}</h4>
          <p className="mt-1 text-xs leading-5 text-[#52736a]">
            {serviceMediaCopy.helper}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center rounded-full border border-[#d7e5df] bg-white px-4 text-xs font-bold text-[#1f6a58] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
            {uploadMutation.isPending ? serviceMediaCopy.uploading : displayedUrl ? serviceMediaCopy.replaceImage : serviceMediaCopy.chooseImage}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploadMutation.isPending}
              aria-label={displayedUrl ? serviceMediaCopy.replaceImage : serviceMediaCopy.chooseImage}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                event.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
          {displayedUrl ? (
            <button
              type="button"
              onClick={remove}
              disabled={uploadMutation.isPending}
              className="h-10 rounded-full border border-[#f3d0cb] bg-white px-4 text-xs font-bold text-[#b42318] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Remove image
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 w-[160px] max-w-full overflow-hidden rounded-xl">
        {displayedUrl && failedPreviewUrl !== displayedUrl ? (
          <img
            src={displayedUrl}
            alt={serviceMediaCopy.bannerLabel}
            className="h-[110px] w-[160px] max-w-full object-cover"
            onError={() => setFailedPreviewUrl(displayedUrl)}
          />
        ) : (
          fallbackPreview()
        )}
      </div>

      {uploadMutation.isPending ? (
        <p className="mt-3 text-xs font-semibold text-[#52736a]" role="status">
          {serviceMediaCopy.uploadingStatus}
        </p>
      ) : null}
      {localError ? (
        <div className="mt-3 flex flex-col gap-2 rounded-xl border border-[#f3d0cb] bg-[#fff6f5] p-3 text-xs text-[#b42318] sm:flex-row sm:items-center sm:justify-between">
          <p role="alert">{localError}</p>
          {lastFile ? (
            <button type="button" onClick={() => void upload(lastFile)} className="shrink-0 font-bold underline">
              {serviceMediaCopy.retryUpload}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
