import { normalizeMediaOrigin } from "@ihp/shared";
import type {
  CreateProductPayload,
  ProductDto,
  ProductReviewPreview,
  ProductQueryParams,
  ProductSearchParams,
  UpdateProductPayload,
} from "../types/product.types";
import { isProductKind, normalizeProductShipping } from "../utils/product-shipping";

type ProductListResponse = ProductDto[] | { items?: unknown[] };
const PRODUCTS_API_BASE = "/api/v1/products";

function isProductArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isProductListResponse(value: unknown): value is { items?: unknown[] } {
  return typeof value === "object" && value !== null && "items" in value;
}

function isProductReviewPreview(value: unknown): value is ProductReviewPreview {
  if (typeof value !== "object" || value === null) return false;
  const review = value as Record<string, unknown>;
  return (
    typeof review.id === "string" &&
    typeof review.rating === "number" &&
    (typeof review.comment === "string" || review.comment === null) &&
    (typeof review.reviewer_name === "string" || review.reviewer_name === null) &&
    (typeof review.created_at === "string" || review.created_at === null)
  );
}

function buildProductQuery(params: ProductQueryParams | ProductSearchParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  return search.size ? `?${search.toString()}` : "";
}

function normalizeProduct(value: unknown): ProductDto {
  if (typeof value !== "object" || value === null || !("id" in value)) {
    throw new Error("The product service returned an invalid product.");
  }
  const raw = value as Record<string, unknown>;
  const productName = raw.product_name;
  const productCategory = raw.product_category ?? raw.category;
  const productPrice = raw.product_price ?? raw.price;
  if (
    typeof raw.id !== "string" ||
    typeof raw.enterprise_id !== "string" ||
    typeof productName !== "string" ||
    typeof productCategory !== "string" ||
    typeof productPrice !== "number"
  ) {
    throw new Error("The product service returned an invalid product.");
  }
  const productImages = raw.product_images ?? raw.image_urls;
  const product: ProductDto = {
    id: raw.id,
    enterprise_id: raw.enterprise_id,
    product_name: productName,
    product_description:
      typeof raw.product_description === "string"
        ? raw.product_description
        : typeof raw.description === "string"
          ? raw.description
          : "",
    product_category: productCategory,
    product_price: productPrice,
    product_images: Array.isArray(productImages)
      ? productImages.filter((image): image is string => typeof image === "string").join(", ")
      : typeof productImages === "string"
        ? productImages
        : "",
    product_status:
      typeof raw.product_status === "boolean" ? raw.product_status : raw.status === "active",
    ...(typeof raw.location_id === "string" || raw.location_id === null ? { location_id: raw.location_id } : {}),
    ...(typeof raw.provider_user_id === "string" || raw.provider_user_id === null
      ? { provider_user_id: raw.provider_user_id }
      : {}),
    ...(typeof raw.provider_name === "string" || raw.provider_name === null ? { provider_name: raw.provider_name } : {}),
    ...(typeof raw.sku === "string" ? { sku: raw.sku } : {}),
    ...(typeof raw.barcode_upc === "string" ? { barcode_upc: raw.barcode_upc } : {}),
    ...(typeof raw.weight === "number" || raw.weight === null ? { weight: raw.weight } : {}),
    ...(typeof raw.dimensions === "string" || raw.dimensions === null ? { dimensions: raw.dimensions } : {}),
    ...(typeof raw.sale_price === "number" || raw.sale_price === null ? { sale_price: raw.sale_price } : {}),
    ...(typeof raw.cost_price === "number" || raw.cost_price === null ? { cost_price: raw.cost_price } : {}),
    ...(typeof raw.tax_class === "string" || raw.tax_class === null ? { tax_class: raw.tax_class } : {}),
    ...(typeof raw.stock_quantity === "number" || raw.stock_quantity === null
      ? { stock_quantity: raw.stock_quantity }
      : {}),
    ...(typeof raw.low_stock_alert_threshold === "number" || raw.low_stock_alert_threshold === null
      ? { low_stock_alert_threshold: raw.low_stock_alert_threshold }
      : {}),
    ...(typeof raw.stock_management === "string" || raw.stock_management === null
      ? { stock_management: raw.stock_management }
      : {}),
    ...(typeof raw.currency === "string" || raw.currency === null ? { currency: raw.currency } : {}),
    ...(typeof raw.publish_status === "string" || raw.publish_status === null
      ? { publish_status: raw.publish_status }
      : {}),
    ...(typeof raw.rating === "number" || raw.rating === null ? { rating: raw.rating } : {}),
    ...(typeof raw.reviews_count === "number" ? { reviews_count: raw.reviews_count } : {}),
    ...(Array.isArray(raw.reviews) && raw.reviews.every(isProductReviewPreview)
      ? { reviews: raw.reviews }
      : {}),
    ...(isProductKind(raw.product_kind) ? { product_kind: raw.product_kind } : {}),
    ...(typeof raw.ships_globally === "boolean" ? { ships_globally: raw.ships_globally } : {}),
    ...(Array.isArray(raw.shipping_countries) &&
    raw.shipping_countries.every((country) => typeof country === "string")
      ? { shipping_countries: raw.shipping_countries }
      : {}),
    ...(typeof raw.ships_to_you === "boolean" || raw.ships_to_you === null
      ? { ships_to_you: raw.ships_to_you }
      : {}),
    ...(typeof raw.display_price === "number" || raw.display_price === null
      ? { display_price: raw.display_price }
      : {}),
    ...(typeof raw.display_sale_price === "number" || raw.display_sale_price === null
      ? { display_sale_price: raw.display_sale_price }
      : {}),
    ...(typeof raw.display_currency === "string" || raw.display_currency === null
      ? { display_currency: raw.display_currency }
      : {}),
  };
  return { ...product, ...normalizeProductShipping(product) };
}

