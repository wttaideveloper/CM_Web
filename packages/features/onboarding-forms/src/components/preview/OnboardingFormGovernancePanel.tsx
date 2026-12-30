"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  getFormAssignments,
  getFormAudit,
  getFormVersionById,
  getFormVersions,
  OnboardingFormApiError,
  updateFormAssignments,
} from "../../services/onboarding-form.service";
import type {
  FormAssignment,
  FormAssignmentResponse,
  OnboardingFormAuditEntry,
  OnboardingFormDto,
  OnboardingFormVersion,
} from "../../types/onboarding-form.types";
import { normalizeCollectionItems, normalizeFormAssignment } from "./governance-normalizers";

type GovernanceTab = "assignments" | "versions" | "audit";

const ASSIGNMENT_FIELDS: Array<{ key: keyof FormAssignment; label: string }> = [
  { key: "profession_codes", label: "professions" },
  { key: "country_codes", label: "countries" },
  { key: "specialty_codes", label: "specialties" },
];

function parseCodes(value: string): string[] {
  return [...new Set(value.split(",").map((code) => code.trim()).filter(Boolean))];
}

function assignmentFromResponse(response: FormAssignmentResponse): FormAssignment {
  return normalizeFormAssignment(response.assignment);
}

function formatJson(value: unknown): string {
  return value === undefined || value === null ? "—" : JSON.stringify(value, null, 2);
}

