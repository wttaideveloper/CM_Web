"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listProductCommissions, listServiceCommissions, updateProductCommission, updateServiceCommission, type CommissionOverrideUpdatePayload } from "@ihp/commerce";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";

type CommissionKind = "products" | "services";
const PAGE_LIMIT = 25;

/** Converts editable text values without coercing decimal strings or losing zero overrides. */
export function buildCommissionOverridePayload(percent: string, fixedFee: string): CommissionOverrideUpdatePayload {
  return {
    commission_percent: percent.trim() === "" ? null : percent.trim(),
    commission_fixed_fee: fixedFee.trim() === "" ? null : fixedFee.trim(),
  };
}

function validCommissionDraft(percent: string, fixedFee: string): boolean {
  const normalizedPercent = percent.trim();
  const normalizedFixed = fixedFee.trim();
  if (normalizedPercent && (!/^\d+(?:\.\d{1,6})?$/.test(normalizedPercent) || percentExceedsOneHundred(normalizedPercent))) return false;
  if (normalizedFixed && !/^\d+(?:\.\d{1,4})?$/.test(normalizedFixed)) return false;
  return true;
}

function percentExceedsOneHundred(value: string): boolean {
  const [whole = "0", fractional = ""] = value.split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "");
  return normalizedWhole.length > 3
    || normalizedWhole.length === 3 && normalizedWhole > "100"
    || normalizedWhole === "100" && /[1-9]/.test(fractional);
}

