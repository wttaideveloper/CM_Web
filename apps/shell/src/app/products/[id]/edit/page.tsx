"use client";

import AppShell from "@/components/layout/AppShell";
import { ProductEditScreen } from "@ihp/products";
import { loadShellCommerceCountries } from "@/services/commerce-country-options.service";

export default function PublicEditProductPage() {
  return (
    <AppShell>
      <ProductEditScreen countryOptionsLoader={loadShellCommerceCountries} />
    </AppShell>
  );
}
