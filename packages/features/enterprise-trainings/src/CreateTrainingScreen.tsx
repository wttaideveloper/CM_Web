"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useCurrentEnterprise, useTenant } from "@ihp/enterprise-runtime";
import { getTaxClassCatalog, listCurrencies } from "@ihp/commerce";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearPersistedDateTimeDrafts, useUnsavedChangesWarning } from "@ihp/ui";

import { TrainingBasicsSection, TrainingCapacitySection, TrainingCourseBuilderSection, TrainingDeliverySection, TrainingMediaSection, TrainingPricingSection, TrainingScheduleSection } from "./CreateTrainingSections";
import { buildCreateTrainingPayload, buildUpdateTrainingPayload, createEmptyTrainingForm, trainingToFormValues, validateTrainingForm, type CreateTrainingFormValues } from "./create-training-form";
import { createTraining, getTrainingById, resubmitTraining, TrainingsApiError, updateTraining, updateTrainingStatus, type Training } from "./trainings.service";
import { trainingFormConfigurationQueryKeys, useActiveTrainingFormConfiguration, useTrainingHistoricalFormConfiguration } from "./training-form-configuration.queries";
import { resolveTrainingFormVersionId, type TrainingFormConfig, type TrainingFormField, type TrainingFormSection } from "./training-form-config.service";
import { useTrainingCategories } from "./training-categories.queries";
import {
  buildTrainingCustomValuePayloadList,
  getTrainingCustomOtherText,
  hydrateConfiguredCustomValues,
  isTrainingConfiguredCustomValueField,
  isTrainingCustomOtherSelection,
  type TrainingConfiguredCustomValue,
} from "./training-custom-values";
import { canEditTraining } from "./training-status";
import ConfiguredCreateTrainingSection from "./ConfiguredCreateTrainingSection";
import { isTrainingFormFieldVisible, TRAINING_OTHER_OPTION_VALUE } from "./training-form-field-settings";
import { getRequiredTrainingDeliverySubfields, getRequiredTrainingDeliveryValueKeys, getTrainingDeliveryCompositeKey, getTrainingDeliveryCompositeValueKeys, isTrainingAccessInformationField } from "./training-delivery-fields";
import { buildTrainingConfiguredDisplaySections, resolveTrainingConfiguredFieldValue } from "./training-configured-display";
import { TrainingConfiguredValueView } from "./TrainingConfiguredValueView";

const steps = ["Basic Information", "Schedule", "Location & Host", "Pricing & Tickets", "Capacity & Registration", "Images & Media", "Additional Configuration"] as const;
const stepFields: ReadonlyArray<readonly string[]> = [
  ["title", "description", "category", "subcategory", "tags", "instructor_id", "requirements"],
  ["start_date", "end_date", "enrolment_start", "enrolment_end", "time_zone", "duration", "schedule_exceptions"],
  ["location_id", "delivery_mode"],
  ["price", "currency", "tax_class", "promo_price"],
  ["capacity", "requires_approval", "access_duration_days", "access_expiry_type", "access_expiry_days"],
  ["primary_image", "gallery_images", "promotional_video"],
  ["faqs", "discussions", "announcements", "moderation_history"],
];
// One static section component per entry in `steps`, in the same order — retained
// only for editing older Trainings whose historical form configuration is unavailable.
const staticSectionComponents = [
  TrainingBasicsSection,
  TrainingScheduleSection,
  TrainingDeliverySection,
  TrainingPricingSection,
  TrainingCapacitySection,
  TrainingMediaSection,
  TrainingCourseBuilderSection,
] as const;

type TrainingEditorProps = { mode?: "create" | "edit"; initialTraining?: Training };