/** Renders paginated Super Admin product and service commission override management. */
export default function PlatformCommissionOverridesPanel() {
  const { t } = useTranslation("platform");
  const [kind, setKind] = useState<CommissionKind>("products");
  const [enterpriseId, setEnterpriseId] = useState("");
  const [offset, setOffset] = useState(0);
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const listQuery = useQuery({
    queryKey: ["platform-commerce", "finance", "commissions", kind, enterpriseId, offset],
    queryFn: () => kind === "products"
      ? listProductCommissions({ enterprise_id: enterpriseId.trim() || undefined, offset, limit: PAGE_LIMIT }, platformCommerceRequest)
      : listServiceCommissions({ enterprise_id: enterpriseId.trim() || undefined, offset, limit: PAGE_LIMIT }, platformCommerceRequest),
    staleTime: 15_000,
    retry: false,
  });
  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CommissionOverrideUpdatePayload }) => kind === "products"
      ? updateProductCommission(id, payload, platformCommerceRequest)
      : updateServiceCommission(id, payload, platformCommerceRequest),
    onSuccess: async () => {
      setEditingItem(null);
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "finance", "commissions"] });
    },
  });
  const total = listQuery.data?.total ?? 0;
  const selectedItems = listQuery.data?.items ?? [];
  const canGoBack = offset > 0;
  const canGoForward = offset + selectedItems.length < total;

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="commission-overrides-title" aria-busy={listQuery.isFetching}>
      <h2 id="commission-overrides-title" className="text-lg font-bold text-[#06201c]">{t("commissionOverrides.title")}</h2>
      <p className="mt-1 text-sm text-[#52736a]">{t("commissionOverrides.description")}</p>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label={t("commissionOverrides.tabs")}>
        {(["products", "services"] as const).map((nextKind) => (
          <button key={nextKind} type="button" role="tab" aria-selected={kind === nextKind} onClick={() => { setKind(nextKind); setOffset(0); setEditingItem(null); }} className={`rounded-full px-4 py-2 text-sm font-semibold ${kind === nextKind ? "bg-[#1f6a58] text-white" : "border border-[#d7e5df] text-[#31594d]"}`}>
            {t(`commissionOverrides.${nextKind}`)}
          </button>
        ))}
      </div>
      <label className="mt-4 block max-w-lg text-sm font-semibold">{t("commissionOverrides.enterpriseFilter")}
        <input value={enterpriseId} onChange={(event) => { setEnterpriseId(event.target.value); setOffset(0); setEditingItem(null); }} placeholder={t("commissionOverrides.enterprisePlaceholder")} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" />
      </label>
      {listQuery.isPending ? <p role="status" className="mt-4 text-sm text-[#52736a]">{t("commissionOverrides.loading")}</p> : null}
      {listQuery.isError ? <div role="alert" className="mt-4 text-sm text-[#b42318]"><p>{t("commissionOverrides.loadFailed")}</p><button type="button" onClick={() => void listQuery.refetch()} className="mt-2 rounded-full border border-[#d7e5df] px-3 py-1.5">{t("commissionOverrides.retry")}</button></div> : null}
      {listQuery.data ? (
        <>
          {selectedItems.length === 0 ? <p className="mt-4 text-sm text-[#52736a]">{t("commissionOverrides.empty")}</p> : (
            <div className="mt-4 space-y-3">
              {selectedItems.map((item) => {
                const itemId = kind === "products" ? item.product_id : item.service_id;
                if (!itemId) return null;
                return <CommissionOverrideRow
                  key={itemId}
                  itemId={itemId}
                  name={item.name}
                  tenantId={item.tenant_id}
                  currency={item.currency}
                  currentPercent={item.commission_percent}
                  currentFixed={item.commission_fixed_fee}
                  effectivePercent={item.effective_commission_percent}
                  effectiveFixed={item.effective_commission_fixed_fee}
                  effectiveCurrency={item.effective_commission_fixed_fee_currency}
                  basis={item.effective_commission_fixed_fee_basis}
                  source={item.commission_source}
                  isEditing={editingItem === itemId}
                  isSaving={saveMutation.isPending}
                  onEdit={() => { setEditingItem(itemId); saveMutation.reset(); }}
                  onCancel={() => setEditingItem(null)}
                  onSave={(payload) => saveMutation.mutate({ id: itemId, payload })}
                  onReset={() => saveMutation.mutate({ id: itemId, payload: { commission_percent: null, commission_fixed_fee: null } })}
                  translate={t}
                />;
              })}
            </div>
          )}
          {saveMutation.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{t("commissionOverrides.saveFailed")}</p> : null}
          {saveMutation.isSuccess ? <p role="status" className="mt-3 text-sm text-[#167550]">{t("commissionOverrides.saved")}</p> : null}
          <div className="mt-4 flex items-center justify-between gap-3 text-sm text-[#52736a]">
            <span>{t("commissionOverrides.pageRecords", { from: total === 0 ? 0 : offset + 1, to: offset + selectedItems.length, total })}</span>
            <div className="flex gap-2">
              <button type="button" disabled={!canGoBack || listQuery.isFetching} onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-50">{t("commissionOverrides.previous")}</button>
              <button type="button" disabled={!canGoForward || listQuery.isFetching} onClick={() => setOffset(offset + PAGE_LIMIT)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-50">{t("commissionOverrides.next")}</button>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}

function CommissionOverrideRow({
  itemId,
  name,
  tenantId,
  currency,
  currentPercent,
  currentFixed,
  effectivePercent,
  effectiveFixed,
  effectiveCurrency,
  basis,
  source,
  isEditing,
  isSaving,
  onEdit,
  onCancel,
  onSave,
  onReset,
  translate,
}: {
  itemId: string;
  name: string;
  tenantId: string;
  currency: string;
  currentPercent: string | null;
  currentFixed: string | null;
  effectivePercent: string;
  effectiveFixed: string;
  effectiveCurrency: string;
  basis: "per_order_line" | "per_payment";
  source: "product" | "service" | "enterprise" | "platform_default";
  isEditing: boolean;
  isSaving: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (payload: CommissionOverrideUpdatePayload) => void;
  onReset: () => void;
  translate: (key: string) => string;
}) {
  const [percent, setPercent] = useState(currentPercent ?? "");
  const [fixed, setFixed] = useState(currentFixed ?? "");
  const [validationError, setValidationError] = useState(false);
  const sourceKey = source === "platform_default" ? "platformDefault" : source;
  const startEditing = () => {
    setPercent(currentPercent ?? "");
    setFixed(currentFixed ?? "");
    setValidationError(false);
    onEdit();
  };
  return (
    <article className="rounded-xl border border-[#edf3f0] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-[#06201c]">{name}</h3>
          <p className="mt-1 text-xs text-[#52736a]">{translate("commissionOverrides.enterpriseId")}: {tenantId} · {itemId}</p>
        </div>
        <span className="rounded-full bg-[#eef6f1] px-3 py-1 text-xs font-semibold text-[#31594d]">{translate(`commissionOverrides.sources.${sourceKey}`)}</span>
      </div>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-[#52736a]">{translate("commissionOverrides.effectivePercent")}</dt><dd>{effectivePercent}%</dd></div>
        <div><dt className="text-xs text-[#52736a]">{translate("commissionOverrides.effectiveFixed")}</dt><dd>{effectiveFixed} {effectiveCurrency}</dd></div>
        <div><dt className="text-xs text-[#52736a]">{translate("commissionOverrides.fixedFeeBasis")}</dt><dd>{translate(`commissionOverrides.bases.${basis}`)}</dd></div>
      </dl>
      {isEditing ? (
        <form className="mt-4 space-y-3" onSubmit={(event) => {
          event.preventDefault();
          if (!validCommissionDraft(percent, fixed)) {
            setValidationError(true);
            return;
          }
          setValidationError(false);
          onSave(buildCommissionOverridePayload(percent, fixed));
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">{translate("commissionOverrides.overridePercent")}<input inputMode="decimal" value={percent} onChange={(event) => setPercent(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>
            <label className="text-sm font-semibold">{translate("commissionOverrides.overrideFixed")}<input inputMode="decimal" value={fixed} onChange={(event) => setFixed(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>
          </div>
          {validationError ? <p role="alert" className="text-sm text-[#b42318]">{translate("commissionOverrides.invalidValues")}</p> : null}
          <p className="text-xs text-[#52736a]">{translate("commissionOverrides.inheritHint")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={isSaving} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{translate("commissionOverrides.save")}</button>
            <button type="button" disabled={isSaving} onClick={onReset} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold disabled:opacity-60">{translate("commissionOverrides.resetInherit")}</button>
            <button type="button" disabled={isSaving} onClick={onCancel} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold disabled:opacity-60">{translate("commissionOverrides.cancel")}</button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#52736a]">
          <span>{translate("commissionOverrides.overridePercent")}: {currentPercent ?? translate("commissionOverrides.inherited")}</span>
          <span>{translate("commissionOverrides.overrideFixed")}: {currentFixed ?? `${translate("commissionOverrides.inherited")} (${currency})`}</span>
          <button type="button" onClick={startEditing} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58]">{translate("commissionOverrides.edit")}</button>
        </div>
      )}
    </article>
  );
}
