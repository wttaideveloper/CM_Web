"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createTaxRule, deleteTaxRule, getTaxClassCatalog, getTaxRules, updateTaxRule, type TaxRuleResponse } from "@ihp/commerce";
import { useTranslation } from "react-i18next";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { taxRuleAppliesToOptions } from "./platform-tax-rule-editor";
import { buildNewTaxRulePayload, buildTaxRuleUpdatePayload } from "./platform-tax-rule-payload";
import { PlatformTaxRuleTableRow } from "./PlatformTaxRuleTableRow";
import PlatformTaxRuleDialogs from "./PlatformTaxRuleDialogs";
import PlatformTaxRuleEditorForm from "./PlatformTaxRuleEditorForm";

const card = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";
const TAX_TYPES = ["gst", "vat", "sales_tax", "service_tax"] as const;
const TAX_CONDITIONS = ["any", "intra_state", "inter_state"] as const;

interface PlatformTaxRulesPanelProps {
  provider: "stripe_tax" | "manual" | null;
  fallbackPolicy: "manual_fallback" | "block_checkout" | null;
}

function validateRuleInput(taxType: string, name: string, country: string, rate: string, appliesTo: string, condition: string, allowedValues: readonly string[]): string | null {
  if (!TAX_TYPES.includes(taxType as typeof TAX_TYPES[number])) return "invalidTaxType";
  if (!name.trim()) return "requiredName";
  if (!/^[A-Z]{2}$/.test(country.trim())) return "invalidCountry";
  if (!/^\d+(?:\.\d{1,6})?$/.test(rate.trim())) return "invalidRate";
  const num = Number(rate.trim());
  if (!Number.isFinite(num) || num < 0 || num > 100) return "invalidRate";
  if (!allowedValues.includes(appliesTo)) return "invalidApplicability";
  if (!TAX_CONDITIONS.includes(condition as typeof TAX_CONDITIONS[number])) return "invalidCondition";
  return null;
}

