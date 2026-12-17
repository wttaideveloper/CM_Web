"use client";

import type { ActiveEventFormConfiguration } from "@ihp/enterprise-events";

import PublishedEventCustomFields from "./PublishedEventCustomFields";
import PublishedEventMediaPreview from "./PublishedEventMediaPreview";
import PublishedEventSummarySections from "./PublishedEventSummarySections";
import type { PublishedEventDetails } from "./platform-events.service";

type Props = {
  event: PublishedEventDetails;
  configuration?: ActiveEventFormConfiguration | null;
  configurationLoading: boolean;
  configurationError: boolean;
  onRetryConfiguration: () => void;
};

/** Renders the public-safe published Event details in review-style sections. */
export default function PublishedAttendeeEventPreview({
  event,
  configuration,
  configurationLoading,
  configurationError,
  onRetryConfiguration,
}: Props) {
  return (
    <div className="space-y-5">
      <PublishedEventSummarySections event={event} />
      <PublishedEventCustomFields
        event={event}
        configuration={configuration}
        loading={configurationLoading}
        error={configurationError}
        onRetry={onRetryConfiguration}
      />
      <PublishedEventMediaPreview event={event} />
    </div>
  );
}
