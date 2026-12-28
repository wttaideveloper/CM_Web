"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

import { createDynamicAttribute } from "@ihp/attributes";
import { getEnterpriseLocations, getEnterprises, type EnterpriseDto, type EnterpriseLocationDto } from "@ihp/enterprises";
import { MoneyCell } from "@ihp/ui";
import { getTaxClassCatalog, listCurrencies } from "@ihp/commerce";

import { createService } from "../services/service.service";
import { updateServiceMeetingSettings } from "../service-meeting.service";
import { isServiceMeetingProvider, type ServiceMeetingSettingsUpdate } from "../service-meeting.models";
import { SERVICE_CATEGORY_OPTIONS } from "../constants/service-category-options";
import {
  buildServiceAvailabilitySchedule,
  buildServiceScheduleReviewRows,
  buildServiceBlockedPeriods,
  createEmptyBlockedPeriodDraft,
  parseNullableNonNegativeInteger,
  parseOptionalMaxParticipants,
  createEmptyCancellationRulesDraft,
  formatCancellationRulesSummary,
  validateCancellationRules,
  validateMeetingInstructions,
  validateMeetingProvider,
  validateMeetingUrl,
  validateMaxParticipants,
  validateOptionalNonNegativeInteger,
  validateServiceBlockedPeriods,
  validateServiceDeliveryMode,
  validateServiceDuration,
  validateServicePrice,
  validateServiceSchedule,
  type ServiceScheduleDraft,
  type ServiceBlockedPeriodDraft,
  type ServiceCancellationRulesDraft,
} from "../service-validation";
import { ServiceBannerImageField } from "./ServiceBannerImageField";
import { ServiceBannerImage } from "./ServiceBannerImage";
import { serviceMediaCopy } from "../service-media-copy.en";
import { buildServiceCreationApprovalPayload, serviceApprovalCopy } from "../service-approval";
import type {
  ServiceCreateScreenProps,
  ServiceProviderOption,
} from "../types/service-screen-config.types";
import type { ServiceDeliveryMode } from "../types/service.types";
import { ServiceMeetingConfiguration, useServiceMeetingProviders } from "./ServiceMeetingConfiguration";

const tabs = ["Service Info", "Pricing", "Availability", "Review"];

type WeekdaySchedule = ServiceScheduleDraft;

