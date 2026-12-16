"use client";

import { ProductDetailsScreen } from "@ihp/products";
import CurrentEnterpriseGuard from "@/components/CurrentEnterpriseGuard";
import { isInternalUserRole, useAuth } from "@ihp/auth";
import { useParams } from "next/navigation";
import { EnterpriseCatalogManagement } from "@/components/EnterpriseCatalogManagement";
import { ContextualModuleBlogsTab } from "@ihp/enterprise-dashboard";

export default function EnterpriseProductDetailsPage() {
  const { roles } = useAuth();
  const params = useParams<{ id: string }>();
  return (
    <CurrentEnterpriseGuard>
      {({ enterpriseId }) => (
        <EnterpriseCatalogManagement module="product" itemId={params.id} enterpriseId={enterpriseId}>
          <ProductDetailsScreen
            enterpriseFilterId={enterpriseId}
            listHref="/admin/products"
            editHrefBase="/admin/products"
            readOnly={isInternalUserRole(roles?.tenantRole)}
            blogsTab={(product) => {
              const prodRecord = product as Record<string, unknown>;
              const category = typeof product.product_category === "string" ? product.product_category : typeof prodRecord.category_name === "string" ? prodRecord.category_name : typeof prodRecord.category_id === "string" ? prodRecord.category_id : null;
              return (
                <ContextualModuleBlogsTab
                  module="products"
                  entityId={product.id}
                  entityTitle={product.product_name || "Product"}
                  entityCategory={category}
                  readOnly={isInternalUserRole(roles?.tenantRole)}
                />
              );
            }}
          />
        </EnterpriseCatalogManagement>
      )}
    </CurrentEnterpriseGuard>
  );
}