function trainingFieldId(key: string): string {
  return `training-field-${key.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

function getTrainingFieldAliases(field: TrainingFormField): string[] {
  const aliases = [field.key, field.apiKey ?? "", field.stable_key ?? "", ...getTrainingDeliveryCompositeValueKeys(field)];
  const isLearningObjectives = [...aliases, field.label].some((value) => ["learning_objectives", "learning_objective", "objectives", "objective"].includes(normalizeTrainingFieldKey(value)));
  return [...new Set(isLearningObjectives ? [...aliases, "learning_objectives"] : aliases)];
}

function isTrainingScheduleTimeField(field: TrainingFormField): boolean {
  return getTrainingFieldIdentityAliases(field)
    .map(normalizeTrainingFieldKey)
    .some((key) => key === "start_time" || key === "end_time");
}

function isLegacyTrainingCouponField(field: TrainingFormField): boolean {
  return getTrainingFieldIdentityAliases(field)
    .map(normalizeTrainingFieldKey)
    .includes("coupon_code");
}

function getTrainingFieldIdentityAliases(field: TrainingFormField): string[] {
  return [...getTrainingFieldAliases(field), field.id, field.label].filter(Boolean);
}

function normalizeTrainingFieldKey(value: string): string {
  return value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^(core|custom)_/, "")
    .replace(/^_+|_+$/g, "");
}

/** Reads a link from a delivery-shaped record without accepting arbitrary custom values. */
function meetingLinkFromComposite(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  for (const candidate of [record.meeting_link, record.meetingLink, record.meeting_url, record.join_url, record.online_meeting_link, record.url]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return null;
}

/** Finds a meeting link stored under a custom-sourced delivery field alias. */
function resolveCustomMeetingLink(
  values: CreateTrainingFormValues,
  customValues: Record<string, unknown>,
  fields: readonly TrainingFormField[],
): string | null {
  if (typeof values.meeting_link === "string" && values.meeting_link.trim()) return values.meeting_link.trim();
  const aliases = new Set(["meeting_link", "meeting_url", "join_url", "online_meeting_link", "video_conference_link"]);
  for (const field of fields) {
    if (getTrainingDeliveryCompositeKey(field) !== "meeting_link") continue;
    for (const alias of getTrainingFieldIdentityAliases(field)) {
      const normalized = normalizeTrainingFieldKey(alias);
      if (normalized) aliases.add(normalized);
    }
  }
  for (const alias of aliases) {
    const candidate = customValues[alias];
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    const nested = meetingLinkFromComposite(candidate);
    if (nested) return nested;
  }
  // Custom values are keyed by field UUID, so inspect delivery-shaped entries as well.
  for (const candidate of Object.values(customValues)) {
    const nested = meetingLinkFromComposite(candidate);
    if (nested) return nested;
  }
  return null;
}

function configurableListRendererKey(field: TrainingFormField): "tags" | "learning_objectives" | null {
  const normalizedKeys = [field.key, field.apiKey ?? "", field.stable_key ?? "", field.label]
    .map(normalizeTrainingFieldKey);
  return normalizedKeys.find((key): key is "tags" | "learning_objectives" =>
    key === "tags" || key === "learning_objectives") ?? null;
}

function applyActiveListRenderersToHistoricalForm(
  historicalForm: TrainingFormConfig | null,
  currentForm: TrainingFormConfig | null,
): TrainingFormConfig | null {
  if (!historicalForm || !currentForm) return historicalForm;

  const currentFieldsByRendererKey = new Map<string, TrainingFormField>();
  for (const section of (Array.isArray(currentForm.sections) ? currentForm.sections : [])) {
    for (const field of (Array.isArray(section.fields) ? section.fields : [])) {
      const rendererKey = configurableListRendererKey(field);
      if (rendererKey) currentFieldsByRendererKey.set(rendererKey, field);
    }
  }

  return {
    ...historicalForm,
    sections: (Array.isArray(historicalForm.sections) ? historicalForm.sections : []).map((section) => ({
      ...section,
      fields: (Array.isArray(section.fields) ? section.fields : []).map((field) => {
        const rendererKey = configurableListRendererKey(field);
        const currentField = rendererKey ? currentFieldsByRendererKey.get(rendererKey) : undefined;
        if (!currentField) return field;

        const inputMode = currentField.frontendSettings?.inputMode
          ?? (currentField.type === "text" ? "text" : undefined);
        if (!inputMode) return field;

        return {
          ...field,
          ...(inputMode === "text" ? { type: "text" as const } : {}),
          frontendSettings: { ...field.frontendSettings, inputMode },
        };
      }),
    })),
  };
}

function hasConfiguredValue(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && value !== undefined;
}

function isConfiguredTrainingFieldApplicable(field: TrainingFormField, deliveryMode: string, pricingType: string): boolean {
  const identifiers = [field.key, field.stable_key ?? "", field.label].map((value) => value.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const isLocationField = identifiers.some((value) => ["location", "location_id"].includes(value))
    || identifiers.some((value) => value.includes("location_id"));
  if (isLocationField) return false;
  const isPricingField = identifiers.some((value) => ["price", "currency", "promo_price", "coupon_code", "tax_class"].includes(value))
    || identifiers.some((value) => value.includes("promo_price") || value.includes("coupon_code"));
  if (isPricingField) return pricingType === "paid";
  const isVenueField = identifiers.some((value) => ["venue", "address", "venue_name", "venue_address"].includes(value));
  const isLiveField = identifiers.some((value) => ["meeting_link", "meeting_provider", "meeting_id", "meeting_passcode", "delivery_instructions"].includes(value))
    || identifiers.some((value) => value.includes("meeting_provider") || value.includes("meeting_link") || value.includes("delivery_instruction"));
  if (isVenueField) return deliveryMode === "physical" || deliveryMode === "hybrid";
  if (isLiveField) return deliveryMode === "online" || deliveryMode === "hybrid";
  return true;
}

function getTrainingFormatError(
  field: TrainingFormField,
  translate: (key: string, options?: Record<string, unknown>) => string,
): string {
  const label = field.label;
  if (field.type === "number" || field.valueType?.toLowerCase() === "number") {
    return translate("numberInput.invalid", { label });
  }

  const pattern = field.validation?.pattern;
  if (!pattern) return translate("formatValidation.custom", { label, pattern: "" });
  const normalizedPattern = pattern.replace(/\\d/g, "[0-9]").replace(/\s/g, "");
  if (normalizedPattern === "^[0-9]+$" || normalizedPattern === "^[0-9]*$") {
    return translate("formatValidation.digitsOnly", { label });
  }
  const digitCount = normalizedPattern.match(/^\^\[0-9\]\{(\d+)(?:,(\d*))?\}\$$/);
  if (digitCount) {
    const minimumDigits = Number(digitCount[1]);
    const maximumDigits = digitCount[2] ? Number(digitCount[2]) : null;
    if (maximumDigits === null && digitCount[2] === undefined) {
      return translate("formatValidation.exactDigits", { label, count: minimumDigits });
    }
    if (maximumDigits === null) return translate("formatValidation.minimumDigits", { label, min: minimumDigits });
    return translate("formatValidation.digitRange", { label, min: minimumDigits, max: maximumDigits });
  }
  if (pattern === "^[A-Za-z ]+$") return translate("formatValidation.lettersAndSpaces", { label });
  if (pattern === "^[A-Za-z0-9 ]+$") return translate("formatValidation.lettersNumbersAndSpaces", { label });
  if (pattern.includes("@") && pattern.includes("\\.")) return translate("formatValidation.email", { label });
  if (pattern.includes("[0-9() -]") || pattern.includes("[0-9()\\- ]")) return translate("formatValidation.phone", { label });
  return translate("formatValidation.custom", { label, pattern });
}

function validateConfiguredSection(
  section: TrainingFormSection,
  values: CreateTrainingFormValues,
  customValues: Record<string, unknown>,
  allFields: readonly TrainingFormField[],
  getFormatError: (field: TrainingFormField) => string,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};

  for (const field of section.fields) {
    if (field.enabled === false
      || isTrainingAccessInformationField(field)
      || !isConfiguredTrainingFieldApplicable(field, values.delivery_mode, values.pricing_type)
      || !isTrainingFormFieldVisible(field, allFields, values, customValues)) continue;
    const aliases = getTrainingFieldAliases(field);
    const isLearningObjectives = aliases.some((value) => normalizeTrainingFieldKey(value) === "learning_objectives");
    const isDeliveryComposite = getTrainingDeliveryCompositeKey(field) !== undefined;
    const valueKey = field.source === "custom" && !isLearningObjectives && !isDeliveryComposite
      ? undefined
      : aliases.find((candidate) => candidate in values);
    const key = (valueKey ?? field.key) as keyof CreateTrainingFormValues;
    const value = valueKey
      ? values[key]
      : aliases.map((candidate) => customValues[candidate]).find((candidate) => candidate !== undefined);
    if (isTrainingCustomOtherSelection(value)) {
      const otherText = getTrainingCustomOtherText(field, value);
      if (!otherText?.trim()) {
        errors[field.key] = [`Enter a value for ${field.label} “Other”.`];
        continue;
      }
    }
    const isBoolean = field.type === "checkbox";
    if (field.required && (!hasConfiguredValue(value) || (isBoolean && value !== true && value !== "true"))) {
      errors[field.key] = [`${field.label} is required.`];
      continue;
    }
    const normalizedFieldKey = normalizeTrainingFieldKey(field.apiKey ?? field.stable_key ?? field.key);
    if (field.source !== "custom"
      && field.configuredOptions?.length
      && ["currency", "time_zone"].includes(normalizedFieldKey)
      && typeof value === "string"
      && value.trim()
      && !field.configuredOptions.some((option) => option.value === value)) {
      errors[field.key] = [`${field.label} is not an available option. Choose a value from the list.`];
      continue;
    }
    if (!hasConfiguredValue(value)) continue;
    const validation = field.validation;
    const isNumber = field.type === "number" || field.valueType === "number";
    const isTagList = field.frontendSettings?.inputMode === "tags"
      || field.key === "tags"
      || (field.key === "learning_objectives" && field.frontendSettings?.inputMode !== "text");
    const textValues: string[] = typeof value === "string"
      ? isTagList ? value.split(/\r?\n/).filter((item) => item.trim()) : [value]
      : Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [];
    const pattern = validation?.pattern;
    if (!isNumber && !isTagList && pattern && textValues.length > 0) {
      try {
        if (textValues.some((text) => !new RegExp(pattern).test(text))) {
          errors[field.key] = [getFormatError(field)];
        }
      } catch {
        errors[field.key] = [`${field.label} has an invalid validation pattern.`];
      }
    }
    if (!isNumber && !isTagList) {
      const minLength = validation?.minLength;
      if (minLength != null && textValues.some((text) => text.length < minLength)) {
        errors[field.key] = [`${field.label} must be at least ${minLength} characters.`];
      }
      const maxLength = validation?.maxLength;
      if (maxLength != null && textValues.some((text) => text.length > maxLength)) {
        errors[field.key] = [`${field.label} must be at most ${maxLength} characters.`];
      }
    }
    const numericValue = isNumber
      ? typeof value === "number"
        ? value
        : typeof value === "string" && value.trim()
          ? Number(value)
          : null
      : null;
    if (isNumber && numericValue !== null && !Number.isFinite(numericValue)) {
      errors[field.key] = [getFormatError(field)];
      continue;
    }
    if (numericValue !== null && Number.isFinite(numericValue) && validation?.min != null && numericValue < validation.min) {
      errors[field.key] = [`${field.label} must be at least ${validation.min}.`];
    }
    if (numericValue !== null && Number.isFinite(numericValue) && validation?.max != null && numericValue > validation.max) {
      errors[field.key] = [`${field.label} must be at most ${validation.max}.`];
    }
  }

  return errors;
}

/** Renders the shared Enterprise Admin Training editor — uses active Super Admin form (global→enterprise-assigned) when present, else static fallback. */
export default function CreateTrainingScreen({ mode = "create", initialTraining }: TrainingEditorProps) {
  const { t } = useTranslation("enterpriseTrainings");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { tenantId } = useTenant();
  const { enterpriseId, isLoadingEnterprise } = useCurrentEnterprise();
  const currenciesQuery = useQuery({
    queryKey: ["training-currencies"],
    queryFn: () => listCurrencies(),
    retry: false,
    staleTime: 30_000,
  });
  const taxClassesQuery = useQuery({
    queryKey: ["commerce-tax-class-catalog"],
    queryFn: () => getTaxClassCatalog(),
    retry: false,
    staleTime: 30_000,
  });
  const activeCurrencyCodes = useMemo(
    () => currenciesQuery.data?.items.filter((currency) => currency.is_active).map((currency) => currency.code) ?? [],
    [currenciesQuery.data],
  );
  const activeFormQ = useActiveTrainingFormConfiguration(mode === "create" || (mode === "edit" && Boolean(initialTraining)));
  const historicalFormQ = useTrainingHistoricalFormConfiguration(initialTraining?.id, mode === "edit" && Boolean(initialTraining));
  const activeForm = useMemo(() => {
    if (mode === "create") return activeFormQ.data ?? null;
    const historicalForm = historicalFormQ.data ?? null;
    const currentForm = activeFormQ.data ?? null;
    return historicalForm && currentForm
      ? applyActiveListRenderersToHistoricalForm(historicalForm, currentForm)
      : historicalForm ?? currentForm ?? null;
  }, [mode, activeFormQ.data, historicalFormQ.data]);
  const trainingFormSections = useMemo(() => (Array.isArray(activeForm?.sections) ? activeForm.sections : []).filter((section) => section.enabled !== false).map((section) => ({
    ...section,
    fields: (Array.isArray(section.fields) ? section.fields : []).filter((field) =>
      !isTrainingScheduleTimeField(field) && !isLegacyTrainingCouponField(field),
    ),
  })).filter((section) => section.fields.length > 0) ?? [], [activeForm]);
  const formConfigLoading = mode === "create" ? activeFormQ.isLoading : historicalFormQ.isLoading || activeFormQ.isLoading;
  const formConfigError = mode === "create" ? activeFormQ.error : historicalFormQ.error;
  const trainingCategoriesQuery = useTrainingCategories(!formConfigLoading);
  const trainingCategories = useMemo(() => trainingCategoriesQuery.data ?? [], [trainingCategoriesQuery.data]);
  const [activeStep, setActiveStep] = useState(0);
  const [initialValues] = useState(() => (initialTraining ? trainingToFormValues(initialTraining) : createEmptyTrainingForm()));
  const [values, setValues] = useState<CreateTrainingFormValues>(() => (initialTraining ? trainingToFormValues(initialTraining) : createEmptyTrainingForm()));
  const [initialCustomValues, setInitialCustomValues] = useState<Record<string, unknown>>(() => hydrateConfiguredCustomValues(initialTraining, activeForm));
  const [customValues, setCustomValues] = useState<Record<string, unknown>>(() => hydrateConfiguredCustomValues(initialTraining, activeForm));
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingFocusField, setPendingFocusField] = useState<string | null>(null);
  const [isRefreshingActiveForm, setIsRefreshingActiveForm] = useState(false);

  useEffect(() => {
    if (mode !== "edit" || !initialTraining || !activeForm) return;
    const hydratedCustomValues = hydrateConfiguredCustomValues(initialTraining, activeForm);
    setCustomValues((current) => {
      const merged = { ...current };
      for (const [key, value] of Object.entries(hydratedCustomValues)) {
        if (merged[key] === undefined || merged[key] === null || merged[key] === "") merged[key] = value;
      }
      return merged;
    });
    // Hydrated server values are the new baseline; they must not make the form look edited.
    setInitialCustomValues(hydratedCustomValues);

    const scheduleKeys = new Set(["start_date", "end_date", "start_time", "end_time", "enrolment_start", "enrolment_end"]);
    const customScheduleValues = (Array.isArray(activeForm.sections) ? activeForm.sections : []).filter((section) => section.enabled !== false).flatMap((section) => (Array.isArray(section.fields) ? section.fields : [])).flatMap((field) => {
      const aliases = [...getTrainingFieldAliases(field), field.id, field.label]
        .map(normalizeTrainingFieldKey);
      const scheduleKey = aliases.find((alias) => scheduleKeys.has(alias));
      if (!scheduleKey) return [];
      const candidate = [field.key, field.apiKey, field.stable_key, field.id]
        .filter((key): key is string => Boolean(key))
        .map((key) => hydratedCustomValues[key])
        .find((value) => typeof value === "string" && value.trim());
      return typeof candidate === "string" ? [[scheduleKey, candidate] as const] : [];
    });

    if (customScheduleValues.length) {
      setValues((current) => {
        const next = { ...current };
        for (const [key, value] of customScheduleValues) {
          if (String(next[key as keyof CreateTrainingFormValues] ?? "").trim()) continue;
          const normalizedValue = key === "start_date" || key === "end_date"
            ? value.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? value
            : value;
          (next as unknown as Record<string, unknown>)[key] = normalizedValue;
        }
        return next;
      });
    }
  }, [activeForm, initialTraining, mode]);

  const getConfiguredCustomValueEntries = (): TrainingConfiguredCustomValue[] => {
    if (!activeForm) return [];
    const allFields = trainingFormSections.flatMap((section) => section.fields);
    return trainingFormSections
      .flatMap((section) => section.fields)
      .filter((field) => isTrainingConfiguredCustomValueField(field)
        && isTrainingFormFieldVisible(field, allFields, values, customValues))
      .map((field) => {
        const value =
          (field.apiKey && customValues[field.apiKey] !== undefined ? customValues[field.apiKey] : undefined)
          ?? (field.key in values ? values[field.key as keyof CreateTrainingFormValues] : undefined)
          ?? customValues[field.key]
          ?? (field.id && field.id in customValues ? customValues[field.id] : undefined)
          ?? (field.label && customValues[field.label] !== undefined ? customValues[field.label] : undefined)
          ?? customValues[field.apiKey ?? field.key];
        const normalizedAliases = getTrainingFieldIdentityAliases(field).map(normalizeTrainingFieldKey);
        const isLearningObjectives = normalizedAliases.includes("learning_objectives");
        const customValue = isLearningObjectives && Array.isArray(value)
          ? value.filter((objective): objective is string => typeof objective === "string").join("\n")
          : value;
        const configuredOptionValue = field.source === "custom" && field.type === "select"
          ? (Array.isArray(customValue) ? customValue : [customValue])
            .map((selectedValue) => typeof selectedValue === "string"
              ? field.configuredOptions?.find((option) => option.value === selectedValue || option.label === selectedValue)?.value ?? selectedValue
              : selectedValue)
            .filter((selectedValue) => selectedValue !== undefined && selectedValue !== null && selectedValue !== "")
          : customValue;
        const expectsArrayValue = field.valueType?.toLowerCase() === "array"
          || field.valueType?.trim().endsWith("[]") === true;
        const serializedCustomValue = field.source === "custom" && field.type === "select" && !expectsArrayValue
          ? (Array.isArray(configuredOptionValue) ? configuredOptionValue[0] : configuredOptionValue)
          : configuredOptionValue;
        return { field, value: serializedCustomValue };
      })
      .filter(({ value }) => value !== undefined && value !== null && value !== "");
  };
  const getConfiguredCustomValueList = () => buildTrainingCustomValuePayloadList(getConfiguredCustomValueEntries());
  const applyConfiguredPayload = <T extends Record<string, unknown>>(payload: T): T => {
    if (!activeForm) return payload;
    const allFields = trainingFormSections.flatMap((section) => section.fields);
    const configuredKeys = new Set(allFields
      .filter((field) => isTrainingFormFieldVisible(field, allFields, values, customValues))
      .flatMap((field) => {
        const aliases = getTrainingFieldIdentityAliases(field).map(normalizeTrainingFieldKey);
        const coreField = aliases.find((alias) => Object.prototype.hasOwnProperty.call(payload, alias));
        return coreField ? [coreField] : [field.key];
      }));
    const alwaysIncluded = new Set([
      "tenant_id",
      "enterprise_id",
      "form_configuration_version_id",
      "start_date",
      "end_date",
      "start_time",
      "end_time",
      "enrolment_start",
      "enrolment_end",
      "time_zone",
      "delivery_mode",
      "venue",
      "address",
      "meeting_link",
      "delivery_instructions",
      "meeting_provider",
      "instructor_id",
      "instructor",
      "price",
      "currency",
      "promo_price",
    ]);
    const changedMediaKeys = new Set<string>();
    if (values.primary_image !== initialValues.primary_image) changedMediaKeys.add("primary_image");
    if (JSON.stringify(values.gallery_images) !== JSON.stringify(initialValues.gallery_images)) changedMediaKeys.add("gallery_images");
    // The Training API reads meeting_link from the entity, never from custom_values.
    const meetingLink = resolveCustomMeetingLink(values, customValues, allFields);
    const effectivePayload = meetingLink && !String(payload.meeting_link ?? "").trim()
      ? { ...payload, meeting_link: meetingLink }
      : payload;
    return Object.fromEntries(Object.entries(effectivePayload).filter(([key]) => configuredKeys.has(key) || alwaysIncluded.has(key) || changedMediaKeys.has(key))) as T;
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (mode === "edit") {
        if (!initialTraining) throw new Error("The training could not be loaded.");
        if (!canEditTraining(initialTraining.status)) throw new Error("This Training cannot be edited in its current lifecycle state.");
        const baseUpdate = applyConfiguredPayload(buildUpdateTrainingPayload(values) as unknown as Record<string, unknown>);
        const customValueList = getConfiguredCustomValueList();
        // Keep sessions: edit form has no sessions editor, so carry the stored array through —
        // otherwise a replace-semantics PUT would wipe it. Never drop server data on edit.
        const initialRaw = initialTraining as unknown as Record<string, unknown>;
        const keptSessions = Array.isArray(initialRaw.sessions) ? (initialRaw.sessions as unknown[]) : undefined;
        // The backend validates custom values against the form version linked to this training.
        // Without it, otherwise-valid custom values are silently dropped on update.
        const formVersionId = resolveTrainingFormVersionId(activeForm, initialTraining.form_configuration_version_id);
        const updated = await updateTraining(initialTraining.id, {
          ...baseUpdate,
          ...(formVersionId ? { form_configuration_version_id: formVersionId } : {}),
          ...(keptSessions ? { sessions: keptSessions } : {}),
          // The API validates array entries against the linked form version by exact field UUID.
          custom_values: customValueList,
        } as Parameters<typeof updateTraining>[1]);
        if (initialTraining.status !== "unpublished") return updated;
        try {
          // Backend state machine requires unpublished -> draft before pending_approval
          await updateTrainingStatus(initialTraining.id, { status: "draft" });
          return await updateTrainingStatus(initialTraining.id, { status: "pending_approval" });
        } catch (error) {
          try {
            return (await resubmitTraining(initialTraining.id)) as Training;
          } catch {
            // continue with error handling
          }
          const latestTraining = await getTrainingById(initialTraining.id).catch(() => null);
          if (latestTraining?.status === "pending_approval") return latestTraining;
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["trainings", "list"] }),
            queryClient.invalidateQueries({ queryKey: ["trainings", "detail", initialTraining.id] }),
          ]);
          throw new Error("The training changes were saved, but could not be submitted for Super Admin approval. The training remains unpublished. Please reload and try again.", { cause: error });
        }
      }
      if (!tenantId || !enterpriseId) throw new Error("A tenant and enterprise are required.");
      const basePayload = applyConfiguredPayload(buildCreateTrainingPayload(values, tenantId, enterpriseId) as unknown as Record<string, unknown>);
      const customValueList = getConfiguredCustomValueList();
      const payload = (activeForm
        ? {
            ...basePayload,
            form_configuration_version_id: resolveTrainingFormVersionId(activeForm),
            ...(customValueList.length ? { custom_values: customValueList } : {}),
          }
        : basePayload) as unknown as Parameters<typeof createTraining>[0];
      return createTraining(payload);
    },
    onSuccess: async (data) => {
      clearPersistedDateTimeDrafts();
      await queryClient.invalidateQueries({ queryKey: ["trainings", "list"] });
      window.scrollTo({ top: 0, behavior: "auto" });
      if (initialTraining) {
        await queryClient.invalidateQueries({ queryKey: ["trainings", "detail", initialTraining.id] });
        router.push(`/admin/trainings/${initialTraining.id}${initialTraining.status === "unpublished" ? "?notice=approval-submitted" : ""}`);
      } else {
        router.push(`/admin/trainings/${(data as { id: string }).id}`);
      }
    },
    onError: (error) => {
      if (error instanceof TrainingsApiError) {
        const configuredFields = trainingFormSections.flatMap((section) => section.fields);
        const readableFieldErrors = Object.fromEntries(Object.entries(error.fieldErrors).map(([key, messages]) => {
          const configuredField = configuredFields.find((field) => getTrainingFieldAliases(field).some((alias) =>
            alias === key || normalizeTrainingFieldKey(alias) === normalizeTrainingFieldKey(key),
          ));
          const hasFormatError = messages.some((message) => /invalid format/i.test(message));
          return [key, configuredField && hasFormatError ? [getTrainingFormatError(configuredField, t)] : messages];
        }));
        setErrors((current) => ({ ...current, ...readableFieldErrors }));
        setSubmitError(error.status === 401 || error.status === 403 ? "Your session cannot save this training. Please sign in again." : "The training couldn't be saved. Please try again.");
      } else {
        setSubmitError("The training couldn't be saved. Please try again.");
      }
    },
  });

  const update = <Key extends keyof CreateTrainingFormValues>(key: Key, value: CreateTrainingFormValues[Key]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: [] }));
    setSubmitError(null);
  };
  const updateCustomValues = (next: Record<string, unknown>) => setCustomValues(next);
  useEffect(() => {
    if (!pendingFocusField) return;
    const configuredField = trainingFormSections
      .flatMap((section) => section.fields)
      .find((field) => getTrainingFieldAliases(field).some((alias) =>
        alias === pendingFocusField || normalizeTrainingFieldKey(alias) === normalizeTrainingFieldKey(pendingFocusField),
      ));
    const fieldKey = configuredField?.key ?? pendingFocusField;
    const direct = [pendingFocusField, fieldKey]
      .map((key) => document.getElementById(trainingFieldId(key)))
      .find((element) => element !== null);
    const wrapper = [...document.querySelectorAll<HTMLElement>("[data-training-field]")]
      .find((element) => element.dataset.trainingField === fieldKey);
    const target = direct ?? wrapper?.querySelector<HTMLElement>("input, select, textarea, button") ?? wrapper;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    if (target instanceof HTMLElement && target.matches("input, select, textarea, button")) {
      target.focus({ preventScroll: true });
    } else {
      target.querySelector<HTMLElement>("input, select, textarea, button")?.focus({ preventScroll: true });
    }
    setPendingFocusField(null);
  }, [activeForm, activeStep, pendingFocusField]);

  const allErrors = useMemo(() => {
    const allFields = trainingFormSections.flatMap((section) => section.fields);
    const configuredRequiredKeys = activeForm
      ? new Set(allFields.filter((field) => field.enabled !== false && !isTrainingAccessInformationField(field) && isTrainingFormFieldVisible(field, allFields, values, customValues)).flatMap((field) => [
        ...(field.required ? getTrainingFieldAliases(field) : []),
        ...getRequiredTrainingDeliveryValueKeys(field),
      ]))
      : undefined;
    const validationErrors = validateTrainingForm(values, configuredRequiredKeys, taxClassesQuery.data?.require_tax_class === true);
    if (values.pricing_type === "paid" && values.currency.trim() && currenciesQuery.data && !activeCurrencyCodes.includes(values.currency.trim())) {
      validationErrors.currency = ["Choose a currently available currency."];
    }
    if (activeForm) {
      for (const field of allFields) {
        if (field.enabled === false || !isTrainingFormFieldVisible(field, allFields, values, customValues)) continue;
        for (const subfield of getRequiredTrainingDeliverySubfields(field)) {
          const value = values[subfield.valueKey as keyof CreateTrainingFormValues];
          if (!hasConfiguredValue(value) && !validationErrors[subfield.valueKey]) {
            validationErrors[subfield.valueKey] = [`${subfield.label} is required.`];
          }
        }
      }
    }
    if (mode === "create" && trainingCategoriesQuery.data) {
      const visibleTaxonomyFields = allFields.filter((field) =>
        isTrainingFormFieldVisible(field, allFields, values, customValues),
      );
      const categoryEnabled = !activeForm || visibleTaxonomyFields.some((field) =>
        field.source === "core" && getTrainingFieldAliases(field).includes("category"),
      );
      const subcategoryField = activeForm
        ? visibleTaxonomyFields.find((field) => field.source === "core" && getTrainingFieldAliases(field).includes("subcategory"))
        : undefined;
      const category = trainingCategories.find((item) => item.parent_id === null && item.name === values.category);
      const categoryIsCustom = Boolean(values.category.trim())
        && values.category !== TRAINING_OTHER_OPTION_VALUE
        && !category;
      if (categoryEnabled && values.category && !category && !categoryIsCustom) {
        validationErrors.category = ["Choose a valid Training category."];
      }
      if (subcategoryField) {
        const subcategories = category
          ? trainingCategories.filter((item) => item.parent_id === category.id)
          : [];
        if (values.subcategory === TRAINING_OTHER_OPTION_VALUE) {
          validationErrors.subcategory = ["Enter a custom subcategory or choose one from the list."];
        } else if (!values.subcategory.trim() && subcategoryField.required) {
          validationErrors.subcategory = [
            !category && !categoryIsCustom
              ? "Choose a Training category before selecting a subcategory."
              : "Subcategory is required.",
          ];
        } else if (values.subcategory && !categoryIsCustom
          && !subcategories.some((item) => item.name === values.subcategory)) {
          validationErrors.subcategory = ["Choose a valid subcategory for the selected Training category."];
        }
      } else if (!activeForm && values.subcategory && category
        && !trainingCategories.some((item) => item.parent_id === category.id && item.name === values.subcategory)) {
        validationErrors.subcategory = ["Choose a valid subcategory for the selected Training category."];
      }
    }
    if (!activeForm) return validationErrors;
    const configuredKeys = new Set(trainingFormSections.flatMap((section) => section.fields.filter((field) => !isTrainingAccessInformationField(field)).flatMap(getTrainingFieldAliases)));
    const businessRuleKeys = new Set(["delivery_mode", "meeting_link", "venue", "address", "price", "currency", "tax_class"]);
    for (const key of Object.keys(validationErrors)) {
      if (!configuredKeys.has(key) && !businessRuleKeys.has(key)) delete validationErrors[key];
    }
    for (const section of trainingFormSections) {
      for (const field of section.fields) {
        if (isTrainingAccessInformationField(field)) continue;
        if (!isConfiguredTrainingFieldApplicable(field, values.delivery_mode, values.pricing_type)
          || !isTrainingFormFieldVisible(field, allFields, values, customValues)) {
          for (const alias of getTrainingFieldAliases(field)) delete validationErrors[alias];
        }
      }
    }
    const configuredErrors = trainingFormSections
      .flatMap((section) => Object.entries(validateConfiguredSection(section, values, customValues, allFields, (field) => getTrainingFormatError(field, t))))
      .reduce<Record<string, string[]>>((result, [key, messages]) => ({ ...result, [key]: messages }), {});
    Object.assign(validationErrors, configuredErrors);
    return validationErrors;
  }, [activeCurrencyCodes, activeForm, currenciesQuery.data, customValues, mode, taxClassesQuery.data?.require_tax_class, trainingCategories, trainingCategoriesQuery.data, trainingFormSections, values]);
  const isDirty = JSON.stringify(values) !== JSON.stringify(initialValues)
    || JSON.stringify(customValues) !== JSON.stringify(initialCustomValues);
  useUnsavedChangesWarning(isDirty);
  const getSectionFieldKeys = (index: number): string[] => {
    if (!activeForm) return [...(stepFields[index] ?? [])];
    const fields = configuredSections[index]?.fields.flatMap(getTrainingFieldAliases) ?? [];
    const hasPricingFields = fields.some((field) => ["pricing_type", "price", "currency"].includes(field));
    return values.pricing_type === "paid" && hasPricingFields && !fields.includes("tax_class")
      ? [...fields, "tax_class"]
      : fields;
  };
  const focusValidationError = (key: string, nextErrors: Record<string, string[]>) => {
    setErrors(nextErrors);
    setPendingFocusField(key);
  };
  const continueToNext = () => {
    if (activeForm) {
      const currentSection = configuredSections[activeStep];
      if (currentSection) {
        const allFields = trainingFormSections.flatMap((section) => section.fields);
        const configuredErrors = validateConfiguredSection(currentSection, values, customValues, allFields, (field) => getTrainingFormatError(field, t));
        const currentErrors = Object.fromEntries(
          Object.entries({ ...allErrors, ...configuredErrors }).filter(([field]) =>
            getSectionFieldKeys(activeStep).includes(field),
          ),
        );
        if (Object.keys(currentErrors).length > 0) {
          const firstError = Object.keys(currentErrors)[0];
          focusValidationError(firstError, currentErrors);
          return;
        }
      }
      setErrors({});
      setActiveStep((current) => Math.min(current + 1, editorSteps.length - 1));
      return;
    }
    const currentFields = stepFields[activeStep] ?? [];
    const currentErrors = Object.fromEntries(Object.entries(allErrors).filter(([field]) => currentFields.includes(field)));
    if (Object.keys(currentErrors).length > 0) {
      const firstError = Object.keys(currentErrors)[0];
      focusValidationError(firstError, currentErrors);
      return;
    }
    setErrors({});
    setActiveStep((current) => Math.min(current + 1, steps.length - 1));
  };
  const submit = () => {
    if (mode === "edit" && !isDirty) return;
    if (values.pricing_type === "paid" && (currenciesQuery.isPending || currenciesQuery.isError || !currenciesQuery.data || activeCurrencyCodes.length === 0)) {
      setSubmitError("Currently available currencies couldn't be checked. Try again before saving.");
      return;
    }
    if (values.pricing_type === "paid" && !values.tax_class.trim()
      && (!taxClassesQuery.data || taxClassesQuery.isPending || taxClassesQuery.isError)) {
      setSubmitError("Tax requirements couldn't be checked. Try again before saving this paid Training.");
      const pricingStep = editorSteps.findIndex((_, index) => getSectionFieldKeys(index).includes("tax_class"));
      if (pricingStep >= 0) setActiveStep(pricingStep);
      setPendingFocusField("tax_class");
      return;
    }
    if (Object.keys(allErrors).length > 0) {
      const firstError = Object.keys(allErrors).find((key) => allErrors[key]?.length);
      if (firstError) {
        const sectionIndex = editorSteps.findIndex((_, index) => getSectionFieldKeys(index).includes(firstError));
        if (sectionIndex >= 0) setActiveStep(sectionIndex);
        focusValidationError(firstError, allErrors);
      } else setErrors(allErrors);
      setSubmitError("Review the highlighted fields before saving.");
      return;
    }
    setSubmitError(null);
    saveMutation.mutate();
  };

  const configuredSections = activeForm ? trainingFormSections
    .map((section) => ({ ...section, fields: section.fields.filter((field) => field.enabled !== false) }))
    .filter((section) => section.fields.length > 0)
    .sort((left, right) => left.order - right.order) : [];
  const reviewSections = activeForm ? buildTrainingConfiguredDisplaySections(
    { ...activeForm, sections: trainingFormSections },
    (field, aliases) => {
      if (!isConfiguredTrainingFieldApplicable(field, values.delivery_mode, values.pricing_type)
        || !isTrainingFormFieldVisible(field, trainingFormSections.flatMap((section) => section.fields), values, customValues)) return undefined;
      return resolveTrainingConfiguredFieldValue(field, aliases, {
        formValues: values as unknown as Record<string, unknown>,
        customValues,
      });
    },
  ) : [];
  const editorSteps = activeForm ? [...configuredSections.map(s => s.title || "Section"), "Review & Submit"] : [...steps];
  const sharedProps = {
    values,
    update,
    errors,
    trainingCategories,
    categoriesLoading: trainingCategoriesQuery.isLoading,
    categoriesError: trainingCategoriesQuery.isError,
    retryCategories: () => { void trainingCategoriesQuery.refetch(); },
    preserveLegacyCategoryValues: mode === "edit",
  };
  const StaticSection = staticSectionComponents[activeStep] ?? staticSectionComponents[0];
  const backHref = initialTraining ? `/admin/trainings/${initialTraining.id}` : "/admin/trainings";
  const title = mode === "edit" ? "Edit Training" : "Create Training";
  const isCreateBlockedByEnterprise = mode === "create" && !isLoadingEnterprise && !enterpriseId;
  const isResolvingEnterprise = mode === "create" && isLoadingEnterprise;

  // Bounded, one-time loading gate (react-query already retries once) so the editor never
  // flashes the static form and then swaps to the dynamic one a moment later.
  if (formConfigLoading) {
    return <div role="status" className="rounded-2xl border border-[#d7e5df] bg-[#f9fcfa] px-5 py-12 text-center text-sm font-semibold text-[#52736a]">{mode === "edit" ? "Loading this Training's form configuration…" : "Loading the Training form configuration…"}</div>;
  }
  const refetchFormConfig = async () => {
    if (mode === "edit") {
      await historicalFormQ.refetch();
      return;
    }

    const queryKey = trainingFormConfigurationQueryKeys.active(tenantId, enterpriseId);
    setIsRefreshingActiveForm(true);
    setValues(createEmptyTrainingForm());
    setCustomValues({});
    setErrors({});
    setSubmitError(null);
    setPendingFocusField(null);
    setActiveStep(0);
    try {
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, null);
      await activeFormQ.refetch();
    } finally {
      setIsRefreshingActiveForm(false);
    }
  };
  if (mode === "create" && isRefreshingActiveForm) {
    return <div role="status" className="rounded-2xl border border-[#d7e5df] bg-[#f9fcfa] px-5 py-12 text-center text-sm font-semibold text-[#52736a]">Cleared the previous form and entered data. Loading the latest active Training form configuration…</div>;
  }
  if (mode === "create" && !activeForm) {
    return (
      <div className="w-full">
        <header className="flex flex-col gap-4 border-b border-[#edf3f0] pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Link href="/admin/trainings" className="text-sm font-semibold text-[#1f6a58]">Back to Trainings</Link>
            <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-[#7f9d94]">TRAINING FORM</p>
            <h1 className="mt-2 text-2xl font-bold text-[#06201c] sm:text-3xl">Create Training</h1>
          </div>
          <Link href="/admin/trainings" className="inline-flex h-11 items-center justify-center rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#52736a]">Cancel</Link>
        </header>
        <section role={formConfigError ? "alert" : "status"} className="mt-6 rounded-2xl border border-[#eadbb8] bg-[#fffaf0] p-6">
          <h2 className="text-lg font-bold text-[#735c1e]">
            {formConfigError ? "Unable to load the active Training form configuration." : "No active Super Admin Training form configuration is available."}
          </h2>
          <p className="mt-2 text-sm text-[#735c1e]">
            {formConfigError
              ? "Retry loading the active form configuration before creating a Training."
              : "Ask your Super Admin to publish an active Training form configuration before creating a Training."}
          </p>
          <button type="button" onClick={() => { void refetchFormConfig(); }} disabled={isRefreshingActiveForm} className="mt-4 h-10 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white disabled:opacity-60">
            {isRefreshingActiveForm ? "Reloading…" : "Retry"}
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="w-full">
      {mode === "create" && formConfigError ? (
        <div role="alert" className="mb-3 rounded-xl border border-[#eadbb8] bg-[#fffaf0] px-4 py-2 text-xs font-semibold text-[#735c1e]">Could not refresh the active Training form configuration. Retry clears entered data from the previous form and reloads the latest active form. <button type="button" onClick={() => { void refetchFormConfig(); }} disabled={isRefreshingActiveForm} className="underline disabled:opacity-60">{isRefreshingActiveForm ? "Reloading…" : "Retry"}</button></div>
      ) : activeForm ? (
        <div className="mb-3 rounded-xl border border-[#bce8d1] bg-[#effaf4] px-4 py-2 text-xs font-semibold text-[#167550]">{mode === "edit" ? `Historical form: ${activeForm.title}` : `Using Super Admin form: ${activeForm.title}`} {activeForm.is_global ? "(Global)" : `(${activeForm.enterprise_ids.length} enterprises)`} — {configuredSections.length} sections, {configuredSections.reduce((sum, s) => sum + s.fields.length, 0)} fields.</div>
      ) : formConfigError ? (
        <div role="alert" className="mb-3 rounded-xl border border-[#eadbb8] bg-[#fffaf0] px-4 py-2 text-xs font-semibold text-[#735c1e]">Could not load the historical Training form configuration — using the standard edit form instead. <button type="button" onClick={refetchFormConfig} className="underline">Retry</button></div>
      ) : null}
      <header className="flex flex-col gap-4 border-b border-[#edf3f0] pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href={backHref} className="text-sm font-semibold text-[#1f6a58]">Back to {mode === "edit" ? "Training" : "Trainings"}</Link>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-[#7f9d94]">{mode === "edit" ? initialTraining?.status ?? "TRAINING" : "DRAFT TRAINING"}</p>
          <h1 className="mt-2 text-2xl font-bold text-[#06201c] sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-[#52736a] sm:text-base">{mode === "edit" ? initialTraining?.title : "Build and review a new training for your enterprise."}</p>
        </div>
        <Link href={backHref} className="inline-flex h-11 items-center justify-center rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#52736a]">Cancel</Link>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="Training editor sections" className="rounded-2xl border border-[#e1ebe6] bg-white p-3 shadow-sm">
          {activeForm ? (
            editorSteps.map((step, index) => (
              <button key={`${step}-${index}`} type="button" onClick={() => setActiveStep(index)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold ${getSectionFieldKeys(index).some((key) => errors[key]?.length) ? "text-[#b42318]" : activeStep === index ? "bg-[#e8f6ee] text-[#1f6a58]" : "text-[#52736a] hover:bg-[#f9fcfa]"}`}>
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border border-current text-xs ${getSectionFieldKeys(index).some((key) => errors[key]?.length) ? "bg-[#fff1f0] font-bold" : ""}`}>{getSectionFieldKeys(index).some((key) => errors[key]?.length) ? "!" : index + 1}</span>
                {step}
              </button>
            ))
          ) : (
            steps.map((step, index) => (
              <button key={step} type="button" onClick={() => setActiveStep(index)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold ${getSectionFieldKeys(index).some((key) => errors[key]?.length) ? "text-[#b42318]" : activeStep === index ? "bg-[#e8f6ee] text-[#1f6a58]" : "text-[#52736a] hover:bg-[#f9fcfa]"}`}>
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border border-current text-xs ${getSectionFieldKeys(index).some((key) => errors[key]?.length) ? "bg-[#fff1f0] font-bold" : ""}`}>{getSectionFieldKeys(index).some((key) => errors[key]?.length) ? "!" : index + 1}</span>
                {step}
              </button>
            ))
          )}
        </nav>
        <main className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-7">
          {activeForm ? (
            activeStep < configuredSections.length ? (
              <ConfiguredCreateTrainingSection key={`${activeForm.id}:${activeForm.version_id ?? activeForm.updated_at ?? "current"}:${configuredSections[activeStep].id}`} section={configuredSections[activeStep]} allFields={trainingFormSections.flatMap((section) => section.fields)} tenantId={tenantId} values={values} update={update} errors={errors} customValues={customValues} setCustomValues={updateCustomValues} trainingCategories={trainingCategories} categoriesLoading={trainingCategoriesQuery.isLoading} categoriesError={trainingCategoriesQuery.isError} retryCategories={() => { void trainingCategoriesQuery.refetch(); }} preserveLegacyCategoryValues={mode === "edit"} />
            ) : (
              <section className="space-y-4">
                <h2 className="text-xl font-bold text-[#06201c]">Review & Submit</h2>
                <p className="text-sm text-[#52736a]">Review all sections from the {mode === "edit" ? "historical" : "Super Admin global"} form before saving.</p>
                <TrainingConfiguredValueView sections={reviewSections} />
              </section>
            )
          ) : (
            <StaticSection {...sharedProps} />
          )}
          {isResolvingEnterprise ? <div role="status" className="mt-6 rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-4 py-3 text-sm font-semibold text-[#52736a]">Checking the linked Enterprise…</div> : null}
          {isCreateBlockedByEnterprise ? <div role="status" className="mt-6 rounded-xl border border-[#eadbb8] bg-[#fffaf0] px-4 py-3 text-sm font-semibold text-[#735c1e]">Creating a Training is unavailable until an Enterprise is linked. The current backend TrainingCreate contract requires an enterprise_id.</div> : null}
          {submitError ? <div role="alert" className="mt-6 rounded-xl border border-[#f3d0cb] bg-[#fff6f5] px-4 py-3 text-sm font-semibold text-[#b42318]">{submitError}</div> : null}
          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[#edf3f0] pt-5 sm:flex-row sm:justify-between">
            {activeStep > 0 ? <button type="button" onClick={() => setActiveStep((current) => current - 1)} disabled={saveMutation.isPending} className="h-11 rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#52736a] disabled:opacity-50">Back</button> : null}
            {(activeForm ? activeStep === editorSteps.length - 1 : activeStep === steps.length - 1) ? (
              <button type="button" onClick={submit} disabled={saveMutation.isPending || isResolvingEnterprise || isCreateBlockedByEnterprise || (mode === "edit" && !isDirty)} className="h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm disabled:opacity-60">
                {saveMutation.isPending ? (mode === "edit" ? (initialTraining?.status === "unpublished" ? "Submitting..." : "Saving...") : "Creating...") : mode === "edit" ? (initialTraining?.status === "unpublished" ? "Save & submit for approval" : "Save Changes") : "Create Training"}
              </button>
            ) : (
              <button type="button" onClick={continueToNext} className="h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm">Continue</button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
