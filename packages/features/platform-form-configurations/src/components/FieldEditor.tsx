"use client";

import { useEffect, useState } from "react";
import { formConfigurationCopy as copy } from "../constants/form-configuration-copy";
import { trainingFormConfigurationCopy as trainingCopy } from "../constants/training-form-configuration-copy";
import { getTrainingRendererCapabilities, normalizeTrainingRenderer, trainingRendererConcepts } from "../model/training-form-renderer-registry";
import { getTrainingFieldTooltip, withTrainingFieldTooltip } from "../model/training-form-field-settings";
import { getEventCompositeFieldDefinition } from "../model/event-composite-field-definitions";
import { getTrainingCompositeFieldDefinition } from "../model/training-composite-field-definitions";
import { getEventCoreFieldSemantic, isEventCoreFieldRuntimeSourced } from "../model/event-core-field-semantics";
import { normalizeOptionPositions } from "../model/form-configuration-ordering";
import { isTrainingDeliveryModeField, TRAINING_DELIVERY_MODE_OPTIONS } from "../model/training-delivery-mode-options";
import type { ConfiguredField, CoreFieldRegistryItem, FormFieldOption, FormFieldValidation, FormRenderer } from "../model/form-configuration.types";
import { CompositeFieldEditor } from "./CompositeFieldEditor";
import { isEventDeliveryDependentKey } from "../model/event-delivery-bundle";
import { TrainingFieldSettingsEditor } from "./TrainingFieldSettingsEditor";
import type { StandardReferenceField } from "../model/standard-reference-options";
import { isTrainingInstructorField } from "../model/training-instructor-field";

/** Legacy Event catalog; Training uses the 14 canonical concepts from the registry. */
const eventRenderers: FormRenderer[] = ["text", "rich_text", "textarea", "dropdown", "select", "radio", "multi_select", "checkbox", "number", "date", "time", "url", "media_upload", "file_upload", "video", "tags"];
const trainingRenderers: FormRenderer[] = trainingRendererConcepts.map((concept) => concept.id);
const textEntryRenderers = new Set(["text", "textarea", "url"]);
const trainingFieldsWithoutRendererOrValidation = new Set(["title", "description", "category", "subcategory", "delivery_mode", "venue", "meeting_link", "instructor_name", "currency"]);
const rendererLabels: Record<string, string> = {
  text: "Short Text",
  rich_text: "Rich Text Field",
  textarea: "Long Text",
  dropdown: "Dropdown",
  select: "Dropdown",
  radio: "Radio Button",
  checkbox: "Checkbox / Multi-select",
  multi_select: "Checkbox / Multi-select",
  number: "Number",
  date: "Date",
  time: "Time",
  url: "Reference URL",
  media_upload: "Additional Images",
  file_upload: "Supporting Document",
  video: "Videos",
  tags: "Tags",
};

function normalizeRendererOption(renderer: string): string {
  return normalizeTrainingRenderer(renderer);
}

function rendererLabel(renderer: string, isTrainingConfiguration: boolean): string {
  if (isTrainingConfiguration) {
    const concept = trainingRendererConcepts.find((item) => item.id === normalizeTrainingRenderer(renderer));
    if (concept) return concept.label;
  }
  return rendererLabels[renderer] ?? rendererLabels[normalizeTrainingRenderer(renderer)] ?? renderer;
}

function isTrainingTagInputField(field: ConfiguredField): boolean {
  const key = (field.coreKey ?? field.stableKey ?? "").replace(/^(core_|custom_)/, "").toLowerCase();
  const label = field.label.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return ["learning_objectives", "tags"].some((name) => key === name || key.endsWith(`_${name}`) || label === name);
}

function isTrainingTagsField(field: ConfiguredField): boolean {
  const key = (field.coreKey ?? field.stableKey ?? "").replace(/^(core_|custom_)/, "").toLowerCase();
  const label = field.label.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return ["tags", "learning_objectives"].some((name) => key === name || key.endsWith(`_${name}`) || label === name);
}

