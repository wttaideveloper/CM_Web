export type ProductDto = {
  id: string;
  enterprise_id: string;
  location_id?: string | null;
  provider_user_id?: string | null;
  provider_name?: string | null;
  product_name: string;
  product_description: string;
  product_category: string;
  product_price: number;
  product_images: string;
  product_status: boolean;
  sku?: string;
  barcode_upc?: string;
  weight?: number | null;
  dimensions?: string | null;
  sale_price?: number | null;
  cost_price?: number | null;
  tax_class?: string | null;
  stock_quantity?: number | null;
  low_stock_alert_threshold?: number | null;
  stock_management?: string | null;
  currency?: string | null;
  publish_status?: string | null;
  product_kind?: "digital" | "physical";
  ships_globally?: boolean;
  shipping_countries?: string[] | null;
  ships_to_you?: boolean | null;
  display_price?: number | null;
  display_sale_price?: number | null;
  display_currency?: string | null;
  rating?: number | null;
  reviews_count?: number;
  reviews?: ProductReviewPreview[];
};

export type ProductKind = "digital" | "physical";

export interface ProductQueryParams {
  display_currency?: string;
  country?: string;
  search?: string;
  category?: string;
  tenant_id?: string;
  enterprise_id?: string;
  location_id?: string;
  status?: string;
  page?: number;
  page_size?: number;
}

export interface ProductSearchParams extends Omit<ProductQueryParams, "search" | "location_id"> {
  query?: string;
  city?: string;
}

/** Approved review preview included with Product detail responses. */
export interface ProductReviewPreview {
  id: string;
  rating: number;
  comment: string | null;
  reviewer_name: string | null;
  created_at: string | null;
}

export type CreateProductPayload = {
  tenant_id?: string;
  enterprise_id: string;
  location_id?: string;
  provider_user_id?: string;
  provider_name?: string;
  product_name: string;
  product_description: string;
  product_category: string;
  product_price: number;
  product_images: string;
  product_status: boolean;
  product_kind?: ProductKind;
  ships_globally?: boolean;
  shipping_countries?: string[] | null;
  sku?: string;
  barcode_upc?: string;
  weight?: number;
  dimensions?: string;
  sale_price?: number;
  cost_price?: number;
  tax_class?: string | null;
  stock_quantity?: number;
  low_stock_alert_threshold?: number;
  stock_management?: string;
  currency?: string;
  publish_status?: string;
};

export type UpdateProductPayload = Partial<{
  enterprise_id: string | null;
  location_id: string | null;
  provider_user_id: string | null;
  provider_name: string | null;
  product_name: string;
  product_description: string;
  product_category: string;
  product_price: number;
  product_images: string;
  product_status: boolean;
  product_kind?: ProductKind;
  ships_globally?: boolean;
  shipping_countries?: string[] | null;
  sku: string | null;
  barcode_upc: string | null;
  weight: number | null;
  dimensions: string | null;
  sale_price: number | null;
  cost_price: number | null;
  tax_class: string | null;
  stock_quantity: number | null;
  low_stock_alert_threshold: number | null;
  stock_management: string | null;
  currency: string | null;
  publish_status: string | null;
}>;

export type ProductListItem = {
  id: string;
  enterpriseId: string;
  name: string;
  description: string;
  category: string;
  price: string;
  basePrice: string;
  displayCurrency?: string;
  requestedDisplayCurrency?: string;
  displayPriceConverted: boolean;
  salePrice?: string;
  shippingNotice: boolean;
  image: string;
  status: "Active" | "Inactive" | "Deactivated";
  enterprise: string;
  stock: string;
  sku?: string;
  rating?: number | null;
  reviewsCount?: number;
};
