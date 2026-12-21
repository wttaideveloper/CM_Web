"use client";

import type { Dispatch, FormEvent, SetStateAction } from "react";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useOptionalAuth } from "@ihp/auth";
import {
  applicantPhysicianService,
  physicianQueryKeys,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import {
  createDraftInputFromApplication,
  getProviderApplicationIssues,
} from "@ihp/physician-onboarding/form";
import type {
  ApplicationStatus,
  PhysicianApplicationDraftInput,
} from "@ihp/physician-onboarding/types";
import {
  retryPhysicianQuery,
  useProviderApplicationData,
} from "./useProviderApplicationData";
import { useProviderDocumentUpload } from "./useProviderDocumentUpload";

interface ApplicationDraftState {
  applicationId: string | null;
  value: PhysicianApplicationDraftInput;
}

type ProviderApplicationNotice = "draftSaved" | "submittedSuccess";

/** Hides a stale submission notice once the backend reports another status. */
export function getVisibleProviderApplicationNotice(
  notice: ProviderApplicationNotice | null,
  applicationStatus?: ApplicationStatus | null,
): ProviderApplicationNotice | null {
  if (notice === "submittedSuccess" && applicationStatus !== "submitted") {
    return null;
  }
  return notice;
}

/** Provides authenticated application data, form state, and applicant actions. */
export function useIndividualProviderForm(loginPath: string) {
  const { t } = useTranslation("physicianOnboarding");
  const router = useRouter();
  const queryClient = useQueryClient();
  const auth = useOptionalAuth();
  const [draftState, setDraftState] = useState<ApplicationDraftState>({
    applicationId: null,
    value: {},
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<ProviderApplicationNotice | null>(null);

  const { professionsQuery, countriesQuery, applicationQuery } =
    useProviderApplicationData();
  const application = applicationQuery.data ?? null;
  const authFullName = auth?.user?.fullName?.trim() ?? "";
  const authEmail = auth?.user?.email?.trim() ?? "";
  const form = useMemo<PhysicianApplicationDraftInput>(() => {
    if (application && draftState.applicationId !== application.id) {
      return createDraftInputFromApplication(application);
    }
    if (application) {
      return draftState.value;
    }
    return {
      ...(authFullName ? { full_name: authFullName } : {}),
      ...(authEmail ? { email: authEmail } : {}),
      ...draftState.value,
    };
  }, [
    application,
    authEmail,
    authFullName,
    draftState.applicationId,
    draftState.value,
  ]);
  const setForm: Dispatch<SetStateAction<PhysicianApplicationDraftInput>> = (
    next,
  ) => {
    setDraftState((current) => {
      const currentValue =
        application && current.applicationId !== application.id
          ? createDraftInputFromApplication(application)
          : application
            ? current.value
            : {
                ...(authFullName ? { full_name: authFullName } : {}),
                ...(authEmail ? { email: authEmail } : {}),
                ...current.value,
              };
      return {
        applicationId: application?.id ?? null,
        value: typeof next === "function" ? next(currentValue) : next,
      };
    });
  };
  const idTypesQuery = useQuery({
    queryKey: physicianQueryKeys.idTypes(form.country),
    queryFn: () => applicantPhysicianService.getCountryIdTypes(form.country!),
    enabled: Boolean(form.country),
    retry: retryPhysicianQuery,
  });

  const selectedProfession = useMemo(
    () =>
      (professionsQuery.data ?? []).find(
        (item) => item.code === form.profession,
      ),
    [professionsQuery.data, form.profession],
  );
  const selectedCountry = useMemo(
    () =>
      (countriesQuery.data ?? []).find(
        (item) => item.country === form.country,
      ),
    [countriesQuery.data, form.country],
  );
  const applicationIssues = useMemo(
    () =>
      getProviderApplicationIssues(form, {
        profession: selectedProfession,
        country: selectedCountry,
        idTypes: idTypesQuery.data,
        savedPersonalId: application
          ? {
              maskedNumber: application.personal_id_number_masked,
              type: application.personal_id_type,
              country: application.country,
            }
          : undefined,
      }),
    [application, form, idTypesQuery.data, selectedCountry, selectedProfession],
  );
  const locked = Boolean(
    application &&
      !application.can_edit &&
      application.status !== "rejected",
  );

  const mapError = (caught: unknown) => {
    if (!(caught instanceof PhysicianServiceError)) return t("errors.generic");
    if (caught.status === 401) {
      router.replace(loginPath);
      return t("errors.generic");
    }
    if (caught.code === "APPLICATION_INCOMPLETE" && caught.errors?.length) {
      return `${t("errors.APPLICATION_INCOMPLETE")} ${caught.errors
        .map((item) => item.message)
        .join(" · ")}`;
    }
    return t(`errors.${caught.code}`, {
      defaultValue: caught.message || t("errors.generic"),
    });
  };
  const saveMutation = useMutation({
    mutationFn: () => applicantPhysicianService.saveMyDraft(form),
    onSuccess: (updated) => {
      queryClient.setQueryData(physicianQueryKeys.myApplication, updated);
      setForm((current) => ({ ...current, personal_id_number: undefined }));
      setError(null);
      setNotice("draftSaved");
    },
    onError: (caught) => setError(mapError(caught)),
  });
  const submitMutation = useMutation({
    mutationFn: async () => {
      const saved = await applicantPhysicianService.saveMyDraft(form);
      try {
        return await applicantPhysicianService.submitMyApplication();
      } catch (caught) {
        queryClient.setQueryData(physicianQueryKeys.myApplication, saved);
        setForm((current) => ({ ...current, personal_id_number: undefined }));
        throw caught;
      }
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(physicianQueryKeys.myApplication, updated);
      setForm((current) => ({ ...current, personal_id_number: undefined }));
      setError(null);
      setNotice("submittedSuccess");
    },
    onError: (caught) => setError(mapError(caught)),
  });
  const documentUpload = useProviderDocumentUpload({
    disabled: locked || saveMutation.isPending || submitMutation.isPending,
    setForm,
    applicationId: application?.id ?? null,
    initialDocuments: application?.documents ?? [],
    onClearError: () => setError(null),
    onError: (caught) => setError(mapError(caught)),
  });
  const { uploadingKind, uploadControl } = documentUpload;
  const loading =
    professionsQuery.isLoading ||
    countriesQuery.isLoading ||
    applicationQuery.isLoading;
  const hasQueryError =
    professionsQuery.isError ||
    countriesQuery.isError ||
    applicationQuery.isError;
  const applicationRequiresSignIn = [
    professionsQuery.error,
    countriesQuery.error,
    applicationQuery.error,
    idTypesQuery.error,
  ].some(
    (caught) =>
      caught instanceof PhysicianServiceError && caught.status === 401,
  );
  const personalIdRequired =
    Boolean(selectedCountry?.requires_personal_id) ||
    Boolean(idTypesQuery.data?.required);
  const personalIdConfigurationUnavailable =
    (personalIdRequired &&
      (idTypesQuery.isLoading ||
        idTypesQuery.isError ||
        !idTypesQuery.data?.id_types.length)) ||
    Boolean(
      form.personal_id_type &&
        (idTypesQuery.isLoading ||
          idTypesQuery.isError ||
          (idTypesQuery.data &&
            !idTypesQuery.data.id_types.some(
              (idType) => idType.code === form.personal_id_type,
            ))),
    );
  const fieldsLocked =
    locked ||
    saveMutation.isPending ||
    submitMutation.isPending ||
    uploadingKind !== null;
  const visibleNotice = getVisibleProviderApplicationNotice(
    notice,
    application?.status,
  );

  useEffect(() => {
    if (applicationRequiresSignIn) router.replace(loginPath);
  }, [applicationRequiresSignIn, loginPath, router]);
  const patch = (value: Partial<PhysicianApplicationDraftInput>) =>
    setForm((current) => ({ ...current, ...value }));
  const handleApplicationSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      locked ||
      saveMutation.isPending ||
      submitMutation.isPending ||
      uploadingKind !== null ||
      personalIdConfigurationUnavailable ||
      application?.can_submit === false
    ) {
      return;
    }
    if (applicationIssues.length > 0) {
      setError(t("applicant.fixIssues"));
      return;
    }
    submitMutation.mutate();
  };
  const retryQueries = () => {
    void professionsQuery.refetch();
    void countriesQuery.refetch();
    void applicationQuery.refetch();
  };

  return {
    application,
    form,
    professions: professionsQuery.data ?? [],
    countries: countriesQuery.data ?? [],
    selectedProfession,
    selectedCountry,
    idTypesQuery,
    locked,
    fieldsLocked,
    uploadingKind,
    error,
    notice: visibleNotice,
    loading,
    hasQueryError,
    applicationRequiresSignIn,
    personalIdConfigurationUnavailable,
    applicationIssues,
    saveMutation,
    submitMutation,
    uploadControl,
    handleApplicationSubmit,
    retryQueries,
    patch,
  };
}