function frontendSettingsForInputMode(field: ConfiguredField, mode: "text" | "tags"): NonNullable<ConfiguredField["compositeConfig"]>["frontend_settings"] {
  const current = field.compositeConfig?.frontend_settings;
  const settings = current && typeof current === "object" && !Array.isArray(current)
    ? { ...(current as Record<string, unknown>) }
    : {};
  settings.input_mode = mode;
  return settings;
}

function valueTypeForRenderer(renderer: FormRenderer): string {
  if (renderer === "number") return "number";
  if (renderer === "checkbox") return "boolean";
  if (renderer === "multi_select") return "string[]";
  return "string";
}

/** Edits a selected field while preserving registry and taxonomy constraints. */
export function FieldEditor({ field, registry, trainingFields, isTrainingConfiguration = false, formLabel = isTrainingConfiguration ? "Training" : "Event", showContentVisibility = isTrainingConfiguration, excludedRenderers = [], validationErrors = [], onChange, onRemoveFromForm }: { field: ConfiguredField; registry: readonly CoreFieldRegistryItem[]; trainingFields?: readonly ConfiguredField[]; isTrainingConfiguration?: boolean; formLabel?: string; showContentVisibility?: boolean; excludedRenderers?: readonly FormRenderer[]; validationErrors?: readonly string[]; onChange: (patch: Partial<ConfiguredField>) => void; onRemoveFromForm: () => void }) {
  const core = field.coreKey ? registry.find((item) => item.key === field.coreKey) : undefined;
  const taxonomySemantic = field.source === "core" ? getEventCoreFieldSemantic(field.coreKey) : undefined;
  const trainingDeliveryMode = isTrainingConfiguration && isTrainingDeliveryModeField(field);
  const trainingInstructorField = isTrainingConfiguration && isTrainingInstructorField(field);
  const trainingReferenceField = isTrainingConfiguration && field.source === "core"
    && (field.coreKey === "currency" || field.coreKey === "time_zone")
    ? field.coreKey as StandardReferenceField
    : null;
  const trainingTaxonomyField = isTrainingConfiguration
    && field.source === "core"
    && (field.coreKey === "category" || field.coreKey === "subcategory");
  const eventTaxonomyField = !isTrainingConfiguration
    && field.source === "core"
    && taxonomySemantic?.optionsSource === "event_categories";
  const eventEventTypeField = !isTrainingConfiguration
    && field.source === "core"
    && field.coreKey === "event_type";
  const eventSystemSelectField = !isTrainingConfiguration
    && field.source === "core"
    && ["event_type", "time_zone", "timezone", "delivery_mode", "meeting_provider", "pricing_type", "currency"].includes(field.coreKey ?? field.stableKey ?? "");
  // Frontend-only alignment: Event category/subcategory is registry-marked as
  // "managed by the field definition" (configurable.required = false), but the
  // Training equivalent is configurable. Treat it as configurable in the UI so
  // the card matches Training without a backend registry change. Domain-required
  // locking (requiredByDomain) is still honoured, so a domain-required field
  // stays required and cannot be un-required.
  const eventTaxonomyRequiredConfigurable = eventTaxonomyField;
  const registryRuntimeSourced = Boolean(core?.valueSource || core?.sourceEndpoint);
  const runtimeSourced = field.source === "core" && !trainingDeliveryMode && (trainingInstructorField || isEventCoreFieldRuntimeSourced(field.coreKey) || registryRuntimeSourced);
  const trainingTagInputField = isTrainingConfiguration && isTrainingTagInputField(field);
  const trainingTagsField = isTrainingConfiguration && isTrainingTagsField(field);
  const rawFrontendSettings = field.compositeConfig?.frontend_settings;
  const configuredInputMode = rawFrontendSettings && typeof rawFrontendSettings === "object" && !Array.isArray(rawFrontendSettings)
    ? (rawFrontendSettings as Record<string, unknown>).input_mode
    : undefined;
  const trainingInputMode = trainingTagsField
    ? "tags"
    : configuredInputMode === "text" || configuredInputMode === "tags"
    ? configuredInputMode
    : field.renderer === "tags" || field.label.trim().toLowerCase() === "learning objectives" ? "tags" : "text";
  // Event keeps its legacy catalog; Training shows the 14 canonical concepts.
  // The registry can still add backend-specific renderers, while domain rules below
  // continue to control whether a protected field may change renderer at all.
  const rendererCatalog = isTrainingConfiguration ? trainingRenderers : eventRenderers;
  const allowedRenderers = [...new Set([...rendererCatalog, ...(core?.allowedRenderers ?? [])]
    .map((renderer) => normalizeRendererOption(renderer)))];
  const fieldRenderers = allowedRenderers.filter((renderer) => !excludedRenderers.includes(renderer));
  const displayedRenderer = trainingTagInputField
    ? trainingInputMode === "tags" ? "tags" : fieldRenderers.includes(field.renderer) ? field.renderer : "text"
    : fieldRenderers.includes(normalizeRendererOption(field.renderer))
      ? normalizeRendererOption(field.renderer)
      : fieldRenderers[0] ?? "text";
  const optionsReadOnly = trainingDeliveryMode || taxonomySemantic?.optionsSource === "domain_owned";
  const compositeDefinition = isTrainingConfiguration
    ? getTrainingCompositeFieldDefinition(field.coreKey ?? field.stableKey, field.label)
    : field.source === "core" ? getEventCompositeFieldDefinition(field.coreKey) : undefined;
  const normalizedTrainingFieldKey = (field.coreKey ?? field.stableKey ?? "").replace(/^(core_|custom_)/, "").toLowerCase();
  const excludedTrainingField = isTrainingConfiguration && trainingFieldsWithoutRendererOrValidation.has(normalizedTrainingFieldKey);
  const rendererCanChange = fieldRenderers.length > 1
    && !excludedTrainingField
    && (!core || core.configurable.renderer || trainingTagInputField);
  const changeRenderer = (renderer: string) => {
    if (trainingTagInputField) {
      const inputMode = renderer === "tags" ? "tags" : "text";
      const nextCompositeConfig = { ...field.compositeConfig, frontend_settings: frontendSettingsForInputMode(field, inputMode) };
      if (renderer === "tags") {
        onChange({ compositeConfig: nextCompositeConfig });
        return;
      }
      onChange({ renderer: renderer as FormRenderer, valueType: valueTypeForRenderer(renderer), compositeConfig: nextCompositeConfig });
      return;
    }
    onChange({ renderer: renderer as FormRenderer, valueType: valueTypeForRenderer(renderer) });
  };
  const isDeliveryDependent = !isTrainingConfiguration && isEventDeliveryDependentKey(field.coreKey);
  const canRemoveFromForm = field.source === "custom" || !core || (core.removable && !isDeliveryDependent);
  const trainingTagsMode = trainingTagInputField && displayedRenderer === "tags";
  const showRendererControl = !excludedTrainingField && !eventTaxonomyField && !eventSystemSelectField && rendererCanChange;
  const contentVisibility = field.contentVisibility ?? "published";
  const supportsTextRules = isTrainingConfiguration ? getTrainingRendererCapabilities(field.renderer).textLength : textEntryRenderers.has(field.renderer);
  const textValidation = !excludedTrainingField && !trainingTagsMode && (field.valueType === "string" || field.valueType === "url") && supportsTextRules && !runtimeSourced && !trainingDeliveryMode;
  const numberValidation = !excludedTrainingField && !trainingTagsMode && field.valueType === "number";
  const optionRenderer = normalizeRendererOption(field.renderer);
  const supportsConfiguredOptions = ["dropdown", "radio", "multi_select"].includes(optionRenderer);
  const updateOption = (index: number, patch: Partial<FormFieldOption>) => onChange({ options: normalizeOptionPositions(field.options.map((option, optionIndex) => optionIndex === index ? { ...option, ...patch } : option)) });
  const moveOption = (index: number, amount: number) => { const target = index + amount; if (target < 0 || target >= field.options.length) return; const options = [...field.options]; [options[index], options[target]] = [options[target], options[index]]; onChange({ options: normalizeOptionPositions(options) }); };
  const setValidation = (patch: Partial<FormFieldValidation>) => onChange({ validation: { ...field.validation, ...patch } });

  return <article data-delivery-bundle-field={isDeliveryDependent ? field.coreKey ?? undefined : undefined} className="min-w-0 max-w-full rounded-xl border border-[#dfe9e4] bg-white p-4"><style>{`article fieldset > div > div { min-width: 0; grid-template-columns: minmax(0, 1fr); } @media (min-width: 640px) { article fieldset > div > div { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; } } article fieldset > div > div > input { min-width: 0; width: 100%; } article fieldset > div > div > span { display: flex; flex-wrap: wrap; } article button[aria-label="Delete"] { font-size: 0; } article button[aria-label="Delete"]::after { content: "Remove"; font-size: 0.875rem; } article[data-delivery-bundle-field="delivery_mode"]::before { content: "Delivery Mode controls Venue, Meeting Provider, and Meeting Link. Removing Delivery Mode removes these related fields; moving it moves them together."; display: block; margin-bottom: 1rem; border: 1px solid #cfe0d8; border-radius: 0.75rem; background: #f4faf7; padding: 0.75rem; color: #355a51; font-size: 0.875rem; line-height: 1.4; } article[data-delivery-bundle-field="venue"]::before, article[data-delivery-bundle-field="meeting_provider"]::before, article[data-delivery-bundle-field="meeting_link"]::before { content: "Managed by Delivery Mode. This field cannot be removed or moved independently."; display: block; margin-bottom: 1rem; border: 1px solid #dfe9e4; border-radius: 0.75rem; background: #f8fbf9; padding: 0.75rem; color: #52736a; font-size: 0.875rem; line-height: 1.4; }`}</style>
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="font-bold text-[#06201c]">{field.label} <span className="ml-2 rounded-full bg-[#eef6f2] px-2 py-0.5 text-xs text-[#1f6a58]">{field.source === "core" ? copy.core : copy.custom}</span></p>{canRemoveFromForm ? <button type="button" onClick={onRemoveFromForm} className="text-sm font-semibold text-[#b42318]">{copy.removeFromForm}</button> : <span className="text-xs text-[#52736a]">{copy.cannotRemoveFromForm}</span>}</div>
    {validationErrors.length ? <div role="alert" className="mt-3 rounded-lg border border-[#f0c8c4] bg-[#fff8f7] p-3 text-sm font-semibold text-[#b42318]">{validationErrors.map((message) => <p key={message}>{message}</p>)}</div> : null}
    <p className="mt-3 text-xs leading-5 text-[#52736a]">{isTrainingConfiguration ? copy.trainingFieldEditorUserHelp : `The label, placeholder, help text, and choice labels are shown on the ${formLabel} form. System details below only help connect answers to the right information.`}</p>
    {core && !taxonomySemantic && !trainingDeliveryMode && !core.allowedRenderers.includes(field.renderer) ? <button type="button" onClick={() => onChange({ renderer: core.defaultRenderer, valueType: core.valueType })} className="mt-3 rounded-full border border-[#cfe0d8] px-3 py-1.5 text-sm font-bold text-[#1f6a58]">Use registry renderer: {core.defaultRenderer}</button> : null}
    {core && core.requiredByDomain && !field.required ? <button type="button" onClick={() => onChange({ required: true })} className="mt-3 rounded-full border border-[#cfe0d8] px-3 py-1.5 text-sm font-bold text-[#1f6a58]">Mark required by the {formLabel} domain</button> : null}
    {compositeDefinition && (isTrainingConfiguration || core) ? (
      <CompositeFieldEditor field={field} core={core} definition={compositeDefinition} onChange={onChange} rendererOptions={fieldRenderers} showRenderer={showRendererControl} rendererDisabled={!rendererCanChange} onRendererChange={changeRenderer} />
    ) : (
      <>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {!core || core.configurable.label ? <TextControl label={copy.label} value={field.label} placeholder={field.label || "Enter field label"} clearOnFocus hint={copy.fieldLabelTip} onChange={(label) => onChange({ label })} /> : null}
          {showRendererControl ? <SelectControl label={copy.renderer} value={displayedRenderer} hint={copy.fieldTypeTip} onChange={changeRenderer} disabled={!rendererCanChange} options={fieldRenderers.map((renderer) => [renderer, rendererLabel(renderer, isTrainingConfiguration)])} /> : null}
          {!core || core.configurable.placeholder ? <TextControl label={copy.placeholder} value={field.placeholder} placeholder={field.label || "Enter placeholder"} hint={copy.fieldPlaceholderTip} onChange={(placeholder) => onChange({ placeholder })} /> : null}
          {!core || core.configurable.helpText ? <TextAreaControl label={copy.helpText} value={field.helpText} hint={copy.fieldHelpTextTip(formLabel)} onChange={(helpText) => onChange({ helpText })} /> : null}
          <label className="flex items-start gap-2 pt-6 text-sm text-[#355a51]">
            <input className="mt-1" type="checkbox" checked={field.required} disabled={Boolean(core && (!(core.configurable.required || eventTaxonomyRequiredConfigurable) || (core.requiredByDomain && field.required)))} onChange={(event) => onChange({ required: core?.requiredByDomain ? true : event.target.checked })} />
            <span>{copy.required}<span className="mt-1 block text-xs font-normal text-[#7f9d94]">{copy.fieldRequiredTip(formLabel)}</span>
            {core && !(core.configurable.required || eventTaxonomyRequiredConfigurable) ? <span className="text-xs text-[#52736a]">(managed by the field definition)</span> : null}
            </span>
          </label>
          <label className="flex items-start gap-2 pt-6 text-sm text-[#355a51]">
            <input className="mt-1" type="checkbox" checked={field.enabled} disabled={Boolean(core && !core.hideable)} onChange={(event) => onChange({ enabled: event.target.checked, ...(!event.target.checked ? { required: false } : {}) })} />
            <span>{copy.enabled}<span className="mt-1 block text-xs font-normal text-[#7f9d94]">{copy.fieldEnabledTip(formLabel)}</span></span>
          </label>
          {!isTrainingConfiguration ? <p className="md:col-span-2 text-xs leading-5 text-[#52736a]">{copy.fieldEnabledHelp}</p> : null}
        </div>
        {!trainingReferenceField && (!runtimeSourced && supportsConfiguredOptions ? (optionsReadOnly ? <ReadOnlyOptionEditor options={trainingDeliveryMode ? TRAINING_DELIVERY_MODE_OPTIONS : field.options} domainName={trainingDeliveryMode ? "Training" : "Event"} /> : <OptionEditor options={field.options} onChange={(options) => onChange({ options: normalizeOptionPositions(options) })} onUpdate={updateOption} onMove={moveOption} />) : null)}
      </>
    )}
    {isTrainingConfiguration ? (
      <div className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f7fbf8] p-3">
        <TextAreaControl label={trainingCopy.tooltip} value={getTrainingFieldTooltip(field)} hint={trainingCopy.tooltipHint} onChange={(tooltip) => onChange({ compositeConfig: withTrainingFieldTooltip(field, tooltip) })} />
      </div>
    ) : null}
    {showContentVisibility ? (
      <fieldset className="mt-4 rounded-xl border border-[#dfe9e4] bg-[#f8fbf9] p-3">
        <legend className="px-1 text-sm font-semibold text-[#355a51]">Content visibility</legend>
        <p className="mb-3 text-xs leading-5 text-[#52736a]">Choose where Enterprise Admin values are used.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={`cursor-pointer rounded-lg border px-3 py-2 ${contentVisibility === "published" ? "border-[#1f6a58] bg-[#e8f6ee]" : "border-[#dfe9e4] bg-white"}`}>
            <span className="flex items-start gap-2 text-sm font-semibold text-[#284940]">
              <input type="radio" name={`content-visibility-${field.localId}`} value="published" checked={contentVisibility === "published"} onChange={() => onChange({ contentVisibility: "published" })} className="mt-1" />
              <span>Published content<span className="mt-1 block text-xs font-normal leading-5 text-[#718d84]">Included in published content.</span></span>
            </span>
          </label>
          <label className={`cursor-pointer rounded-lg border px-3 py-2 ${contentVisibility === "admin_only" ? "border-[#8c5bb8] bg-[#faf6ff]" : "border-[#dfe9e4] bg-white"}`}>
            <span className="flex items-start gap-2 text-sm font-semibold text-[#284940]">
              <input type="radio" name={`content-visibility-${field.localId}`} value="admin_only" checked={contentVisibility === "admin_only"} onChange={() => onChange({ contentVisibility: "admin_only" })} className="mt-1" />
              <span>Enterprise Admin Only<span className="mt-1 block text-xs font-normal leading-5 text-[#718d84]">Enterprise Admin can enter the value. Not included in published content.</span></span>
            </span>
          </label>
        </div>
      </fieldset>
    ) : null}
    {(trainingTaxonomyField || eventTaxonomyField) ? (
      <fieldset className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f7fbf8] p-3">
        <legend className="px-1 text-sm font-semibold text-[#355a51]">System-provided choices</legend>
        <p className="text-sm text-[#52736a]">{isTrainingConfiguration ? "Training categories and subcategories are managed in the Training taxonomy." : "Event categories and subcategories are managed in the Event taxonomy."}</p>
        <a href={isTrainingConfiguration ? "/categories?module=trainings" : "/categories?module=events"} className="mt-3 inline-flex rounded-full border border-[#1f6a58] px-3 py-2 text-sm font-bold text-[#1f6a58] hover:bg-[#e8f6ee]">
          {isTrainingConfiguration ? "Manage Training categories" : "Manage Event categories"}
        </a>
      </fieldset>
    ) : null}
    {eventEventTypeField ? (
      <fieldset className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f7fbf8] p-3">
        <legend className="px-1 text-sm font-semibold text-[#355a51]">System-provided choices</legend>
        <p className="text-sm text-[#52736a]">Event Types are managed in the Event Types configuration.</p>
        <a href="/form-configurations/event-types" className="mt-3 inline-flex rounded-full border border-[#1f6a58] px-3 py-2 text-sm font-bold text-[#1f6a58] hover:bg-[#e8f6ee]">
          Manage Event Types
        </a>
      </fieldset>
    ) : null}
    {field.coreKey === "time_zone" ? (
      <fieldset className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f7fbf8] p-3">
        <legend className="px-1 text-sm font-semibold text-[#355a51]">System-provided choices</legend>
        <p className="text-sm text-[#52736a]">Time zones are loaded from the standard IANA time zone list. Choices are managed by the system.</p>
      </fieldset>
    ) : null}
    {field.coreKey === "currency" ? (
      <fieldset className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f7fbf8] p-3">
        <legend className="px-1 text-sm font-semibold text-[#355a51]">System-provided choices</legend>
        <p className="text-sm text-[#52736a]">Currencies are loaded from the standard currency list. Choices are managed by the system.</p>
      </fieldset>
    ) : null}
    {trainingInstructorField ? (
      <fieldset className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f7fbf8] p-3">
        <legend className="px-1 text-sm font-semibold text-[#355a51]">System-provided choices</legend>
        <p className="text-sm text-[#52736a]">Enterprise Admins select an active internal team member. The available members are loaded from the tenant members API; choices are not configured here.</p>
      </fieldset>
    ) : null}
    {textValidation ? <ValidationEditor validation={field.validation} onChange={setValidation} text patternHint={isTrainingConfiguration ? trainingCopy.patternHint : copy.patternHelp} /> : null}
    {numberValidation ? <ValidationEditor validation={field.validation} onChange={setValidation} /> : null}
    {trainingFields ? <TrainingFieldSettingsEditor field={field} onChange={(settings) => onChange({ compositeConfig: { ...field.compositeConfig, frontend_settings: settings } })} /> : null}
  </article>;
}

