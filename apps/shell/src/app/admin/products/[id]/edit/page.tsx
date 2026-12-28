"use client";

import CurrentEnterpriseGuard from "@/components/enterprise/CurrentEnterpriseGuard";
import AppShell from "@/components/layout/AppShell";
import { loadShellCommerceCountries } from "@/services/commerce-country-options.service";
import { loadEnterpriseServiceProviderOptions } from "@/services/service-provider-options.service";
import { ProductEditScreen } from "@ihp/products";

export default function AdminEditProductPage() {
  return (
    <CurrentEnterpriseGuard>
      {({ enterpriseId }) => (
        <AppShell>
          <ProductEditScreen
            enterpriseFilterId={enterpriseId}
            listHref="/admin/products"
            detailHrefBase="/admin/products"
            providerOptionsLoader={(enterpriseId) => loadEnterpriseServiceProviderOptions(enterpriseId)}
            countryOptionsLoader={loadShellCommerceCountries}
          />
        </AppShell>
      )}
    </CurrentEnterpriseGuard>
  );
}
