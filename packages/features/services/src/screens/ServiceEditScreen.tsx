"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

import {
  createDynamicAttribute,
  deleteDynamicAttribute,
  getDynamicAttributes,
  updateDynamicAttribute,
  type DynamicAttributeDto,
} from "@ihp/attributes";
import { getEnterpriseLocations, type EnterpriseLocationDto } from "@ihp/enterprises";
import { getTaxClassCatalog, listCurrencies } from "@ihp/commerce";

import { getServiceById, updateService } from "../services/service.service";
import { getServiceBookingSettings, type ServiceBookingSettings } from "../service-booking-operations.service";
import { getServiceMeetingSettings, updateServiceMeetingSettings } from "../service-meeting.service";
import { isServiceMeetingProvider, type ServiceMeetingSettings, type ServiceMeetingSettingsUpdate } from "../service-meeting.models";
import {
  buildServiceAvailabilityImpactChange,
  getServiceAvailabilityImpact,
  serviceAvailabilityImpactChangeKey,
  serviceAvailabilityImpactErrorMessage,
  type ServiceAvailabilityImpactResponse,
} from "../service-availability-impact.service";
import { SERVICE_CATEGORY_OPTIONS } from "../constants/service-category-options";
import {
  buildServiceAvailabilitySchedule,
  cancellationRulesDraftFromRules,
  createEmptyCancellationRulesDraft,
  formatCancellationRulesSummary,
  hasServiceAvailabilityScheduleChanged,
  parseOptionalMaxParticipants,
  buildServiceBlockedPeriods,
  blockedPeriodDraftsFromPeriods,
  createEmptyBlockedPeriodDraft,
  validateOptionalNonNegativeInteger,
  parseNullableNonNegativeInteger,
  validateServiceBlockedPeriods,
  validateCancellationRules,
  validateMaxParticipants,
  validateMeetingInstructions,
  validateMeetingProvider,
  validateMeetingUrl,
  validateServiceDeliveryMode,
  validateServiceDuration,
  validateServicePrice,
  validateServiceSchedule,
  type ServiceScheduleDraft,
  type ServiceBlockedPeriodDraft,
  type ServiceCancellationRulesDraft,
} from "../service-validation";
import { buildServiceBannerUpdatePayload } from "../service-media";
import { serviceMediaCopy } from "../service-media-copy.en";
import { buildServiceApprovalUpdatePayload, canEditServiceApproval, formatServiceApprovalState, serviceApprovalCopy } from "../service-approval";
import { ServiceBannerImageField } from "./ServiceBannerImageField";
import type { AvailabilityScheduleItem, ServiceBlockedPeriod, ServiceDeliveryMode, ServiceDto } from "../types/service.types";
import type {
  ServiceEditScreenProps,
  ServiceProviderOption,
} from "../types/service-screen-config.types";
import { ServiceMeetingConfiguration, useServiceMeetingProviders } from "./ServiceMeetingConfiguration";

type ServiceAttributeRow = {
  id?: string;
  attribute_name: string;
  attribute_value: string;
  attribute_type: string;
  isDeleted?: boolean;
};

type WeekdaySchedule = ServiceScheduleDraft;

const categoryOptions = SERVICE_CATEGORY_OPTIONS;

const weekdayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-bold text-[#06201c]">{children}</span>;
}

function controlClass() {
  return "h-[46px] w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]";
}

function inputClass() {
  return `mt-1.5 ${controlClass()}`;
}

