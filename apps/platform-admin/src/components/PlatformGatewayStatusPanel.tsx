"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { getGatewayStatus, runGatewayHealthCheck, type CommerceJsonValue, type CommerceRecord } from "@ihp/commerce";
import { platformCommerceRequest } from "../lib/platform-commerce-client";
import { getGatewayProviderNameKey, mapGatewayStatus } from "./platform-gateway-status";
import {
  GatewayStatusError,
  GatewayStatusSkeleton,
  ProviderCard,
  ProviderDetails,
} from "./PlatformGatewayStatusParts";

type AssignedGatewayHealth = { provider: string; isHealthy: boolean };
type GatewayHealthOutcome = { healthy: boolean; assignedGateways: readonly AssignedGatewayHealth[] };

function isCommerceRecord(value: CommerceJsonValue): value is CommerceRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringField(record: CommerceRecord, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

function readHealthCheckOutcome(result: CommerceJsonValue): GatewayHealthOutcome {
  if (!isCommerceRecord(result)) return { healthy: false, assignedGateways: [] };
  const assignedGateways = Array.isArray(result.assigned_gateways) ? result.assigned_gateways : [];
  const gatewayResults = assignedGateways.filter(isCommerceRecord).map((gateway) => ({
    provider: stringField(gateway, "provider") ?? "Gateway",
    isHealthy: stringField(gateway, "status") === "ok",
  }));
  const healthy = result.status === "ok" && gatewayResults.every((gateway) => gateway.isHealthy);
  return { healthy, assignedGateways: gatewayResults };
}

export default function PlatformGatewayStatusPanel() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [healthResult, setHealthResult] = useState<(GatewayHealthOutcome & { failed: boolean; message: string }) | null>(null);
  const gatewayQuery = useQuery({
    queryKey: ["platform-commerce", "gateway-status"],
    queryFn: () => getGatewayStatus(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const healthMutation = useMutation({
    mutationFn: () => runGatewayHealthCheck(platformCommerceRequest),
    onSuccess: async (result) => {
      const outcome = readHealthCheckOutcome(result);
      setHealthResult({
        ...outcome,
        message: t(outcome.healthy ? "gateway.healthCheckCompleted" : "gateway.healthCheckNeedsReview"),
        failed: !outcome.healthy,
      });
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "gateway-status"] });
    },
    onError: () => setHealthResult({ message: t("gateway.healthCheckFailed"), failed: true, healthy: false, assignedGateways: [] }),
  });

  if (gatewayQuery.isPending && !gatewayQuery.data) return <GatewayStatusSkeleton />;
  if (gatewayQuery.error && !gatewayQuery.data) return <GatewayStatusError onRetry={() => void gatewayQuery.refetch()} />;
  if (!gatewayQuery.data) {
    return (
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm" role="status">
        <p className="font-semibold text-[#52736a]">{t("gateway.statusUnavailable")}</p>
      </section>
    );
  }

  const status = mapGatewayStatus(gatewayQuery.data);
  const selectedProvider = status.providers.find((provider) => provider.id === selectedProviderId);

  return (
    <div className="min-w-0 space-y-5" aria-labelledby="payment-gateway-management-title">
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="payment-gateway-management-title" className="text-lg font-bold text-[#06201c]">{t("gateway.title")}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-[#52736a]">
              {t("gateway.subtitle")}
            </p>
          </div>
          {status.editable === false ? (
            <span className="shrink-0 rounded-full bg-[#f1f5f3] px-3 py-1 text-xs font-bold text-[#31594d]">
              {t("gateway.readOnly")}
            </span>
          ) : null}
        </div>
        {status.editable === false ? <p className="mt-2 text-sm text-[#52736a]">{t("gateway.managedSettingsNote")}</p> : null}
        {gatewayQuery.error ? (
          <p role="alert" className="mt-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#b42318]">
            {t("gateway.refreshStatusFailed")}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" disabled={gatewayQuery.isFetching} onClick={() => void gatewayQuery.refetch()} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-60">
            {gatewayQuery.isFetching ? t("gateway.refreshingStatus") : t("gateway.refreshStatus")}
          </button>
          <button type="button" disabled={healthMutation.isPending} onClick={() => { setHealthResult(null); healthMutation.mutate(); }} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {healthMutation.isPending ? t("gateway.running") : t("gateway.runHealthCheck")}
          </button>
          {healthResult ? (
            <div className={`text-sm font-medium ${healthResult.failed ? "text-[#b42318]" : "text-[#167550]"}`} role={healthResult.failed ? "alert" : "status"}>
              <p>{healthResult.message}</p>
              {healthResult.assignedGateways.length ? (
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {healthResult.assignedGateways.map((gateway, index) => (
                    <li key={`${gateway.provider}-${index}`}>
                      {t(getGatewayProviderNameKey(gateway.provider))}: {t(gateway.isHealthy ? "gateway.ready" : "gateway.needsReview")}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={t("gateway.defaultGatewaySummary")}>
        <div className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-[#52736a]">{t("gateway.defaultGateway")}</p>
          <p className="mt-1 text-lg font-bold text-[#06201c]">{status.activeGateway ? t(getGatewayProviderNameKey(status.activeGateway)) : t("gateway.notSupplied")}</p>
        </div>
        <div className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-[#52736a]">{t("gateway.defaultGatewayEnvironment")}</p>
          <p className="mt-1 text-lg font-bold capitalize text-[#06201c]">{status.activeMode ?? t("gateway.notSupplied")}</p>
        </div>
        <div className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-[#52736a]">{t("gateway.baseCurrency")}</p>
          <p className="mt-1 text-lg font-bold text-[#06201c]">{status.baseCurrency ?? t("gateway.notSupplied")}</p>
        </div>
      </section>

      <section aria-labelledby="gateway-providers-title">
        <h2 id="gateway-providers-title" className="text-lg font-bold text-[#06201c]">{t("gateway.paymentProviders")}</h2>
        <p className="mt-1 text-sm text-[#52736a]">{t("gateway.selectProviderHint")}</p>
        {status.providers.length ? (
          <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {status.providers.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                isSelected={provider.id === selectedProviderId}
                onOpen={setSelectedProviderId}
              />
            ))}
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-[#e1ebe6] bg-white p-6 text-sm text-[#52736a]">
            {t("gateway.noProviders")}
          </div>
        )}
        <p className="mt-2 text-xs text-[#52736a]">{t("gateway.enterpriseAssignmentsHelper")}</p>
      </section>

      {selectedProvider ? (
        <ProviderDetails provider={selectedProvider} onClose={() => setSelectedProviderId(null)} />
      ) : null}

      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="gateway-warnings-title">
        <h2 id="gateway-warnings-title" className="text-lg font-bold text-[#06201c]">{t("gateway.configurationHealthWarnings")}</h2>
        {status.warnings.length ? (
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[#7f2f28]">
            {status.warnings.map((warning, index) => (
              <li key={`${warning}-${index}`}>{t(`gateway.warnings.${warning}`)}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-[#167550]">{t("gateway.allHealthy")}</p>
        )}
      </section>
    </div>
  );
}