const initialWeekdays: WeekdaySchedule[] = [
  { day: "Monday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
  { day: "Tuesday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
  { day: "Wednesday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
  { day: "Thursday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
  { day: "Friday", enabled: true, startTime: "09:00", endTime: "18:00", slotLength: "60" },
  { day: "Saturday", enabled: false, startTime: "09:00", endTime: "18:00", slotLength: "60" },
  { day: "Sunday", enabled: false, startTime: "09:00", endTime: "18:00", slotLength: "60" },
];

function generateHourlyTimeOptions() {
  const options: { value: string; label: string }[] = [];

  for (let hour = 0; hour < 24; hour++) {
    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;
    options.push({
      value: `${hour.toString().padStart(2, "0")}:00`,
      label: `${displayHour.toString().padStart(2, "0")}:00 ${period}`,
    });
  }

  return options;
}

const timeOptions = generateHourlyTimeOptions();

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

const serviceDurationOptions = ["30", "60"] as const;

function resolveOptionValue(value: string, options: { value: string; label: string }[]) {
  const normalized = value.trim().toLowerCase();
  const match = options.find(
    (option) =>
      option.value.toLowerCase() === normalized || option.label.toLowerCase() === normalized,
  );

  return match?.value ?? "";
}

function resolveOptionLabel(value: string, options: { value: string; label: string }[]) {
  return options.find((option) => option.value === value)?.label || value || "Not provided";
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-bold text-[#06201c]">{children}</span>;
}

function ScheduleReviewValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{label}</p>
      <p className="mt-1 font-semibold text-[#06201c]">{value || "Not provided"}</p>
    </div>
  );
}

function controlClass() {
  return "h-[46px] w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]";
}

function inputClass() {
  return `mt-1.5 ${controlClass()}`;
}

function selectClass() {
  return inputClass();
}

function scheduleSelectClass() {
  return controlClass();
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

function formatReviewBookingLimit(value: string, unit: string, defaultValue: number) {
  const normalized = value.trim();
  return normalized ? `${normalized} ${unit} (configured)` : `${defaultValue} ${unit} (platform default)`;
}

type EnterpriseOption = Pick<
  EnterpriseDto,
  "id" | "business_legal_name" | "business_short_name" | "name"
>;

type LocationOption = Pick<EnterpriseLocationDto, "id" | "location_name" | "city" | "state">;

type CustomAttributeRow = {
  id: string;
  attribute_name: string;
  attribute_value: string;
  attribute_type: string;
};

function createAttributeRow(): CustomAttributeRow {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    attribute_name: "",
    attribute_value: "",
    attribute_type: "text",
  };
}

export default function ServiceCreateScreen({
  mode = "super-admin",
  redirectTo,
  enterpriseId: ownerEnterpriseId,
  enterpriseName: ownerEnterpriseName,
  tenantId: ownerTenantId,
  providerOptionsLoader,
  meetingProvidersLoader,
  enterprisesLoader = getEnterprises,
  enterpriseLocationsLoader = getEnterpriseLocations,
  serviceApiBase,
  serviceUploadsApiPath,
}: ServiceCreateScreenProps = {}) {
  const router = useRouter();
  const { t } = useTranslation("physicianOnboarding");
  const currenciesQuery = useQuery({ queryKey: ["service-currencies"], queryFn: () => listCurrencies(), retry: false, staleTime: 30_000 });
  const currencyOptions: { value: string; label: string }[] = currenciesQuery.data?.items?.filter((currency) => currency.is_active).map((currency) => ({ value: currency.code, label: currency.code })) ?? [];
  const isEnterpriseAdmin = mode === "enterprise-admin";
  const showLegacyBookingApprovalSetting = !isEnterpriseAdmin;
  const [activeTab, setActiveTab] = useState(tabs[0]);
  const [weekdays, setWeekdays] = useState(initialWeekdays);
  const [enterpriseId, setEnterpriseId] = useState(() =>
    isEnterpriseAdmin ? ownerEnterpriseId ?? "" : "",
  );
  const [serviceName, setServiceName] = useState("");
  const [serviceDescription, setServiceDescription] = useState("");
  const [serviceCategory, setServiceCategory] = useState("IT Services");
  const [servicePrice, setServicePrice] = useState("");
  const [duration, setDuration] = useState("");
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [maxParticipants, setMaxParticipants] = useState("");
  const [minNoticeMinutes, setMinNoticeMinutes] = useState("");
  const [maxAdvanceDays, setMaxAdvanceDays] = useState("");
  const [blockedPeriods, setBlockedPeriods] = useState<ServiceBlockedPeriodDraft[]>([]);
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
  const meetingAutoGenerateTouched = useRef(false);
  const [packagePrice, setPackagePrice] = useState("");
  const [currency, setCurrency] = useState("");
  const [taxClass, setTaxClass] = useState("");
  const taxClassesQuery = useQuery({ queryKey: ["commerce-tax-class-catalog"], queryFn: () => getTaxClassCatalog(), retry: false, staleTime: 30_000 });
  const taxClassOptions = taxClassesQuery.data?.items ?? [];
  const [cancellationPolicy, setCancellationPolicy] = useState("");
  const [cancellationRules, setCancellationRules] = useState<ServiceCancellationRulesDraft>(() => createEmptyCancellationRulesDraft());
  const [customAttributes, setCustomAttributes] = useState<CustomAttributeRow[]>([]);
  const [enterpriseOptions, setEnterpriseOptions] = useState<EnterpriseOption[]>([]);
  const [locationOptions, setLocationOptions] = useState<LocationOption[]>([]);
  const [isLoadingEnterprises, setIsLoadingEnterprises] = useState(true);
  const [isLoadingLocations, setIsLoadingLocations] = useState(false);
  const [providerMembers, setProviderMembers] = useState<ServiceProviderOption[]>([]);
  const [isLoadingProviders, setIsLoadingProviders] = useState(
    isEnterpriseAdmin && Boolean(providerOptionsLoader),
  );
  const [providerOptionsLoadFailed, setProviderOptionsLoadFailed] = useState(false);
  const [providerOptionsErrorCode, setProviderOptionsErrorCode] = useState<string | null>(null);
  const [providerOptionsRetryCount, setProviderOptionsRetryCount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationId, setLocationId] = useState("");
  const [locationError, setLocationError] = useState<string | null>(null);
  const [bannerImage, setBannerImage] = useState<string | null>(null);
  const [isBannerUploading, setIsBannerUploading] = useState(false);

  const meetingProvidersQuery = useServiceMeetingProviders(isEnterpriseAdmin ? meetingProvidersLoader : undefined);

  useEffect(() => {
    if (!meetingProvidersQuery.data || meetingAutoGenerateTouched.current) return;
    setMeetingAutoGenerate(meetingProvidersQuery.data.auto_generate);
  }, [meetingProvidersQuery.data]);

  const selectedEnterprise = enterpriseOptions.find((enterprise) => enterprise.id === enterpriseId);
  const availabilityStatus = weekdays.some((day) => day.enabled);
  const trimmedServicePrice = servicePrice.trim();
  const trimmedDuration = duration.trim();
  const parsedServicePrice = Number(trimmedServicePrice);
  const parsedDuration = Number(trimmedDuration);
  const servicePriceError = validateServicePrice(servicePrice);
  const serviceDurationError = validateServiceDuration(duration);
  const cancellationRulesValidation = validateCancellationRules(cancellationRules);
  const deliveryModeError = validateServiceDeliveryMode(deliveryMode);
  const isVirtualMeetingMode = deliveryMode === "virtual" || deliveryMode === "hybrid";
  const meetingUrlError = validateMeetingUrl(meetingUrl);
  const meetingProviderError = validateMeetingProvider(meetingProvider);
  const meetingInstructionsError = validateMeetingInstructions(meetingInstructions);
  const meetingConfigurationError = isVirtualMeetingMode ? meetingUrlError || meetingProviderError || meetingInstructionsError : null;
  const isServicePriceValid = !servicePriceError;
  const isServiceDurationValid = !serviceDurationError;
  const availabilitySchedule = buildServiceAvailabilitySchedule(weekdays);
  const scheduleValidation = validateServiceSchedule(availabilitySchedule);
  const maxParticipantsError = validateMaxParticipants(maxParticipants);
  const minNoticeError = validateOptionalNonNegativeInteger(minNoticeMinutes, "Minimum booking notice");
  const maxAdvanceError = validateOptionalNonNegativeInteger(maxAdvanceDays, "Maximum advance booking period");
  const blockedPeriodsValidation = validateServiceBlockedPeriods(blockedPeriods);
  const availabilityError = availabilityStatus
    ? null
    : "Enable at least one availability day before publishing this service.";
  const reviewComplete =
    Boolean(enterpriseId.trim()) &&
    Boolean(serviceName.trim()) &&
    Boolean(serviceDescription.trim()) &&
    Boolean(serviceCategory.trim()) &&
    isServicePriceValid &&
    isServiceDurationValid &&
    scheduleValidation.isValid &&
    !maxParticipantsError &&
    !minNoticeError &&
    !maxAdvanceError &&
    blockedPeriodsValidation.isValid &&
    !availabilityError;

  const reviewEnterpriseName =
    (isEnterpriseAdmin
      ? ownerEnterpriseName || "Unnamed Enterprise"
      : selectedEnterprise?.business_legal_name ||
        selectedEnterprise?.business_short_name ||
        selectedEnterprise?.name ||
        "Unnamed Enterprise");
  const selectedLocation = locationOptions.find((location) => location.id === locationId);
  const reviewDeliveryFormat = resolveOptionLabel(deliveryMode, deliveryFormatOptions);
  const reviewCurrency = resolveOptionLabel(currency, currencyOptions);
  const reviewCancellationPolicy = cancellationRulesValidation.rules
    ? formatCancellationRulesSummary(cancellationRulesValidation.rules)
    : "No custom rules configured; backend defaults may apply.";
  const reviewScheduleRows = buildServiceScheduleReviewRows(weekdays);
  const reviewLocationName = selectedLocation
    ? [
        selectedLocation.location_name?.trim(),
        [selectedLocation.city, selectedLocation.state].filter(Boolean).join(", "),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const reviewCustomAttributes = customAttributes.filter(
    (attribute) => attribute.attribute_name.trim() && attribute.attribute_value.trim(),
  );
  const reviewMaxParticipants = maxParticipants.trim() || "Not provided";
  const reviewMinNotice = formatReviewBookingLimit(minNoticeMinutes, "minutes", 60);
  const reviewMaxAdvance = formatReviewBookingLimit(maxAdvanceDays, "days", 60);
  const reviewBlockedPeriods = buildServiceBlockedPeriods(blockedPeriods);

  async function fetchEnterprises() {
    if (isEnterpriseAdmin) {
      if (!ownerEnterpriseId) {
        setEnterpriseOptions([]);
        setEnterpriseId("");
        setError("No enterprise is linked to this organization yet.");
        setIsLoadingEnterprises(false);
        return;
      }

      setEnterpriseOptions([
        {
          id: ownerEnterpriseId,
          business_legal_name: ownerEnterpriseName ?? "",
          business_short_name: ownerEnterpriseName ?? "",
          name: ownerEnterpriseName ?? "",
        },
      ]);
      setEnterpriseId(ownerEnterpriseId);
      setIsLoadingEnterprises(false);
      return;
    }

    const trimmedCancellationPolicy = optionalText(cancellationPolicy);
    try {
      setIsLoadingEnterprises(true);
      setError(null);

      const data = await enterprisesLoader();
      setEnterpriseOptions(data);
      setEnterpriseId((current) => current || data[0]?.id || "");
    } catch (fetchError) {
      setError("Enterprise information couldn't be loaded. Please try again.");
      setEnterpriseOptions([]);
    } finally {
      setIsLoadingEnterprises(false);
    }
  }

  async function fetchLocations(nextEnterpriseId: string) {
    if (!nextEnterpriseId) {
      setLocationOptions([]);
      setLocationId("");
      setLocationError(null);
      return;
    }

    const trimmedCancellationPolicy = optionalText(cancellationPolicy);
    try {
      setIsLoadingLocations(true);
      setLocationError(null);
      setLocationOptions([]);

      const data = await enterpriseLocationsLoader(nextEnterpriseId);
      setLocationOptions(data);
    } catch (fetchError) {
      setLocationOptions([]);
      setLocationError("Location information couldn't be loaded. Please try again.");
    } finally {
      setIsLoadingLocations(false);
    }
  }

  useEffect(() => {
    void fetchEnterprises();
  }, [isEnterpriseAdmin, ownerEnterpriseId, ownerEnterpriseName]);

  useEffect(() => {
    setLocationId("");
    void fetchLocations(enterpriseId.trim());
  }, [enterpriseId]);

  useEffect(() => {
    const resolvedEnterpriseId = enterpriseId.trim();
    if (!isEnterpriseAdmin || !providerOptionsLoader || !resolvedEnterpriseId) {
      setProviderMembers([]);
      setProviderOptionsLoadFailed(false);
      setProviderOptionsErrorCode(null);
      setProviderUserId("");
      setProviderName("");
      return;
    }

    let cancelled = false;
    setIsLoadingProviders(true);
    setProviderOptionsLoadFailed(false);
    setProviderOptionsErrorCode(null);
    setProviderMembers([]);
    setProviderUserId("");
    setProviderName("");

    void providerOptionsLoader(resolvedEnterpriseId)
      .then((members) => {
        if (!cancelled) {
          setProviderMembers(members);
          if (members.length === 1 && members[0].businessType === "individual_provider") {
            setProviderUserId(members[0].userId);
            setProviderName(members[0].fullName);
          }
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setProviderMembers([]);
          setProviderOptionsLoadFailed(true);
          setProviderOptionsErrorCode(caught instanceof Error ? caught.message : null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingProviders(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isEnterpriseAdmin, providerOptionsLoader, providerOptionsRetryCount, enterpriseId]);

  useEffect(() => {
    if (!serviceDurationOptions.includes(duration as (typeof serviceDurationOptions)[number])) {
      return;
    }

    setWeekdays((current) =>
      current.map((day) => ({
        ...day,
        slotLength: duration,
      })),
    );
  }, [duration]);

  async function handleCreate() {
    setHasAttemptedSubmit(true);
    const trimmedEnterpriseId = enterpriseId.trim();
    const trimmedTenantId = ownerTenantId?.trim();
    const trimmedServiceName = serviceName.trim();
    const trimmedServiceDescription = serviceDescription.trim();
    const trimmedServiceCategory = serviceCategory.trim();
    const parsedPrice = Number(servicePrice.trim());
    const parsedMinutes = Number(duration.trim());
    const parsedMaxParticipants = parseOptionalMaxParticipants(maxParticipants);
    const parsedMinNoticeMinutes = parseNullableNonNegativeInteger(minNoticeMinutes);
    const parsedMaxAdvanceDays = parseNullableNonNegativeInteger(maxAdvanceDays);
    const trimmedProviderName = optionalText(providerName);
    const trimmedProviderUserId = optionalText(providerUserId);
    const parsedPackagePrice = optionalNumber(packagePrice);
    const trimmedCurrency = optionalText(currency);

    if (
      !trimmedEnterpriseId ||
      !trimmedServiceName ||
      !trimmedServiceDescription ||
      !trimmedServiceCategory ||
      servicePriceError ||
      serviceDurationError ||
      !scheduleValidation.isValid ||
      maxParticipantsError ||
      minNoticeError ||
      maxAdvanceError ||
      !blockedPeriodsValidation.isValid ||
      availabilityError ||
      !cancellationRulesValidation.isValid ||
      deliveryModeError ||
      meetingConfigurationError ||
      (isEnterpriseAdmin && !trimmedTenantId)
    ) {
      setError(
        servicePriceError ||
          serviceDurationError ||
          maxParticipantsError ||
          minNoticeError ||
          maxAdvanceError ||
          Object.values(blockedPeriodsValidation.fieldErrors)[0] ||
          availabilityError ||
          Object.values(cancellationRulesValidation.fieldErrors)[0] ||
          deliveryModeError ||
          meetingConfigurationError ||
          Object.values(scheduleValidation.fieldErrors)[0] ||
          "Please complete all required service fields before creating.",
      );
      return;
    }

    if (parsedPrice > 0) {
      if (!taxClassesQuery.data || taxClassesQuery.isError || taxClassesQuery.isPending) {
        setError("Tax requirements couldn't be checked. Try again before creating this paid service.");
        return;
      }
      if (taxClassesQuery.data.require_tax_class && !taxClass.trim()) {
        setError("Choose a tax class before creating this paid service.");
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

    if (isSubmitting) {
      return;
    }

    if (isBannerUploading) {
      setError(serviceMediaCopy.createPending);
      return;
    }

    const trimmedCancellationPolicy = optionalText(cancellationPolicy);
    try {
      setIsSubmitting(true);
      setError(null);

      const createdService = await createService({
        ...(isEnterpriseAdmin && trimmedTenantId ? { tenant_id: trimmedTenantId } : {}),
        ...(isEnterpriseAdmin ? { is_consultation: isConsultation } : {}),
        enterprise_id: trimmedEnterpriseId,
        ...(locationId.trim() ? { location_id: locationId.trim() } : {}),
        service_name: trimmedServiceName,
        service_description: trimmedServiceDescription,
        service_category: trimmedServiceCategory,
        service_price: parsedPrice,
        duration: parsedMinutes,
        availability_status: availabilityStatus,
        service_status: true,
        ...buildServiceCreationApprovalPayload(mode, requiresApproval),
        ...(parsedMaxParticipants !== undefined ? { max_participants: parsedMaxParticipants } : {}),
        min_notice_minutes: parsedMinNoticeMinutes === undefined ? null : parsedMinNoticeMinutes,
        max_advance_days: parsedMaxAdvanceDays === undefined ? null : parsedMaxAdvanceDays,
        blocked_periods: buildServiceBlockedPeriods(blockedPeriods),
        ...(trimmedProviderName ? { provider_name: trimmedProviderName } : {}),
        ...(trimmedProviderUserId ? { provider_user_id: trimmedProviderUserId } : {}),
        ...(deliveryMode ? { delivery_modes: [deliveryMode] } : {}),
        ...(deliveryMode === "in_person" || deliveryMode === "hybrid"
          ? { venue_instructions: optionalText(venueInstructions) ?? null }
          : {}),
        ...(deliveryMode === "virtual" || deliveryMode === "hybrid"
          ? {
              meeting_provider: optionalText(meetingProvider) ?? null,
              meeting_url: optionalText(meetingUrl) ?? null,
              meeting_passcode: optionalText(meetingPasscode) ?? null,
              meeting_instructions: optionalText(meetingInstructions) ?? null,
            }
          : {}),
        ...(parsedPackagePrice !== undefined ? { package_price: parsedPackagePrice } : {}),
        ...(trimmedCurrency ? { currency: trimmedCurrency } : {}),
        ...(taxClass.trim() ? { tax_class: taxClass.trim() } : {}),
        ...(trimmedCancellationPolicy ? { cancellation_policy: trimmedCancellationPolicy } : {}),
        ...(cancellationRulesValidation.rules ? { cancellation_rules: cancellationRulesValidation.rules } : {}),
        banner_image: bannerImage,
        availability_schedule: availabilitySchedule,
      }, serviceApiBase);

      if (isEnterpriseAdmin && isVirtualMeetingMode && meetingAutoGenerate) {
        const meetingSettingsUpdate: ServiceMeetingSettingsUpdate = {
          provider: isServiceMeetingProvider(meetingProvider) ? meetingProvider : null,
          auto_generate: true,
          manual_link: optionalText(meetingUrl) ?? null,
          manual_passcode: optionalText(meetingPasscode) ?? null,
          manual_instructions: optionalText(meetingInstructions) ?? null,
        };

        try {
          await updateServiceMeetingSettings(createdService.id, meetingSettingsUpdate);
        } catch (meetingError) {
          throw new Error(
            meetingError instanceof Error
              ? `Service created, but automatic meeting settings could not be saved: ${meetingError.message}`
              : "Service created, but automatic meeting settings could not be saved.",
          );
        }
      }

      const attributeOperations = customAttributes
        .filter(
          (attribute) => attribute.attribute_name.trim() && attribute.attribute_value.trim(),
        )
        .map((attribute) =>
          createDynamicAttribute({
            entity_type: "service",
            entity_id: createdService.id,
            attribute_name: attribute.attribute_name.trim(),
            attribute_value: attribute.attribute_value.trim(),
            attribute_type: attribute.attribute_type,
          }),
        );

      if (attributeOperations.length > 0) {
        const results = await Promise.allSettled(attributeOperations);
        const hasAttributeFailure = results.some((result) => result.status === "rejected");

        if (hasAttributeFailure) {
          setError("Service was created, but some additional attributes could not be saved.");
        }
      }

      router.push(redirectTo || (isEnterpriseAdmin ? "/admin/services" : "/services"));
    } catch (submitError) {
      console.error(submitError);
      setError("The service couldn't be created. Please check the details and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleContinue() {
    const currentIndex = tabs.indexOf(activeTab);

    if (currentIndex < tabs.length - 1) {
      setActiveTab(tabs[currentIndex + 1]);
      return;
    }

    void handleCreate();
  }

  return (
    <>
      <div className="flex items-start gap-3">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.push(redirectTo || (isEnterpriseAdmin ? "/admin/services" : "/services"))}
          className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border border-[#d7e5df] text-[#52736a]"
        >
          &larr;
        </button>
        <div>
          <h2 className="text-2xl font-bold text-[#06201c]">Create Service</h2>
          <p className="mt-1 text-sm text-[#52736a]">Add a new bookable service</p>
        </div>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto rounded-2xl border border-[#e1ebe6] bg-white p-2 shadow-sm">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`h-10 whitespace-nowrap rounded-xl px-4 text-sm font-bold ${
              activeTab === tab
                ? "bg-[#e9f4ee] text-[#1f6a58]"
                : "text-[#52736a] hover:bg-[#f4faf7]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <section className="mt-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        {activeTab === "Service Info" ? (
          <>
            <div className="mb-4">
              <h3 className="text-lg font-bold text-[#06201c]">Service Information</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Define the service, delivery details, and booking basics.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <FieldLabel>Service Name*</FieldLabel>
                <input
                  type="text"
                  placeholder="Personal Training Session"
                  value={serviceName}
                  onChange={(event) => setServiceName(event.target.value)}
                  className={inputClass()}
                />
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
                <FieldLabel>Category*</FieldLabel>
                <select
                  className={selectClass()}
                  value={serviceCategory}
                  onChange={(event) => setServiceCategory(event.target.value)}
                >
                  {SERVICE_CATEGORY_OPTIONS.map(
                    (option) => (
                      <option key={option}>{option}</option>
                    ),
                  )}
                </select>
              </label>
              <label className="block">
                <FieldLabel>Enterprise*</FieldLabel>
                {isEnterpriseAdmin ? (
                  <input
                    type="text"
                    value={ownerEnterpriseName || "Unnamed Enterprise"}
                    readOnly
                    className={selectClass()}
                  />
                ) : (
                  <select
                    className={selectClass()}
                    value={enterpriseId}
                    onChange={(event) => setEnterpriseId(event.target.value)}
                    disabled={isLoadingEnterprises || enterpriseOptions.length === 0}
                  >
                    <option value="">
                      {isLoadingEnterprises ? "Loading enterprises..." : "Select enterprise"}
                    </option>
                    {enterpriseOptions.map((enterprise) => (
                      <option key={enterprise.id} value={enterprise.id}>
                        {enterprise.business_legal_name ||
                          enterprise.business_short_name ||
                          enterprise.name ||
                          "Unnamed Enterprise"}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              {deliveryMode !== "virtual" ? <label className="block">
                <FieldLabel>Location</FieldLabel>
                <select
                  className={selectClass()}
                  value={locationId}
                  onChange={(event) => setLocationId(event.target.value)}
                  disabled={
                    !enterpriseId.trim() ||
                    isLoadingLocations ||
                    locationOptions.length === 0 ||
                    Boolean(locationError)
                  }
                >
                  <option value="">
                    {!enterpriseId.trim()
                      ? "Select enterprise first"
                      : isLoadingLocations
                        ? "Loading locations..."
                        : locationOptions.length === 0
                          ? "No locations available"
                          : "Select location"}
                  </option>
                  {locationOptions.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.location_name ||
                        [location.city, location.state].filter(Boolean).join(", ") ||
                        "Unnamed Location"}
                    </option>
                  ))}
                </select>
                {locationError ? (
                  <p className="mt-1.5 text-xs font-medium text-[#b42318]">{locationError}</p>
                ) : null}
              </label> : null}
              <label className="block">
                <FieldLabel>Duration (minutes)*</FieldLabel>
                <select
                  className={selectClass()}
                  value={duration}
                  onChange={(event) => setDuration(event.target.value)}
                >
                  <option value="">Select duration</option>
                  {serviceDurationOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {hasAttemptedSubmit && serviceDurationError ? (
                  <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">
                    {serviceDurationError}
                  </p>
                ) : null}
              </label>
              <label className="block">
                <FieldLabel>Max Participants</FieldLabel>
                <input
                  type="text"
                  placeholder="1"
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
              {showLegacyBookingApprovalSetting ? <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 md:col-span-2">
                <label htmlFor="service-booking-approval" className="flex cursor-pointer items-start gap-3">
                  <input
                    id="service-booking-approval"
                    type="checkbox"
                    checked={requiresApproval}
                    onChange={(event) => setRequiresApproval(event.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-[#b8cec5] text-[#1f6a58] focus:ring-[#1f6a58]"
                  />
                  <span>
                    <span className="block text-sm font-bold text-[#06201c]">{serviceApprovalCopy.label}</span>
                    <span className="mt-1 block text-xs leading-5 text-[#52736a]">{serviceApprovalCopy.description}</span>
                  </span>
                </label>
              </div> : null}
              <label className="block">
                <FieldLabel>Provider/Instructor</FieldLabel>
                {isEnterpriseAdmin ? (
                  <select
                    className={selectClass()}
                    value={providerUserId}
                    onChange={(event) => {
                      const selectedMember = providerMembers.find((member) => member.userId === event.target.value);
                      setProviderUserId(event.target.value);
                      setProviderName(selectedMember?.fullName ?? "");
                    }}
                    disabled={isLoadingProviders || providerMembers.length === 0}
                  >
                    <option value="">
                      {isLoadingProviders
                        ? t("services.loadingEligibleProviders")
                        : providerOptionsLoadFailed
                          ? t("services.providerOptionsUnavailable")
                          : providerMembers.length === 0
                            ? t("services.noEligibleProvidersOption")
                            : t("services.selectProvider")}
                    </option>
                    {providerMembers.map((member) => (
                      <option key={member.id} value={member.userId}>
                        {member.fullName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="Sarah Jones"
                    value={providerName}
                    onChange={(event) => setProviderName(event.target.value)}
                    className={inputClass()}
                  />
                )}
                {isEnterpriseAdmin && providerOptionsLoader && !isLoadingProviders ? (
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
                  ) : !providerUserId ? (
                    <p className="mt-2 text-xs leading-5 text-[#52736a]" role="status">
                      {providerMembers.length === 0
                        ? t("services.noEligibleProviders")
                        : t("services.providerAssignmentOptional")}
                    </p>
                  ) : null
                ) : null}
              </label>
              <label className="block">
                <FieldLabel>Delivery Mode</FieldLabel>
                <select
                  className={selectClass()}
                  value={deliveryMode}
                  onChange={(event) =>
                    setDeliveryMode(resolveOptionValue(event.target.value, deliveryFormatOptions) as ServiceDeliveryMode | "")
                  }
                >
                  <option value="">Select delivery mode</option>
                  {deliveryFormatOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {hasAttemptedSubmit && deliveryModeError ? (
                  <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{deliveryModeError}</p>
                ) : null}
              </label>
              {deliveryMode === "in_person" || deliveryMode === "hybrid" ? (
                <label className="block md:col-span-2">
                  <FieldLabel>Venue Instructions</FieldLabel>
                  <textarea
                    value={venueInstructions}
                    onChange={(event) => setVenueInstructions(event.target.value)}
                    className="mt-1.5 min-h-24 w-full resize-none rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                    placeholder="Arrival or access instructions"
                  />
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
                serviceSettingsLoaded
                canEdit
                allowAutomaticGeneration={isEnterpriseAdmin}
                hasAttemptedSubmit={hasAttemptedSubmit}
                onAutoGenerateChange={(value) => { meetingAutoGenerateTouched.current = true; setMeetingAutoGenerate(value); }}
                onMeetingProviderChange={setMeetingProvider}
                onMeetingUrlChange={setMeetingUrl}
                onMeetingPasscodeChange={setMeetingPasscode}
                onMeetingInstructionsChange={setMeetingInstructions}
              />
              <label className="block md:col-span-2">
                <FieldLabel>Description*</FieldLabel>
                <textarea
                  placeholder="Describe the service experience, outcomes, and requirements."
                  value={serviceDescription}
                  onChange={(event) => setServiceDescription(event.target.value)}
                  className="mt-1.5 min-h-24 w-full resize-none rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                />
              </label>
              <ServiceBannerImageField
                value={bannerImage}
                onChange={setBannerImage}
                onUploadingChange={setIsBannerUploading}
                    uploadApiPath={serviceUploadsApiPath}
              />
            </div>
          </>
        ) : null}

        {activeTab === "Pricing" ? (
          <>
            <div className="mb-4">
              <h3 className="text-lg font-bold text-[#06201c]">Pricing &amp; Cancellation</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Configure session pricing and cancellation terms.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <FieldLabel>Currency</FieldLabel>
                <select
                  className={selectClass()}
                  value={currency}
                  disabled={currenciesQuery.isPending || currenciesQuery.isError}
                  onChange={(event) =>
                    setCurrency(resolveOptionValue(event.target.value, currencyOptions))
                  }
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
                <select className={selectClass()} value={taxClass} disabled={taxClassesQuery.isPending || taxClassesQuery.isError} onChange={(event) => setTaxClass(event.target.value)}>
                  <option value="">Select tax class</option>
                  {taxClass && !taxClassOptions.some((option) => option.code === taxClass) ? <option value={taxClass}>Previously selected class unavailable</option> : null}
                  {taxClassOptions.map((option) => (
                    <option key={option.code} value={option.code}>{option.name}</option>
                  ))}
                </select>
                {taxClassesQuery.isPending ? <span role="status" className="mt-1 block text-xs text-[#52736a]">Loading tax classes...</span> : null}
                {taxClassesQuery.isError ? <span role="alert" className="mt-1 block text-xs text-[#b42318]">Tax classes couldn't be loaded. <button type="button" onClick={() => void taxClassesQuery.refetch()} className="underline">Try again</button></span> : null}
              </label>
              <label className="block">
                <FieldLabel>Session Price*</FieldLabel>
                <input
                  type="text"
                  placeholder="15000"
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
                <FieldLabel>Package Price (optional)</FieldLabel>
                <input
                  type="text"
                  placeholder="5-pack for $425"
                  value={packagePrice}
                  onChange={(event) => setPackagePrice(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 md:col-span-2">
                <p className="text-sm font-bold text-[#06201c]">Custom cancellation rules</p>
                <p className="mt-1 text-xs text-[#52736a]">Configure the structured rules used by Booking Settings. No preset mapping is assumed.</p>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <label className="block"><FieldLabel>Free-cancellation window (hours)</FieldLabel><input type="number" min="0" max="2160" value={cancellationRules.freeCancellationHours} onChange={(event) => setCancellationRules((current) => ({ ...current, freeCancellationHours: event.target.value }))} className={inputClass()} />{hasAttemptedSubmit && cancellationRulesValidation.fieldErrors.freeCancellationHours ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{cancellationRulesValidation.fieldErrors.freeCancellationHours}</p> : null}</label>
                  <label className="block"><FieldLabel>Refund before cutoff (%)</FieldLabel><input type="number" min="0" max="100" value={cancellationRules.refundPercentBefore} onChange={(event) => setCancellationRules((current) => ({ ...current, refundPercentBefore: event.target.value }))} className={inputClass()} />{hasAttemptedSubmit && cancellationRulesValidation.fieldErrors.refundPercentBefore ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{cancellationRulesValidation.fieldErrors.refundPercentBefore}</p> : null}</label>
                  <label className="block"><FieldLabel>Refund after late request (%)</FieldLabel><input type="number" min="0" max="100" value={cancellationRules.refundPercentAfter} onChange={(event) => setCancellationRules((current) => ({ ...current, refundPercentAfter: event.target.value }))} className={inputClass()} />{hasAttemptedSubmit && cancellationRulesValidation.fieldErrors.refundPercentAfter ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{cancellationRulesValidation.fieldErrors.refundPercentAfter}</p> : null}</label>
                  <label className="block"><FieldLabel>Allow late cancellation requests</FieldLabel><select value={cancellationRules.allowRequestAfterWindow} onChange={(event) => setCancellationRules((current) => ({ ...current, allowRequestAfterWindow: event.target.value as ServiceCancellationRulesDraft["allowRequestAfterWindow"] }))} className={selectClass()}><option value="">Choose an option</option><option value="true">Allow</option><option value="false">Do not allow</option></select>{hasAttemptedSubmit && cancellationRulesValidation.fieldErrors.allowRequestAfterWindow ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{cancellationRulesValidation.fieldErrors.allowRequestAfterWindow}</p> : null}</label>
                </div>
                <p className="mt-3 text-xs text-[#52736a]">{reviewCancellationPolicy}</p>
                {cancellationRules.freeCancellationHours === "0" ? <p className="mt-1 text-xs text-[#b7791f]">A zero-hour window is sent exactly as entered; its cancellation behavior is determined by the backend.</p> : null}
              </div>
            </div>
          </>
        ) : null}

        {activeTab === "Availability" ? (
          <>
            <section className="mb-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="advanced-availability-title">
              <div>
                <h3 id="advanced-availability-title" className="text-lg font-bold text-[#06201c]">Advanced availability</h3>
                <p className="mt-1 text-sm text-[#52736a]">
                  Leave either booking limit blank to use the platform default: 60 minutes notice and 60 days advance booking.
                </p>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="block">
                  <FieldLabel>Minimum booking notice (minutes)</FieldLabel>
                  <input type="number" min="0" step="1" value={minNoticeMinutes} onChange={(event) => setMinNoticeMinutes(event.target.value)} className={inputClass()} placeholder="Platform default (60)" />
                  {hasAttemptedSubmit && minNoticeError ? <p role="alert" className="mt-1.5 text-xs font-semibold text-[#b42318]">{minNoticeError}</p> : null}
                </label>
                <label className="block">
                  <FieldLabel>Maximum advance booking (days)</FieldLabel>
                  <input type="number" min="0" step="1" value={maxAdvanceDays} onChange={(event) => setMaxAdvanceDays(event.target.value)} className={inputClass()} placeholder="Platform default (60)" />
                  {hasAttemptedSubmit && maxAdvanceError ? <p role="alert" className="mt-1.5 text-xs font-semibold text-[#b42318]">{maxAdvanceError}</p> : null}
                </label>
              </div>
              <div className="mt-5 border-t border-[#edf3f0] pt-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-[#06201c]">Blocked date and time ranges</h4>
                    <p className="mt-1 text-xs text-[#52736a]">Use explicit dates and times. Existing appointments are not cancelled or rescheduled automatically.</p>
                  </div>
                  <button type="button" onClick={() => setBlockedPeriods((current) => [...current, createEmptyBlockedPeriodDraft(`blocked-period-${Date.now()}`)])} className="rounded-full border border-[#1f6a58] px-4 py-2 text-sm font-bold text-[#1f6a58]">Add blocked period</button>
                </div>
                {hasAttemptedSubmit && Object.values(blockedPeriodsValidation.fieldErrors).length > 0 ? <p role="alert" className="mt-3 text-xs font-semibold text-[#b42318]">Complete or remove each blocked period before creating.</p> : null}
                <div className="mt-3 space-y-3">
                  {blockedPeriods.length === 0 ? <p className="text-sm text-[#52736a]">No blocked periods configured.</p> : null}
                  {blockedPeriods.map((period) => (
                    <div key={period.id} className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3">
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1.5fr_auto]">
                        <label className="block"><FieldLabel>Start date</FieldLabel><input type="date" value={period.startDate} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, startDate: event.target.value } : item))} className={inputClass()} /></label>
                        <label className="block"><FieldLabel>End date</FieldLabel><input type="date" value={period.endDate} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, endDate: event.target.value } : item))} className={inputClass()} /></label>
                        <label className="block"><FieldLabel>Start time</FieldLabel><input type="time" value={period.startTime} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, startTime: event.target.value } : item))} className={inputClass()} /></label>
                        <label className="block"><FieldLabel>End time</FieldLabel><input type="time" value={period.endTime} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, endTime: event.target.value } : item))} className={inputClass()} /></label>
                        <label className="block"><FieldLabel>Reason (optional)</FieldLabel><textarea value={period.reason} onChange={(event) => setBlockedPeriods((current) => current.map((item) => item.id === period.id ? { ...item, reason: event.target.value } : item))} className="mt-1.5 min-h-20 w-full resize-y rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]" placeholder="Holiday" /></label>
                        <div className="flex items-end"><button type="button" onClick={() => setBlockedPeriods((current) => current.filter((item) => item.id !== period.id))} className="h-[46px] rounded-full border border-[#f3d0cb] px-4 text-sm font-semibold text-[#b42318]">Remove</button></div>
                      </div>
                      {hasAttemptedSubmit && blockedPeriodsValidation.fieldErrors[period.id] ? <p role="alert" className="mt-2 text-xs font-semibold text-[#b42318]">{blockedPeriodsValidation.fieldErrors[period.id]}</p> : null}
                    </div>
                  ))}
                </div>
              </div>
            </section>
            <div className="mb-4">
              <h3 className="text-lg font-bold text-[#06201c]">Weekly Schedule</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Set bookable days, operating hours, and slot length.
              </p>
              {hasAttemptedSubmit && availabilityError ? (
                <p className="mt-2 text-xs font-semibold text-[#b42318]" role="alert">
                  {availabilityError}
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
                        className={scheduleSelectClass()}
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
                        {timeOptions.map((time) => (
                          <option key={time.value} value={time.value}>
                            {time.label}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={`${day.day} end time`}
                        className={scheduleSelectClass()}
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
                        {timeOptions.map((time) => (
                          <option key={time.value} value={time.value}>
                            {time.label}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={`${day.day} slot length`}
                        className={scheduleSelectClass()}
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
                        {serviceDurationOptions.map((option) => (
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
          </>
        ) : null}

        <div className="mt-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-bold text-[#06201c]">Additional Attributes</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Add optional custom attributes for this service.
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
              customAttributes.map((attribute) => (
                <div
                  key={attribute.id}
                  className="grid gap-3 rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 lg:grid-cols-[1fr_1fr_180px_auto]"
                >
                  <label className="block">
                    <FieldLabel>Attribute Name</FieldLabel>
                    <input
                      type="text"
                      value={attribute.attribute_name}
                      onChange={(event) =>
                        setCustomAttributes((current) =>
                          current.map((item) =>
                            item.id === attribute.id
                              ? { ...item, attribute_name: event.target.value }
                              : item,
                          ),
                        )
                      }
                      className={inputClass()}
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
                            item.id === attribute.id
                              ? { ...item, attribute_value: event.target.value }
                              : item,
                          ),
                        )
                      }
                      className={inputClass()}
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
                            item.id === attribute.id
                              ? { ...item, attribute_type: event.target.value }
                              : item,
                          ),
                        )
                      }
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
                      onClick={() =>
                        setCustomAttributes((current) => current.filter((item) => item.id !== attribute.id))
                      }
                      className="h-[46px] rounded-full border border-[#f3d0cb] px-4 text-sm font-semibold text-[#b42318]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {activeTab === "Review" ? (
          <>
            <div className="mb-4">
              <h3 className="text-lg font-bold text-[#06201c]">Review Service</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Review all details before publishing this service.
              </p>
            </div>
            <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-5">
                {bannerImage ? (
                  <div className="mb-5 w-[200px] max-w-full overflow-hidden rounded-xl border border-[#e1ebe6] bg-white">
                    <ServiceBannerImage
                      url={bannerImage}
                      alt={`${serviceName || "Service"} banner preview`}
                      fallback={
                        <div className="flex h-[130px] w-[200px] max-w-full items-center justify-center px-3 text-center text-xs text-[#52736a]">
                          {serviceMediaCopy.noImageAvailable}
                        </div>
                      }
                      className="block h-[130px] w-[200px] max-w-full object-cover"
                    />
                  </div>
                ) : null}
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Service</p>
                    <p className="mt-1 text-sm font-semibold text-[#06201c]">
                      {serviceName || "Not provided"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Enterprise</p>
                    <p className="mt-1 text-sm font-semibold text-[#06201c]">
                      {reviewEnterpriseName}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Location</p>
                    <p className="mt-1 text-sm font-semibold text-[#06201c]">
                      {reviewLocationName || "Not selected"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Category</p>
                    <p className="mt-1 text-sm font-semibold text-[#06201c]">
                    {serviceCategory || "Not provided"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Assigned Provider</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">{providerName.trim() || "Not assigned"}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Description</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#06201c]">{serviceDescription.trim() || "Not provided"}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Duration</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">
                    {isServiceDurationValid ? `${parsedDuration} min` : "Not provided"}
                  </p>
                </div>
                {showLegacyBookingApprovalSetting ? <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Booking Approval</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">
                    {requiresApproval ? "Approval Required" : "Automatic Confirmation"}
                  </p>
                </div> : null}
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{serviceMediaCopy.bannerLabel}</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">
                    {bannerImage ? serviceMediaCopy.uploaded : serviceMediaCopy.notProvided}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Price</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">
                    {isServicePriceValid
                      ? <MoneyCell value={servicePrice} currency={currency} />
                      : "Not provided"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Availability</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">
                    {availabilityStatus ? "Available" : "Unavailable"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Maximum participants</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">{reviewMaxParticipants}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Minimum booking notice</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">{reviewMinNotice}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Maximum advance booking</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">{reviewMaxAdvance}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                    Delivery Format
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">
                    {reviewDeliveryFormat}
                  </p>
                </div>
                {(deliveryMode === "in_person" || deliveryMode === "hybrid") ? <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Venue Instructions</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm font-semibold text-[#06201c]">{venueInstructions.trim() || "Not provided"}</p>
                </div> : null}
                {(deliveryMode === "virtual" || deliveryMode === "hybrid") ? <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Meeting Configuration</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">{meetingAutoGenerate ? "Automatic generation" : "Manual link"}{meetingProvider.trim() ? ` · ${meetingProvider}` : " · Provider not specified"}{meetingUrl.trim() ? " · Fallback configured" : " · Fallback not configured"}</p>
                  <p className="mt-1 text-xs text-[#52736a]">Passcodes and credentials are not shown in Review.</p>
                </div> : null}
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                    Currency
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">{reviewCurrency}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                    Cancellation Policy
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">
                    {reviewCancellationPolicy}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Status</p>
                  <p className="mt-1 text-sm font-semibold text-[#06201c]">
                    {reviewComplete ? "Ready to publish" : "Incomplete"}
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Blocked Periods</p>
                {reviewBlockedPeriods.length === 0 ? (
                  <p className="mt-2 text-sm text-[#52736a]">No blocked periods</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {reviewBlockedPeriods.map((period, index) => (
                      <div key={`${period.start_date}-${period.start_time}-${index}`} className="rounded-xl bg-[#f9fcfa] p-3 text-sm">
                        <p className="font-semibold text-[#06201c]">{period.start_date} to {period.end_date} · {period.start_time}–{period.end_time}</p>
                        {typeof period.reason === "string" && period.reason.length > 0 ? <p className="mt-1 whitespace-pre-wrap text-[#52736a]">{period.reason}</p> : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                  Weekly availability schedule
                </p>
                <div className="mt-3 space-y-2">
                  {reviewScheduleRows.map((row) => (
                    <div
                      key={row.day}
                      className="grid gap-2 rounded-xl bg-[#f9fcfa] p-3 text-sm sm:grid-cols-[1.1fr_1fr_1fr_1fr_1fr] sm:items-center"
                    >
                      <div>
                        <p className="font-bold text-[#06201c]">{row.day}</p>
                        <p className="text-xs text-[#52736a]">
                          {row.enabled ? "Available" : "Not available"}
                        </p>
                      </div>
                      <ScheduleReviewValue label="Start" value={row.enabled ? row.startTime : "Not available"} />
                      <ScheduleReviewValue label="End" value={row.enabled ? row.endTime : "Not available"} />
                      <ScheduleReviewValue label="Slot length" value={row.enabled ? (row.slotLength ? `${row.slotLength} min` : "Not provided") : "Not available"} />
                      <span className="text-xs text-[#7f9d94]">{row.enabled ? "Bookable day" : "Closed day"}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                  Additional Attributes
                </p>
                {reviewCustomAttributes.length === 0 ? (
                  <p className="mt-2 text-sm text-[#52736a]">No additional attributes</p>
                ) : (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {reviewCustomAttributes.map((attribute) => (
                      <div key={attribute.id} className="rounded-xl bg-[#f9fcfa] p-3">
                        <p className="text-sm font-bold text-[#06201c]">
                          {attribute.attribute_name.trim()}
                        </p>
                        <p className="mt-1 text-sm text-[#52736a]">
                          {attribute.attribute_value.trim()}
                        </p>
                        <p className="mt-2 text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">
                          {attribute.attribute_type}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : null}

        {error ? (
          <div className="mt-4 flex justify-end">
            <div className="rounded-full border border-[#f3d0cb] bg-[#fff6f5] px-4 py-3 text-sm font-bold text-[#b42318]">
              {error}
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-3 border-t border-[#edf3f0] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled
            title="Draft saving is not available"
            className="h-[46px] rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#52736a] opacity-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={handleContinue}
            disabled={isSubmitting || isBannerUploading}
            className="h-[46px] rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm disabled:opacity-60"
          >
            {activeTab === "Review"
              ? isSubmitting
                ? "Creating..."
                : "Create Service"
              : "Continue →"}
          </button>
        </div>
      </section>
    </>
  );
}
