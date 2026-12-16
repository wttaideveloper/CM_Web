"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import { getDynamicAttributes, type DynamicAttributeDto } from "@ihp/attributes";
import { getEnterprises, getLocationById, type EnterpriseDto, type EnterpriseLocationDto } from "@ihp/enterprises";
import { MoneyCell } from "@ihp/ui";

import { activateService, deactivateService, getServiceById } from "../services/service.service";
import { getServiceBookingSettings, type ServiceBookingSettings } from "../service-booking-operations.service";
import { getServiceMeetingSettings } from "../service-meeting.service";
import type { ServiceMeetingSettings } from "../service-meeting.models";
import { formatCancellationRulesSummary } from "../service-validation";
import type { ServiceDto } from "../types/service.types";
import type { ServiceDetailsScreenProps } from "../types/service-screen-config.types";
import { ServiceAvailabilitySchedule } from "./ServiceAvailabilitySchedule";
import { ServiceBannerImage } from "./ServiceBannerImage";
import { ServiceReviewsSummary } from "./ServiceReviewsSummary";
import { formatServiceApprovalState } from "../service-approval";
import { serviceMediaCopy } from "../service-media-copy.en";

function resolveEnterpriseName(enterprise: EnterpriseDto) {
  return (
    enterprise.business_legal_name ||
    enterprise.business_short_name ||
    enterprise.name ||
    "Unnamed Enterprise"
  );
}

function resolveLocationSummary(location: EnterpriseLocationDto) {
  const locationName = location.location_name?.trim();
  const cityState = [location.city, location.state].filter(Boolean).join(", ");

  if (locationName && cityState) {
    return `${locationName} · ${cityState}`;
  }

  return locationName || cityState || "Not provided";
}

function formatMaybeNumber(value: number | undefined, suffix = "") {
  if (value === undefined || value === null || Number.isNaN(value)) {
    return "N/A";
  }

  return `${value}${suffix}`;
}

function formatBookingLimit(value: number | null | undefined, unit: string, defaultValue: number) {
  return value === null || value === undefined
    ? `${defaultValue} ${unit} (platform default)`
    : `${value} ${unit} (configured)`;
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{label}</p>
      <p className="mt-2 text-sm font-semibold text-[#06201c]">{value}</p>
    </div>
  );
}

function isVirtualCapable(deliveryModes: string[] | undefined, deliveryFormat?: string | null) {
  return deliveryModes?.includes("virtual") === true ||
    deliveryModes?.includes("hybrid") === true ||
    deliveryFormat === "virtual" ||
    deliveryFormat === "hybrid";
}

