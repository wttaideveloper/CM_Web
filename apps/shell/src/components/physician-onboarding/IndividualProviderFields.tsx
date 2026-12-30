"use client";

import type {
  CustomValue,
  FormConfigurationField,
  FormConfigurationVersion,
  CountryIdTypesResponse,
  CountryRule,
  PhysicianApplicationDraftInput,
  ProfessionConfig,
} from "@ihp/physician-onboarding/types";
import { needsGenericIdentityDocument } from "@ihp/physician-onboarding/form";
import { IndividualProviderCredentialFields } from "./IndividualProviderCredentialFields";
import { IndividualProviderPersonalIdFields } from "./IndividualProviderPersonalIdFields";
import { IndividualProviderProfileFields } from "./IndividualProviderProfileFields";
import type { IndividualProviderUploadControl } from "./IndividualProviderFields.types";
import { DynamicCustomFields } from "./DynamicCustomFields";

/** Props for the applicant's editable profile and credential fields. */
export interface IndividualProviderFieldsProps {
  form: PhysicianApplicationDraftInput;
  locked: boolean;
  professions: ProfessionConfig[];
  countries: CountryRule[];
  selectedProfession?: ProfessionConfig;
  selectedCountry?: CountryRule;
  savedCountry?: string | null;
  savedProfession?: string | null;
  idTypes?: CountryIdTypesResponse;
  idTypesLoading: boolean;
  idTypesError: boolean;
  maskedPersonalId?: string | null;
  savedPersonalIdType?: string | null;
  savedPersonalIdCountry?: string | null;
  savedPersonalIdDocumentId?: string | null;
  onPatch: (value: Partial<PhysicianApplicationDraftInput>) => void;
  onRetryIdTypes: () => void;
  uploadControl: IndividualProviderUploadControl;
  dynamicConfiguration?: FormConfigurationVersion | null;
  customValues?: Record<string, CustomValue["value"]>;
  customUploadingFieldId?: string | null;
  onCustomValueChange?: (stableKey: string, value: CustomValue["value"]) => void;
  onCoreValueChange?: (coreKey: string, value: CustomValue["value"]) => void;
  onCustomUpload?: (field: FormConfigurationField, files: File[]) => void;
  serverCustomErrors?: Array<{ field: string; message: string }>;
}

/** Coordinates independently maintainable applicant field groups. */
export function IndividualProviderFields({
  form,
  locked,
  professions,
  countries,
  selectedProfession,
  selectedCountry,
  savedCountry,
  savedProfession,
  idTypes,
  idTypesLoading,
  idTypesError,
  maskedPersonalId,
  savedPersonalIdType,
  savedPersonalIdCountry,
  savedPersonalIdDocumentId,
  onPatch,
  onRetryIdTypes,
  uploadControl,
  dynamicConfiguration = null,
  customValues = {},
  customUploadingFieldId = null,
  onCustomValueChange,
  onCoreValueChange,
  onCustomUpload,
  serverCustomErrors = [],
}: IndividualProviderFieldsProps) {
  return (
    <>
      <IndividualProviderProfileFields
        form={form}
        locked={locked}
        professions={professions}
        countries={countries}
        savedCountry={savedCountry}
        savedProfession={savedProfession}
        onPatch={onPatch}
        dynamicConfiguration={dynamicConfiguration}
        practiceCustomFields={
          <DynamicCustomFields
            configuration={dynamicConfiguration}
            customValues={{
              ...customValues,
              domain: form.domain ?? null,
              pillar: form.pillar ?? null,
            }}
            locked={locked}
            uploadingFieldId={customUploadingFieldId}
            onChange={onCustomValueChange ?? (() => undefined)}
            onUpload={onCustomUpload ?? (() => undefined)}
            onCoreChange={onCoreValueChange}
            serverErrors={serverCustomErrors}
            includeSectionKeys={["practice_profession"]}
            inlineOnly
          />
        }
        profileCustomFields={
          <DynamicCustomFields
            configuration={dynamicConfiguration}
            customValues={{
              ...customValues,
              domain: form.domain ?? null,
              pillar: form.pillar ?? null,
            }}
            locked={locked}
            uploadingFieldId={customUploadingFieldId}
            onChange={onCustomValueChange ?? (() => undefined)}
            onUpload={onCustomUpload ?? (() => undefined)}
            onCoreChange={onCoreValueChange}
            serverErrors={serverCustomErrors}
            includeSectionKeys={["professional_profile"]}
            inlineOnly
          />
        }
      />
      <DynamicCustomFields
        configuration={dynamicConfiguration}
        customValues={{
          ...customValues,
          domain: form.domain ?? null,
          pillar: form.pillar ?? null,
        }}
        locked={locked}
        uploadingFieldId={customUploadingFieldId}
        onChange={onCustomValueChange ?? (() => undefined)}
        onUpload={onCustomUpload ?? (() => undefined)}
        onCoreChange={onCoreValueChange}
        serverErrors={serverCustomErrors}
        excludeSectionKeys={["practice_profession", "professional_profile"]}
      />
      {selectedProfession && selectedCountry ? (
        <IndividualProviderCredentialFields
          form={form}
          locked={locked}
          profession={selectedProfession}
          country={selectedCountry}
          requiresIdentityDocument={needsGenericIdentityDocument(
            selectedCountry,
            idTypes,
            form,
            selectedProfession,
          )}
          onPatch={onPatch}
          uploadControl={uploadControl}
        />
      ) : null}
      {selectedCountry ? (
        <IndividualProviderPersonalIdFields
          form={form}
          locked={locked}
          country={selectedCountry}
          idTypes={idTypes}
          loading={idTypesLoading}
          hasError={idTypesError}
          maskedPersonalId={maskedPersonalId}
          savedPersonalIdType={savedPersonalIdType}
          savedPersonalIdCountry={savedPersonalIdCountry}
          savedPersonalIdDocumentId={savedPersonalIdDocumentId}
          onPatch={onPatch}
          onRetry={onRetryIdTypes}
          uploadControl={uploadControl}
        />
      ) : null}
    </>
  );
}