function optionalText(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function optionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function generateHourlyTimeOptions() {
  const options: { value: string; label: string }[] = [];

  for (let hour = 0; hour < 24; hour += 1) {
    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;

    options.push({
      value: `${hour.toString().padStart(2, "0")}:00`,
      label: `${displayHour.toString().padStart(2, "0")}:00 ${period}`,
    });
  }

  return options;
}

const deliveryFormatOptions = [
  { value: "in_person", label: "In-person" },
  { value: "virtual", label: "Virtual" },
  { value: "hybrid", label: "Hybrid" },
];

const cancellationPolicyOptions = [
  { value: "24-hour cancellation required", label: "Flexible - full refund 24hrs before" },
  { value: "Reschedule only", label: "Moderate - reschedule only" },
  { value: "No refund", label: "Strict - no refund" },
];

const timeOptions = generateHourlyTimeOptions();
const slotLengthOptions = ["30", "45", "60", "90"];

function timeOptionsWithCurrentValue(value: string) {
  if (!value || timeOptions.some((option) => option.value === value)) {
    return timeOptions;
  }

  return [...timeOptions, { value, label: value }];
}

function resolveOptionValue(value: string | undefined, options: { value: string; label: string }[]) {
  if (!value) {
    return "";
  }

  const normalized = value.trim().toLowerCase();
  const match = options.find(
    (option) =>
      option.value.toLowerCase() === normalized || option.label.toLowerCase() === normalized,
  );

  return match?.value ?? value.trim();
}

function resolveDeliveryMode(settings: ServiceBookingSettings, legacyValue?: string | null): ServiceDeliveryMode | "" {
  const configured = settings.delivery_modes.find((mode) => mode === "in_person" || mode === "virtual" || mode === "hybrid");
  if (configured) return configured;
  const normalizedLegacy = resolveOptionValue(legacyValue ?? "", deliveryFormatOptions);
  return normalizedLegacy as ServiceDeliveryMode | "";
}

function isVirtualDeliveryMode(value: ServiceDeliveryMode | "") {
  return value === "virtual" || value === "hybrid";
}

function hasCategoryOption(value: string) {
  return categoryOptions.some((option) => option === value);
}

function resolveLocationLabel(location: EnterpriseLocationDto) {
  const locationName = location.location_name?.trim();
  const cityState = [location.city, location.state].filter(Boolean).join(", ");

  if (locationName && cityState) {
    return `${locationName} · ${cityState}`;
  }

  return locationName || cityState || "Unnamed Location";
}

function createInitialWeekdays(): WeekdaySchedule[] {
  return weekdayNames.map((day) => ({
    day,
    enabled: false,
    startTime: "09:00",
    endTime: "18:00",
    slotLength: "60",
  }));
}

function buildWeekdayState(schedule?: AvailabilityScheduleItem[]) {
  const initialWeekdays = createInitialWeekdays();

  if (!schedule || schedule.length === 0) {
    return initialWeekdays;
  }

  const scheduleMap = schedule.reduce<Record<string, AvailabilityScheduleItem>>((acc, item) => {
    acc[item.day.trim().toLowerCase()] = item;
    return acc;
  }, {});

  return initialWeekdays.map((day) => {
    const matched = scheduleMap[day.day.toLowerCase()];

    if (!matched) {
      return day;
    }

    return {
      ...day,
      enabled: matched.is_available !== false,
      startTime: matched.start_time?.trim() || day.startTime,
      endTime: matched.end_time?.trim() || day.endTime,
      slotLength: matched.slot_length?.trim() || day.slotLength,
    };
  });
}

function createAttributeRow(attribute?: DynamicAttributeDto): ServiceAttributeRow {
  return {
    id: attribute?.id,
    attribute_name: attribute?.attribute_name ?? "",
    attribute_value: attribute?.attribute_value ?? "",
    attribute_type: attribute?.attribute_type ?? "text",
    isDeleted: false,
  };
}

export default function ServiceEditScreen({
  mode,
  enterpriseFilterId,
  listHref = "/services",
  detailHrefBase = "/services",
  providerOptionsLoader,
  meetingProvidersLoader,
  enterpriseLocationsLoader = getEnterpriseLocations,
  serviceApiBase,
  serviceUploadsApiPath,
}: ServiceEditScreenProps = {}) {
  const router = useRouter();
  const { t } = useTranslation("physicianOnboarding");
  const isEnterpriseAdmin = mode === "enterprise-admin";
  const currenciesQuery = useQuery({ queryKey: ["service-currencies"], queryFn: () => listCurrencies(), retry: false, staleTime: 30_000 });
  const currencyOptions: { value: string; label: string }[] = currenciesQuery.data?.items?.filter((currency) => currency.is_active).map((currency) => ({ value: currency.code, label: currency.code })) ?? [];
  const taxClassesQuery = useQuery({ queryKey: ["commerce-tax-class-catalog"], queryFn: () => getTaxClassCatalog(), retry: false, staleTime: 30_000 });
  const taxClassOptions = taxClassesQuery.data?.items ?? [];
  const params = useParams<{ id: string }>();
  const showLegacyBookingApprovalSetting = serviceApiBase?.startsWith("/api/platform-super-admin") === true;
  const canEditServiceMeetingSettings = !showLegacyBookingApprovalSetting;
  const [service, setService] = useState<ServiceDto | null>(null);
  const [serviceName, setServiceName] = useState("");
  const [serviceDescription, setServiceDescription] = useState("");
  const [serviceCategory, setServiceCategory] = useState("");
  const [servicePrice, setServicePrice] = useState("");
  const [duration, setDuration] = useState("");
  const [requiresApproval, setRequiresApproval] = useState<boolean | null>(null);
  const [maxParticipants, setMaxParticipants] = useState("");
  const [providerName, setProviderName] = useState("");
  const [providerUserId, setProviderUserId] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<ServiceDeliveryMode | "">("");
  const [isConsultation, setIsConsultation] = useState(false);
  const [venueInstructions, setVenueInstructions] = useState("");
  const [meetingProvider, setMeetingProvider] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [meetingPasscode, setMeetingPasscode] = useState("");
  const [meetingInstructions, setMeetingInstructions] = useState("");
  const [meetingAutoGenerate, setMeetingAutoGenerate] = useState(false);
  const [serviceMeetingSettings, setServiceMeetingSettings] = useState<ServiceMeetingSettings | null>(null);
  const [serviceMeetingSettingsLoaded, setServiceMeetingSettingsLoaded] = useState(false);
  const [serviceMeetingSettingsError, setServiceMeetingSettingsError] = useState<string | null>(null);
  const [packagePrice, setPackagePrice] = useState("");
  const [currency, setCurrency] = useState("");
  const [taxClass, setTaxClass] = useState("");
  const [cancellationPolicy, setCancellationPolicy] = useState("");
  const [cancellationRules, setCancellationRules] = useState<ServiceCancellationRulesDraft>(() => createEmptyCancellationRulesDraft());
  const [cancellationPolicySummary, setCancellationPolicySummary] = useState<string | null>(null);
  const [isLoadingBookingSettings, setIsLoadingBookingSettings] = useState(false);
  const [bookingSettingsLoaded, setBookingSettingsLoaded] = useState(false);
  const [bookingSettingsError, setBookingSettingsError] = useState<string | null>(null);
  const [weekdays, setWeekdays] = useState<WeekdaySchedule[]>(() => createInitialWeekdays());
  const [initialAvailabilitySchedule, setInitialAvailabilitySchedule] = useState<AvailabilityScheduleItem[] | null>(null);
  const [initialDurationMinutes, setInitialDurationMinutes] = useState<number | null>(null);
  const [initialMaxParticipants, setInitialMaxParticipants] = useState<number | null>(null);
  const [minNoticeMinutes, setMinNoticeMinutes] = useState("");
  const [maxAdvanceDays, setMaxAdvanceDays] = useState("");
  const [blockedPeriods, setBlockedPeriods] = useState<ServiceBlockedPeriodDraft[]>([]);
  const [initialBlockedPeriods, setInitialBlockedPeriods] = useState<ServiceBlockedPeriod[] | null>(null);
  const [availabilityImpact, setAvailabilityImpact] = useState<ServiceAvailabilityImpactResponse | null>(null);
  const [availabilityImpactKey, setAvailabilityImpactKey] = useState<string | null>(null);
  const [availabilityImpactError, setAvailabilityImpactError] = useState<string | null>(null);
  const [serviceStatus, setServiceStatus] = useState(true);
  const [customAttributes, setCustomAttributes] = useState<ServiceAttributeRow[]>([]);
  const [locationId, setLocationId] = useState("");
  const [locationOptions, setLocationOptions] = useState<EnterpriseLocationDto[]>([]);
  const [isLoadingLocations, setIsLoadingLocations] = useState(false);
  const [eligibleProviders, setEligibleProviders] = useState<readonly ServiceProviderOption[]>([]);
  const [hasLoadedProviders, setHasLoadedProviders] = useState(false);
  const [isLoadingProviders, setIsLoadingProviders] = useState(
    isEnterpriseAdmin && Boolean(enterpriseFilterId && providerOptionsLoader),
  );
  const [providerOptionsLoadFailed, setProviderOptionsLoadFailed] = useState(false);
  const [providerOptionsErrorCode, setProviderOptionsErrorCode] = useState<string | null>(null);
  const [providerOptionsRetryCount, setProviderOptionsRetryCount] = useState(0);
  const providerOptionsForSelect = useMemo(() => {
    if (!hasLoadedProviders || !providerUserId) return eligibleProviders;
    if (eligibleProviders.some((provider) => provider.userId === providerUserId)) return eligibleProviders;
    return [{
      id: providerUserId,
      userId: providerUserId,
      fullName: providerName || providerUserId,
    }, ...eligibleProviders];
  }, [eligibleProviders, hasLoadedProviders, providerName, providerUserId]);
  const providerPreviouslyMissing = useMemo(
    () => hasLoadedProviders && Boolean(providerUserId)
      && !eligibleProviders.some((provider) => provider.userId === providerUserId),
    [eligibleProviders, hasLoadedProviders, providerUserId],
  );
  const [locationError, setLocationError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);
  const [originalBannerImage, setOriginalBannerImage] = useState<string | null>(null);
  const [bannerImage, setBannerImage] = useState<string | null>(null);
  const [isBannerUploading, setIsBannerUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meetingProvidersQuery = useServiceMeetingProviders(meetingProvidersLoader);

  const availabilitySchedule = buildServiceAvailabilitySchedule(weekdays);
  const scheduleChanged = hasServiceAvailabilityScheduleChanged(
    initialAvailabilitySchedule,
    availabilitySchedule,
  );
  const currentDurationMinutes = optionalNumber(duration) ?? null;
  const currentMaxParticipants = parseOptionalMaxParticipants(maxParticipants) ?? null;
  const currentBlockedPeriods = blockedPeriods.length === 0 && initialBlockedPeriods === null
    ? null
    : buildServiceBlockedPeriods(blockedPeriods);
  const availabilityImpactChange = buildServiceAvailabilityImpactChange({
    initialAvailability: initialAvailabilitySchedule,
    currentAvailability: availabilitySchedule,
    initialMaxParticipants,
    currentMaxParticipants,
    initialDurationMinutes,
    currentDurationMinutes,
    initialBlockedPeriods,
    currentBlockedPeriods,
  });
  const currentAvailabilityImpactKey = serviceAvailabilityImpactChangeKey(availabilityImpactChange);
  const hasCurrentAvailabilityImpact = Boolean(
    currentAvailabilityImpactKey && availabilityImpactKey === currentAvailabilityImpactKey && availabilityImpact,
  );
  const scheduleValidation = validateServiceSchedule(availabilitySchedule);
  const maxParticipantsError = validateMaxParticipants(maxParticipants);
  const minNoticeError = validateOptionalNonNegativeInteger(minNoticeMinutes, "Minimum booking notice");
  const maxAdvanceError = validateOptionalNonNegativeInteger(maxAdvanceDays, "Maximum advance booking period");
  const blockedPeriodsValidation = validateServiceBlockedPeriods(blockedPeriods);
  const servicePriceError = validateServicePrice(servicePrice);
  const serviceDurationError = validateServiceDuration(duration);
  const cancellationRulesValidation = validateCancellationRules(cancellationRules);
  const deliveryModeError = validateServiceDeliveryMode(deliveryMode);
  const isVirtualMeetingMode = isVirtualDeliveryMode(deliveryMode);
  const meetingUrlError = validateMeetingUrl(meetingUrl);
  const meetingProviderError = validateMeetingProvider(meetingProvider);
  const meetingInstructionsError = validateMeetingInstructions(meetingInstructions);
  const meetingConfigurationError = isVirtualMeetingMode ? meetingUrlError || meetingProviderError || meetingInstructionsError : null;

  async function fetchLocations(enterpriseId: string, nextLocationId?: string | null) {
    if (!enterpriseId) {
      setLocationOptions([]);
      setLocationId("");
      setLocationError(null);
      return;
    }

    try {
      setIsLoadingLocations(true);
      setLocationError(null);

      const data = await enterpriseLocationsLoader(enterpriseId);
      setLocationOptions(data);
      setLocationId(nextLocationId ?? "");
    } catch (fetchError) {
      setLocationOptions([]);
      setLocationId(nextLocationId ?? "");
      setLocationError("Location information couldn't be loaded. Please try again.");
    } finally {
      setIsLoadingLocations(false);
    }
  }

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

      const data = await getServiceById(params.id, serviceApiBase);

      if (enterpriseFilterId && data.enterprise_id !== enterpriseFilterId) {
        setService(null);
        setInitialAvailabilitySchedule(null);
        setInitialDurationMinutes(null);
        setInitialMaxParticipants(null);
        setInitialBlockedPeriods(null);
        setBlockedPeriods([]);
        setAvailabilityImpact(null);
        setAvailabilityImpactKey(null);
        setAvailabilityImpactError(null);
        setLocationOptions([]);
        setLocationId("");
        setLocationError(null);
        setAccessDenied("This service belongs to another enterprise.");
        return;
      }

      setService(data);
      setIsConsultation(Boolean(data.is_consultation));
      setServiceName(data.service_name || "");
      setServiceDescription(data.service_description || "");
      setServiceCategory(data.service_category || "");
      setServicePrice(String(data.service_price ?? ""));
      setDuration(String(data.duration ?? ""));
      setMaxParticipants(String(data.max_participants ?? ""));
      setMinNoticeMinutes(data.min_notice_minutes == null ? "" : String(data.min_notice_minutes));
      setMaxAdvanceDays(data.max_advance_days == null ? "" : String(data.max_advance_days));
      setInitialBlockedPeriods(data.blocked_periods == null ? null : data.blocked_periods.map((period) => ({ ...period })));
      setBlockedPeriods(blockedPeriodDraftsFromPeriods(data.blocked_periods));
      setInitialDurationMinutes(
        typeof data.duration === "number" && Number.isFinite(data.duration)
          ? data.duration
          : typeof data.duration_minutes === "number" && Number.isFinite(data.duration_minutes)
            ? data.duration_minutes
            : null,
      );
      setInitialMaxParticipants(
        typeof data.max_participants === "number" && Number.isFinite(data.max_participants)
          ? data.max_participants
          : null,
      );
      setAvailabilityImpact(null);
      setAvailabilityImpactKey(null);
      setAvailabilityImpactError(null);
      setProviderName(data.provider_name || "");
      setProviderUserId(data.provider_user_id || "");
      setDeliveryMode((data.delivery_modes?.[0] ?? resolveOptionValue(data.delivery_format, deliveryFormatOptions)) as ServiceDeliveryMode | "");
      setVenueInstructions(data.venue_instructions ?? "");
      setMeetingProvider(data.meeting_provider ?? "");
      setMeetingUrl(data.meeting_url ?? "");
      setMeetingPasscode(data.meeting_passcode ?? "");
      setMeetingInstructions(data.meeting_instructions ?? "");
      setMeetingAutoGenerate(false);
      setPackagePrice(String(data.package_price ?? ""));
      setCurrency(resolveOptionValue(data.currency, currencyOptions));
      setTaxClass(data.tax_class ?? "");
      setCancellationPolicy(resolveOptionValue(data.cancellation_policy, cancellationPolicyOptions));
      setCancellationRules(cancellationRulesDraftFromRules(data.cancellation_rules));
      setCancellationPolicySummary(data.cancellation_policy_summary ?? data.cancellation_policy ?? null);
      setBookingSettingsLoaded(false);
      setServiceMeetingSettings(null);
      setServiceMeetingSettingsLoaded(false);
      setServiceMeetingSettingsError(null);
      setBookingSettingsError(null);
      setRequiresApproval(null);
      setIsLoadingBookingSettings(true);
      const loadedWeekdays = buildWeekdayState(data.availability_schedule);
      setWeekdays(loadedWeekdays);
      setInitialAvailabilitySchedule(buildServiceAvailabilitySchedule(loadedWeekdays));
      setServiceStatus(data.service_status !== false);
      setLocationId(data.location_id ?? "");
      setOriginalBannerImage(data.banner_image ?? null);
      setBannerImage(data.banner_image ?? null);
      setLocationError(null);
      void fetchLocations(data.enterprise_id, data.location_id ?? "");

      try {
        const settings = await getServiceBookingSettings(
          data.id,
          undefined,
          serviceApiBase?.replace(/\/services\/?$/, ""),
        );
        setRequiresApproval(settings.requires_approval ?? null);
        setDeliveryMode(resolveDeliveryMode(settings, data.delivery_format));
        setVenueInstructions(settings.venue_instructions ?? "");
        setCancellationRules(cancellationRulesDraftFromRules(settings.cancellation_rules));
        setCancellationPolicySummary(settings.cancellation_policy_summary ?? settings.cancellation_policy ?? null);
        setBookingSettingsLoaded(true);

        const resolvedDeliveryMode = resolveDeliveryMode(settings, data.delivery_format);
        if (isVirtualDeliveryMode(resolvedDeliveryMode)) {
          try {
            const meetingSettings = await getServiceMeetingSettings(data.id);
            setServiceMeetingSettings(meetingSettings);
            setMeetingProvider(meetingSettings.provider ?? "");
            setMeetingUrl(meetingSettings.manual_link ?? "");
            setMeetingPasscode(meetingSettings.manual_passcode ?? "");
            setMeetingInstructions(meetingSettings.manual_instructions ?? "");
            setMeetingAutoGenerate(meetingSettings.auto_generate);
            setServiceMeetingSettingsLoaded(true);
          } catch (meetingError) {
            setServiceMeetingSettingsLoaded(false);
            setServiceMeetingSettingsError(
              meetingError instanceof Error
                ? meetingError.message
                : "Service meeting settings could not be loaded. Configuration editing is disabled.",
            );
          }
        } else {
          setServiceMeetingSettingsLoaded(true);
        }
      } catch (settingsError) {
        setRequiresApproval(null);
        setBookingSettingsLoaded(false);
        setBookingSettingsError(
          settingsError instanceof Error
            ? settingsError.message
            : "Booking settings could not be loaded. Configuration editing is disabled.",
        );
        setServiceMeetingSettingsLoaded(false);
        setServiceMeetingSettingsError(null);
      } finally {
        setIsLoadingBookingSettings(false);
      }

      try {
        const attributes = await getDynamicAttributes("service", data.id);
        setCustomAttributes(attributes.map((attribute) => createAttributeRow(attribute)));
      } catch {
        setCustomAttributes([]);
      }
    } catch (fetchError) {
      setError("Service details couldn't be loaded. Please try again.");
      setService(null);
      setInitialAvailabilitySchedule(null);
      setInitialDurationMinutes(null);
      setInitialMaxParticipants(null);
      setInitialBlockedPeriods(null);
      setBlockedPeriods([]);
      setAvailabilityImpact(null);
      setAvailabilityImpactKey(null);
      setAvailabilityImpactError(null);
      setLocationOptions([]);
      setLocationId("");
      setLocationError(null);
      setBookingSettingsLoaded(false);
      setBookingSettingsError(null);
      setServiceMeetingSettings(null);
      setServiceMeetingSettingsLoaded(false);
      setServiceMeetingSettingsError(null);
      setRequiresApproval(null);
      setIsLoadingBookingSettings(false);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void fetchService();
  }, [params.id]);

  useEffect(() => {
    if (!enterpriseFilterId || !providerOptionsLoader) {
      return;
    }

    let active = true;
    setIsLoadingProviders(true);
    setProviderOptionsLoadFailed(false);
    setProviderOptionsErrorCode(null);
    setHasLoadedProviders(false);

    void providerOptionsLoader(enterpriseFilterId)
      .then((members) => {
        if (active) {
          setEligibleProviders(members);
          setHasLoadedProviders(true);
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setEligibleProviders([]);
          setHasLoadedProviders(true);
          setProviderOptionsLoadFailed(true);
          setProviderOptionsErrorCode(caught instanceof Error ? caught.message : null);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingProviders(false);
        }
      });

    return () => {
      active = false;
    };
  }, [enterpriseFilterId, providerOptionsLoader, providerOptionsRetryCount]);

  function validateServiceEditForm(): boolean {
    setHasAttemptedSubmit(true);
    const trimmedName = serviceName.trim();
    const trimmedDescription = serviceDescription.trim();
    const trimmedCategory = serviceCategory.trim();
    const configurationValidationError = bookingSettingsLoaded
      ? Object.values(cancellationRulesValidation.fieldErrors)[0] ||
        deliveryModeError ||
        meetingConfigurationError ||
        (isVirtualDeliveryMode(deliveryMode) && !serviceMeetingSettingsLoaded
          ? serviceMeetingSettingsError || "Service meeting settings are still loading."
          : null)
      : null;

    if (
      !trimmedName ||
      !trimmedDescription ||
      !trimmedCategory ||
      servicePriceError ||
      serviceDurationError ||
      configurationValidationError ||
      minNoticeError ||
      maxAdvanceError ||
      !blockedPeriodsValidation.isValid
    ) {
      setError(
        servicePriceError ||
          serviceDurationError ||
          configurationValidationError ||
          minNoticeError ||
          maxAdvanceError ||
          Object.values(blockedPeriodsValidation.fieldErrors)[0] ||
          "Please complete all required service fields.",
      );
      return false;
    }

    const availabilityError = serviceStatus && !weekdays.some((day) => day.enabled)
      ? "Enable at least one availability day before activating this service."
      : null;

    if (!scheduleValidation.isValid || maxParticipantsError || availabilityError) {
      setError(
        servicePriceError ||
          serviceDurationError ||
          maxParticipantsError ||
          availabilityError ||
          Object.values(scheduleValidation.fieldErrors)[0] ||
          "Please complete the availability schedule.",
      );
      return false;
    }

    return true;
  }

  async function requestAvailabilityImpactPreview(force = false) {
    if (!currentAvailabilityImpactKey || (!force && hasCurrentAvailabilityImpact) || !params.id || isSubmitting || !service || accessDenied) {
      return;
    }

    if (isBannerUploading) {
      setError(serviceMediaCopy.editPending);
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      setAvailabilityImpactError(null);
      const preview = await getServiceAvailabilityImpact(
        params.id,
        availabilityImpactChange,
        undefined,
        serviceApiBase,
      );
      setAvailabilityImpact(preview);
      setAvailabilityImpactKey(currentAvailabilityImpactKey);
    } catch (previewError) {
      setAvailabilityImpact(null);
      setAvailabilityImpactKey(null);
      setAvailabilityImpactError(serviceAvailabilityImpactErrorMessage(previewError));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAvailabilityImpactPreview() {
    if (!validateServiceEditForm()) return;

    await requestAvailabilityImpactPreview(true);
  }

  async function handleSave() {
    if (!validateServiceEditForm()) return;

    const trimmedName = serviceName.trim();
    const trimmedDescription = serviceDescription.trim();
    const trimmedCategory = serviceCategory.trim();
    const parsedPrice = Number(servicePrice);
    const parsedDuration = Number(duration);
    const parsedMaxParticipants = parseOptionalMaxParticipants(maxParticipants);
    const parsedMinNoticeMinutes = parseNullableNonNegativeInteger(minNoticeMinutes);
    const parsedMaxAdvanceDays = parseNullableNonNegativeInteger(maxAdvanceDays);
    const trimmedProviderName = optionalText(providerName);
    const trimmedProviderUserId = optionalText(providerUserId);
    const parsedPackagePrice = optionalNumber(packagePrice);
    const trimmedCurrency = optionalText(currency);
    const trimmedCancellationPolicy = optionalText(cancellationPolicy);

    if (parsedPrice > 0) {
      if (!taxClassesQuery.data || taxClassesQuery.isError || taxClassesQuery.isPending) {
        setError("Tax requirements couldn't be checked. Try again before saving this paid service.");
        return;
      }
      if (taxClassesQuery.data.require_tax_class && !taxClass.trim()) {
        setError("Choose a tax class before saving this paid service.");
        return;
      }
    }

    if (currenciesQuery.isPending || currenciesQuery.isError || !currenciesQuery.data || currencyOptions.length === 0) {
      setError("Available currencies couldn't be checked. Please try again before saving.");
      return;
    }

    if (trimmedCurrency && !currencyOptions.some((option) => option.value === trimmedCurrency)) {
      setError("Choose a currently available currency before saving.");
      return;
    }

    const availabilityStatus = weekdays.some((day) => day.enabled);
    const meetingSettingsUpdate: ServiceMeetingSettingsUpdate = {};

    if (canEditServiceMeetingSettings && isVirtualDeliveryMode(deliveryMode) && serviceMeetingSettings) {
      const nextProvider = isServiceMeetingProvider(meetingProvider) ? meetingProvider : null;
      const nextManualLink = optionalText(meetingUrl) ?? null;
      const nextManualPasscode = optionalText(meetingPasscode) ?? null;
      const nextManualInstructions = optionalText(meetingInstructions) ?? null;

      if (nextProvider !== serviceMeetingSettings.provider) meetingSettingsUpdate.provider = nextProvider as ServiceMeetingSettingsUpdate["provider"];
      if (meetingAutoGenerate !== serviceMeetingSettings.auto_generate) meetingSettingsUpdate.auto_generate = meetingAutoGenerate;
      if (nextManualLink !== serviceMeetingSettings.manual_link) meetingSettingsUpdate.manual_link = nextManualLink;
      if (nextManualPasscode !== serviceMeetingSettings.manual_passcode) meetingSettingsUpdate.manual_passcode = nextManualPasscode;
      if (nextManualInstructions !== serviceMeetingSettings.manual_instructions) meetingSettingsUpdate.manual_instructions = nextManualInstructions;
    }

    if (!params.id || isSubmitting) {
      return;
    }

    if (!service || accessDenied) {
      return;
    }

    if (isBannerUploading) {
      setError(serviceMediaCopy.editPending);
      return;
    }

    try {
      setError(null);
      setAvailabilityImpactError(null);

      if (currentAvailabilityImpactKey && !hasCurrentAvailabilityImpact) {
        await requestAvailabilityImpactPreview();
        return;
      }

      setIsSubmitting(true);

      await updateService(params.id, {
        enterprise_id: enterpriseFilterId ?? service.enterprise_id,
        ...(isEnterpriseAdmin ? { is_consultation: isConsultation } : {}),
        service_name: trimmedName,
        service_description: trimmedDescription,
        service_category: trimmedCategory,
        service_price: parsedPrice,
        duration: parsedDuration,
        availability_status: availabilityStatus,
        service_status: serviceStatus,
        ...(showLegacyBookingApprovalSetting ? buildServiceApprovalUpdatePayload(requiresApproval, bookingSettingsLoaded) : {}),
        ...(locationId.trim() ? { location_id: locationId.trim() } : {}),
        ...(parsedMaxParticipants !== undefined ? { max_participants: parsedMaxParticipants } : {}),
        min_notice_minutes: parsedMinNoticeMinutes === undefined ? null : parsedMinNoticeMinutes,
        max_advance_days: parsedMaxAdvanceDays === undefined ? null : parsedMaxAdvanceDays,
        blocked_periods: currentBlockedPeriods,
        ...(trimmedProviderName ? { provider_name: trimmedProviderName } : {}),
        ...(trimmedProviderUserId ? { provider_user_id: trimmedProviderUserId } : {}),
        ...(bookingSettingsLoaded
          ? {
              delivery_modes: deliveryMode ? [deliveryMode] : [],
              venue_instructions: deliveryMode === "in_person" || deliveryMode === "hybrid" ? optionalText(venueInstructions) ?? null : null,
              cancellation_rules: cancellationRulesValidation.rules ?? {
                free_cancellation_hours: null,
                refund_percent_before: null,
                refund_percent_after: null,
                allow_request_after_window: null,
              },
            }
          : {}),
        ...(parsedPackagePrice !== undefined ? { package_price: parsedPackagePrice } : {}),
        ...(trimmedCurrency ? { currency: trimmedCurrency } : {}),
        tax_class: taxClass.trim() || null,
        ...(trimmedCancellationPolicy ? { cancellation_policy: trimmedCancellationPolicy } : {}),
        ...buildServiceBannerUpdatePayload(originalBannerImage, bannerImage),
        availability_schedule: availabilitySchedule,
      });

      if (Object.keys(meetingSettingsUpdate).length > 0) {
        const updatedMeetingSettings = await updateServiceMeetingSettings(params.id, meetingSettingsUpdate);
        setServiceMeetingSettings(updatedMeetingSettings);
      }

      const attributeOperations: Promise<unknown>[] = [];

      customAttributes.forEach((attribute) => {
        if (attribute.isDeleted) {
          if (attribute.id) {
            attributeOperations.push(deleteDynamicAttribute(attribute.id));
          }
          return;
        }

        const trimmedAttributeName = attribute.attribute_name.trim();
        const trimmedAttributeValue = attribute.attribute_value.trim();

        if (!trimmedAttributeName || !trimmedAttributeValue) {
          return;
        }

        if (attribute.id) {
          attributeOperations.push(
            updateDynamicAttribute(attribute.id, {
              attribute_name: trimmedAttributeName,
              attribute_value: trimmedAttributeValue,
              attribute_type: attribute.attribute_type,
            }),
          );
          return;
        }

        attributeOperations.push(
          createDynamicAttribute({
            entity_type: "service",
            entity_id: params.id,
            attribute_name: trimmedAttributeName,
            attribute_value: trimmedAttributeValue,
            attribute_type: attribute.attribute_type,
          }),
        );
      });

      const results = await Promise.allSettled(attributeOperations);
      const hasAttributeFailure = results.some((result) => result.status === "rejected");

      if (hasAttributeFailure) {
        setError("Service was updated, but some additional attributes could not be saved.");
        return;
      }

      router.push(listHref);
    } catch (submitError) {
      setError("The service couldn't be updated. Please check the details and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const availabilityStatus = weekdays.some((day) => day.enabled);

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

  if (error && !service) {
    return (
      <>
        <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
          <p className="text-base font-bold text-[#06201c]">Unable to load service.</p>
          <p className="mt-2 text-sm text-[#52736a]">{error}</p>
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

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href={`${detailHrefBase}/${params.id}`}
            className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border border-[#d7e5df] text-[#52736a]"
          >
            &larr;
          </Link>
          <div>
            <h2 className="text-2xl font-bold text-[#06201c]">Edit Service</h2>
            <p className="mt-1 text-sm text-[#52736a]">Update service details</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Link
            href={`${detailHrefBase}/${params.id}`}
            className="inline-flex h-12 items-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-bold text-[#1f6a58] shadow-sm"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSubmitting || isBannerUploading}
            className="inline-flex h-12 items-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm disabled:opacity-60"
          >
            {isSubmitting ? (currentAvailabilityImpactKey && !hasCurrentAvailabilityImpact ? "Checking impact..." : "Saving...") : "Save Changes"}
          </button>
        </div>
      </div>

      <section className="mt-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <FieldLabel>Service Name*</FieldLabel>
            <input
              type="text"
              value={serviceName}
              onChange={(event) => setServiceName(event.target.value)}
              className={inputClass()}
            />
          </label>

          <label className="block">
            <FieldLabel>Category*</FieldLabel>
            <select
              value={serviceCategory}
              onChange={(event) => setServiceCategory(event.target.value)}
              className={inputClass()}
            >
              <option value="">Select category</option>
              {categoryOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
              {serviceCategory && !hasCategoryOption(serviceCategory) ? (
                <option value={serviceCategory}>{serviceCategory}</option>
              ) : null}
            </select>
          </label>

          <label className="block md:col-span-2">
            <FieldLabel>Description*</FieldLabel>
            <textarea
              value={serviceDescription}
              onChange={(event) => setServiceDescription(event.target.value)}
              className="mt-1.5 min-h-28 w-full resize-none rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
            />
          </label>

          <label className="block">
            <FieldLabel>Price*</FieldLabel>
            <input
              type="number"
              step="0.01"
              value={servicePrice}
              onChange={(event) => setServicePrice(event.target.value)}
              className={inputClass()}
            />
            {hasAttemptedSubmit && servicePriceError ? (
              <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">
                {servicePriceError}
              </p>
            ) : null}
          </label>

          <label className="block">
            <FieldLabel>Duration (minutes)*</FieldLabel>
            <input
              type="number"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              className={inputClass()}
            />
            {hasAttemptedSubmit && serviceDurationError ? (
              <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">
                {serviceDurationError}
              </p>
            ) : null}
          </label>

          <label className="block">
            <FieldLabel>Availability Status</FieldLabel>
            <select
              value={availabilityStatus ? "Available" : "Unavailable"}
              disabled
              className={inputClass()}
            >
              <option>Available</option>
              <option>Unavailable</option>
            </select>
          </label>

          <label className="block">
            <FieldLabel>Service Status*</FieldLabel>
            <select
              value={serviceStatus ? "Active" : "Inactive"}
              onChange={(event) => setServiceStatus(event.target.value === "Active")}
              className={inputClass()}
            >
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </label>
          {showLegacyBookingApprovalSetting ? <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 md:col-span-2">
            <label htmlFor="service-booking-approval-edit" className={`flex items-start gap-3 ${bookingSettingsLoaded ? "cursor-pointer" : "cursor-not-allowed"}`}>
              <input
                id="service-booking-approval-edit"
                type="checkbox"
                checked={requiresApproval === true}
                onChange={(event) => setRequiresApproval(event.target.checked)}
                disabled={isLoadingBookingSettings || !canEditServiceApproval(requiresApproval, bookingSettingsLoaded)}
                className="mt-1 h-4 w-4 rounded border-[#b8cec5] text-[#1f6a58] focus:ring-[#1f6a58] disabled:opacity-60"
              />
              <span>
                <span className="block text-sm font-bold text-[#06201c]">{serviceApprovalCopy.label}</span>
                <span className="mt-1 block text-xs leading-5 text-[#52736a]">{serviceApprovalCopy.description}</span>
                <span className="mt-2 block text-xs font-semibold text-[#31594d]">
                  Current setting: {formatServiceApprovalState(requiresApproval)}
                </span>
                <span className="mt-1 block text-xs leading-5 text-[#52736a]">{serviceApprovalCopy.editNote}</span>
                {!bookingSettingsLoaded && !isLoadingBookingSettings ? (
                  <span className="mt-1 block text-xs font-semibold text-[#b42318]">{serviceApprovalCopy.unavailable}</span>
                ) : null}
              </span>
            </label>
          </div> : null}
          {deliveryMode !== "virtual" ? <label className="block">
            <FieldLabel>Location</FieldLabel>
            <select
              value={locationId}
              onChange={(event) => setLocationId(event.target.value)}
              className={inputClass()}
              disabled={isLoadingLocations || locationOptions.length === 0}
            >
              <option value="">
                {isLoadingLocations
                  ? "Loading locations..."
                  : locationOptions.length === 0
                    ? "No locations available"
                    : "Select location"}
              </option>
              {locationOptions.map((location) => (
                <option key={location.id} value={location.id}>
                  {resolveLocationLabel(location)}
                </option>
              ))}
            </select>
            {locationError ? (
              <p className="mt-1.5 text-xs font-medium text-[#b42318]">{locationError}</p>
            ) : null}
          </label> : null}
          <label className="block">
            <FieldLabel>Max Participants</FieldLabel>
            <input
              type="text"
              value={maxParticipants}
              onChange={(event) => setMaxParticipants(event.target.value)}
              className={inputClass()}
            />
            {maxParticipantsError ? (
              <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">
                {maxParticipantsError}
              </p>
            ) : null}
          </label>
          {isEnterpriseAdmin ? (
            <label htmlFor="service-is-consultation" className="flex items-start gap-2.5 rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-3 md:col-span-2">
              <input
                id="service-is-consultation"
                type="checkbox"
                checked={isConsultation}
                onChange={(event) => setIsConsultation(event.target.checked)}
                className="mt-0.5"
              />
              <span className="text-sm text-[#06201c]">
                <span className="block font-medium">{t("services.isConsultationLabel")}</span>
                <span className="block text-xs text-[#52736a]">{t("services.isConsultationHelp")}</span>
              </span>
            </label>
          ) : null}
          <label className="block">
            <FieldLabel>Provider/Instructor</FieldLabel>
            {enterpriseFilterId ? (
              <select
                value={providerUserId}
                onChange={(event) => {
                  const selectedMember = providerOptionsForSelect.find((member) => member.userId === event.target.value);
                  setProviderUserId(event.target.value);
                  setProviderName(selectedMember?.fullName ?? "");
                }}
                className={inputClass()}
                disabled={isLoadingProviders || providerOptionsForSelect.length === 0}
              >
                <option value="">
                  {isLoadingProviders
                    ? t("services.loadingEligibleProviders")
                    : providerOptionsLoadFailed
                      ? t("services.providerOptionsUnavailable")
                      : providerOptionsForSelect.length === 0
                        ? t("services.noEligibleProvidersOption")
                        : t("services.selectProvider")}
                </option>
                {providerOptionsForSelect.map((member) => (
                  <option key={member.id} value={member.userId}>
                    {member.fullName}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={providerName}
                onChange={(event) => setProviderName(event.target.value)}
                className={inputClass()}
              />
            )}
            {isEnterpriseAdmin && enterpriseFilterId && providerOptionsLoader && !isLoadingProviders ? (
              providerOptionsLoadFailed ? (
                <div className="mt-2 text-xs leading-5 text-[#52736a]" role="alert">
                  <p>{providerOptionsErrorCode === "PROVIDER_SUSPENDED"
                    ? t("services.providerSuspended")
                    : providerOptionsErrorCode === "ENTERPRISE_INACTIVE"
                      ? t("services.enterpriseInactive")
                      : providerOptionsErrorCode === "PROVIDER_NOT_APPROVED"
                        ? t("services.providerNotApproved")
                      : providerOptionsErrorCode === "PROVIDER_CHECK_UNAVAILABLE"
                        ? t("services.providerCheckUnavailable")
                        : providerOptionsErrorCode === "PROVIDER_FORBIDDEN"
                          ? t("services.providerForbidden")
                          : providerOptionsErrorCode === "ENTERPRISE_NOT_FOUND"
                            ? t("services.enterpriseNotFound")
                        : t("services.providerOptionsLoadFailed")}</p>
                  {providerOptionsErrorCode !== "PROVIDER_SUSPENDED" && providerOptionsErrorCode !== "ENTERPRISE_INACTIVE" && providerOptionsErrorCode !== "PROVIDER_NOT_APPROVED" ? (
                    <button type="button" onClick={() => setProviderOptionsRetryCount((value) => value + 1)} className="mt-1 font-semibold underline">
                      {t("services.retryEligibleProviders")}
                    </button>
                  ) : null}
                </div>
              ) : providerPreviouslyMissing ? (
                <p className="mt-2 text-xs leading-5 text-amber-800" role="status">
                  {t("services.savedProviderNoLongerEligible")}
                </p>
              ) : !providerUserId ? (
                <p className="mt-2 text-xs leading-5 text-[#52736a]" role="status">
                  {providerOptionsForSelect.length === 0
                    ? t("services.noEligibleProviders")
                    : t("services.providerAssignmentOptional")}
                </p>
              ) : null
            ) : null}
          </label>
          <label className="block">
            <FieldLabel>Delivery Mode</FieldLabel>
            <select
              value={deliveryMode}
              onChange={(event) => setDeliveryMode(resolveOptionValue(event.target.value, deliveryFormatOptions) as ServiceDeliveryMode | "")}
              className={inputClass()}
              disabled={isLoadingBookingSettings || !bookingSettingsLoaded}
            >
              <option value="">Select delivery mode</option>
              {deliveryFormatOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {hasAttemptedSubmit && deliveryModeError ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{deliveryModeError}</p> : null}
          </label>
          {deliveryMode === "in_person" || deliveryMode === "hybrid" ? (
            <label className="block md:col-span-2">
              <FieldLabel>Venue Instructions</FieldLabel>
              <textarea value={venueInstructions} onChange={(event) => setVenueInstructions(event.target.value)} disabled={!bookingSettingsLoaded} className="mt-1.5 min-h-24 w-full resize-none rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-3 text-sm text-[#06201c] outline-none focus:border-[#1f6a58] disabled:opacity-60" />
            </label>
          ) : null}
          <ServiceMeetingConfiguration
            deliveryMode={deliveryMode}
            autoGenerate={meetingAutoGenerate}
            meetingProvider={meetingProvider}
            meetingUrl={meetingUrl}
            meetingPasscode={meetingPasscode}
            meetingInstructions={meetingInstructions}
            providers={meetingProvidersQuery.data}
            providersPending={meetingProvidersQuery.isPending}
            providersError={meetingProvidersQuery.error}
            serviceSettings={serviceMeetingSettings}
            serviceSettingsLoaded={serviceMeetingSettingsLoaded && bookingSettingsLoaded}
            serviceSettingsError={serviceMeetingSettingsError}
            canEdit={canEditServiceMeetingSettings}
            allowAutomaticGeneration
            hasAttemptedSubmit={hasAttemptedSubmit}
            onAutoGenerateChange={setMeetingAutoGenerate}
            onMeetingProviderChange={setMeetingProvider}
            onMeetingUrlChange={setMeetingUrl}
            onMeetingPasscodeChange={setMeetingPasscode}
            onMeetingInstructionsChange={setMeetingInstructions}
          />
          <label className="block">
            <FieldLabel>Package Price</FieldLabel>
            <input
              type="text"
              value={packagePrice}
              onChange={(event) => setPackagePrice(event.target.value)}
              className={inputClass()}
            />
          </label>
          <label className="block">
            <FieldLabel>Currency</FieldLabel>
            <select
              value={currency}
              disabled={currenciesQuery.isPending || currenciesQuery.isError}
              onChange={(event) => setCurrency(resolveOptionValue(event.target.value, currencyOptions))}
              className={inputClass()}
            >
              <option value="">Select currency</option>
              {currency && !currencyOptions.some((option) => option.value === currency) ? (
                <option value={currency} disabled>{currency} — currently unavailable</option>
              ) : null}
              {currencyOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {currenciesQuery.isPending ? <span role="status" className="mt-1 block text-xs text-[#52736a]">Loading available currencies...</span> : null}
            {currenciesQuery.isError ? <span role="alert" className="mt-1 block text-xs text-[#b42318]">Available currencies couldn't be loaded. <button type="button" onClick={() => void currenciesQuery.refetch()} className="underline">Try again</button></span> : null}
            {!currenciesQuery.isPending && !currenciesQuery.isError && currenciesQuery.data && currencyOptions.length === 0 ? <span role="alert" className="mt-1 block text-xs text-[#b42318]">No currencies are currently available. Contact your administrator.</span> : null}
          </label>
          <label className="block">
            <FieldLabel>Tax class{taxClassesQuery.data?.require_tax_class && Number(servicePrice) > 0 ? " *" : ""}</FieldLabel>
            <select value={taxClass} disabled={taxClassesQuery.isPending || taxClassesQuery.isError} onChange={(event) => setTaxClass(event.target.value)} className={inputClass()}>
              <option value="">Select tax class</option>
              {taxClass && !taxClassOptions.some((option) => option.code === taxClass) ? <option value={taxClass}>Previously selected class unavailable</option> : null}
              {taxClassOptions.map((option) => (
                <option key={option.code} value={option.code}>{option.name}</option>
              ))}
            </select>
            {taxClassesQuery.isPending ? <span role="status" className="mt-1 block text-xs text-[#52736a]">Loading tax classes...</span> : null}
            {taxClassesQuery.isError ? <span role="alert" className="mt-1 block text-xs text-[#b42318]">Tax classes couldn't be loaded. <button type="button" onClick={() => void taxClassesQuery.refetch()} className="underline">Try again</button></span> : null}
          </label>
          <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 md:col-span-2">
            <p className="text-sm font-bold text-[#06201c]">Custom cancellation rules</p>
            {bookingSettingsError ? <p className="mt-1 text-xs font-semibold text-[#b42318]">{bookingSettingsError} Existing configuration was not replaced.</p> : null}
            {isLoadingBookingSettings ? <p className="mt-1 text-xs text-[#52736a]">Loading authorized cancellation and delivery settings...</p> : null}
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <label className="block"><FieldLabel>Free-cancellation window (hours)</FieldLabel><input type="number" min="0" max="2160" value={cancellationRules.freeCancellationHours} onChange={(event) => setCancellationRules((current) => ({ ...current, freeCancellationHours: event.target.value }))} disabled={!bookingSettingsLoaded} className={inputClass()} />{hasAttemptedSubmit && cancellationRulesValidation.fieldErrors.freeCancellationHours ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{cancellationRulesValidation.fieldErrors.freeCancellationHours}</p> : null}</label>
              <label className="block"><FieldLabel>Refund before cutoff (%)</FieldLabel><input type="number" min="0" max="100" value={cancellationRules.refundPercentBefore} onChange={(event) => setCancellationRules((current) => ({ ...current, refundPercentBefore: event.target.value }))} disabled={!bookingSettingsLoaded} className={inputClass()} />{hasAttemptedSubmit && cancellationRulesValidation.fieldErrors.refundPercentBefore ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{cancellationRulesValidation.fieldErrors.refundPercentBefore}</p> : null}</label>
              <label className="block"><FieldLabel>Refund after late request (%)</FieldLabel><input type="number" min="0" max="100" value={cancellationRules.refundPercentAfter} onChange={(event) => setCancellationRules((current) => ({ ...current, refundPercentAfter: event.target.value }))} disabled={!bookingSettingsLoaded} className={inputClass()} />{hasAttemptedSubmit && cancellationRulesValidation.fieldErrors.refundPercentAfter ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{cancellationRulesValidation.fieldErrors.refundPercentAfter}</p> : null}</label>
              <label className="block"><FieldLabel>Allow late cancellation requests</FieldLabel><select value={cancellationRules.allowRequestAfterWindow} onChange={(event) => setCancellationRules((current) => ({ ...current, allowRequestAfterWindow: event.target.value as ServiceCancellationRulesDraft["allowRequestAfterWindow"] }))} disabled={!bookingSettingsLoaded} className={inputClass()}><option value="">Choose an option</option><option value="true">Allow</option><option value="false">Do not allow</option></select>{hasAttemptedSubmit && cancellationRulesValidation.fieldErrors.allowRequestAfterWindow ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{cancellationRulesValidation.fieldErrors.allowRequestAfterWindow}</p> : null}</label>
            </div>
            <p className="mt-3 text-xs text-[#52736a]">{cancellationPolicySummary || formatCancellationRulesSummary(cancellationRulesValidation.rules)}</p>
            {cancellationRules.freeCancellationHours === "0" ? <p className="mt-1 text-xs text-[#b7791f]">A zero-hour window is preserved as entered; its cancellation behavior is determined by the backend.</p> : null}
          </div>
        </div>

        <div className="mt-5">
          <ServiceBannerImageField
            value={bannerImage}
            onChange={setBannerImage}
            onUploadingChange={setIsBannerUploading}
            uploadApiPath={serviceUploadsApiPath}
          />
        </div>

        <section className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="advanced-availability-title">
          <div>
            <h3 id="advanced-availability-title" className="text-lg font-bold text-[#06201c]">Advanced availability</h3>
            <p className="mt-1 text-sm text-[#52736a]">
              Leave either booking limit blank to use the platform default: 60 minutes notice and 60 days advance booking.
            </p>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="block">
              <FieldLabel>Minimum booking notice (minutes)</FieldLabel>
              <input
                type="number"
                min="0"
                step="1"
                value={minNoticeMinutes}
                onChange={(event) => setMinNoticeMinutes(event.target.value)}
                className={inputClass()}
                placeholder="Platform default (60)"
              />
              {hasAttemptedSubmit && minNoticeError ? <p role="alert" className="mt-1.5 text-xs font-semibold text-[#b42318]">{minNoticeError}</p> : null}
            </label>
            <label className="block">
              <FieldLabel>Maximum advance booking (days)</FieldLabel>
              <input
                type="number"
                min="0"
                step="1"
                value={maxAdvanceDays}
                onChange={(event) => setMaxAdvanceDays(event.target.value)}
                className={inputClass()}
                placeholder="Platform default (60)"
              />
              {hasAttemptedSubmit && maxAdvanceError ? <p role="alert" className="mt-1.5 text-xs font-semibold text-[#b42318]">{maxAdvanceError}</p> : null}
            </label>
          </div>

          <div className="mt-5 border-t border-[#edf3f0] pt-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-[#06201c]">Blocked date and time ranges</h4>
                <p className="mt-1 text-xs text-[#52736a]">Use explicit dates and times. Existing appointments are not cancelled or rescheduled automatically.</p>
              </div>
              <button
                type="button"
                onClick={() => setBlockedPeriods((current) => [...current, createEmptyBlockedPeriodDraft(`blocked-period-${Date.now()}`)])}
                className="rounded-full border border-[#1f6a58] px-4 py-2 text-sm font-bold text-[#1f6a58]"
              >
                Add blocked period
              </button>
            </div>
            {hasAttemptedSubmit && Object.values(blockedPeriodsValidation.fieldErrors).length > 0 ? (
              <p role="alert" className="mt-3 text-xs font-semibold text-[#b42318]">Complete or remove each blocked period before saving.</p>
            ) : null}
            <div className="mt-3 space-y-3">
              {blockedPeriods.length === 0 ? <p className="text-sm text-[#52736a]">No blocked periods configured.</p> : null}
              {blockedPeriods.map((period) => (
                <div key={period.id} className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3">
                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1.5fr_auto]">
                    <label className="block"><FieldLabel>Start date</FieldLabel><input type="date" value={period.startDate} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, startDate: event.target.value } : item))} className={inputClass()} /></label>
                    <label className="block"><FieldLabel>End date</FieldLabel><input type="date" value={period.endDate} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, endDate: event.target.value } : item))} className={inputClass()} /></label>
                    <label className="block"><FieldLabel>Start time</FieldLabel><input type="time" value={period.startTime} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, startTime: event.target.value } : item))} className={inputClass()} /></label>
                    <label className="block"><FieldLabel>End time</FieldLabel><input type="time" value={period.endTime} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, endTime: event.target.value } : item))} className={inputClass()} /></label>
                    <label className="block"><FieldLabel>Reason (optional)</FieldLabel><textarea value={period.reason} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, reason: event.target.value } : item))} className="mt-1.5 min-h-20 w-full resize-y rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]" placeholder="Provider unavailable" /></label>
                    <div className="flex items-end"><button type="button" onClick={() => setBlockedPeriods((current) => current.filter((item) => item.id !== period.id))} className="h-[46px] rounded-full border border-[#f3d0cb] px-4 text-sm font-semibold text-[#b42318]">Remove</button></div>
                  </div>
                  {hasAttemptedSubmit && blockedPeriodsValidation.fieldErrors[period.id] ? <p role="alert" className="mt-2 text-xs font-semibold text-[#b42318]">{blockedPeriodsValidation.fieldErrors[period.id]}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-lg font-bold text-[#06201c]">Weekly Schedule</h3>
            <p className="mt-1 text-sm text-[#52736a]">
              Set the days, hours, and slot length for this service.
            </p>
            {scheduleChanged ? (
              <p className="mt-2 rounded-xl border border-[#e8d9a8] bg-[#fffaf0] px-3 py-2 text-xs leading-5 text-[#805900]" role="status">
                Changing this Service&apos;s weekly schedule may affect future booking availability. Review existing appointments if you change the schedule.
              </p>
            ) : null}
            {hasAttemptedSubmit && serviceStatus && !weekdays.some((day) => day.enabled) ? (
              <p className="mt-2 text-xs font-semibold text-[#b42318]" role="alert">
                Enable at least one availability day before activating this service.
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            {weekdays.map((day, index) => (
              <div
                key={day.day}
                className="grid gap-3 rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-3 md:grid-cols-[1.1fr_1fr_1fr_1fr]"
              >
                <label className="flex h-[46px] items-center gap-3 text-sm font-bold text-[#06201c]">
                  <input
                    type="checkbox"
                    checked={day.enabled}
                    onChange={() =>
                      setWeekdays((current) =>
                        current.map((currentDay, currentIndex) =>
                          currentIndex === index
                            ? { ...currentDay, enabled: !currentDay.enabled }
                            : currentDay,
                        ),
                      )
                    }
                    className="h-4 w-4 accent-[#1f6a58]"
                  />
                  {day.day}
                </label>
                {day.enabled ? (
                  <>
                    <select
                      aria-label={`${day.day} start time`}
                      className={controlClass()}
                      value={day.startTime}
                      onChange={(event) =>
                        setWeekdays((current) =>
                          current.map((currentDay, currentIndex) =>
                            currentIndex === index
                              ? { ...currentDay, startTime: event.target.value }
                              : currentDay,
                          ),
                        )
                      }
                    >
                      {timeOptionsWithCurrentValue(day.startTime).map((time) => (
                        <option key={time.value} value={time.value}>
                          {time.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`${day.day} end time`}
                      className={controlClass()}
                      value={day.endTime}
                      onChange={(event) =>
                        setWeekdays((current) =>
                          current.map((currentDay, currentIndex) =>
                            currentIndex === index
                              ? { ...currentDay, endTime: event.target.value }
                              : currentDay,
                          ),
                        )
                      }
                    >
                      {timeOptionsWithCurrentValue(day.endTime).map((time) => (
                        <option key={time.value} value={time.value}>
                          {time.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`${day.day} slot length`}
                      className={controlClass()}
                      value={day.slotLength}
                      onChange={(event) =>
                        setWeekdays((current) =>
                          current.map((currentDay, currentIndex) =>
                            currentIndex === index
                              ? { ...currentDay, slotLength: event.target.value }
                              : currentDay,
                          ),
                        )
                      }
                    >
                      {[...new Set([...slotLengthOptions, day.slotLength])].map((option) => (
                        <option key={option} value={option}>
                          {option} min
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <div className="flex h-[46px] items-center text-sm text-[#8ca69e] md:col-span-3">
                    Not available
                  </div>
                )}
                {scheduleValidation.fieldErrors[day.day.toLowerCase()] ? (
                  <p className="text-xs font-semibold text-[#b42318] md:col-span-4" role="alert">
                    {scheduleValidation.fieldErrors[day.day.toLowerCase()]}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {currentAvailabilityImpactKey ? (
          <section className="mt-5 rounded-2xl border border-[#d7e5df] bg-[#f9fcfa] p-5" aria-labelledby="availability-impact-title">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 id="availability-impact-title" className="text-lg font-bold text-[#06201c]">Booking availability impact preview</h3>
                <p className="mt-1 text-sm text-[#52736a]">
                  Review the backend result before saving schedule, duration, capacity or blocked-period changes. The preview does not save the Service.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleAvailabilityImpactPreview()}
                disabled={isSubmitting}
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting && !hasCurrentAvailabilityImpact ? "Checking impact..." : hasCurrentAvailabilityImpact ? "Recheck Booking Impact" : "Check Booking Impact"}
              </button>
            </div>
            {availabilityImpactError ? <p role="alert" className="mt-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-3 py-2 text-sm font-semibold text-[#b42318]">{availabilityImpactError}</p> : null}
            {isSubmitting && !hasCurrentAvailabilityImpact ? <p role="status" className="mt-3 text-sm text-[#52736a]">Checking affected bookings...</p> : null}
            {!isSubmitting && !availabilityImpactError && !hasCurrentAvailabilityImpact ? <p className="mt-3 text-sm font-semibold text-[#805900]">This change needs a fresh impact preview before it can be saved.</p> : null}
            {hasCurrentAvailabilityImpact && availabilityImpact ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm font-bold text-[#06201c]">
                  {availabilityImpact.affected_count} existing booking{availabilityImpact.affected_count === 1 ? "" : "s"} affected
                </p>
                {availabilityImpact.note ? <p className="rounded-xl bg-white px-3 py-2 text-sm text-[#31594d]">{availabilityImpact.note}</p> : null}
                {availabilityImpact.bookings.length > 0 ? (
                  <ul className="space-y-2">
                    {availabilityImpact.bookings.map((booking) => (
                      <li key={booking.id} className="rounded-xl border border-[#e1ebe6] bg-white p-3 text-sm">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="font-bold text-[#06201c]">{booking.reference}</p>
                          <span className="text-xs font-semibold text-[#52736a]">{booking.participants} participant{booking.participants === 1 ? "" : "s"}</span>
                        </div>
                        <p className="mt-1 text-[#31594d]">{booking.customer_name} · {booking.starts_at}</p>
                        <p className="mt-1 text-xs text-[#52736a]">Status: {booking.status} · Stage: {booking.stage} · Payment: {booking.payment_status}</p>
                        {booking.reasons.length > 0 ? <p className="mt-1 text-xs font-semibold text-[#805900]">Reasons: {booking.reasons.join(", ")}</p> : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-bold text-[#06201c]">Additional Attributes</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Update custom attributes for this service.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCustomAttributes((current) => [...current, createAttributeRow()])}
              className="h-[46px] rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#1f6a58]"
            >
              + Add Attribute
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {customAttributes.length === 0 ? (
              <p className="text-sm text-[#52736a]">No additional attributes</p>
            ) : (
              customAttributes.map((attribute, index) => (
                <div
                  key={attribute.id || `new-${index}`}
                  className={`grid gap-3 rounded-2xl border p-4 lg:grid-cols-[1fr_1fr_180px_auto] ${
                    attribute.isDeleted
                      ? "border-[#f3d0cb] bg-[#fff6f5] opacity-75"
                      : "border-[#edf3f0] bg-[#f9fcfa]"
                  }`}
                >
                  <label className="block">
                    <FieldLabel>Attribute Name</FieldLabel>
                    <input
                      type="text"
                      value={attribute.attribute_name}
                      onChange={(event) =>
                        setCustomAttributes((current) =>
                          current.map((item) =>
                            item === attribute
                              ? { ...item, attribute_name: event.target.value, isDeleted: false }
                              : item,
                          ),
                        )
                      }
                      className={inputClass()}
                      disabled={attribute.isDeleted}
                      placeholder="Example"
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Attribute Value</FieldLabel>
                    <input
                      type="text"
                      value={attribute.attribute_value}
                      onChange={(event) =>
                        setCustomAttributes((current) =>
                          current.map((item) =>
                            item === attribute
                              ? { ...item, attribute_value: event.target.value, isDeleted: false }
                              : item,
                          ),
                        )
                      }
                      className={inputClass()}
                      disabled={attribute.isDeleted}
                      placeholder="Value"
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Attribute Type</FieldLabel>
                    <select
                      className={inputClass()}
                      value={attribute.attribute_type}
                      onChange={(event) =>
                        setCustomAttributes((current) =>
                          current.map((item) =>
                            item === attribute
                              ? { ...item, attribute_type: event.target.value, isDeleted: false }
                              : item,
                          ),
                        )
                      }
                      disabled={attribute.isDeleted}
                    >
                      {["text", "number", "boolean", "date"].map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (attribute.id) {
                          setCustomAttributes((current) =>
                            current.map((item) =>
                              item === attribute
                                ? { ...item, isDeleted: !item.isDeleted }
                                : item,
                            ),
                          );
                          return;
                        }

                        setCustomAttributes((current) =>
                          current.filter((item) => item !== attribute),
                        );
                      }}
                      className={`h-[46px] rounded-full border px-4 text-sm font-semibold ${
                        attribute.isDeleted
                          ? "border-[#d7e5df] text-[#1f6a58]"
                          : "border-[#f3d0cb] text-[#b42318]"
                      }`}
                    >
                      {attribute.isDeleted ? "Undo Remove" : "Remove"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {error ? (
          <p className="mt-4 text-sm font-semibold text-[#b42318]">{error}</p>
        ) : null}
      </section>
    </>
  );
}
