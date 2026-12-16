"use client";

import { ServiceBookingManagementScreen } from "@ihp/services";

import { loadEnterpriseServiceProviderOptions } from "@/adapters/service-provider-options";
import CurrentEnterpriseGuard from "@/components/CurrentEnterpriseGuard";
import EnterpriseListingManagementGuard from "@/components/EnterpriseListingManagementGuard";

export default function EnterpriseServiceBookingsPage() {
  return (
    <EnterpriseListingManagementGuard redirectTo="/admin/services">
      <CurrentEnterpriseGuard>
        {({ enterpriseId, enterpriseName }) => (
          <ServiceBookingManagementScreen
            enterpriseId={enterpriseId}
            enterpriseName={enterpriseName}
            providerOptionsLoader={loadEnterpriseServiceProviderOptions}
          />
        )}
      </CurrentEnterpriseGuard>
    </EnterpriseListingManagementGuard>
  );
}