export default function ServiceDetailsScreen({
  enterpriseFilterId,
  listHref = "/services",
  editHrefBase = "/services",
  enterprisesLoader = getEnterprises,
  enterpriseLocationLoader = getLocationById,
  serviceApiBase,
  readOnly = false,
  blogsTab,
}: ServiceDetailsScreenProps = {}) {
  const params = useParams<{ id: string }>();
  const showLegacyBookingApprovalSetting = serviceApiBase?.startsWith("/api/platform-super-admin") === true;
  const canOpenEnterpriseMeetingSettings = !readOnly && !showLegacyBookingApprovalSetting;
  const [service, setService] = useState<ServiceDto | null>(null);
  const [bookingSettings, setBookingSettings] = useState<ServiceBookingSettings | null>(null);
  const [bookingSettingsError, setBookingSettingsError] = useState<string | null>(null);
  const [meetingSettings, setMeetingSettings] = useState<ServiceMeetingSettings | null>(null);
  const [meetingSettingsError, setMeetingSettingsError] = useState<string | null>(null);
  const [isLoadingMeetingSettings, setIsLoadingMeetingSettings] = useState(false);
  const [enterpriseMap, setEnterpriseMap] = useState<Record<string, EnterpriseDto>>({});
  const [locationSummary, setLocationSummary] = useState("Not provided");
  const [dynamicAttributes, setDynamicAttributes] = useState<DynamicAttributeDto[]>([]);
  const [attributesError, setAttributesError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  async function fetchService() {
    if (!params.id) {
      setError("Missing service id.");
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      setAccessDenied(null);

      const [serviceData, enterpriseData] = await Promise.all([
        getServiceById(params.id, serviceApiBase),
        enterprisesLoader(),
      ]);

      if (enterpriseFilterId && serviceData.enterprise_id !== enterpriseFilterId) {
        setService(null);
        setEnterpriseMap({});
        setLocationSummary("Not provided");
        setLocationError(null);
        setIsLoadingLocation(false);
        setDynamicAttributes([]);
        setAttributesError(null);
        setAccessDenied("This service belongs to another enterprise.");
        return;
      }

      const nextEnterpriseMap = enterpriseData.reduce<Record<string, EnterpriseDto>>((acc, enterprise) => {
        acc[enterprise.id] = enterprise;
        return acc;
      }, {});

      setService(serviceData);
      setBookingSettings(null);
      setBookingSettingsError(null);
      setMeetingSettings(null);
      setMeetingSettingsError(null);
      setIsLoadingMeetingSettings(false);
      setEnterpriseMap(nextEnterpriseMap);
      setDynamicAttributes([]);
      setAttributesError(null);
      setLocationSummary("Not provided");
      setLocationError(null);
      const serviceLocationId = serviceData.location_id?.trim();
      setIsLoadingLocation(Boolean(serviceLocationId));

      try {
        const nextBookingSettings = await getServiceBookingSettings(
          serviceData.id,
          undefined,
          serviceApiBase?.replace(/\/services\/?$/, ""),
        );
        setBookingSettings(nextBookingSettings);

        if (isVirtualCapable(nextBookingSettings.delivery_modes, serviceData.delivery_format || null)) {
          setIsLoadingMeetingSettings(true);
          try {
            setMeetingSettings(await getServiceMeetingSettings(serviceData.id));
          } catch (meetingError) {
            setMeetingSettingsError(
              meetingError instanceof Error
                ? meetingError.message
                : "Meeting settings are not available for this authorized view.",
            );
          } finally {
            setIsLoadingMeetingSettings(false);
          }
        }
      } catch (settingsError) {
        setBookingSettingsError(
          settingsError instanceof Error
            ? settingsError.message
            : "Booking settings are not available for this Service.",
        );
        if (isVirtualCapable(serviceData.delivery_modes, serviceData.delivery_format || null)) {
          setIsLoadingMeetingSettings(true);
          try {
            setMeetingSettings(await getServiceMeetingSettings(serviceData.id));
          } catch (meetingError) {
            setMeetingSettingsError(
              meetingError instanceof Error
                ? meetingError.message
                : "Meeting settings are not available for this authorized view.",
            );
          } finally {
            setIsLoadingMeetingSettings(false);
          }
        }
      }

      if (serviceLocationId) {
        void (async () => {
          try {
            const locationData = await enterpriseLocationLoader(serviceLocationId);
            setLocationSummary(resolveLocationSummary(locationData));
          } catch {
            setLocationError("Unable to load location");
            setLocationSummary("Unable to load location");
          } finally {
            setIsLoadingLocation(false);
          }
        })();
      }

      void (async () => {
        try {
          const attributesData = await getDynamicAttributes("service", serviceData.id);
          setDynamicAttributes(attributesData);
        } catch {
          setDynamicAttributes([]);
          setAttributesError("Unable to load additional attributes.");
        }
      })();
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Unable to load service.");
      setService(null);
      setBookingSettings(null);
      setBookingSettingsError(null);
      setMeetingSettings(null);
      setMeetingSettingsError(null);
      setIsLoadingMeetingSettings(false);
      setEnterpriseMap({});
      setLocationSummary("Not provided");
      setLocationError(null);
      setIsLoadingLocation(false);
      setDynamicAttributes([]);
      setAttributesError(null);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void fetchService();
  }, [params.id]);

  useEffect(() => {
    if (!service || window.location.hash !== "#service-reviews") return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("service-reviews")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [service]);


  async function handleDeactivate() {
    if (!service || isTogglingStatus) {
      return;
    }

    const confirmed = window.confirm("Are you sure you want to deactivate this service?");
    if (!confirmed) {
      return;
    }

    try {
      setIsTogglingStatus(true);
      const updatedService = await deactivateService(service.id, serviceApiBase);
      setService(updatedService);
    } catch {
      window.alert("Unable to deactivate service.");
    } finally {
      setIsTogglingStatus(false);
    }
  }
  async function handleActivate() {
    if (!service || isTogglingStatus) {
      return;
    }

    const confirmed = window.confirm("Are you sure you want to activate this service?");
    if (!confirmed) {
      return;
    }

    try {
      setIsTogglingStatus(true);
      const updatedService = await activateService(service.id, serviceApiBase);
      setService(updatedService);
    } catch {
      window.alert("Unable to activate service.");
    } finally {
      setIsTogglingStatus(false);
    }
  }

  if (isLoading) {
    return (
      <>
        <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
          <p className="text-base font-bold text-[#06201c]">Loading service...</p>
          <p className="mt-2 text-sm text-[#52736a]">Please wait while we fetch the latest data.</p>
        </section>
      </>
    );
  }

  if (error) {
    return (
      <>
        <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
          <p className="text-base font-bold text-[#06201c]">Unable to load service.</p>
          <p className="mt-2 text-sm text-[#52736a]">Please try again.</p>
          <button
            type="button"
            onClick={() => void fetchService()}
            className="mt-5 h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm"
          >
            Retry
          </button>
        </section>
      </>
    );
  }

  if (accessDenied) {
    return (
      <>
        <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
          <p className="text-base font-bold text-[#06201c]">Access denied.</p>
          <p className="mt-2 text-sm text-[#52736a]">{accessDenied}</p>
          <Link
            href={listHref}
            className="mt-5 inline-flex h-11 items-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm"
          >
            Back to Services
          </Link>
        </section>
      </>
    );
  }

  if (!service) {
    return (
      <>
        <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
          <p className="text-base font-bold text-[#06201c]">Unable to load service.</p>
        </section>
      </>
    );
  }

  const enterpriseName =
    enterpriseMap[service.enterprise_id]
      ? resolveEnterpriseName(enterpriseMap[service.enterprise_id])
      : "Unknown Enterprise";
  const locationValue = locationError
    ? locationError
    : isLoadingLocation
      ? "Loading location..."
      : locationSummary;
  const serviceStatus = service.service_status === false ? "Inactive" : "Active";
  const availabilityStatus = service.availability_status === false ? "Unavailable" : "Available";
  const deliveryModes = bookingSettings?.delivery_modes.length
    ? bookingSettings.delivery_modes
    : service.delivery_modes ?? [];
  const deliveryModeLabel = deliveryModes.length > 0
    ? deliveryModes.map((mode) => mode.replace("_", " ")).join(", ")
    : service.delivery_format || "N/A";
  const cancellationSummary = bookingSettings?.cancellation_policy_summary ||
    (bookingSettings ? formatCancellationRulesSummary(bookingSettings.cancellation_rules) : null) ||
    service.cancellation_policy_summary ||
    service.cancellation_policy ||
    "N/A";
  const needsMeetingLink = isVirtualCapable(deliveryModes, service.delivery_format);
  const blockedPeriods = Array.isArray(service.blocked_periods) ? service.blocked_periods : [];

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#06201c]">
            {service.service_name || "Unnamed Service"}
          </h2>
          <p className="mt-1 text-sm text-[#52736a]">Service details</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {!readOnly ? <Link
            href={`${editHrefBase}/${service.id}/edit`}
            className="inline-flex h-12 items-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-bold text-[#1f6a58] shadow-sm"
          >
            Edit Service
          </Link> : null}
          {!readOnly && serviceStatus !== "Active" ? (
            <button
              type="button"
              onClick={() => void handleActivate()}
              disabled={isTogglingStatus}
              className="inline-flex h-12 items-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-bold text-[#16825b] shadow-sm disabled:opacity-60"
            >
              Activate
            </button>
          ) : !readOnly ? (
            <button
              type="button"
              onClick={() => void handleDeactivate()}
              disabled={isTogglingStatus}
              className="inline-flex h-12 items-center rounded-full border border-[#efd4d1] bg-white px-5 text-sm font-bold text-[#b42318] shadow-sm disabled:opacity-60"
            >
              Deactivate
            </button>
          ) : null}
          <Link
            href={listHref}
            className="inline-flex h-12 items-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-bold text-[#1f6a58] shadow-sm"
          >
            Back to Services
          </Link>
        </div>
      </div>

      <section className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              serviceStatus === "Active"
                ? "bg-[#e8f6ee] text-[#16825b]"
                : "bg-[#fff1f0] text-[#b42318]"
            }`}
          >
            {serviceStatus}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              availabilityStatus === "Available"
                ? "bg-[#e8f6ee] text-[#16825b]"
                : "bg-[#fff7e5] text-[#b7791f]"
            }`}
          >
            {availabilityStatus}
          </span>
          <span className="rounded-full bg-[#f1f4f3] px-3 py-1 text-xs font-bold text-[#6b7f79]">
            {service.service_category || "N/A"}
          </span>
        </div>

        <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="w-full max-w-[420px] shrink-0 overflow-hidden rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] lg:w-[420px] lg:max-w-[42%]">
            <ServiceBannerImage
              url={service.banner_image}
              alt={`${service.service_name || "Service"} banner`}
              fallback={
                <div className="flex aspect-[7/4] max-h-[240px] items-center justify-center px-4 text-center text-sm text-[#52736a]">
                  {serviceMediaCopy.noImageAvailable}
                </div>
              }
              className="block aspect-[7/4] max-h-[240px] w-full object-cover"
            />
          </div>

          <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
            <DetailRow label="Service Name" value={service.service_name || "N/A"} />
            <DetailRow label="Category" value={service.service_category || "N/A"} />
            <DetailRow label="Price" value={<MoneyCell value={service.service_price} currency={service.currency} />} />
            <DetailRow label="Duration" value={`${service.duration || 0} min`} />
            <DetailRow label="Enterprise" value={enterpriseName} />
            <DetailRow label="Location" value={locationValue} />
            <DetailRow label="Status" value={serviceStatus} />
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <DetailRow
            label="Max Participants"
            value={formatMaybeNumber(service.max_participants)}
          />
          <DetailRow label="Provider / Instructor" value={service.provider_name || "N/A"} />
          <DetailRow label="Delivery Mode" value={deliveryModeLabel} />
          <DetailRow
            label="Package Price"
            value={
              service.package_price !== undefined
                ? <MoneyCell value={service.package_price} currency={service.currency} />
                : "N/A"
            }
          />
          <DetailRow label="Currency" value={service.currency || "N/A"} />
          <DetailRow label="Tax Class" value={service.tax_class || "N/A"} />
          <DetailRow label="Minimum booking notice" value={formatBookingLimit(service.min_notice_minutes, "minutes", 60)} />
          <DetailRow label="Maximum advance booking" value={formatBookingLimit(service.max_advance_days, "days", 60)} />
          {service.venue_instructions ? <DetailRow label="Venue Instructions" value={service.venue_instructions} /> : null}
          <DetailRow label="Cancellation Policy" value={cancellationSummary || service.cancellation_policy || "N/A"} />
          {showLegacyBookingApprovalSetting ? <DetailRow
            label="Booking Approval"
            value={formatServiceApprovalState(bookingSettings?.requires_approval ?? null)}
          /> : null}
        </div>

        <div className="mt-4 rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Blocked Periods</p>
          {blockedPeriods.length === 0 ? (
            <p className="mt-2 text-sm text-[#52736a]">No blocked periods</p>
          ) : (
            <div className="mt-3 space-y-2">
              {blockedPeriods.map((period, index) => (
                <div key={`${period.start_date}-${period.start_time}-${index}`} className="rounded-xl border border-[#edf3f0] bg-white p-3 text-sm">
                  <p className="font-semibold text-[#06201c]">{period.start_date} to {period.end_date} · {period.start_time}–{period.end_time}</p>
                  {typeof period.reason === "string" && period.reason.length > 0 ? <p className="mt-1 whitespace-pre-wrap text-[#52736a]">{period.reason}</p> : null}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Meeting configuration</p>
          {bookingSettingsError && !needsMeetingLink ? (
            <p className="mt-2 text-sm text-[#52736a]">Meeting configuration could not be loaded for this authorized view.</p>
          ) : !needsMeetingLink ? (
            <p className="mt-2 text-sm text-[#52736a]">No virtual meeting configuration required.</p>
          ) : isLoadingMeetingSettings ? (
            <p className="mt-2 text-sm text-[#52736a]">Loading Service meeting settings...</p>
          ) : meetingSettingsError ? (
            <p className="mt-2 text-sm text-[#b42318]">Meeting configuration could not be loaded for this authorized view.</p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <DetailRow label="Provider" value={meetingSettings?.provider_label || meetingSettings?.provider || "Not configured"} />
              <DetailRow label="Connection status" value={meetingSettings?.connection_status || "Unavailable"} />
              <DetailRow label="Automatic generation" value={meetingSettings?.auto_generate ? "Enabled" : "Disabled"} />
              <DetailRow label="Shared per slot" value={meetingSettings?.shared_per_slot ? "Yes" : "No"} />
              <DetailRow label="Manual link" value={meetingSettings?.manual_link || "Not configured"} />
              <DetailRow label="Manual passcode" value={meetingSettings?.manual_passcode || "Not configured"} />
              <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 sm:col-span-2">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Manual instructions</p>
                <p className="mt-2 whitespace-pre-wrap text-sm font-semibold text-[#06201c]">{meetingSettings?.manual_instructions || "Not configured"}</p>
              </div>
              <DetailRow label="Failed upcoming meetings" value={String(meetingSettings?.failed_upcoming ?? 0)} />
              {meetingSettings?.connection_status !== "connected" && canOpenEnterpriseMeetingSettings ? (
                <Link href="/admin/settings" className="rounded-2xl border border-[#cfe1d9] bg-white p-4 text-sm font-semibold text-[#1f6a58] hover:bg-[#f3faf6]">
                  Provider connection required? Open Meeting Integrations settings.
                </Link>
              ) : null}
            </div>
          )}
        </div>

        <div className="mt-4 rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
            Description
          </p>
          <p className="mt-2 text-sm leading-6 text-[#52736a]">
            {service.service_description || "N/A"}
          </p>
        </div>
        <ServiceReviewsSummary service={service} />
      </section>

      <ServiceAvailabilitySchedule
        configuredSchedule={service.availability_schedule}
        generatedAvailability={service.availability}
      />

      <section className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <div>
          <h3 className="text-lg font-bold text-[#06201c]">Additional Attributes</h3>
          <p className="mt-1 text-sm text-[#52736a]">
            Extra service details supplied through dynamic attributes.
          </p>
        </div>

        {attributesError ? (
          <p className="mt-4 text-sm text-[#b42318]">{attributesError}</p>
        ) : dynamicAttributes.length === 0 ? (
          <p className="mt-4 text-sm text-[#52736a]">No additional attributes added yet.</p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {dynamicAttributes.map((attribute) => (
              <div
                key={attribute.id}
                className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#06201c]">
                      {attribute.attribute_name || "Unnamed attribute"}
                    </p>
                    <p className="mt-1 text-sm text-[#52736a]">
                      {attribute.attribute_value || "N/A"}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#e8f6ee] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#16825b]">
                    {attribute.attribute_type || "unknown"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      {blogsTab ? <div className="mt-5">{blogsTab(service)}</div> : null}
    </>
  );
}
