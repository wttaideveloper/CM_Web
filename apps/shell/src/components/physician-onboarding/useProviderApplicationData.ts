"use client";

import { useQuery } from "@tanstack/react-query";
import {
  applicantPhysicianService,
  physicianQueryKeys,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";

export function retryPhysicianQuery(failureCount: number, caught: unknown) {
  if (caught instanceof PhysicianServiceError && caught.status === 401) {
    return false;
  }
  return failureCount < 2;
}

export function useProviderApplicationData() {
  const professionsQuery = useQuery({
    queryKey: physicianQueryKeys.professions(false),
    queryFn: () => applicantPhysicianService.getProfessions(false),
    retry: retryPhysicianQuery,
  });
  const countriesQuery = useQuery({
    queryKey: physicianQueryKeys.countries(false),
    queryFn: () => applicantPhysicianService.getCountries(false),
    retry: retryPhysicianQuery,
  });
  const applicationQuery = useQuery({
    queryKey: physicianQueryKeys.myApplication,
    queryFn: () =>
      applicantPhysicianService.getMyApplication().catch((caught) => {
        if (
          caught instanceof PhysicianServiceError &&
          caught.code === "NO_APPLICATION"
        ) {
          return null;
        }
        throw caught;
      }),
    retry: retryPhysicianQuery,
  });

  return { professionsQuery, countriesQuery, applicationQuery };
}
