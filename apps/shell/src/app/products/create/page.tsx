"use client";

import AppShell from "@/components/layout/AppShell";
import { ProductCreateScreen } from "@ihp/products";
import { loadShellCommerceCountries } from "@/services/commerce-country-options.service";

export default function PublicCreateProductPage() {
  return (
    <AppShell>
      <ProductCreateScreen countryOptionsLoader={loadShellCommerceCountries} />
    </AppShell>
  );
}
