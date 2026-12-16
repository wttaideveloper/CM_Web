import { normalizeMediaOrigin } from "@ihp/shared";
import type { CreateProductPayload, ProductDto, UpdateProductPayload } from "../types/product.types";

type ProductListResponse = ProductDto[] | { items?: ProductDto[] };
const PRODUCTS_API_BASE = "/api/v1/products";

function isProductArray(value: unknown): value is ProductDto[] {
  return Array.isArray(value);
}

function isProductListResponse(value: unknown): value is { items?: ProductDto[] } {
  return typeof value === "object" && value !== null && "items" in value;
}

export async function getProducts(): Promise<ProductDto[]> {
  const response = await fetch(`${PRODUCTS_API_BASE}/`, {
    method: "GET",
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Failed to load products (${response.status} ${response.statusText}).`);
  }

  const data: ProductListResponse = await response.json();

  if (isProductArray(data)) {
    return data;
  }

  if (isProductListResponse(data) && Array.isArray(data.items)) {
    return data.items;
  }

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

export async function getProductById(id: string): Promise<ProductDto> {
  const response = await fetch(`${PRODUCTS_API_BASE}/${id}`, {
    method: "GET",
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Failed to load product (${response.status} ${response.statusText}).`);
  }

  return response.json();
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
    throw new Error(`Failed to create product (${response.status} ${response.statusText}).`);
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
    throw new Error(`Failed to update product (${response.status} ${response.statusText}).`);
  }

  return response.json();
}

export async function deactivateProduct(id: string): Promise<ProductDto> {
  return updateProduct(id, { product_status: false });
}

export async function activateProduct(id: string): Promise<ProductDto> {
  return updateProduct(id, { product_status: true });
}