/** Manages backend-supported manual fallback tax-rule creation, editing, and deactivation. */
export default function PlatformTaxRulesPanel({ provider, fallbackPolicy }: PlatformTaxRulesPanelProps) {
  const { t } = useTranslation("platformTaxRules");
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["platform-commerce", "tax", "rules"],
    queryFn: () => getTaxRules({}, platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const taxClassesQuery = useQuery({
    queryKey: ["platform-commerce", "tax", "classes"],
    queryFn: () => getTaxClassCatalog(platformCommerceRequest),
    retry: false,
    staleTime: 60_000,
  });
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [taxType, setTaxType] = useState("");
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [rate, setRate] = useState("");
  const [appliesTo, setAppliesTo] = useState("all");
  const [condition, setCondition] = useState("any");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [ruleToDeactivate, setRuleToDeactivate] = useState<TaxRuleResponse | null>(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const currentRule = editingId ? query.data?.items.find((rule) => rule.id === editingId) : undefined;
  const applicabilityOptions = taxRuleAppliesToOptions(
    editingId ? appliesTo : undefined,
    taxClassesQuery.data?.items.map((taxClass) => taxClass.code),
  );

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setTaxType("");
    setName("");
    setCountry("");
    setState("");
    setRate("");
    setAppliesTo("all");
    setCondition("any");
    setValidationError(null);
    setConfirmSave(false);
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["platform-commerce", "tax", "rules"] });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (editingId) {
        if (!currentRule) throw new Error(t("rules.currentRuleUnavailable"));
        const changes = buildTaxRuleUpdatePayload({ name, rate, appliesTo, condition }, currentRule);
        if (Object.keys(changes).length === 0) throw new Error(t("rules.validation.noChanges"));
        return updateTaxRule(editingId, changes, platformCommerceRequest);
      }
      return createTaxRule(buildNewTaxRulePayload({ taxType, name, country, state, rate, appliesTo, condition }), platformCommerceRequest);
    },
    onSuccess: () => {
      setConfirmSave(false);
      void invalidate();
      resetForm();
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => deleteTaxRule(id, platformCommerceRequest),
    onSuccess: () => {
      setRuleToDeactivate(null);
      void invalidate();
    },
  });

  const openEdit = (rule: TaxRuleResponse) => {
    setEditingId(rule.id);
    setTaxType(rule.tax_type.toLowerCase());
    setName(rule.name);
    setCountry(rule.country);
    setState(rule.state ?? "");
    setRate(rule.rate.replace(/(\.\d{2}\d*?)0+$/, "$1"));
    setAppliesTo(rule.applies_to);
    setCondition(rule.condition);
    setValidationError(null);
    saveMutation.reset();
    setShowForm(true);
  };

  const handleSave = () => {
    const err = validateRuleInput(taxType, name, country, rate, appliesTo, condition, applicabilityOptions);
    if (err) {
      setValidationError(err);
      return;
    }
    if (editingId && !currentRule) {
      setValidationError("currentRuleUnavailable");
      return;
    }
    if (editingId && currentRule && Object.keys(buildTaxRuleUpdatePayload({ name, rate, appliesTo, condition }, currentRule)).length === 0) {
      setValidationError("noChanges");
      return;
    }
    setValidationError(null);
    saveMutation.reset();
    setConfirmSave(true);
  };

  const rules = query.data?.items ?? [];
  const dependencyKey = !provider || !fallbackPolicy
    ? "rules.providerUnknown"
    : provider === "manual"
      ? "rules.manualProviderActive"
      : fallbackPolicy === "manual_fallback"
        ? "rules.stripeFallbackActive"
        : "rules.blockCheckoutInactive";

  return (
    <section className={card} aria-labelledby="tax-rules-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <h2 id="tax-rules-title" className="text-lg font-bold text-[#06201c]">{t("rules.title")}</h2>
        <button
          type="button"
          onClick={() => {
            resetForm();
            saveMutation.reset();
            setShowForm(true);
          }}
          className="w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white sm:w-auto"
        >
          + {t("rules.add")}
        </button>
      </div>
      <p className="mt-2 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3 text-sm text-[#52736a]" role="status">{t(dependencyKey)}</p>
      {taxClassesQuery.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("rules.taxClassesLoadFailed")} <button type="button" onClick={() => void taxClassesQuery.refetch()} className="underline">{t("taxLogs.retry")}</button></p> : null}
      {query.isPending ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("rules.loading")}</p> : null}
      {query.isError ? <p className="mt-4 text-sm text-[#b42318]" role="alert">{t("rules.loadFailed")}</p> : null}
      {query.data ? (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-[900px] w-full text-left text-sm">
            <thead className="border-b border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]">
              <tr>
                <th className="px-4 py-3">{t("rules.taxType")}</th>
                <th className="px-4 py-3">{t("rules.name")}</th>
                <th className="px-4 py-3">{t("rules.country")}</th>
                <th className="px-4 py-3">{t("rules.appliesTo")}</th>
                <th className="px-4 py-3">{t("rules.condition")}</th>
                <th className="px-4 py-3">{t("rules.rate")}</th>
                <th className="px-4 py-3">{t("rules.status")}</th>
                <th className="px-4 py-3">{t("rules.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rules.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-[#52736a]">{t("rules.empty")}</td></tr>
              ) : rules.map((rule) => (
                <PlatformTaxRuleTableRow
                  key={rule.id}
                  rule={rule}
                  historyExpanded={expandedHistoryId === rule.id}
                  onEdit={() => openEdit(rule)}
                  onToggleHistory={() => setExpandedHistoryId(expandedHistoryId === rule.id ? null : rule.id)}
                  onDeactivate={() => setRuleToDeactivate(rule)}
                  deactivationPending={deactivateMutation.isPending}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {deactivateMutation.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{t("rules.deactivateFailed")}</p> : null}
      {deactivateMutation.isSuccess ? <p className="mt-3 text-sm text-[#167550]" role="status">{t("rules.deactivated")}</p> : null}
      {showForm ? (
        <PlatformTaxRuleEditorForm
          editing={Boolean(editingId)}
          taxTypes={TAX_TYPES}
          conditions={TAX_CONDITIONS}
          applicabilityOptions={applicabilityOptions}
          taxType={taxType}
          name={name}
          country={country}
          state={state}
          rate={rate}
          appliesTo={appliesTo}
          condition={condition}
          validationError={validationError}
          savePending={saveMutation.isPending}
          saveErrorMessage={saveMutation.isError ? t("rules.saveFailed") : null}
          onTaxTypeChange={setTaxType}
          onNameChange={setName}
          onCountryChange={(value) => { if (value !== country) { setCountry(value); setState(""); } }}
          onStateChange={setState}
          onRateChange={setRate}
          onAppliesToChange={setAppliesTo}
          onConditionChange={setCondition}
          onSave={handleSave}
          onCancel={resetForm}
        />
      ) : null}
      <PlatformTaxRuleDialogs
        deactivationRule={ruleToDeactivate}
        deactivationPending={deactivateMutation.isPending}
        deactivationError={deactivateMutation.isError ? t("rules.deactivateFailed") : null}
        saveOpen={confirmSave}
        savePending={saveMutation.isPending}
        saveError={saveMutation.isError ? t("rules.saveFailed") : null}
        editing={Boolean(editingId)}
        name={name}
        taxType={taxType}
        country={country}
        state={state}
        rate={rate}
        appliesTo={appliesTo}
        condition={condition}
        onCancelDeactivation={() => setRuleToDeactivate(null)}
        onConfirmDeactivation={() => {
          if (ruleToDeactivate) deactivateMutation.mutate(ruleToDeactivate.id);
        }}
        onCancelSave={() => { setConfirmSave(false); saveMutation.reset(); }}
        onConfirmSave={() => saveMutation.mutate()}
      />
    </section>
  );
}
