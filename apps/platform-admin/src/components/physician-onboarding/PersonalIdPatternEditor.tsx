"use client";

import { useTranslation } from "react-i18next";
import {
  buildPersonalIdPattern,
  isPersonalIdExampleValid,
  isValidPersonalIdPattern,
  parsePersonalIdPattern,
} from "@ihp/physician-onboarding/id-pattern";
import type {
  PersonalIdPatternSegment,
} from "@ihp/physician-onboarding/id-pattern";
import { PERSONAL_ID_CHARACTER_SET_OPTIONS } from "./personal-id-pattern-options";
import { PersonalIdPatternSegmentEditor } from "./PersonalIdPatternSegmentEditor";

interface PersonalIdPatternEditorProps {
  pattern?: string | null;
  example?: string | null;
  onPatternChange: (pattern: string | null) => void;
  onExampleChange: (example: string) => void;
}

const fieldClassName =
  "mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] outline-none placeholder:text-[#52736a] focus:border-[#1f6a58] focus:ring-2 focus:ring-[#bce8d1]";

/** Provides guided and advanced ways to configure a personal-ID format rule. */
export function PersonalIdPatternEditor({
  pattern,
  example,
  onPatternChange,
  onExampleChange,
}: PersonalIdPatternEditorProps) {
  const { t } = useTranslation("physicianOnboarding");
  const segments = parsePersonalIdPattern(pattern);
  const isGuidedPattern = segments !== null;
  const patternIsValid = !pattern || isValidPersonalIdPattern(pattern);
  const exampleMatches = pattern && example
    ? isPersonalIdExampleValid(pattern, example)
    : null;

  const updateSegments = (nextSegments: PersonalIdPatternSegment[]) => {
    const generatedPattern = buildPersonalIdPattern(nextSegments);
    if (generatedPattern !== null) {
      onPatternChange(generatedPattern || null);
    }
  };

  const updateSegment = (
    index: number,
    changes: Partial<PersonalIdPatternSegment>,
  ) => {
    if (!segments) return;
    updateSegments(
      segments.map((segment, segmentIndex) =>
        segmentIndex === index ? { ...segment, ...changes } : segment,
      ),
    );
  };

  const preview = segments?.length
    ? segments
        .map((segment) => {
          const label =
            PERSONAL_ID_CHARACTER_SET_OPTIONS.find(
              (option) => option.value === segment.characterSet,
            );
          const labelKey =
            segment.minLength === 1 && segment.maxLength === 1
              ? label?.singularLabelKey
              : label?.labelKey;
          const length =
            segment.minLength === segment.maxLength
              ? String(segment.minLength)
              : `${segment.minLength}-${segment.maxLength}`;
          return `${length} ${t(labelKey ?? "")}`;
        })
        .join(` ${t("setup.patternThen")} `)
    : t("setup.patternNoValidation");

  return (
    <div className="space-y-3 rounded-xl border border-[#e1ebe6] bg-white p-3 sm:col-span-2">
      <div>
        <h4 className="text-sm font-semibold text-[#31594d]">
          {t("setup.idPattern")}
        </h4>
        <p className="mt-1 text-xs font-normal text-[#52736a]">
          {t("setup.help.idPattern")}
        </p>
      </div>

      {isGuidedPattern ? (
        <div className="space-y-2">
          {segments.length === 0 ? (
            <p className="rounded-lg bg-[#f4faf7] p-2 text-sm text-[#52736a]">
              {t("setup.patternNoValidation")}
            </p>
          ) : (
            segments.map((segment, index) => (
              <PersonalIdPatternSegmentEditor
                key={index}
                segment={segment}
                onChange={(changes) => updateSegment(index, changes)}
                onRemove={() =>
                  updateSegments(
                    segments.filter((_, segmentIndex) => segmentIndex !== index),
                  )
                }
              />
            ))
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={segments.length >= 12}
              onClick={() =>
                updateSegments([
                  ...segments,
                  {
                    characterSet: "uppercase_letters",
                    minLength: 1,
                    maxLength: 1,
                  },
                ])
              }
              className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:cursor-not-allowed disabled:opacity-50"
            >
              + {t("setup.addPatternSegment")}
            </button>
            <p role="status" className="text-xs text-[#31594d]">
              {t("setup.patternPreview")}: {preview}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-sm text-amber-900">
            {t("setup.patternAdvancedOnly")}
          </p>
          <button
            type="button"
            onClick={() => onPatternChange(null)}
            className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
          >
            {t("setup.useGuidedPattern")}
          </button>
        </div>
      )}

      <details open={!isGuidedPattern} className="rounded-lg bg-[#f8fbf9] p-3">
        <summary className="cursor-pointer text-sm font-semibold text-[#31594d]">
          {t("setup.advancedPattern")}
        </summary>
        <p className="mt-1 text-xs text-[#52736a]">
          {t("setup.help.advancedPattern")}
        </p>
        <label className="mt-2 block text-xs font-semibold text-[#31594d]">
          {t("setup.advancedPatternLabel")}
          <input
            maxLength={256}
            aria-invalid={!patternIsValid}
            value={pattern ?? ""}
            onChange={(event) => onPatternChange(event.target.value || null)}
            placeholder={t("setup.placeholders.idPattern")}
            className={`${fieldClassName} font-mono`}
          />
        </label>
      </details>

      <label className="block text-xs font-semibold text-[#31594d]">
        {t("setup.idExample")}
        <input
          maxLength={64}
          aria-invalid={Boolean(example && exampleMatches === false)}
          value={example ?? ""}
          onChange={(event) => onExampleChange(event.target.value)}
          placeholder={t("setup.placeholders.idExample")}
          className={fieldClassName}
        />
      </label>
      {pattern && !patternIsValid ? (
        <p role="alert" className="text-xs text-red-700">
          {t("setup.invalidIdPattern")}
        </p>
      ) : exampleMatches === false ? (
        <p role="alert" className="text-xs text-red-700">
          {t("setup.invalidIdExample")}
        </p>
      ) : exampleMatches === true ? (
        <p className="text-xs text-emerald-800">
          {t("setup.validIdExample")}
        </p>
      ) : null}
    </div>
  );
}