/** Provides assignment editing, immutable version previews, and audit history for individual forms. */
export default function OnboardingFormGovernancePanel({
  form,
  apiBaseUrl,
}: {
  form: OnboardingFormDto;
  apiBaseUrl?: string;
}) {
  const { t } = useTranslation("onboardingForms");
  const requestOptions = useMemo(() => ({ apiBaseUrl }), [apiBaseUrl]);
  const [tab, setTab] = useState<GovernanceTab>("assignments");
  const [scope, setScope] = useState(form.scope ?? "global");
  const [assignment, setAssignment] = useState<FormAssignment>(() => normalizeFormAssignment(form.assignment));
  const [versions, setVersions] = useState<OnboardingFormVersion[]>([]);
  const [audit, setAudit] = useState<OnboardingFormAuditEntry[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<OnboardingFormVersion | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [conflictingFormId, setConflictingFormId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function loadGovernance() {
      setIsLoading(true);
      setError(null);
      const outcomes = await Promise.allSettled([
        form.scope === "selective"
          ? getFormAssignments(form.id, requestOptions)
          : Promise.resolve({
              configuration_id: form.id,
              scope: form.scope ?? "global",
              assignment: normalizeFormAssignment(form.assignment),
            }),
        getFormVersions(form.id, requestOptions),
        getFormAudit(form.id, requestOptions),
      ]);
      if (cancelled) return;
      const failures = outcomes.filter((outcome) => outcome.status === "rejected");
      if (failures.length) {
        setError(t("governance.loadFailed"));
      }
      const [assignmentResult, versionsResult, auditResult] = outcomes;
      if (assignmentResult?.status === "fulfilled") {
        setScope(assignmentResult.value.scope);
        setAssignment(assignmentFromResponse(assignmentResult.value));
      }
      if (versionsResult?.status === "fulfilled") {
        setVersions(normalizeCollectionItems<OnboardingFormVersion>(versionsResult.value));
      }
      if (auditResult?.status === "fulfilled") {
        setAudit(normalizeCollectionItems<OnboardingFormAuditEntry>(auditResult.value));
      }
      setIsLoading(false);
    }
    void loadGovernance();
    return () => {
      cancelled = true;
    };
  }, [form.id, form.scope, form.assignment, requestOptions, reloadToken, t]);

  async function saveAssignments() {
    if (scope === "selective" && assignment.profession_codes.length === 0) {
      setError(t("governance.professionRequired"));
      return;
    }
    setIsSaving(true);
    setSaved(false);
    setError(null);
    setConflictingFormId(null);
    try {
      const response = await updateFormAssignments(form.id, { scope, assignment }, requestOptions);
      setScope(response.scope);
      setAssignment(assignmentFromResponse(response));
      setSaved(true);
    } catch (saveError) {
      if (saveError instanceof OnboardingFormApiError && saveError.code === "ASSIGNMENT_CONFLICT") {
        const detail = saveError.body?.detail;
        const detailRecord = typeof detail === "object" && detail !== null ? detail : undefined;
        const id = saveError.body?.conflicting_configuration_id ??
          saveError.body?.conflicting_form?.id ??
          (detailRecord && "conflicting_configuration_id" in detailRecord &&
            typeof detailRecord.conflicting_configuration_id === "string"
            ? detailRecord.conflicting_configuration_id
            : null);
        setConflictingFormId(id);
        setError(t("governance.assignmentConflict"));
      } else {
        setError(t("governance.saveFailed"));
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function loadVersion(versionId: string) {
    setError(null);
    try {
      setSelectedVersion(await getFormVersionById(form.id, versionId, requestOptions));
    } catch {
      setError(t("governance.loadFailed"));
    }
  }

  function updateAssignment(key: keyof FormAssignment, value: string) {
    setAssignment((current) => ({ ...current, [key]: parseCodes(value) }));
  }

  return (
    <section className="mt-6 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap gap-2 border-b border-[#edf3f0] pb-4">
        {(["assignments", "versions", "audit"] as const).map((value) => (
          <button key={value} type="button" onClick={() => setTab(value)}
            aria-pressed={tab === value}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === value ? "bg-[#e8f6ee] text-[#1f6a58]" : "border border-[#d7e5df] text-[#52736a]"}`}>
            {t(`governance.${value}`)}
          </button>
        ))}
      </div>
      {isLoading ? <p role="status" className="py-5 text-sm text-[#52736a]">{t("governance.loading")}</p> : null}
      {error ? (
        <div role="alert" className="mt-4 rounded-xl border border-[#f8d7da] bg-[#fff5f5] p-3 text-sm text-[#b42318]">
          <p>{error}</p>
          {conflictingFormId ? <Link className="mt-2 inline-block underline" href={`/onboarding-forms/${conflictingFormId}`}>{t("governance.viewConflictingForm")}</Link> : null}
          <button type="button" onClick={() => setReloadToken((current) => current + 1)} className="ml-3 underline">{t("governance.retry")}</button>
        </div>
      ) : null}
      {saved ? <p role="status" className="mt-4 text-sm font-semibold text-[#16825b]">{t("governance.assignmentSaved")}</p> : null}

      {tab === "assignments" ? (
        <div className="mt-4 space-y-4">
          <label className="block text-sm font-semibold text-[#29483f]">{t("governance.scope")}
            <select value={scope} onChange={(event) => setScope(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#d7e5df] bg-white px-3">
              <option value="global">{t("governance.global")}</option>
              <option value="selective">{t("governance.selective")}</option>
            </select>
          </label>
          {scope === "selective" ? ASSIGNMENT_FIELDS.map(({ key, label }) => (
            <label key={key} className="block text-sm font-semibold text-[#29483f]">{t(`governance.${label}`)}
              <input value={assignment[key].join(", ")} onChange={(event) => updateAssignment(key, event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[#d7e5df] bg-white px-3" />
            </label>
          )) : null}
          {scope === "selective" ? <p className="text-xs text-[#52736a]">{t("governance.codeListHint")}</p> : null}
          {scope === "selective" || scope !== form.scope ? <button type="button" disabled={isSaving || isLoading} onClick={() => void saveAssignments()}
            className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {isSaving ? t("governance.saving") : t("governance.saveAssignments")}
          </button> : null}
        </div>
      ) : null}

      {tab === "versions" ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            {versions.length === 0 ? <p className="text-sm text-[#52736a]">{t("governance.noVersions")}</p> : versions.map((version) => (
              <button key={version.id} type="button" onClick={() => void loadVersion(version.id)}
                className="flex w-full justify-between rounded-xl border border-[#e1ebe6] p-3 text-left text-sm hover:bg-[#f9fcfa]">
                <span>{t("governance.version", { number: version.version })}</span>
                <span>{t("governance.viewVersion")}</span>
              </button>
            ))}
          </div>
          {selectedVersion ? <pre className="max-h-[32rem] overflow-auto rounded-xl bg-[#f9fcfa] p-4 text-xs">{formatJson(selectedVersion)}</pre> : null}
        </div>
      ) : null}

      {tab === "audit" ? (
        <div className="mt-4 space-y-3">
          {audit.length === 0 ? <p className="text-sm text-[#52736a]">{t("governance.noAudit")}</p> : audit.map((entry) => (
            <article key={entry.id} className="rounded-xl border border-[#e1ebe6] p-4">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <strong>{entry.action}</strong>
                <time>{entry.created_at ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.created_at)) : "—"}</time>
              </div>
              <p className="mt-1 text-xs text-[#52736a]">{t("governance.actor")}: {entry.actor ?? "—"}</p>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div><p className="mb-1 text-xs font-bold">{t("governance.before")}</p><pre className="overflow-auto rounded bg-[#f9fcfa] p-2 text-xs">{formatJson(entry.before)}</pre></div>
                <div><p className="mb-1 text-xs font-bold">{t("governance.after")}</p><pre className="overflow-auto rounded bg-[#f9fcfa] p-2 text-xs">{formatJson(entry.after)}</pre></div>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
