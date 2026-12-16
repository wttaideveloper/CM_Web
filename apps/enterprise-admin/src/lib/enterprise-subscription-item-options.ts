import type { ProductDto } from "@ihp/products";
import type { ServiceDto } from "@ihp/services";

/** Search option for a product or service selectable on an enterprise billing plan. */
export interface EnterpriseSubscriptionItemOption {
  value: string;
  label: string;
}

/** Maps only this enterprise's named products to ID-valued plan options. */
export function getEnterpriseProductPlanOptions(
  products: readonly Pick<ProductDto, "id" | "enterprise_id" | "product_name">[],
  enterpriseId: string,
): EnterpriseSubscriptionItemOption[] {
  return products
    .filter((product) => product.enterprise_id === enterpriseId && product.product_name.trim())
    .map((product) => ({ value: product.id, label: product.product_name }));
}

/** Maps only this enterprise's named services to ID-valued plan options. */
export function getEnterpriseServicePlanOptions(
  services: readonly Pick<ServiceDto, "id" | "enterprise_id" | "service_name">[],
  enterpriseId: string,
): EnterpriseSubscriptionItemOption[] {
  return services
    .filter((service) => service.enterprise_id === enterpriseId && service.service_name.trim())
    .map((service) => ({ value: service.id, label: service.service_name }));
}
