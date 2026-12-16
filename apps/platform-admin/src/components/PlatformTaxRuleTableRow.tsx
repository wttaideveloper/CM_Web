"use client";

import { useQuery } from "@tanstack/react-query";
import { DateCell, StatusPill } from "@ihp/ui";
import { useTranslation } from "react-i18next";
import { getTaxRuleHistory, type TaxRuleResponse } from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { TAX_RULE_APPLIES_TO } from "./platform-tax-rule-editor";
import { friendlyTaxClassLabel } from "./stripe-tax-code-catalog";

interface PlatformTaxRuleTableRowProps {
  rule: TaxRuleResponse;
  historyExpanded: boolean;
  onEdit: () => void;
  onToggleHistory: () => void;
  onDeactivate: () => void;
  deactivationPending: boolean;
}

/** Renders one tax-rule record and its expandable version history. */
export function PlatformTaxRuleTableRow({
  rule,
  historyExpanded,
  onEdit,
  onToggleHistory,
  onDeactivate,
  deactivationPending,
}: PlatformTaxRuleTableRowProps) {
  const { t } = useTranslation("platformTaxRules");
  return (
    <>
      <tr className="border-b border-[#edf3f0]">
        <td className="px-4 py-3">{t(`rules.taxTypes.${rule.tax_type.toLowerCase()}`)}</td>
        <td className="px-4 py-3 font-medium text-[#06201c]">{rule.name}</td>
        <td className="px-4 py-3">{rule.country}{rule.state ? ` · ${rule.state}` : ""}</td>
        <td className="px-4 py-3">{TAX_RULE_APPLIES_TO.includes(rule.applies_to as typeof TAX_RULE_APPLIES_TO[number]) ? t(`rules.applicability.${rule.applies_to}`) : friendlyTaxClassLabel(rule.applies_to)}</td>
        <td className="px-4 py-3">{t(`rules.conditions.${rule.condition}`)}</td>
        <td className="px-4 py-3 tabular-nums">{rule.rate}</td>
        <td className="px-4 py-3"><StatusPill status={rule.is_active ? "active" : "inactive"} label={rule.is_active ? t("rules.active") : t("rules.inactive")} /></td>
        <td className="px-4 py-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onEdit} className="rounded-full border border-[#d7e5df] px-3 py-1 text-xs font-semibold text-[#1f6a58]">{t("rules.edit")}</button>
            <button type="button" aria-expanded={historyExpanded} onClick={onToggleHistory} className="rounded-full border border-[#d7e5df] px-3 py-1 text-xs font-semibold text-[#31594d]">{t("rules.history")}</button>
            {rule.is_active ? <button type="button" disabled={deactivationPending} onClick={onDeactivate} className="rounded-full border border-[#f3d5d1] px-3 py-1 text-xs font-semibold text-[#b42318] disabled:opacity-50">{t("rules.disable")}</button> : null}
          </div>
        </td>
      </tr>
      {historyExpanded ? <tr className="border-b border-[#edf3f0] bg-[#f9fcfa]"><td colSpan={8} className="px-4 py-3"><RuleHistory ruleId={rule.id} /></td></tr> : null}
    </>
  );
}

function RuleHistory({ ruleId }: { ruleId: string }) {
  const { t } = useTranslation("platformTaxRules");
  const query = useQuery({
    queryKey: ["platform-commerce", "tax", "rule-versions", ruleId],
    queryFn: () => getTaxRuleHistory(ruleId, platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  if (query.isPending) return <p role="status" className="text-sm text-[#52736a]">{t("rules.historyLoading")}</p>;
  if (query.isError) return <p role="alert" className="text-sm text-[#b42318]">{t("rules.historyFailed")} <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()} className="underline">{t("taxLogs.retry")}</button></p>;
  if (!query.data?.items.length) return <p className="text-sm text-[#52736a]">{t("rules.historyEmpty")}</p>;
  return <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs">
    <thead className="border-b border-[#e1ebe6] text-[#52736a]"><tr><th className="px-2 py-2">{t("rules.version")}</th><th className="px-2 py-2">{t("rules.appliesTo")}</th><th className="px-2 py-2">{t("rules.rate")}</th><th className="px-2 py-2">{t("rules.effectiveFrom")}</th><th className="px-2 py-2">{t("rules.currentVersion")}</th></tr></thead>
    <tbody>{query.data.items.map((version) => <tr key={`${version.id}-${version.version}`} className="border-b border-[#edf3f0]"><td className="px-2 py-2">{version.version}</td><td className="px-2 py-2">{TAX_RULE_APPLIES_TO.includes(version.applies_to as typeof TAX_RULE_APPLIES_TO[number]) ? t(`rules.applicability.${version.applies_to}`) : friendlyTaxClassLabel(version.applies_to)}</td><td className="px-2 py-2 tabular-nums">{version.rate}</td><td className="px-2 py-2"><DateCell value={version.valid_from} /></td><td className="px-2 py-2">{version.is_current ? t("rules.yes") : t("rules.no")}</td></tr>)}</tbody>
  </table></div>;
}
