"use client";

import { useState } from "react";
import Image from "next/image";
import { protectedMediaPreviewUrl } from "@ihp/shared";
import { useTranslation } from "react-i18next";

import type { EventDocument, PublishedEventDetails } from "./platform-events.service";

function mediaUrl(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return protectedMediaPreviewUrl(trimmed, "/api/event-media");
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return protectedMediaPreviewUrl(url.toString(), "/api/event-media");
  } catch {
    return null;
  }
}

function mediaName(value: EventDocument, fallback: string): string {
  if (typeof value !== "string" && value.name?.trim()) return value.name.trim();
  const rawUrl = typeof value === "string" ? value : value.url;
  try {
    return decodeURIComponent(new URL(rawUrl).pathname.split("/").filter(Boolean).pop() ?? fallback);
  } catch {
    return fallback;
  }
}

function ImagePreview({ value, alt }: { value: string; alt: string }) {
  const { t } = useTranslation("platformConfiguration");
  const [failed, setFailed] = useState(false);
  const url = mediaUrl(value);
  if (!url || failed) {
    return (
      <p className="rounded-xl border border-dashed border-[#d7e5df] p-3 text-sm text-[#52736a]">
        {failed
          ? t("eventDetails.fieldDisplay.imagePreviewFailed")
          : t("eventDetails.fieldDisplay.mediaPreviewUnavailable")}
      </p>
    );
  }
  return (
    <Image
      src={url}
      alt={alt}
      width={1200}
      height={800}
      unoptimized
      onError={() => setFailed(true)}
      className="max-h-72 w-full rounded-xl border border-[#d7e5df] object-contain"
    />
  );
}

/** Renders published Event images, videos, and documents as previews and links. */
export default function PublishedEventMediaPreview({ event }: { event: PublishedEventDetails }) {
  const { t } = useTranslation("platformConfiguration");
  const images = [event.primary_image, ...(event.gallery_images ?? [])].filter(
    (value): value is string => Boolean(value?.trim()),
  );
  const videos = (event.videos ?? []).filter(
    (value): value is string => Boolean(value?.trim() && mediaUrl(value)),
  );
  const documents = (event.documents ?? []).filter((value) =>
    Boolean(mediaUrl(typeof value === "string" ? value : value.url)),
  );
  if (!images.length && !videos.length && !documents.length) return null;

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-[#06201c]">
        {t("eventDetails.fieldDisplay.sections.media")}
      </h2>
      <div className="mt-4 space-y-5">
        {images.length ? (
          <div>
            <h3 className="text-sm font-semibold text-[#31594d]">
              {t("eventDetails.fieldDisplay.fields.images")}
            </h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {images.map((image, index) => (
                <ImagePreview
                  key={`${image}-${index}`}
                  value={image}
                  alt={t("eventDetails.fieldDisplay.fields.eventImage", {
                    title: event.title,
                    number: index + 1,
                  })}
                />
              ))}
            </div>
          </div>
        ) : null}
        {videos.length ? (
          <div>
            <h3 className="text-sm font-semibold text-[#31594d]">
              {t("eventDetails.fieldDisplay.fields.videos")}
            </h3>
            <div className="mt-2 space-y-3">
              {videos.map((video, index) => (
                <video
                  key={`${video}-${index}`}
                  controls
                  preload="metadata"
                  src={mediaUrl(video) ?? undefined}
                  aria-label={t("eventDetails.fieldDisplay.fields.eventVideo", {
                    title: event.title,
                    number: index + 1,
                  })}
                  className="max-h-64 w-full rounded-xl border border-[#d7e5df] bg-black"
                />
              ))}
            </div>
          </div>
        ) : null}
        {documents.length ? (
          <div>
            <h3 className="text-sm font-semibold text-[#31594d]">
              {t("eventDetails.fieldDisplay.fields.documents")}
            </h3>
            <ul className="mt-2 space-y-2">
              {documents.map((document, index) => {
                const rawUrl = typeof document === "string" ? document : document.url;
                const url = mediaUrl(rawUrl);
                return url ? (
                  <li key={`${rawUrl}-${index}`}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all font-semibold text-[#1f6a58] underline"
                    >
                      {mediaName(document, t("eventDetails.fieldDisplay.fields.openDocument"))}
                    </a>
                  </li>
                ) : null;
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
