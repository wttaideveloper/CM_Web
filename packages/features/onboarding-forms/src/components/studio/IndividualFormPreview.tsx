"use client";

import { useMemo, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";

import { isPreviewConditionMet, isPreviewFieldVisible, type PreviewAnswer, type PreviewPerspective } from "../../lib/individual-preview.helpers";
import type { BuilderField, BuilderSection, PreviewScope } from "../../types/builder.types";

type IndividualFormPreviewProps = {
  formName: string;
  formDescription: string;
  sections: BuilderSection[];
  activeSectionId: string;
  previewScope: PreviewScope;
  onPreviewScopeChange: (scope: PreviewScope) => void;
  perspective: PreviewPerspective;
  onPerspectiveChange: (perspective: PreviewPerspective) => void;
  viewport: "desktop" | "mobile";
  onViewportChange: (viewport: "desktop" | "mobile") => void;
  sectionRef: RefObject<HTMLElement | null>;
};

const inputClass = "h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] outline-none focus:border-[#1f6a58] disabled:bg-[#f1f4f3] disabled:text-[#7f9d94]";

function previewOptions(field: BuilderField) {
  return field.optionItems?.length
    ? field.optionItems
    : field.options.map((value) => ({ value, label: value }));
}

function PreviewField({
  field,
  answer,
  disabled,
  showFieldKey,
  conditionMet,
  onAnswer,
}: {
  field: BuilderField;
  answer: PreviewAnswer | undefined;
  disabled: boolean;
  showFieldKey: boolean;
  conditionMet: boolean;
  onAnswer: (answer: PreviewAnswer) => void;
}) {
  const { t } = useTranslation("onboardingForms");
  const options = previewOptions(field);
  const settings = field.composite_config?.frontend_settings;
  const fieldKey = field.field_key;
  const value = typeof answer === "string" ? answer : "";
  const selectedValues = Array.isArray(answer) ? answer : [];
  const uploadSettings = settings?.upload;
  const accept = [
    ...(uploadSettings?.allowed_mime_types ?? []),
    ...(uploadSettings?.allowed_extensions ?? []),
  ].join(",");
  let control;

  if (field.field_type === "rich_text") {
    control = (
      <div className="overflow-hidden rounded-xl border border-[#d7e5df] bg-white">
        <div className="flex flex-wrap gap-1 border-b border-[#dfe9e4] bg-[#f7fbf8] p-2 text-xs font-bold text-[#1f6a58]">
          <span className="rounded bg-white px-2 py-1">B</span>
          <span className="rounded bg-white px-2 py-1 italic">I</span>
          <span className="rounded bg-white px-2 py-1 underline">U</span>
          <span className="rounded bg-white px-2 py-1">H2</span>
          <span className="rounded bg-white px-2 py-1">Link</span>
        </div>
        <textarea
          aria-label={field.label}
          value={value}
          onChange={(event) => onAnswer(event.target.value)}
          placeholder={field.placeholder || t("studio.previewRichTextPlaceholder")}
          readOnly={settings?.read_only === true}
          required={field.required}
          disabled={disabled}
          className="min-h-24 w-full resize-y border-0 bg-white px-3 py-2.5 text-sm text-[#06201c] outline-none disabled:bg-[#f1f4f3] disabled:text-[#7f9d94]"
        />
      </div>
    );
  } else if (field.field_type === "textarea") {
    control = <textarea aria-label={field.label} value={value} onChange={(event) => onAnswer(event.target.value)} placeholder={field.placeholder || t("studio.previewTextPlaceholder")} readOnly={settings?.read_only === true} required={field.required} disabled={disabled} className={`${inputClass} min-h-24 py-3`} />;
  } else if (field.field_type === "tags") {
    control = (
      <div className="space-y-2">
        <div className="flex min-h-11 flex-wrap items-center gap-2 rounded-xl border border-[#d7e5df] bg-white p-2">
          <span className="rounded-full bg-[#e8f6ee] px-3 py-1 text-xs font-bold text-[#1f6a58]">
            {t("studio.previewExampleTag")} <span aria-hidden="true">×</span>
          </span>
          <input
            aria-label={field.label}
            type="text"
            value={value}
            onChange={(event) => onAnswer(event.target.value)}
            placeholder={field.placeholder || t("studio.previewTagsPlaceholder")}
            readOnly={settings?.read_only === true}
            disabled={disabled}
            className="min-w-[140px] flex-1 border-0 bg-transparent text-sm text-[#06201c] outline-none placeholder:text-[#7f9d94]"
          />
        </div>
      </div>
    );
  } else if (field.field_type === "dropdown" || field.field_type === "select") {
    control = <select aria-label={field.label} value={value} onChange={(event) => onAnswer(event.target.value)} required={field.required} disabled={disabled || settings?.read_only === true} className={inputClass}><option value="">{field.placeholder || t("studio.previewSelectPlaceholder")}</option>{options.map((option, index) => <option key={`${option.value}-${index}`} value={option.value}>{option.label}</option>)}</select>;
  } else if (field.field_type === "radio") {
    control = <fieldset className="space-y-2"><legend className="sr-only">{field.label}</legend>{options.map((option, index) => <label key={`${option.value}-${index}`} className="flex items-center gap-2 text-sm text-[#355a51]"><input type="radio" name={`preview-${field.id}`} value={option.value} checked={value === option.value} onChange={() => onAnswer(option.value)} required={field.required && index === 0} disabled={disabled || settings?.read_only === true} />{option.label}</label>)}</fieldset>;
  } else if (field.field_type === "multiselect" || (field.field_type === "checkbox" && options.length > 0)) {
    control = <fieldset className="space-y-2"><legend className="sr-only">{field.label}</legend>{options.map((option) => <label key={option.value} className="flex items-center gap-2 text-sm text-[#355a51]"><input type="checkbox" checked={selectedValues.includes(option.value)} onChange={(event) => onAnswer(event.target.checked ? [...selectedValues, option.value] : selectedValues.filter((item) => item !== option.value))} disabled={disabled || settings?.read_only === true} />{option.label}</label>)}</fieldset>;
  } else if (field.field_type === "checkbox") {
    control = <label className="inline-flex items-center gap-2 text-sm text-[#355a51]"><input type="checkbox" aria-label={field.label} checked={answer === true} onChange={(event) => onAnswer(event.target.checked)} disabled={disabled || settings?.read_only === true} />{field.placeholder || field.label}</label>;
  } else if (["file", "file_upload", "image", "media_upload", "video"].includes(field.field_type)) {
    const allowedMimeTypes = uploadSettings?.allowed_mime_types ?? [];
    const maxFileSizeMb = uploadSettings?.max_file_size_mb;
    control = (
      <div className="rounded-xl border border-dashed border-[#c6ddd3] bg-white p-3 space-y-2">
        {(allowedMimeTypes.length > 0 || typeof maxFileSizeMb === "number") ? (
          <p className="text-xs text-[#52736a]">
            {allowedMimeTypes.length > 0 ? `${t("studio.previewAllowedTypes")}: ${allowedMimeTypes.join(", ")}` : ""}
            {allowedMimeTypes.length > 0 && typeof maxFileSizeMb === "number" ? " · " : ""}
            {typeof maxFileSizeMb === "number" ? `${t("studio.previewMaxSize")}: ${maxFileSizeMb} MB` : ""}
          </p>
        ) : null}
        <input
          type="file"
          aria-label={field.label}
          accept={accept || undefined}
          multiple={(uploadSettings?.max_files ?? 1) > 1}
          onChange={(event) => onAnswer(event.target.files?.[0]?.name ?? "")}
          disabled={disabled || settings?.read_only === true}
          className="w-full text-sm text-[#52736a] file:mr-4 file:rounded-full file:border-0 file:bg-[#e8f6ee] file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-[#16825b]"
        />
      </div>
    );
  } else {
    const type = field.field_type === "email" || field.field_type === "phone" || field.field_type === "url" || field.field_type === "number" || field.field_type === "date" || field.field_type === "time"
      ? field.field_type === "phone" ? "tel" : field.field_type
      : "text";
    control = <input aria-label={field.label} type={type} value={value} onChange={(event) => onAnswer(event.target.value)} placeholder={field.placeholder || t("studio.previewTextPlaceholder")} readOnly={settings?.read_only === true} required={field.required} disabled={disabled} min={field.validation?.min} max={field.validation?.max} minLength={field.validation?.min_length} maxLength={field.validation?.max_length} pattern={field.validation?.pattern} className={inputClass} />;
  }

  return (
    <div className="rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-[#06201c]">
            {field.label}{field.required ? <span className="ml-1 text-[#b42318]">*</span> : null}
          </p>
          {field.help_text ? <p className="mt-1 text-xs text-[#718d84]">{field.help_text}</p> : null}
          {showFieldKey ? <p className="mt-1 font-mono text-[11px] text-[#7f9d94]">{fieldKey}</p> : null}
        </div>
        {field.visible === false || !conditionMet ? (
          <span className="rounded-full bg-[#f1f4f3] px-2.5 py-1 text-[11px] font-bold text-[#6b7f79]">{t("studio.previewHidden")}</span>
        ) : null}
        {settings?.admin_only === true || settings?.content_visibility === "admin_only" ? (
          <span className="rounded-full bg-[#f4ecff] px-2.5 py-1 text-[11px] font-bold text-[#6941a5]">{t("studio.previewAdminOnly")}</span>
        ) : null}
      </div>
      {control}
      {settings?.tooltip ? <p className="mt-2 text-xs text-[#718d84]">{settings.tooltip}</p> : null}
    </div>
  );
}

export default function IndividualFormPreview({
  formName,
  formDescription,
  sections,
  activeSectionId,
  previewScope,
  onPreviewScopeChange,
  perspective,
  onPerspectiveChange,
  viewport,
  onViewportChange,
  sectionRef,
}: IndividualFormPreviewProps) {
  const { t } = useTranslation("onboardingForms");
  const [answers, setAnswers] = useState<Record<string, PreviewAnswer>>({});
  const [previewVersion, setPreviewVersion] = useState(0);
  const previewSections = useMemo(
    () => previewScope === "section" ? sections.filter((section) => section.id === activeSectionId) : sections,
    [activeSectionId, previewScope, sections],
  );
  const visibleCount = previewSections.reduce(
    (total, section) => total + section.fields.filter((field) => isPreviewFieldVisible(field, answers, perspective)).length,
    0,
  );

  return (
    <section ref={sectionRef} className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">{t("studio.tabs.preview")}</p>
          <h3 className="mt-1 text-base font-bold text-[#06201c]">{formName || t("studio.previewUntitled")}</h3>
          <p className="mt-1 text-sm text-[#52736a]">{visibleCount} {t("studio.previewVisibleFields")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div role="group" aria-label={t("studio.previewScope")} className="inline-flex rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-1">
            {(["section", "full"] as const).map((scope) => <button key={scope} type="button" aria-pressed={previewScope === scope} onClick={() => onPreviewScopeChange(scope)} className={`rounded-lg px-3 py-2 text-xs font-bold ${previewScope === scope ? "bg-white text-[#1f6a58] shadow-sm" : "text-[#52736a]"}`}>{t(`studio.preview${scope === "section" ? "Section" : "FullForm"}`)}</button>)}
          </div>
          <div role="group" aria-label={t("studio.previewViewport")} className="inline-flex rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-1">
            {(["desktop", "mobile"] as const).map((nextViewport) => <button key={nextViewport} type="button" aria-pressed={viewport === nextViewport} onClick={() => onViewportChange(nextViewport)} className={`rounded-lg px-3 py-2 text-xs font-bold ${viewport === nextViewport ? "bg-white text-[#1f6a58] shadow-sm" : "text-[#52736a]"}`}>{t(`studio.preview${nextViewport === "desktop" ? "Desktop" : "Mobile"}`)}</button>)}
          </div>
          <button type="button" onClick={() => { setAnswers({}); setPreviewVersion((current) => current + 1); }} className="rounded-xl border border-[#d7e5df] px-3 py-2 text-xs font-bold text-[#52736a]">{t("studio.previewReset")}</button>
        </div>
      </div>
      <div key={previewVersion} className={`mx-auto mt-5 space-y-4 transition-all ${viewport === "mobile" ? "max-w-[390px]" : "max-w-5xl"}`}>
        <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
          <p className="text-sm font-bold text-[#06201c]">{formName || t("studio.previewUntitled")}</p>
          {formDescription ? <p className="mt-1 text-sm text-[#52736a]">{formDescription}</p> : null}
        </div>
        {previewSections.map((section) => {
          const visibleFields = section.fields.filter((field) => isPreviewFieldVisible(field, answers, perspective));
          return (
            <section key={section.id} className="rounded-2xl border border-[#edf3f0] bg-white p-4">
              <h4 className="text-sm font-bold text-[#06201c]">{section.title}</h4>
              <div className="mt-4 space-y-3">
                {visibleFields.length ? visibleFields.map((field) => {
                  const conditionMet = isPreviewConditionMet(field, answers);
                  const settings = field.composite_config?.frontend_settings;
                  return <PreviewField key={field.id} field={field} answer={answers[field.field_key]} disabled={settings?.content_visibility === "disabled" || (perspective === "admin" && !conditionMet)} conditionMet={conditionMet} showFieldKey={perspective === "admin"} onAnswer={(answer) => setAnswers((current) => ({ ...current, [field.field_key]: answer }))} />;
                }) : <p className="rounded-xl border border-dashed border-[#d7e5df] px-4 py-8 text-center text-sm text-[#718d84]">{t("studio.previewNoVisibleFields")}</p>}
              </div>
            </section>
          );
        })}
        {previewSections.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#d7e5df] px-4 py-10 text-center text-sm text-[#718d84]">
            {t("studio.previewNoSections")}
          </p>
        ) : null}
      </div>
    </section>
  );
}