function ValidationEditor({ validation, onChange, text = false, patternHint = copy.patternHelp }: { validation: FormFieldValidation; onChange: (patch: Partial<FormFieldValidation>) => void; text?: boolean; patternHint?: string }) {
  if (!text) return <fieldset className="mt-4 grid gap-3 rounded-xl border border-[#edf3f0] p-3 sm:grid-cols-2"><legend className="px-1 text-sm font-semibold text-[#355a51]">{copy.validation}</legend><NumberControl label={copy.minimum} value={validation.min} onChange={(min) => onChange({ min })} /><NumberControl label={copy.maximum} value={validation.max} onChange={(max) => onChange({ max })} /></fieldset>;
  const minInvalid = validation.minLength !== null && validation.minLength !== undefined && validation.minLength < 0;
  const maxInvalid = validation.maxLength !== null && validation.maxLength !== undefined && validation.maxLength < 0;
  const rangeInvalid = validation.minLength !== null && validation.maxLength !== null && validation.minLength !== undefined && validation.maxLength !== undefined && validation.minLength > validation.maxLength;
  const patternInvalid = (() => {
    if (!validation.pattern) return false;
    try { new RegExp(validation.pattern); return false; } catch { return true; }
  })();
  return <fieldset className="mt-4 rounded-xl border border-[#edf3f0] p-3"><legend className="px-1 text-sm font-semibold text-[#355a51]">{copy.validation}</legend><p className="mb-3 text-xs font-normal text-[#52736a]">{copy.validationIntro}</p><div className="grid gap-3 sm:grid-cols-2"><NumberControl label={copy.minLength} placeholder="e.g. 3" value={validation.minLength} onChange={(minLength) => onChange({ minLength })} /><NumberControl label={copy.maxLength} placeholder="e.g. 100" value={validation.maxLength} onChange={(maxLength) => onChange({ maxLength })} /></div><div className="mt-3"><TextControl label={copy.pattern} value={validation.pattern ?? ""} placeholder="^[A-Z]{2}[0-9]{4}$" hint={patternHint} onChange={(pattern) => onChange({ pattern: pattern || null })} /></div>{minInvalid ? <p className="mt-2 text-xs font-semibold text-[#b42318]">Minimum characters cannot be less than 0.</p> : null}{maxInvalid ? <p className="mt-2 text-xs font-semibold text-[#b42318]">Maximum characters cannot be less than 0.</p> : null}{rangeInvalid ? <p className="mt-2 text-xs font-semibold text-[#b42318]">Minimum characters cannot be greater than maximum characters.</p> : null}{patternInvalid ? <p role="alert" className="mt-2 text-xs font-semibold text-[#b42318]">Enter a valid regular expression.</p> : null}</fieldset>;
}
function makeOptionValue(label: string, options: readonly FormFieldOption[], currentIndex: number): string { const base = label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "option"; let value = base; let suffix = 2; while (options.some((option, index) => index !== currentIndex && option.value === value)) value = `${base}_${suffix++}`; return value; }
function ReadOnlyOptionEditor({ options, domainName }: { options: readonly FormFieldOption[]; domainName: string }) { return <fieldset className="mt-4 min-w-0 rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3"><legend className="px-1 text-sm font-semibold text-[#355a51]">{copy.options}</legend><p className="mb-3 text-xs text-[#52736a]">Options are managed by the {domainName} domain.</p><ul className="space-y-2">{options.map((option) => <li key={option.value} className="rounded-lg border border-[#dfe9e4] bg-white px-3 py-2 text-sm text-[#284940]">{option.label}</li>)}</ul></fieldset>; }
function OptionEditor({ options, onChange, onUpdate, onMove }: { options: FormFieldOption[]; onChange: (options: FormFieldOption[]) => void; onUpdate: (index: number, patch: Partial<FormFieldOption>) => void; onMove: (index: number, amount: number) => void }) { return <fieldset className="mt-4 min-w-0 rounded-xl border border-[#edf3f0] p-3"><legend className="px-1 text-sm font-semibold text-[#355a51]">{copy.options}</legend><div className="min-w-0 space-y-2">{options.map((option, index) => <div key={`option-${index}`} className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><input aria-label={copy.optionLabel} value={option.label} onChange={(event) => onUpdate(index, { label: event.target.value, ...(option.value ? {} : { value: makeOptionValue(event.target.value, options, index) }) })} className="min-w-0 w-full rounded-lg border border-[#cfe0d8] px-2 py-1.5 text-sm" /><button type="button" aria-label={copy.delete} title={copy.delete} onClick={() => onChange(options.filter((_, itemIndex) => itemIndex !== index))} className="text-sm font-semibold text-[#b42318]">Remove</button></div>)}</div><button type="button" onClick={() => { const label = copy.newOption; onChange([...options, { label, value: makeOptionValue(label, options, -1), position: options.length + 1 }]); }} className="mt-3 text-sm font-bold text-[#1f6a58]">{copy.addOption}</button></fieldset>; }
function TextControl({ label, value, placeholder, hint, clearOnFocus = false, onChange }: { label: string; value: string; placeholder?: string; hint?: string; clearOnFocus?: boolean; onChange: (value: string) => void }) {
  const [persistedPlaceholder, setPersistedPlaceholder] = useState(placeholder || value);

  useEffect(() => {
    if (placeholder) {
      setPersistedPlaceholder(placeholder);
    } else if (value) {
      setPersistedPlaceholder(value);
    }
  }, [placeholder, value]);

  const handleFocus = () => {
    if (clearOnFocus) {
      if (value) setPersistedPlaceholder(value);
      onChange("");
    }
  };

  const handleBlur = () => {
    if (clearOnFocus && !value.trim() && persistedPlaceholder) {
      onChange(persistedPlaceholder);
    }
  };

  return (
    <label className="text-sm font-semibold text-[#355a51]">
      <span>{label}</span>
      <input
        value={value}
        placeholder={persistedPlaceholder || placeholder}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 w-full rounded-lg border border-[#cfe0d8] px-3 py-2 font-normal"
      />
      {hint ? <span className="mt-1 block text-xs font-normal leading-5 text-[#7f9d94]">{hint}</span> : null}
    </label>
  );
}
function TextAreaControl({ label, value, hint, onChange }: { label: string; value: string; hint?: string; onChange: (value: string) => void }) { return <label className="text-sm font-semibold text-[#355a51]"><span>{label}</span><textarea value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 min-h-24 w-full rounded-lg border border-[#cfe0d8] px-3 py-2 font-normal" />{hint ? <span className="mt-1 block text-xs font-normal leading-5 text-[#7f9d94]">{hint}</span> : null}</label>; }
function NumberControl({ label, value, placeholder, onChange }: { label: string; value: number | null | undefined; placeholder?: string; onChange: (value: number | null) => void }) { return <label className="text-sm font-semibold text-[#355a51]"><span>{label}</span><input type="number" placeholder={placeholder} value={value ?? ""} onChange={(event) => onChange(event.target.value === "" ? null : Number(event.target.value))} className="mt-1.5 w-full rounded-lg border border-[#cfe0d8] px-3 py-2 font-normal" /></label>; }
function SelectControl({ label, value, hint, disabled = false, onChange, options }: { label: string; value: string; hint?: string; disabled?: boolean; onChange: (value: string) => void; options: readonly (readonly [string, string])[] }) { return <label className="text-sm font-semibold text-[#355a51]"><span>{label}</span><select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#cfe0d8] bg-white px-3 py-2 font-normal disabled:cursor-not-allowed disabled:bg-[#f4faf7] disabled:text-[#7f9d94]">{options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}</select>{hint ? <span className="mt-1 block text-xs font-normal leading-5 text-[#7f9d94]">{hint}</span> : null}</label>; }