async function responseError(response: Response, action: string): Promise<Error> {
  let detail: unknown;
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "detail" in body) {
      detail = body.detail;
    } else if (typeof body === "object" && body !== null && "message" in body) {
      detail = body.message;
    }
  } catch {
    detail = undefined;
  }
  if (typeof detail === "string" && detail.trim()) {
    return new Error(detail.replace(/^Value error, /, ""));
  }
  if (Array.isArray(detail)) {
    const messages = detail.flatMap((item) => {
      if (typeof item !== "object" || item === null || !("msg" in item)) return [];
      const message = (item as { msg?: unknown }).msg;
      return typeof message === "string" ? [message.replace(/^Value error, /, "")] : [];
    });
    if (messages.length) return new Error(messages.join("; "));
  }
  if (typeof detail === "object" && detail !== null && "message" in detail) {
    const message = (detail as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return new Error(message);
  }
  return new Error(`${action} (${response.status} ${response.statusText}).`);
}

export async function getProducts(params: ProductQueryParams = {}): Promise<ProductDto[]> {
  const response = await fetch(`${PRODUCTS_API_BASE}/${buildProductQuery(params)}`, {
    method: "GET",
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    throw await responseError(response, "Failed to load products");
  }

  const data: ProductListResponse = await response.json();

  if (isProductArray(data)) {
    return data.map(normalizeProduct);
  }

  if (isProductListResponse(data) && Array.isArray(data.items)) {
    return data.items.map(normalizeProduct);
  }

  return [];
}

export async function searchProducts(params: ProductSearchParams = {}): Promise<ProductDto[]> {
  const response = await fetch(`/api/v1/search/products${buildProductQuery(params)}`, {
    method: "GET",
    cache: "no-store",
    credentials: "include",
  });
  if (!response.ok) throw await responseError(response, "Failed to search products");
  const data: unknown = await response.json();
  if (Array.isArray(data)) return data.map(normalizeProduct);
  if (isProductListResponse(data) && Array.isArray(data.items)) return data.items.map(normalizeProduct);
  return [];
}

export interface ProductMediaUploadResponse {
  url: string;
  name: string;
  size: number;
  type: string;
}

export async function uploadProductMedia(file: File): Promise<ProductMediaUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/v1/products/upload", {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Failed to upload media (${response.status} ${response.statusText}).`);
  }

  const data = await response.json();
  if (data && typeof data.url === "string") {
    data.url = normalizeMediaOrigin(data.url);
  }
  return data;
}

export async function getProductById(id: string, params: Pick<ProductQueryParams, "display_currency" | "country"> = {}): Promise<ProductDto> {
  const response = await fetch(`${PRODUCTS_API_BASE}/${encodeURIComponent(id)}${buildProductQuery(params)}`, {
    method: "GET",
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    throw await responseError(response, "Failed to load product");
  }

  return normalizeProduct(await response.json());
}

export async function createProduct(payload: CreateProductPayload): Promise<ProductDto> {
  const response = await fetch(`${PRODUCTS_API_BASE}/`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await responseError(response, "Failed to create product");
  }

  return response.json();
}

export async function updateProduct(
  id: string,
  payload: UpdateProductPayload,
): Promise<ProductDto> {
  const response = await fetch(`${PRODUCTS_API_BASE}/${id}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await responseError(response, "Failed to update product");
  }

  return response.json();
}

export async function deactivateProduct(id: string): Promise<ProductDto> {
  return updateProduct(id, { product_status: false });
}

export async function activateProduct(id: string): Promise<ProductDto> {
  return updateProduct(id, { product_status: true });
}
