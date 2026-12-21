"use client";

import type {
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
