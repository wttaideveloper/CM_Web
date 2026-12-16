"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfigurationList } from "../components/ConfigurationList";
import { InfoTip } from "../components/InfoTip";
import { trainingFormConfigurationCopy as copy } from "../constants/training-form-configuration-copy";
import { useActivateTrainingFormConfiguration, useDeactivateTrainingFormConfiguration, useDeleteTrainingFormConfiguration, usePublishTrainingFormConfiguration, useRetireTrainingFormConfiguration, useTrainingFormConfigurations } from "../training-form-configurations.queries";
import { friendlyTrainingFormConfigurationError, isReferencedConfigurationError } from "../model/training-form-configuration-errors";

/** Lists real Training configurations and performs lifecycle mutations without local simulation. */
export function TrainingFormConfigurationsScreen() {
  const query = useTrainingFormConfigurations();
  const activate = useActivateTrainingFormConfiguration();
  const deactivate = useDeactivateTrainingFormConfiguration();
  const publish = usePublishTrainingFormConfiguration();
  const retire = useRetireTrainingFormConfiguration();
  const remove = useDeleteTrainingFormConfiguration();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pendingId, setPendingId] = useState<string>();
  const action = async (type: "publish" | "activate" | "deactivate" | "retire" | "delete", id: string): Promise<boolean | "referenced"> => {
    if (pendingId || (type === "retire" && !window.confirm(copy.confirmRetire))) return false;
    setError("");
    setSuccess("");
    setPendingId(id);
    try {
      if (type === "publish") await publish.mutateAsync(id);
      else if (type === "activate") await activate.mutateAsync(id);
      else if (type === "deactivate") await deactivate.mutateAsync(id);
      else if (type === "retire") await retire.mutateAsync(id);
      else await remove.mutateAsync(id);
      const successMessages = { publish: copy.publishedSuccessfully, activate: copy.activateSuccess, deactivate: copy.deactivateSuccess, retire: copy.retireSuccess, delete: "Training form deleted." } as const;
      setSuccess(successMessages[type]);
      return true;
    } catch (reason) {
      if (type === "delete" && isReferencedConfigurationError(reason)) return "referenced";
      setError(friendlyTrainingFormConfigurationError(reason, type));
      return false;
    } finally { setPendingId(undefined); }
  };
  const errorCopy = friendlyTrainingFormConfigurationError(query.error, "load");
  return <div className="mx-auto w-full max-w-[1180px]"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[.22em] text-[#7f9d94]">{copy.eyebrow}</p><h1 className="mt-2 text-3xl font-bold text-[#06201c]">{copy.title}</h1><p className="mt-2 text-sm text-[#52736a]">{copy.description}</p></div><div className="flex flex-wrap items-center gap-2"><div className="inline-flex items-center gap-1"><Link href="/training-form-configurations/new" className="inline-flex h-10 items-center justify-center rounded-full border border-[#cfe0d8] bg-white px-5 text-sm font-bold text-[#1f6a58] shadow-sm">{copy.create}</Link><InfoTip id="training-form-configuration-tip" label="About Create Configuration">{copy.createConfigurationTip}</InfoTip></div></div></div><div className="mt-6">{query.isLoading ? <div className="rounded-2xl border border-[#dfe9e4] bg-white p-8 text-sm text-[#52736a]">{copy.loading}</div> : query.isError ? <div className="rounded-2xl border border-[#f0c8c4] bg-[#fff8f7] p-6"><p role="alert" className="text-sm font-semibold text-[#b42318]">{errorCopy}</p><button type="button" onClick={() => void query.refetch()} className="mt-3 text-sm font-bold text-[#1f6a58]">{copy.retry}</button></div> : <><ConfigurationList basePath="/training-form-configurations" configurations={query.data ?? []} pendingId={pendingId} onPublish={(id) => void action("publish", id)} onActivate={(id) => void action("activate", id)} onDeactivate={(id) => void action("deactivate", id)} onRetire={(id) => void action("retire", id)} onDelete={(id) => action("delete", id)} />{error ? <p role="alert" className="mt-4 text-sm font-semibold text-[#b42318]">{error}</p> : null}{success ? <p role="status" className="mt-4 rounded-lg border border-[#cfe0d8] bg-[#edf3f0] px-3 py-2 text-sm font-semibold text-[#1f6a58]">{success}</p> : null}</>}</div></div>;
}
