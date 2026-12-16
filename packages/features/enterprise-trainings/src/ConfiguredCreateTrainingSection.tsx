"use client";

import { useQuery } from "@tanstack/react-query";
import { listCurrencies } from "@ihp/commerce";
import { getTenantMembers } from "@ihp/enterprise-runtime";
import { formatTrainingDateTime, formatTrainingScheduleRange } from "@ihp/shared";
import { useEffect, useRef, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import type { CreateTrainingFormValues } from "./create-training-form";
import type { TrainingFormField, TrainingFormSection } from "./training-form-config.service";
import { isTrainingFormFieldVisible, TRAINING_OTHER_OPTION_VALUE } from "./training-form-field-settings";
import { getTrainingCustomOtherText } from "./training-custom-values";
import TrainingMediaField from "./TrainingMediaField";
import { ConfiguredTrainingUrlField } from "./ConfiguredTrainingUrlField";
import TrainingFaqEditor from "./TrainingFaqEditor";
import TrainingTaxonomyField from "./TrainingTaxonomyField";
import TrainingTaxClassField from "./TrainingTaxClassField";
import type { TrainingCategoryOption } from "./training-categories.service";
import { getEnabledTrainingDeliverySubfields, getTrainingDeliveryCompositeKey, isTrainingAccessInformationField, isTrainingDeliveryCompositeChild } from "./training-delivery-fields";
import { getTrainingDateMinimum, getTrainingDateTimeMinimum, getTrainingTimeZoneOptions, preserveTrainingReferenceValue } from "./training-reference-options";
import { DateLocalInput, DateTimeLocalInput } from "@ihp/ui";

type UpdateForm = <Key extends keyof CreateTrainingFormValues>(key: Key, value: CreateTrainingFormValues[Key]) => void;

const inputClass = "mt-1.5 h-10 w-full min-w-0 max-w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm font-normal text-[#06201c] outline-none focus:border-[#1f6a58]";
const TRAINING_DELIVERY_MODE_OPTIONS = ["hybrid", "physical", "online", "self_paced"] as const;

const CORE_FIELDS: Record<string, keyof CreateTrainingFormValues> = {
  title: "title",
  description: "description",
  category: "category",
  subcategory: "subcategory",
  tags: "tags",
  learning_objectives: "learning_objectives",
  instructor_id: "instructor_id",
  instructor_name: "instructor_name",
  instructor_bio: "instructor_bio",
  requirements: "requirements",
  primary_image: "primary_image",
  gallery_images: "gallery_images",
  promotional_video: "promotional_video",
  documents: "documents",
  notes_documents: "instructor_notes",
  delivery_mode: "delivery_mode",
  course_type: "course_type",
  duration: "duration",
  start_date: "start_date",
  end_date: "end_date",
  start_time: "start_time",
  end_time: "end_time",
  venue: "venue",
  address: "address",
  meeting_link: "meeting_link",
  delivery_instructions: "delivery_instructions",
  enrolment_start: "enrolment_start",
  enrolment_end: "enrolment_end",
  time_zone: "time_zone",
  capacity: "capacity",
  pricing_type: "pricing_type",
  price: "price",
  currency: "currency",
  tax_class: "tax_class",
  promo_price: "promo_price",
  coupon_code: "coupon_code",
  requires_approval: "requires_approval",
  access_duration_days: "access_duration_days",
  access_expiry_type: "access_expiry_type",
  access_expiry_days: "access_expiry_days",
  location_id: "location_id",
  level: "level",
  language: "language",
  recurring: "recurring",
  schedule_exceptions: "schedule_exceptions",
  meeting_provider: "meeting_provider",
  meeting_passcode: "meeting_passcode",
  instructor_role: "instructor_role",
  instructor_notes: "instructor_notes",
  notes_pdf_url: "notes_pdf_url",
  target_audience: "target_audience",
  difficulty_level: "difficulty_level",
  offline_enabled: "offline_enabled",
  session_mode: "session_mode",
  discussions: "discussions",
  announcements: "announcements",
  moderation_history: "moderation_history",
  subtitle: "subtitle",
  faqs: "faqs",
  instructor_photo: "instructor_photo",
  instructor_credentials: "instructor_credentials",
  badges: "badges",
};

function isLearningObjectivesField(field: TrainingFormField): boolean {
  return [field.key, field.apiKey ?? "", field.stable_key ?? "", field.label]
    .some((value) => ["learning_objectives", "learning_objective", "objectives", "objective"]
      .includes(value.trim().replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")));
}

const DELIVERY_FIELDS_REMOVED_FROM_TRAINING = ["check_in", "pass_code", "qr_payload"];

function OptionalTrainingMediaField({
  field,
  addLabel,
  value,
  kind,
  purpose,
  accept,
  allowedMimeTypes,
  onChange,
}: {
  field: TrainingFormField;
  addLabel: "video" | "notesPdf";
  value: string;
  kind: "video" | "document";
  purpose: "lesson_video" | "lesson_document";
  accept: string;
  allowedMimeTypes?: readonly string[];
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(Boolean(value));
  const { t } = useTranslation("enterpriseTrainings");
  if (!isOpen) {
    const buttonLabel = addLabel === "video" ? t("media.addVideo") : t("media.addNotesPdf");
    return (
      <button type="button" onClick={() => setIsOpen(true)} className="text-sm font-semibold text-[#1f6a58]">
        + {buttonLabel}
      </button>
    );
  }
  return (
    <div>
      <TrainingMediaField
        fieldKey={field.key}
        label={addLabel === "video" ? t("media.video") : t("media.notesPdf")}
        value={value}
        kind={kind}
        accept={accept}
        purpose={purpose}
        allowedMimeTypes={allowedMimeTypes ?? field.frontendSettings?.upload?.allowed_mime_types}
        maxFileSizeMb={field.frontendSettings?.upload?.max_file_size_mb}
        placeholder={field.placeholder ?? "https://…"}
        onChange={onChange}
      />
      {!value ? <button type="button" onClick={() => setIsOpen(false)} className="mt-2 text-xs font-semibold text-[#52736a] underline">{t("media.cancel")}</button> : null}
    </div>
  );
}

type RichTextCommand = "bold" | "italic" | "underline";
type RichTextState = Record<RichTextCommand, boolean>;
const EMPTY_RICH_TEXT_STATE: RichTextState = { bold: false, italic: false, underline: false };
const RICH_TEXT_TAGS = new Set(["BR", "EM", "I", "P", "STRONG", "U", "B"]);

function sanitizeFormRichText(html: string): string {
  if (typeof DOMParser === "undefined") return "";
  const document = new DOMParser().parseFromString(html, "text/html");
  const walk = (node: Node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const element = child as HTMLElement;
        if (!RICH_TEXT_TAGS.has(element.tagName)) {
          element.replaceWith(document.createTextNode(element.textContent ?? ""));
          return;
        }
        [...element.attributes].forEach((attribute) => element.removeAttribute(attribute.name));
        walk(element);
      }
    });
  };
  walk(document.body);
  return document.body.innerHTML;
}

function isEmptyRichText(value: string): boolean {
  return !value.replace(/<br\s*\/?>(\s*)/gi, "").replace(/&nbsp;/gi, " ").replace(/<[^>]*>/g, "").trim();
}

function UiOnlyRichTextField({
  label,
  value,
  required,
  onChange,
}: {
  label: string;
  value: string;
  required: string;
  onChange: (value: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<RichTextState>(EMPTY_RICH_TEXT_STATE);
  useEffect(() => { const editor = editorRef.current; const safeValue = sanitizeFormRichText(value); if (editor && editor.innerHTML !== safeValue) editor.innerHTML = safeValue; }, [value]);
  const syncActive = () => { try { setActive({ bold: document.queryCommandState("bold"), italic: document.queryCommandState("italic"), underline: document.queryCommandState("underline") }); } catch { setActive(EMPTY_RICH_TEXT_STATE); } };
  const commit = () => { const editor = editorRef.current; if (!editor) return; const safeValue = sanitizeFormRichText(editor.innerHTML); if (editor.innerHTML !== safeValue) editor.innerHTML = safeValue; onChange(isEmptyRichText(safeValue) ? "" : safeValue); syncActive(); };
  const applyFormat = (command: RichTextCommand) => { const editor = editorRef.current; if (!editor) return; editor.focus(); document.execCommand(command, false); commit(); };
  return <div className="block text-sm font-semibold text-[#06201c]"><label>{label}{required}</label><div className="mt-1.5 flex flex-wrap gap-1 rounded-t-xl border border-b-0 border-[#d7e5df] bg-[#f4faf7] p-2" role="toolbar" aria-label={`${label} formatting`}>{(["bold", "italic", "underline"] as const).map((command) => <button key={command} type="button" aria-label={command} aria-pressed={active[command]} onMouseDown={(event) => event.preventDefault()} onClick={() => applyFormat(command)} className={`rounded-lg px-3 py-1.5 text-sm font-bold text-[#1f6a58] ${active[command] ? "bg-[#d6eee1]" : "bg-white"}`}>{command === "bold" ? "B" : command === "italic" ? "I" : "U"}</button>)}</div><div ref={editorRef} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" onInput={commit} onKeyUp={syncActive} onMouseUp={syncActive} className="min-h-28 rounded-b-xl border border-[#d7e5df] bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#1f6a58]" /></div>;
}

function RepeatableMediaField({
  label,
  fieldKey,
  rowsValue,
  kind,
  accept,
  purpose,
  allowedMimeTypes,
  maxFileSizeMb,
  placeholder,
  onChange,
}: {
  label: string;
  fieldKey?: string;
  rowsValue: unknown;
  kind: "image" | "video" | "document";
  accept: string;
  purpose: "image" | "lesson_video" | "lesson_document";
  allowedMimeTypes?: readonly string[];
  maxFileSizeMb?: number | null;
  placeholder?: string;
  onChange: (value: string[]) => void;
}) {
  const initialRows = Array.isArray(rowsValue)
    ? rowsValue.map((item) => String(item).trim()).filter(Boolean)
    : typeof rowsValue === "string" && rowsValue.trim()
      ? rowsValue.split(",").map((item) => item.trim()).filter(Boolean)
      : [];
  const [rows, setRows] = useState<string[]>(initialRows.length > 0 ? initialRows : [""]);

  useEffect(() => {
    const updated = Array.isArray(rowsValue)
      ? rowsValue.map((item) => String(item).trim()).filter(Boolean)
      : typeof rowsValue === "string" && rowsValue.trim()
        ? rowsValue.split(",").map((item) => item.trim()).filter(Boolean)
        : [];
    if (updated.length > 0) {
      setRows(updated);
    }
  }, [rowsValue]);

  const updateRow = (index: number, value: string) => {
    const next = rows.map((row, rowIndex) => (rowIndex === index ? value : row));
    setRows(next);
    onChange(next.filter((item) => item.trim().length > 0));
  };

  const removeRow = (index: number) => {
    const next = rows.filter((_, rowIndex) => rowIndex !== index);
    const safeNext = next.length > 0 ? next : [""];
    setRows(safeNext);
    onChange(safeNext.filter((item) => item.trim().length > 0));
  };

  const addRow = () => {
    setRows((current) => [...current, ""]);
  };

  const itemNoun = kind === "image" ? "image" : kind === "video" ? "video" : "document";

  return (
    <div className="block min-w-0 text-sm font-semibold text-[#06201c]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>{label}</p>
        <button
          type="button"
          onClick={addRow}
          className="text-xs font-bold text-[#1f6a58] hover:text-[#175345]"
        >
          + Add {itemNoun}
        </button>
      </div>
      <div className="mt-2 space-y-3">
        {rows.map((row, index) => (
          <div key={`${label}-${index}`} className="relative rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-3">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#7f9d94]">
                {label} #{index + 1}
              </span>
              {rows.length > 1 || row ? (
                <button
                  type="button"
                  onClick={() => removeRow(index)}
                  className="text-xs font-semibold text-[#b42318] hover:underline"
                >
                  Remove
                </button>
              ) : null}
            </div>
            <div className="mt-2">
              <TrainingMediaField
                fieldKey={fieldKey || ""}
                label={`${label} ${index + 1}`}
                value={row}
                kind={kind}
                accept={accept}
                purpose={purpose}
                allowedMimeTypes={allowedMimeTypes}
                maxFileSizeMb={maxFileSizeMb}
                placeholder={placeholder ?? "https://…"}
                onChange={(url) => updateRow(index, url)}
              />
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={addRow}
        className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#1f6a58] hover:text-[#175345]"
      >
        + Add another {itemNoun}
      </button>
    </div>
  );
}

function scalar(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function numberRangeError(value: unknown, label: string, min?: number | null, max?: number | null): string | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const numericValue = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(numericValue)) return undefined;
  if (min != null && numericValue < min) return `${label} must be at least ${min}.`;
  if (max != null && numericValue > max) return `${label} must be at most ${max}.`;
  return undefined;
}

function clampNumberToRange(value: string, min?: number | null, max?: number | null): { value: string; bound: "minimum" | "maximum" | null } {
  if (!value.trim()) return { value, bound: null };
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return { value, bound: null };
  if (min != null && numericValue < min) return { value: String(min), bound: "minimum" };
  if (max != null && numericValue > max) return { value: String(max), bound: "maximum" };
  return { value, bound: null };
}

/** Drops the upper bound when intermediate values invert the range so the native picker never receives an impossible window. */
function boundedDateTimeMax(min: string | undefined, max: string | number | undefined): string | number | undefined {
  if (min && typeof max === "string" && min > max) return undefined;
  return max;
}

function getNumberInputHint(
  t: TFunction<"enterpriseTrainings">,
  min?: number | null,
  max?: number | null,
): string {
  if (min != null && max != null) return t("numberInput.hintWithRange", { min, max });
  if (min != null) return t("numberInput.hintWithMinimum", { min });
  if (max != null) return t("numberInput.hintWithMaximum", { max });
  return t("numberInput.hint");
}

function trainingInputType(field: TrainingFormField, key: string): string {
  const normKey = key.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const normLabel = (field.label ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (
    normKey === "start_time" ||
    normKey === "end_time" ||
    field.type === "time" ||
    /(^|_)time(_|$)/i.test(normKey) ||
    /(^|_)time(_|$)/i.test(normLabel)
  ) return "time";

  const isDateTime = [field.type, field.valueType].some((value) =>
    typeof value === "string"
    && (value.trim().toLowerCase().replace(/[-_ ]/g, "") === "datetime" || value.trim().toLowerCase() === "datetime-local"),
  );
  if (isDateTime) return "datetime-local";

  if (
    field.type === "date" ||
    field.valueType === "date" ||
    /(^|_)date(_|$)/i.test(normKey) ||
    /(^|_)date(_|$)/i.test(normLabel)
  ) return "date";

  if (field.type === "number" || /(^|_)num(ber)?(_|$)/i.test(normKey) || /(^|_)num(ber)?(_|$)/i.test(normLabel)) return "number";
  if (field.type === "url" || /(^|_)url(_|$)/i.test(normKey) || /(^|_)url(_|$)/i.test(normLabel)) return "url";
  return "text";
}

function isDeliveryFieldApplicable(field: TrainingFormField, deliveryMode: string): boolean {
  const identifiers = [field.key, field.stable_key ?? "", field.label].map((value) => value.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const isLocationField = identifiers.some((value) => ["location", "location_id"].includes(value))
    || identifiers.some((value) => value.includes("location_id"));
  if (isLocationField) return false;
  const isVenueField = identifiers.some((value) => ["venue", "address", "venue_name", "venue_address"].includes(value));
  const isLiveField = identifiers.some((value) => ["meeting_link", "meeting_provider", "meeting_id", "meeting_passcode", "delivery_instructions"].includes(value))
    || identifiers.some((value) => value.includes("meeting_provider") || value.includes("meeting_link") || value.includes("delivery_instruction"));
  if (isVenueField) return deliveryMode === "physical" || deliveryMode === "hybrid";
  if (isLiveField) return deliveryMode === "online" || deliveryMode === "hybrid";
  return true;
}

function isPricingFieldApplicable(field: TrainingFormField, pricingType: string): boolean {
  const identifiers = [field.key, field.stable_key ?? "", field.label].map((value) => value.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const isPricingField = identifiers.some((value) => ["price", "currency", "promo_price", "coupon_code", "tax_class"].includes(value))
    || identifiers.some((value) => value.includes("promo_price") || value.includes("coupon_code"));
  return !isPricingField || pricingType === "paid";
}

function getTrainingSectionTip(title: string): string | null {
  const normalized = title.trim().toLowerCase();
  if (normalized.includes("basic")) return "Use a specific, benefit-driven title and explain who the training is for and what learners will achieve.";
  if (normalized.includes("schedule")) return "Set the enrolment window carefully: closing enrolment hides the enrolment action from learners.";
  if (normalized.includes("location") || normalized.includes("delivery")) return "Add meeting details for Live delivery. Hybrid can include both meeting and venue details.";
  if (normalized.includes("pricing")) return "Choose Free or Paid first. Paid trainings can include a promo price.";
  if (normalized.includes("capacity") || normalized.includes("registration")) return "Require approval for selective cohorts and set access expiry when learners should lose access automatically.";
  if (normalized.includes("media") || normalized.includes("image")) return "Use a clear 16:9 primary image; adding a few gallery images helps learners understand the experience.";
  if (normalized.includes("additional") || normalized.includes("configuration")) return "Add course notes and collaboration settings for learners and instructors.";
  return null;
}

/** Renders one server-authoritative Training form section in configured field order. */
export default function ConfiguredCreateTrainingSection({
  section,
  allFields,
  tenantId,
  values,
  update,
  errors,
  customValues,
  setCustomValues,
  trainingCategories,
  categoriesLoading,
  categoriesError,
  retryCategories,
  preserveLegacyCategoryValues,
}: {
  section: TrainingFormSection;
  allFields: readonly TrainingFormField[];
  tenantId: string | null;
  values: CreateTrainingFormValues;
  update: UpdateForm;
  errors: Record<string, string[]>;
  customValues: Record<string, unknown>;
  setCustomValues: (next: Record<string, unknown>) => void;
  trainingCategories: readonly TrainingCategoryOption[];
  categoriesLoading: boolean;
  categoriesError: boolean;
  retryCategories: () => void;
  preserveLegacyCategoryValues: boolean;
}) {
  const fields = [...section.fields]
    .filter((field) => field.enabled !== false)
    .filter((field) => !isTrainingAccessInformationField(field))
    .filter((field) => !DELIVERY_FIELDS_REMOVED_FROM_TRAINING.includes(field.key))
    .filter((field) => !isTrainingDeliveryCompositeChild(field, allFields))
    .filter((field) => isDeliveryFieldApplicable(field, values.delivery_mode))
    .filter((field) => isPricingFieldApplicable(field, values.pricing_type))
    .filter((field) => isTrainingFormFieldVisible(field, allFields, values, customValues))
    .sort((a, b) => a.order - b.order);
  const isPricingSection = section.title.trim().toLowerCase().includes("pricing");
  const hasTaxClassField = fields.some((field) =>
    [field.key, field.apiKey ?? "", field.stable_key ?? ""].some((candidate) => candidate.trim().toLowerCase() === "tax_class"),
  );
  const sectionTip = getTrainingSectionTip(section.title);
  const scheduleFieldKeys = new Set(["start_date", "end_date", "start_time", "end_time", "enrolment_start", "enrolment_end"]);
  const hasScheduleFields = fields.some((field) => [field.key, field.apiKey ?? "", field.stable_key ?? ""]
    .some((candidate) => scheduleFieldKeys.has(candidate.trim().toLowerCase())));
  const hasScheduleValues = hasScheduleFields && Boolean(values.start_date || values.end_date || values.enrolment_start || values.enrolment_end);
  const schedulePreview = formatTrainingScheduleRange({ startDate: values.start_date, endDate: values.end_date });
  const enrolmentPreview = formatTrainingScheduleRange({ startDate: values.enrolment_start, endDate: values.enrolment_end });
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#06201c]">{section.title || "Section"}</h2>
        {section.description ? <p className="mt-1 break-words text-sm text-[#52736a]">{section.description}</p> : null}
        {sectionTip ? <p className="mt-2 rounded-lg border border-[#e1ebe6] bg-white px-3 py-2 text-xs leading-4 text-[#1f6a58]"><span className="font-semibold">Tip:</span> {sectionTip}</p> : null}
      </div>
      {isPricingSection ? (
        <label className="block text-sm font-semibold text-[#06201c]">
          Pricing
          <select
            value={values.pricing_type}
            onChange={(event) => update("pricing_type", event.target.value as "free" | "paid")}
            className={inputClass}
          >
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
        </label>
      ) : null}
      {hasScheduleValues ? (
        <div className="rounded-xl border border-[#cfe0d8] bg-[#edf3f0] p-4 text-xs text-[#52736a]" aria-live="polite">
          <p className="font-bold uppercase tracking-[0.12em] text-[#1f6a58]">Readable preview</p>
          <p className="mt-2"><span className="font-semibold text-[#06201c]">Training:</span> {schedulePreview}</p>
          {values.start_date ? <p className="mt-1"><span className="font-semibold text-[#06201c]">Starts:</span> {formatTrainingDateTime(values.start_date)}</p> : null}
          {values.end_date ? <p className="mt-1"><span className="font-semibold text-[#06201c]">Ends:</span> {formatTrainingDateTime(values.end_date)}</p> : null}
          <p className="mt-1"><span className="font-semibold text-[#06201c]">Enrolment:</span> {enrolmentPreview}</p>
        </div>
      ) : null}
      <div className="grid min-w-0 gap-4 md:grid-cols-[repeat(2,minmax(0,1fr))]">
        {fields.map((field) => (
          <div key={field.id} className="min-w-0 break-words" data-training-field={field.key}>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs" aria-label={`${field.label} content visibility`}>
              <span className={`rounded-full px-2 py-1 font-semibold ${field.frontendSettings?.contentVisibility === "admin_only" ? "bg-[#f4eafd] text-[#6f4296]" : "bg-[#eef6f2] text-[#1f6a58]"}`}>
                {field.frontendSettings?.contentVisibility === "admin_only" ? "Enterprise Admin Only" : "Published content"}
              </span>
              <span className="text-[#718d84]">
                {field.frontendSettings?.contentVisibility === "admin_only" ? "Enterprise Admin can enter the value • Not included in published content." : "Included in published content."}
              </span>
            </div>
            <ConfiguredField
              field={field}
              tenantId={tenantId}
              values={values}
              update={update}
              errors={errors}
              customValues={customValues}
              setCustomValues={setCustomValues}
              trainingCategories={trainingCategories}
              categoriesLoading={categoriesLoading}
              categoriesError={categoriesError}
              retryCategories={retryCategories}
              preserveLegacyCategoryValues={preserveLegacyCategoryValues}
            />
          </div>
        ))}
      </div>
      {isPricingSection && values.pricing_type === "paid" && !hasTaxClassField ? (
        <TrainingTaxClassField value={values.tax_class} onChange={(next) => update("tax_class", next)} error={errors.tax_class?.[0]} />
      ) : null}
    </section>
  );
}

type TrainingConfiguredOptions = NonNullable<TrainingFormField["configuredOptions"]>;

function withCustomOtherOption(options: TrainingConfiguredOptions): TrainingConfiguredOptions {
  if (options.some((option) => option.value === TRAINING_OTHER_OPTION_VALUE)) return options;
  return [...options, { value: TRAINING_OTHER_OPTION_VALUE, label: "Other", position: options.length + 1 }];
}

/** Updates the free-text half of a custom "Other" answer without discarding configured selections. */
function updateCustomOtherText(field: TrainingFormField, current: unknown, text: string): string | string[] {
  const expectsArray = field.valueType?.toLowerCase() === "array" || field.valueType?.trim().endsWith("[]") === true;
  if (!expectsArray) return text;
  const configuredIdentifiers = new Set<string>([TRAINING_OTHER_OPTION_VALUE]);
  for (const option of [
    ...(field.configuredOptions ?? []),
    ...(field.options ?? []).map((value, index) => ({ value, label: value, position: index + 1 })),
  ]) {
    configuredIdentifiers.add(String(option.value));
    configuredIdentifiers.add(String(option.label));
  }
  const selected = Array.isArray(current) ? current.map(String) : current == null || current === "" ? [] : [String(current)];
  const configuredSelection = selected.filter((item) => configuredIdentifiers.has(item) && item !== TRAINING_OTHER_OPTION_VALUE);
  return text.trim() ? [...configuredSelection, text] : configuredSelection;
}

function TrainingCustomOtherInput({
  fieldId,
  label,
  value,
  onChange,
}: {
  fieldId: string;
  label: string;
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <label htmlFor={`training-other-${fieldId}`} className="mt-2 block text-xs font-semibold text-[#52736a]">
      Other — please specify
      <input
        id={`training-other-${fieldId}`}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
      <span className="sr-only">{label} custom value</span>
    </label>
  );
}

function ConfiguredField({
  field,
  tenantId,
  values,
  update,
  errors,
  customValues,
  setCustomValues,
  trainingCategories,
  categoriesLoading,
  categoriesError,
  retryCategories,
  preserveLegacyCategoryValues,
}: {
  field: TrainingFormField;
  tenantId: string | null;
  values: CreateTrainingFormValues;
  update: UpdateForm;
  errors: Record<string, string[]>;
  customValues: Record<string, unknown>;
  setCustomValues: (next: Record<string, unknown>) => void;
  trainingCategories: readonly TrainingCategoryOption[];
  categoriesLoading: boolean;
  categoriesError: boolean;
  retryCategories: () => void;
  preserveLegacyCategoryValues: boolean;
}) {
  const [rangeAdjustment, setRangeAdjustment] = useState<"minimum" | "maximum" | null>(null);
  const [tagDraftError, setTagDraftError] = useState<string | null>(null);
  const { t } = useTranslation("enterpriseTrainings");
  const key = field.key;
  const required = field.required ? " *" : "";
  const error = errors[key]?.[0] ?? (field.apiKey ? errors[field.apiKey]?.[0] : undefined) ?? (field.stable_key ? errors[field.stable_key]?.[0] : undefined);
  const isLearningObjectives = isLearningObjectivesField(field);
  const mappedCoreField = isLearningObjectives
    ? "learning_objectives"
    : CORE_FIELDS[key] ?? (field.apiKey ? CORE_FIELDS[field.apiKey] : undefined) ?? (field.stable_key ? CORE_FIELDS[field.stable_key] : undefined);
  const isDedicatedCoreField = mappedCoreField !== undefined && [
    "start_date", "end_date", "start_time", "end_time", "enrolment_start", "enrolment_end",
    "meeting_link", "meeting_provider", "delivery_instructions", "venue", "address", "delivery_mode",
    "price", "currency", "tax_class", "promo_price", "coupon_code",
  ].includes(mappedCoreField);
  // These values have dedicated Training API columns. Quarantining them into custom_values
  // when a form marks them "custom" drops them from the main training entity.
  const coreField = field.source === "custom" && !isDedicatedCoreField && !isLearningObjectives ? undefined : mappedCoreField;
  const currenciesQuery = useQuery({
    queryKey: ["training-currencies"],
    queryFn: () => listCurrencies(),
    enabled: field.source !== "custom" && coreField === "currency",
    retry: false,
    staleTime: 30_000,
  });
  const inputType = trainingInputType(field, key);
  const deliveryMode = values.delivery_mode;
  if (!isPricingFieldApplicable(field, values.pricing_type)) return null;
  const deliveryComposite = getTrainingDeliveryCompositeKey(field);
  if (deliveryComposite) {
    const requiredFields = new Set(field.frontendSettings?.requiredFields ?? []);
    const subfields = getEnabledTrainingDeliverySubfields(field, deliveryComposite);
    return (
      <fieldset aria-label={field.label} className="min-w-0 space-y-3 md:col-span-2">
        {field.helpText ? <p className="-mt-2 text-xs font-normal text-[#52736a]">{field.helpText}</p> : null}
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          {subfields.map((subfield) => {
            const required = Boolean(subfield.requiredByDomain || requiredFields.has(subfield.key));
            return (
              <label key={subfield.key} className="min-w-0 text-sm font-semibold text-[#06201c]">
                {subfield.label}{required ? " *" : ""}
                {subfield.type === "select" ? (
                  <select id={`training-field-${subfield.valueKey}`} value={scalar(values[subfield.valueKey as keyof CreateTrainingFormValues])} onChange={(event) => update(subfield.valueKey as keyof CreateTrainingFormValues, event.target.value as never)} className={inputClass}>
                    <option value="">Select a provider</option>
                    <option value="zoom">Zoom</option>
                    <option value="meet">Google Meet</option>
                    <option value="teams">Microsoft Teams</option>
                  </select>
                ) : subfield.type === "textarea" ? (
                  <textarea id={`training-field-${subfield.valueKey}`} value={scalar(values[subfield.valueKey as keyof CreateTrainingFormValues])} onChange={(event) => update(subfield.valueKey as keyof CreateTrainingFormValues, event.target.value as never)} rows={2} className={`${inputClass} h-auto py-2`} />
                ) : (
                  <input id={`training-field-${subfield.valueKey}`} type={subfield.type} value={scalar(values[subfield.valueKey as keyof CreateTrainingFormValues])} onChange={(event) => update(subfield.valueKey as keyof CreateTrainingFormValues, event.target.value as never)} placeholder={field.placeholder} className={inputClass} />
                )}
                {errors[subfield.valueKey]?.[0] ? <p className="mt-1 text-xs font-normal text-[#b42318]">{errors[subfield.valueKey][0]}</p> : null}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }
  if (field.source !== "custom" && (coreField === "time_zone" || coreField === "currency")) {
    const value = scalar(values[coreField]);
    const supportedCurrencyOptions = currenciesQuery.data?.items
      ?.filter((currency) => currency.is_active)
      .map((currency) => ({
        value: currency.code,
        label: currency.name ? `${currency.code} — ${currency.name}` : currency.code,
      }));
    const standardOptions = coreField === "time_zone"
      ? getTrainingTimeZoneOptions(value)
      : supportedCurrencyOptions ?? [];
    const allowedValues = field.configuredOptions?.map((option) => option.value);
    const filteredOptions = allowedValues?.length
      ? standardOptions.filter((option) => allowedValues.includes(option.value))
      : standardOptions;
    const options = coreField === "currency"
      ? filteredOptions
      : allowedValues?.length
        ? filteredOptions
        : preserveTrainingReferenceValue(filteredOptions, value);
    const isValueAllowed = options.some((option) => option.value === value);
    return (
      <label className="block text-sm font-semibold text-[#06201c]">
        {field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}
        <select id={`training-field-${field.id}`} disabled={coreField === "currency" && (currenciesQuery.isPending || currenciesQuery.isError || options.length === 0)} value={value} required={field.required} aria-invalid={Boolean(error || (coreField === "currency" && value && !isValueAllowed)) || undefined} onChange={(event) => update(coreField, event.target.value)} className={inputClass}>
          <option value="">{field.placeholder?.trim() || t(coreField === "time_zone" ? "referenceOptions.selectTimeZone" : "referenceOptions.selectCurrency")}</option>
          {coreField === "currency" && value && !isValueAllowed ? <option value={value} disabled>{value} — currently unavailable</option> : null}
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        {coreField === "currency" && currenciesQuery.isPending ? <span role="status" className="mt-1 block text-xs font-normal text-[#52736a]">{t("currencyOptionsLoading")}</span> : null}
        {coreField === "currency" && currenciesQuery.isError ? <span role="alert" className="mt-1 block text-xs font-normal text-[#b42318]">{t("currencyOptionsLoadFailed")} <button type="button" onClick={() => void currenciesQuery.refetch()} className="underline">{t("retry")}</button></span> : null}
        {coreField === "currency" && !currenciesQuery.isPending && !currenciesQuery.isError && currenciesQuery.data && options.length === 0 ? <span role="alert" className="mt-1 block text-xs font-normal text-[#b42318]">{t("currencyOptionsEmpty")}</span> : null}
        {coreField === "currency" && value && !isValueAllowed && currenciesQuery.data ? <span role="alert" className="mt-1 block text-xs font-normal text-[#b42318]">{t("currencyNoLongerAvailable")}</span> : null}
        {error ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
      </label>
    );
  }
  // Core field - bind to values
  if (coreField) {
    const isRequirementsTagList = coreField === "requirements" && field.frontendSettings?.inputMode === "tags";
    const rawCoreValue = (values as unknown as Record<string, unknown>)[coreField];
    const coreValue = Array.isArray(rawCoreValue) ? rawCoreValue.join(", ") : scalar(rawCoreValue);
    const value = coreField === "tags" ? values.tags.join(", ") : coreField === "learning_objectives" ? values.learning_objectives.join(", ") : inputType === "date" ? coreValue.slice(0, 10) : coreValue;
    const isBoolean = field.type === "checkbox";
    const isNumber = field.type === "number";
    const rangeError = isNumber ? numberRangeError(value, field.label, field.validation?.min, field.validation?.max) : undefined;
    const displayedError = error ?? rangeError;
    const setValue = (next: string) => {
      if (coreField === "tags") update("tags", next.split(",").map((s) => s.trim()).filter(Boolean).filter((s, index, all) => all.findIndex((other) => other.toLocaleLowerCase() === s.toLocaleLowerCase()) === index));
      else if (coreField === "learning_objectives") update("learning_objectives", next.split(",").map((item) => item.trim()).filter(Boolean));
      else if (coreField === "gallery_images") update("gallery_images", next.split(",").map((s) => s.trim()).filter(Boolean) as never);
      else if (coreField === "start_date" || coreField === "end_date") {
        update(coreField, next as never);
        const timeKey = coreField === "start_date" ? "start_time" : "end_time";
        const time = next.match(/T(\d{2}:\d{2})/)?.[1] ?? "";
        if (time || inputType === "datetime-local") update(timeKey, time as never);
      } else update(coreField as keyof CreateTrainingFormValues, (isBoolean ? next === "true" : isNumber ? next : next) as never);
    };
    const setNumberValue = (next: string) => {
      const adjusted = clampNumberToRange(next, field.validation?.min, field.validation?.max);
      setRangeAdjustment(adjusted.bound);
      setValue(adjusted.value);
    };
    const coreOptions = field.configuredOptions?.length ? field.configuredOptions : (field.options ?? []).map((option, index) => ({ value: option, label: option, position: index + 1 }));
    if (field.type === "rich_text") return <UiOnlyRichTextField label={field.label} required={required} value={value} onChange={setValue} />;
    if (field.type === "radio") return <fieldset className="block text-sm font-semibold text-[#06201c]"><legend>{field.label}{required}</legend><div className="mt-2 space-y-2">{coreOptions.map((option) => <label key={option.value} className="flex items-center gap-2 text-sm font-normal"><input type="radio" name={`training-radio-${field.id}`} value={option.value} checked={value === option.value || value === option.label} onChange={() => setValue(option.value)} />{option.label}</label>)}</div>{error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}</fieldset>;
    const isCoreVideo = field.type === "video" || /videos?/i.test(`${field.key} ${field.label}`);
    const isCoreDoc = field.type === "file_upload" || /doc(ument)?s?|supporting_documents?|files?/i.test(`${field.key} ${field.label}`);
    const isCoreImage = field.type === "media_upload" || /ima(ge|he)s?|photos?|additional_images/i.test(`${field.key} ${field.label}`);
    if (isCoreVideo || isCoreDoc || isCoreImage) {
      const kind = isCoreVideo ? "video" : isCoreDoc ? "document" : "image";
      const mediaLabel = isCoreVideo ? "Video" : isCoreDoc ? "Supporting document" : "Additional image";
      const accept = isCoreVideo ? "video/*" : isCoreDoc ? ".pdf,.doc,.docx,application/pdf" : "image/*";
      const purpose = isCoreVideo ? "lesson_video" : isCoreDoc ? "lesson_document" : "image";
      return (
        <RepeatableMediaField
          label={field.label || mediaLabel}
          fieldKey={field.key}
          rowsValue={rawCoreValue}
          accept={accept}
          kind={kind}
          purpose={purpose}
          allowedMimeTypes={field.frontendSettings?.upload?.allowed_mime_types}
          maxFileSizeMb={field.frontendSettings?.upload?.max_file_size_mb}
          placeholder={field.placeholder}
          onChange={(next) => {
            if (Array.isArray(rawCoreValue)) {
              setValue(next as unknown as never);
            } else {
              setValue(next.join(", ") as never);
            }
          }}
        />
      );
    }
    if (coreField === "faqs") {
      return <TrainingFaqEditor label={field.label} value={values.faqs} onChange={(next) => update("faqs", next)} required={field.required} helpText={field.helpText} error={error} />;
    }
    if (coreField === "category" || coreField === "subcategory") {
      return (
        <TrainingTaxonomyField
          field={coreField}
          label={field.label}
          value={value}
          categoryValue={values.category}
          categories={trainingCategories}
          update={update}
          required={field.required}
          error={error}
          categoriesLoading={categoriesLoading}
          categoriesError={categoriesError}
          onRetry={retryCategories}
          preserveLegacyValue={preserveLegacyCategoryValues}
          helpText={field.helpText}
          placeholder={field.placeholder}
          includeOther
        />
      );
    }
    if (coreField === "instructor_name") {
      return (
        <TrainingInstructorField
          field={field}
          tenantId={tenantId}
          instructorId={values.instructor_id}
          instructorName={values.instructor_name}
          error={error}
          onSelect={(member) => {
            update("instructor_id", member?.userId ?? "");
            update("instructor_name", member?.fullName ?? "");
          }}
        />
      );
    }
    const options = field.options ?? [];
    if (coreField === "pricing_type") {
      return <label className="block text-sm font-semibold text-[#06201c]">{field.label}{required}<select value={value || "free"} onChange={(e) => setValue(e.target.value)} className={inputClass}><option value="free">Free</option><option value="paid">Paid</option></select>{error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}</label>;
    }
    if (coreField === "tax_class") {
      return <TrainingTaxClassField label={field.label} required={field.required} paid={values.pricing_type === "paid"} value={value} onChange={(next) => setValue(next)} error={error} />;
    }
    // Tags and objective fields retain their list contracts; Requirements stays a string separated by newlines.
    const hasConfigurableTagRenderer = coreField === "tags" || coreField === "learning_objectives";
    const tagInputMode = coreField === "tags" || coreField === "learning_objectives" ? "tags" : field.frontendSettings?.inputMode ?? "tags";
    if (hasConfigurableTagRenderer && tagInputMode === "text") {
      const inputId = `training-field-${field.id}`;
      return (
        <div className="block text-sm font-semibold text-[#06201c] md:col-span-2">
          <label htmlFor={inputId}>{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}</label>
          <input
            id={inputId}
            type="text"
            value={value}
            placeholder={field.placeholder}
            required={field.required}
            minLength={field.validation?.minLength ?? undefined}
            maxLength={field.validation?.maxLength ?? undefined}
            pattern={field.validation?.pattern ?? undefined}
            aria-invalid={Boolean(displayedError) || undefined}
            onChange={(event) => setValue(event.target.value)}
            className={inputClass}
          />
          {displayedError ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{displayedError}</p> : null}
        </div>
      );
    }
    const useTagInput = (hasConfigurableTagRenderer ? tagInputMode === "tags" : coreField === "badges") || isRequirementsTagList;
    if (useTagInput) {
      const arr = isRequirementsTagList ? values.requirements.split(/\r?\n/).map((item) => item.trim()).filter(Boolean) : coreField === "tags" ? values.tags : coreField === "badges" ? values.badges : values.learning_objectives;
      const placeholder = isRequirementsTagList
        ? field.placeholder && field.placeholder !== "Learner requirements" ? field.placeholder : t("tagsInput.requirementPlaceholder")
        : field.placeholder ?? (coreField === "tags" ? "Type a tag and press Enter" : coreField === "badges" ? "Type badge and press Enter" : "Type objective and press Enter");
      const updateItems = (items: string[]) => {
        if (isRequirementsTagList) update("requirements", items.join("\n"));
        else update(coreField as keyof CreateTrainingFormValues, items as never);
      };
      return (
        <div className="block text-sm font-semibold text-[#06201c] md:col-span-2">
          <p>{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}</p>
          <input
            defaultValue=""
            placeholder={placeholder}
            minLength={field.validation?.minLength ?? undefined}
            pattern={field.validation?.pattern ?? undefined}
            aria-invalid={Boolean(tagDraftError || error) || undefined}
            onChange={() => setTagDraftError(null)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              const input = event.currentTarget;
              const tag = input.value.trim();
              if (!tag) return;
              const validation = isRequirementsTagList ? field.validation : undefined;
              if (validation?.minLength != null && tag.length < validation.minLength) {
                setTagDraftError(`${field.label} must be at least ${validation.minLength} characters.`);
                return;
              }
              if (validation?.maxLength != null && tag.length > validation.maxLength) {
                setTagDraftError(`${field.label} must be at most ${validation.maxLength} characters.`);
                return;
              }
              if (validation?.pattern) {
                try {
                  if (!new RegExp(validation.pattern).test(tag)) {
                    setTagDraftError(`${field.label} has an invalid format.`);
                    return;
                  }
                } catch {
                  setTagDraftError(`${field.label} has an invalid validation pattern.`);
                  return;
                }
              }
              if (!(arr as string[]).some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase())) {
                updateItems([...(arr as string[]), tag]);
              }
              input.value = "";
              setTagDraftError(null);
            }}
            className={inputClass}
          />
          {(arr as string[]).length > 0 ? <div className="mt-2 flex flex-wrap gap-2">{(arr as string[]).map((item) => <span key={item} className="inline-flex items-center gap-1 rounded-full bg-[#e8f6ee] px-3 py-1 text-xs font-bold text-[#1f6a58]">{item}<button type="button" aria-label={`Remove ${item}`} onClick={() => updateItems((arr as string[]).filter((current) => current !== item))}>×</button></span>)}</div> : null}
          {tagDraftError ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{tagDraftError}</p> : error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        </div>
      );
    }
    if (coreField === "primary_image") {
      return (
        <div className="block text-sm font-semibold text-[#06201c] md:col-span-2">
          <p>{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}</p>
          <TrainingMediaField
            fieldKey={field.key}
            label={field.label}
            value={scalar(values.primary_image)}
            kind="image"
            accept={field.frontendSettings?.upload?.allowed_mime_types?.join(",") ?? "image/*"}
            purpose="image"
            allowedMimeTypes={field.frontendSettings?.upload?.allowed_mime_types}
            maxFileSizeMb={field.frontendSettings?.upload?.max_file_size_mb}
            placeholder={field.placeholder ?? "https://…"}
            onChange={(url) => update("primary_image", url)}
          />
          {error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        </div>
      );
    }
    if (coreField === "promotional_video") {
      return (
        <div className="block text-sm font-semibold text-[#06201c] md:col-span-2">
          <p>{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}</p>
          <div className="mt-2">
            <OptionalTrainingMediaField
              field={field}
              addLabel="video"
              value={scalar(values.promotional_video)}
              kind="video"
              accept={field.frontendSettings?.upload?.allowed_mime_types?.join(",") ?? "video/*"}
              purpose="lesson_video"
              onChange={(url) => update("promotional_video", url)}
            />
          </div>
          {error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        </div>
      );
    }
    if (coreField === "gallery_images") {
      const arr = (values[coreField as keyof CreateTrainingFormValues] as string[]) ?? [];
      return (
        <div className="block text-sm font-semibold text-[#06201c] md:col-span-2">
          <label>{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}</label>
          <div className="mt-2 space-y-2">
            {arr.map((val, idx) => (
              <div key={idx} className="flex flex-wrap items-start gap-2">
                <div className="min-w-0 flex-1">
                  <TrainingMediaField
                    fieldKey={field.key}
                    label={`${field.label} ${idx + 1}`}
                    value={val}
                    kind="image"
                    accept={field.frontendSettings?.upload?.allowed_mime_types?.join(",") ?? "image/*"}
                    purpose="image"
                    allowedMimeTypes={field.frontendSettings?.upload?.allowed_mime_types}
                    maxFileSizeMb={field.frontendSettings?.upload?.max_file_size_mb}
                    placeholder={field.placeholder ?? "https://…"}
                    onChange={(url) => update("gallery_images", arr.map((current, i) => (i === idx ? url : current)))}
                  />
                </div>
                <button type="button" onClick={() => update("gallery_images", arr.filter((_, i) => i !== idx))} className="mt-2 shrink-0 rounded-xl px-3 py-2 text-sm font-semibold text-[#b42318] hover:bg-[#fff6f5]">Remove</button>
              </div>
            ))}
            <button type="button" onClick={() => update("gallery_images", [...arr, ""])} className="text-sm font-semibold text-[#1f6a58]">+ {t("media.addImage")}</button>
          </div>
          {error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        </div>
      );
    }
    if (coreField === "documents" || coreField === "instructor_notes") {
      const isNotes = coreField === "instructor_notes";
      const docs = isNotes
        ? values.instructor_notes.map((url) => ({ url, visibility: "public", downloadable: true }))
        : values.documents;
      const updateDocs = (next: typeof docs) => isNotes
        ? update("instructor_notes", next.map((item) => item.url))
        : update("documents", next);
      const accept = field.frontendSettings?.upload?.allowed_mime_types?.join(",") ?? ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.rtf,application/pdf,text/plain";
      return (
        <div className="block text-sm font-semibold text-[#06201c] md:col-span-2">
          <label>{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}</label>
          <div className="mt-2 space-y-3">
            {docs.map((doc, idx) => (
              <div key={idx} className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-3">
                <div className="flex flex-wrap items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <TrainingMediaField
                      fieldKey={field.key}
                      label={`${field.label} ${idx + 1}`}
                      value={doc.url}
                      kind="document"
                      accept={accept}
                      purpose="lesson_document"
                      allowedMimeTypes={field.frontendSettings?.upload?.allowed_mime_types}
                      maxFileSizeMb={field.frontendSettings?.upload?.max_file_size_mb}
                      placeholder={field.placeholder ?? "https://…"}
                      onChange={(url) => updateDocs(docs.map((current, item) => (item === idx ? { ...current, url } : current)))}
                    />
                  </div>
                  <button type="button" onClick={() => updateDocs(docs.filter((_, i) => i !== idx))} className="mt-2 shrink-0 rounded-xl px-3 py-2 text-sm font-semibold text-[#b42318] hover:bg-[#fff6f5]">Remove</button>
                </div>
                {!isNotes ? <div className="mt-2 flex gap-3">
                  <label className="flex items-center gap-1 text-xs font-semibold text-[#06201c]">Visibility<select value={doc.visibility} onChange={(e) => updateDocs(docs.map((d, i) => (i === idx ? { ...d, visibility: e.target.value } : d)))} className="ml-1 rounded-lg border border-[#d7e5df] bg-white px-2 py-1 text-xs"><option value="public">public</option><option value="private">private</option></select></label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#06201c]"><input type="checkbox" checked={doc.downloadable} onChange={(e) => updateDocs(docs.map((d, i) => (i === idx ? { ...d, downloadable: e.target.checked } : d)))} className="h-4 w-4 rounded border-[#d7e5df] text-[#1f6a58]" />Downloadable</label>
                </div> : null}
              </div>
            ))}
            <button
              type="button"
              onClick={() => updateDocs([...docs, { url: "", visibility: "public", downloadable: true }])}
              className="text-sm font-semibold text-[#1f6a58]"
            >
              + {isNotes ? t("media.addNoteHandout") : t("media.addDocument")}
            </button>
          </div>
          {error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        </div>
      );
    }
    if (coreField === "notes_pdf_url") {
      return (
        <div className="block text-sm font-semibold text-[#06201c] md:col-span-2">
          <p>{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}</p>
          <div className="mt-2">
            <OptionalTrainingMediaField
              field={field}
              addLabel="notesPdf"
              value={scalar(values.notes_pdf_url)}
              kind="document"
              accept="application/pdf,.pdf"
              purpose="lesson_document"
              allowedMimeTypes={field.frontendSettings?.upload?.allowed_mime_types ?? ["application/pdf"]}
              onChange={(url) => update("notes_pdf_url", url)}
            />
          </div>
          {error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        </div>
      );
    }
    if (isBoolean) {
      const checked = values[coreField as keyof CreateTrainingFormValues] === true || values[coreField as keyof CreateTrainingFormValues] === "true";
      return <div><label className="flex items-center gap-2 text-sm font-semibold text-[#06201c]"><input type="checkbox" checked={checked} aria-invalid={Boolean(error) || undefined} onChange={(e) => setValue(String(e.target.checked))} />{field.label}{required}</label>{error ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{error}</p> : null}</div>;
    }
    if (field.type === "multiselect") {
      const selected = Array.isArray((values as unknown as Record<string, unknown>)[coreField]) ? ((values as unknown as Record<string, unknown>)[coreField] as string[]) : [];
      return <fieldset className="block text-sm font-semibold text-[#06201c]"><legend>{field.label}{required}</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{options.map((option) => <label key={option} className="flex items-center gap-2 text-sm font-normal"><input type="checkbox" checked={selected.includes(option)} onChange={(event) => update(coreField as keyof CreateTrainingFormValues, (event.target.checked ? [...selected, option] : selected.filter((item) => item !== option)) as never)} />{option}</label>)}</div>{error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}</fieldset>;
    }
    if (field.type === "select" && options.length && inputType !== "date" && inputType !== "datetime-local" && inputType !== "time") {
      // Delivery mode keeps the API's online/physical values while showing learner-facing Live/Venue labels.
      // Language codes from the server config render and submit as full names (English, not en).
      const DELIVERY_LABELS: Record<string, string> = { online: "Live", physical: "Venue", hybrid: "Hybrid", self_paced: "Self-paced" };
      const LANGUAGE_NAMES: Record<string, string> = { en: "English", hi: "Hindi", es: "Spanish", fr: "French" };
      const isDelivery = coreField === "delivery_mode";
      const isLang = coreField === "language";
      const visibleOptions = isDelivery ? [...TRAINING_DELIVERY_MODE_OPTIONS] : options;
      const isUnsupportedDeliveryValue = isDelivery && Boolean(value) && !visibleOptions.includes(value);
      const langOptions = isLang ? [...new Set(visibleOptions.map((opt) => LANGUAGE_NAMES[opt.toLowerCase()] ?? opt))] : visibleOptions;
      const selectValue = isUnsupportedDeliveryValue ? "" : isDelivery && !value ? "self_paced" : isLang ? (LANGUAGE_NAMES[(value || "").toLowerCase()] ?? value) : value;
      const shownOptions = isLang ? langOptions : visibleOptions;
      return (
        <label className="block text-sm font-semibold text-[#06201c]">
          {field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}
          <select value={selectValue} onChange={(event) => { setValue(event.target.value); }} className={inputClass}>
            {isDelivery
              ? isUnsupportedDeliveryValue ? <option value="" disabled>Select a supported delivery mode</option> : null
              : <option value="">{field.placeholder?.trim() || "Select an option"}</option>}
            {shownOptions.map((opt) => <option key={opt} value={opt}>{isDelivery ? (DELIVERY_LABELS[opt] ?? opt) : opt}</option>)}
          </select>
          {error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        </label>
      );
    }
    if (field.type === "textarea") {
      return <label className="block text-sm font-semibold text-[#06201c] md:col-span-2">{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}<textarea value={value} placeholder={field.placeholder} onChange={(e) => setValue(e.target.value)} className={`${inputClass} h-24 resize-y py-2`} />{error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}</label>;
    }
    const inputId = `training-field-${field.id}`;
    const configuredMinimum = coreField === "end_time" ? values.start_time || undefined : coreField === "enrolment_end" ? values.enrolment_start || undefined : field.validation?.min ?? undefined;
    const dateFieldMinimum = inputType === "datetime-local" ? getTrainingDateTimeMinimum(value) : inputType === "date" ? getTrainingDateMinimum(value) : undefined;
    const minimum = dateFieldMinimum && (configuredMinimum == null || String(configuredMinimum) < dateFieldMinimum)
      ? dateFieldMinimum
      : configuredMinimum;
    const maximum = (coreField === "start_time" ? values.end_time || undefined : coreField === "enrolment_end" ? boundedDateTimeMax(values.enrolment_start || undefined, (values.start_date || field.validation?.max) ?? undefined) : field.validation?.max) ?? undefined;
    const input = inputType === "datetime-local"
      ? <DateTimeLocalInput id={inputId} value={value} required={field.required} min={minimum == null ? undefined : String(minimum)} max={maximum == null ? undefined : String(maximum)} persistDraft aria-invalid={displayedError ? true : undefined} aria-describedby={displayedError ? `${field.id}-error` : undefined} onChange={setValue} className={inputClass} />
      : inputType === "date"
        ? <DateLocalInput id={inputId} value={value} required={field.required} min={minimum == null ? undefined : String(minimum)} max={maximum == null ? undefined : String(maximum)} aria-invalid={displayedError ? true : undefined} aria-describedby={displayedError ? `${field.id}-error` : undefined} onChange={setValue} className={inputClass} />
      : <input id={inputId} type={inputType} value={value} required={field.required} placeholder={field.placeholder} min={minimum} max={maximum} step={isNumber ? "any" : undefined} minLength={field.validation?.minLength ?? undefined} aria-invalid={displayedError ? true : undefined} aria-describedby={displayedError ? `${field.id}-error` : undefined} onChange={(e) => isNumber ? setNumberValue(e.target.value) : setValue(e.target.value)} pattern={field.validation?.pattern ?? undefined} className={inputClass} />;
    return <div className="block text-sm font-semibold text-[#06201c]"><label htmlFor={inputId}>{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}</label>{input}{isNumber ? <p className="mt-1 text-xs font-normal text-[#7f9d94]">{getNumberInputHint(t, field.validation?.min, field.validation?.max)}</p> : null}{!isNumber && field.validation?.maxLength != null ? <p className="mt-1 text-xs text-[#7f9d94]">{value.length}/{field.validation?.maxLength} characters</p> : null}{displayedError ? <p id={`${field.id}-error`} role="alert" className="mt-1 text-xs text-[#b42318]">{displayedError}</p> : null}{rangeAdjustment ? <p role="status" className="mt-1 text-xs text-[#52736a]">{t(`numberRange.adjustedTo${rangeAdjustment === "minimum" ? "Minimum" : "Maximum"}`, { value: rangeAdjustment === "minimum" ? field.validation?.min : field.validation?.max })}</p> : null}</div>;
  }
  // Custom field
  const raw = customValues[key];
  const customSelectExpectsArray = field.valueType?.toLowerCase() === "array"
    || field.valueType?.trim().endsWith("[]") === true;
  const value = scalar(field.type === "select" && customSelectExpectsArray && Array.isArray(raw) ? raw[0] : raw);
  const isBoolean = field.type === "checkbox";
  const isNumber = field.type === "number";
  const rangeError = isNumber ? numberRangeError(raw, field.label, field.validation?.min, field.validation?.max) : undefined;
  const displayedError = error ?? rangeError;
  const options = field.options ?? [];
  const configuredOptions = field.configuredOptions?.length
    ? field.configuredOptions
    : options.map((option, index) => ({ value: option, label: option, position: index + 1 }));
  const setValue = (next: string | boolean | number | string[] | null) => setCustomValues({ ...customValues, [key]: next });
  if (field.type === "tags") {
    const selectedTags = Array.isArray(raw) ? raw.map(String) : value.split(",").map((item) => item.trim()).filter(Boolean);
    return <div className="block text-sm font-semibold text-[#06201c] md:col-span-2"><label htmlFor={`training-field-${field.id}`}>{field.label}{required}</label><input id={`training-field-${field.id}`} type="text" value={selectedTags.join(", ")} placeholder={field.placeholder ?? "Separate tags with commas"} onChange={(event) => setValue(event.target.value.split(",").map((item) => item.trim()).filter(Boolean))} className={inputClass} />{field.helpText ? <p className="mt-1 text-xs font-normal text-[#7f9d94]">{field.helpText}</p> : null}{error ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{error}</p> : null}</div>;
  }
  const isCustomRichText = field.type === "rich_text" || /rich(_text)?/i.test(`${field.key} ${field.label}`);
  if (isCustomRichText) return <UiOnlyRichTextField label={field.label} required={required} value={value} onChange={(next) => setValue(next)} />;
  if (isBoolean) return <div><label className="flex items-center gap-2 text-sm font-semibold text-[#06201c]"><input type="checkbox" checked={raw === true || raw === "true"} aria-invalid={Boolean(error) || undefined} onChange={(e) => setValue(e.target.checked)} />{field.label}{required}</label>{error ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{error}</p> : null}</div>;
  const isCustomRadio = field.type === "radio" || /radio/i.test(`${field.key} ${field.label}`);
  if (isCustomRadio) {
    const radioOptions = withCustomOtherOption(configuredOptions.length > 0
      ? configuredOptions
      : [
          { value: "option_1", label: "Option 1", position: 1 },
          { value: "option_2", label: "Option 2", position: 2 },
        ]);
    const otherText = getTrainingCustomOtherText(field, raw);
    return (
      <fieldset className="block text-sm font-semibold text-[#06201c]">
        <legend>{field.label}{required}</legend>
        <div className="mt-2 space-y-2">
          {radioOptions.map((option) => {
            const isOtherOption = option.value === TRAINING_OTHER_OPTION_VALUE;
            const checked = isOtherOption
              ? otherText !== null
              : otherText === null && (value === option.value || raw === option.label);
            return (
              <label key={option.value} className="flex items-center gap-2 text-sm font-normal">
                <input
                  type="radio"
                  name={`training-radio-${field.id}`}
                  value={option.value}
                  checked={checked}
                  onChange={() => setValue(isOtherOption
                    ? (customSelectExpectsArray ? [TRAINING_OTHER_OPTION_VALUE] : TRAINING_OTHER_OPTION_VALUE)
                    : (customSelectExpectsArray ? [option.value] : option.value))}
                />
                {option.label}
              </label>
            );
          })}
        </div>
        {error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        {otherText !== null ? (
          <TrainingCustomOtherInput
            fieldId={field.id}
            label={field.label}
            value={otherText}
            onChange={(text) => setValue(updateCustomOtherText(field, raw, text))}
          />
        ) : null}
      </fieldset>
    );
  }
  if (field.type === "multiselect") {
    const selected = Array.isArray(raw) ? raw.map(String) : [];
    const otherText = getTrainingCustomOtherText(field, raw);
    return (
      <fieldset className="block text-sm font-semibold text-[#06201c]">
        <legend>{field.label}{required}</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {configuredOptions.map((option) => (
            <label key={option.value} className="flex items-center gap-2 text-sm font-normal">
              <input
                type="checkbox"
                checked={otherText === null && (selected.includes(option.value) || selected.includes(option.label))}
                onChange={(event) => setValue(event.target.checked
                  ? [...selected.filter((item) => item !== option.label && item !== TRAINING_OTHER_OPTION_VALUE), option.value]
                  : selected.filter((item) => item !== option.value && item !== option.label))}
              />
              {option.label}
            </label>
          ))}
          <label className="flex items-center gap-2 text-sm font-normal">
            <input
              type="checkbox"
              checked={otherText !== null}
              onChange={(event) => setValue(event.target.checked
                ? [...selected.filter((item) => configuredOptions.some((option) => option.value === item)), TRAINING_OTHER_OPTION_VALUE]
                : selected.filter((item) => item !== TRAINING_OTHER_OPTION_VALUE))}
            />
            Other
          </label>
        </div>
        {error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        {otherText !== null ? (
          <TrainingCustomOtherInput
            fieldId={field.id}
            label={field.label}
            value={otherText}
            onChange={(text) => setValue(updateCustomOtherText(field, raw, text))}
          />
        ) : null}
      </fieldset>
    );
  }
  const isCustomVideo = field.type === "video" || /videos?/i.test(`${field.key} ${field.label}`);
  const isCustomDoc = field.type === "file_upload" || /doc(ument)?s?|supporting_documents?|files?/i.test(`${field.key} ${field.label}`);
  const isCustomImage = field.type === "media_upload" || /ima(ge|he)s?|photos?|additional_images/i.test(`${field.key} ${field.label}`);
  if (isCustomVideo || isCustomDoc || isCustomImage) {
    const kind = isCustomVideo ? "video" : isCustomDoc ? "document" : "image";
    const mediaLabel = isCustomVideo ? "Video" : isCustomDoc ? "Supporting document" : "Additional image";
    const accept = isCustomVideo ? "video/*" : isCustomDoc ? ".pdf,.doc,.docx,application/pdf" : "image/*";
    const purpose = isCustomVideo ? "lesson_video" : isCustomDoc ? "lesson_document" : "image";
    return (
      <RepeatableMediaField
        label={field.label || mediaLabel}
        fieldKey={field.key}
        rowsValue={raw}
        accept={accept}
        kind={kind}
        purpose={purpose}
        allowedMimeTypes={field.frontendSettings?.upload?.allowed_mime_types}
        maxFileSizeMb={field.frontendSettings?.upload?.max_file_size_mb}
        placeholder={field.placeholder}
        onChange={(next) => setValue(next)}
      />
    );
  }
  if (field.type === "url") {
    return <ConfiguredTrainingUrlField
      fieldKey={field.source === "core" ? field.stable_key ?? field.apiKey ?? field.key : undefined}
      label={`${field.label}${required}`}
      value={value}
      placeholder={field.placeholder}
      error={displayedError}
      allowedMimeTypes={field.frontendSettings?.upload?.allowed_mime_types}
      maxFileSizeMb={field.frontendSettings?.upload?.max_file_size_mb}
      onChange={setValue}
    />;
  }
  if (configuredOptions.length && inputType !== "date" && inputType !== "datetime-local" && inputType !== "time") {
    const optionsWithOther = withCustomOtherOption(configuredOptions);
    const otherText = getTrainingCustomOtherText(field, raw);
    const selectedOption = configuredOptions.find((option) => option.value === value || option.label === value);
    const selectValue = otherText !== null ? TRAINING_OTHER_OPTION_VALUE : selectedOption?.value ?? value;
    return (
      <div className="block text-sm font-semibold text-[#06201c]">
        <label htmlFor={`training-field-${field.id}`}>{field.label}{required}</label>
        <select
          id={`training-field-${field.id}`}
          value={selectValue}
          onChange={(event) => setValue(customSelectExpectsArray ? [event.target.value] : event.target.value)}
          className={inputClass}
        >
          <option value="">{field.placeholder?.trim() || "Select"}</option>
          {optionsWithOther.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        {error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
        {otherText !== null ? (
          <TrainingCustomOtherInput
            fieldId={field.id}
            label={field.label}
            value={otherText}
            onChange={(text) => setValue(updateCustomOtherText(field, raw, text))}
          />
        ) : null}
      </div>
    );
  }
  if (field.type === "textarea") return <label className="block text-sm font-semibold text-[#06201c]">{field.label}{required}<textarea value={value} placeholder={field.placeholder} minLength={field.validation?.minLength ?? undefined} onChange={(e) => setValue(e.target.value)} className={`${inputClass} h-24 resize-y py-2`} />{error ? <p className="mt-1 text-xs text-[#b42318]">{error}</p> : null}</label>;
  const inputId = `training-field-${field.id}`;
  const dateFieldMinimum = inputType === "date" ? getTrainingDateMinimum(value) : inputType === "datetime-local" ? getTrainingDateTimeMinimum(value) : undefined;
  const configuredMinimum = field.validation?.min == null ? undefined : String(field.validation.min);
  const minimum = dateFieldMinimum && (!configuredMinimum || configuredMinimum < dateFieldMinimum) ? dateFieldMinimum : configuredMinimum;
  const input = inputType === "datetime-local"
    ? <DateTimeLocalInput id={inputId} value={value} placeholder={field.placeholder} min={minimum} max={field.validation?.max == null ? undefined : String(field.validation.max)} persistDraft aria-invalid={displayedError ? true : undefined} aria-describedby={displayedError ? `${field.id}-error` : undefined} onChange={setValue} className={inputClass} />
    : inputType === "date"
      ? <DateLocalInput id={inputId} value={value} placeholder={field.placeholder} min={minimum} max={field.validation?.max == null ? undefined : String(field.validation.max)} aria-invalid={displayedError ? true : undefined} aria-describedby={displayedError ? `${field.id}-error` : undefined} onChange={setValue} className={inputClass} />
    : <input id={inputId} type={inputType} value={value} placeholder={field.placeholder} min={minimum} max={field.validation?.max ?? undefined} step={isNumber ? "any" : undefined} minLength={field.validation?.minLength ?? undefined} pattern={field.validation?.pattern ?? undefined} aria-invalid={displayedError ? true : undefined} aria-describedby={displayedError ? `${field.id}-error` : undefined} onChange={(e) => { if (!isNumber) { setValue(e.target.value); return; } const adjusted = clampNumberToRange(e.target.value, field.validation?.min, field.validation?.max); setRangeAdjustment(adjusted.bound); setValue(adjusted.value === "" ? null : Number(adjusted.value)); }} className={inputClass} />;
  return <div className="block text-sm font-semibold text-[#06201c]"><label htmlFor={inputId}>{field.label}{required}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}</label>{input}{isNumber ? <p className="mt-1 text-xs font-normal text-[#7f9d94]">{getNumberInputHint(t, field.validation?.min, field.validation?.max)}</p> : null}{!isNumber && field.validation?.maxLength != null ? <p className="mt-1 text-xs text-[#7f9d94]">{value.length}/{field.validation?.maxLength} characters</p> : null}{displayedError ? <p id={`${field.id}-error`} role="alert" className="mt-1 text-xs text-[#b42318]">{displayedError}</p> : null}{rangeAdjustment ? <p role="status" className="mt-1 text-xs text-[#52736a]">{t(`numberRange.adjustedTo${rangeAdjustment === "minimum" ? "Minimum" : "Maximum"}`, { value: rangeAdjustment === "minimum" ? field.validation?.min : field.validation?.max })}</p> : null}</div>;
}

/** Selects an active internal tenant member as the Training instructor. */
function TrainingInstructorField({
  field,
  tenantId,
  instructorId,
  instructorName,
  error,
  onSelect,
}: {
  field: TrainingFormField;
  tenantId: string | null;
  instructorId: string;
  instructorName: string;
  error?: string;
  onSelect: (member: { userId: string; fullName: string } | null) => void;
}) {
  const { t } = useTranslation("enterpriseTrainings");
  const membersQuery = useQuery({
    queryKey: ["tenant", tenantId ?? "unavailable", "members"],
    queryFn: () => getTenantMembers(),
    enabled: Boolean(tenantId),
    staleTime: 30_000,
    retry: 1,
  });
  const members = (membersQuery.data ?? []).filter(
    (member) => member.status.trim().toLowerCase() === "active"
      && member.role.trim().toLowerCase() === "internal_user",
  );
  const placeholder = field.placeholder?.trim();
  const selectedMemberIsAvailable = members.some((member) => member.userId === instructorId);
  const prompt = !tenantId
    ? t("instructor.tenantUnavailable")
    : membersQuery.isLoading
    ? t("instructor.loading")
    : membersQuery.isError
      ? t("instructor.loadFailed")
      : members.length === 0
        ? t("instructor.noMembers")
        : placeholder && placeholder !== "Display name"
          ? placeholder
          : t("instructor.select");

  return (
    <label className="block text-sm font-semibold text-[#06201c]">
      {field.label}{field.required ? " *" : ""}{field.helpText ? <span className="ml-1 font-normal text-[#52736a]">{field.helpText}</span> : null}
      <select
        id={`training-field-${field.id}`}
        value={instructorId}
        required={field.required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? `${field.id}-error` : undefined}
        onChange={(event) => {
          const selected = members.find((member) => member.userId === event.target.value);
          onSelect(selected ? { userId: selected.userId, fullName: selected.fullName } : null);
        }}
        disabled={!tenantId || membersQuery.isLoading || membersQuery.isError || members.length === 0}
        className={inputClass}
      >
        <option value="">{prompt}</option>
        {instructorId && instructorName && !selectedMemberIsAvailable ? (
          <option value={instructorId}>{instructorName}</option>
        ) : null}
        {members.map((member) => (
          <option key={member.id} value={member.userId}>{member.fullName}</option>
        ))}
      </select>
      {membersQuery.isError ? (
        <button type="button" onClick={() => void membersQuery.refetch()} className="mt-1 text-xs font-semibold text-[#1f6a58] underline">
          {t("instructor.retry")}
        </button>
      ) : null}
      {error ? <p id={`${field.id}-error`} role="alert" className="mt-1 text-xs text-[#b42318]">{error}</p> : null}
    </label>
  );
}
