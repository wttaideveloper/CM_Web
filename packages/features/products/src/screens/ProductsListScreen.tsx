"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useEffect, useState, type ReactNode } from "react";

import { getEnterprises, type EnterpriseDto } from "@ihp/enterprises";
import { formatCurrency } from "@ihp/shared";

import { getProducts } from "../services/product.service";
import { parseProductImages } from "../utils/product-image.utils";
import type { ProductDto, ProductListItem } from "../types/product.types";
import type { ProductsListScreenProps } from "../types/product-screen-config.types";

function statusClass(status: string) {
  if (status === "Active") {
    return "bg-[#e8f6ee] text-[#16825b]";
  }

  if (status === "Deactivated") {
    return "bg-[#fff1f0] text-[#b42318]";
  }

  if (status === "Out of Stock") {
    return "bg-[#fff1f0] text-[#b42318]";
  }

  return "bg-[#f1f4f3] text-[#6b7f79]";
}

function EyeIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M4 20h4L18.5 9.5a2.8 2.8 0 0 0-4-4L4 16v4Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m13.5 6.5 4 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none">
      <path d="M8 6h12M8 12h12M8 18h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 6h.01M4 12h.01M4 18h.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none">
      <path
        d="M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 0h6v6h-6v-6Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function resolveEnterpriseName(enterprise: EnterpriseDto) {
  return (
    enterprise.business_legal_name ||
    enterprise.business_short_name ||
    enterprise.name ||
    "Unnamed Enterprise"
  );
}

function toEnterpriseList(data: EnterpriseDto[] | { items?: EnterpriseDto[] } | null | undefined) {
  if (Array.isArray(data)) {
    return data;
  }

  if (data && Array.isArray(data.items)) {
    return data.items;
  }

  return [];
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading products" className="divide-y divide-[#edf3f0]">
      {[1, 2, 3, 4, 5, 6].map((row) => (
        <div key={row} className="flex h-16 items-center gap-3 px-3">
          <span className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-[#edf3f0]" />
          <span className="h-3 w-1/4 animate-pulse rounded-full bg-[#edf3f0]" />
          <span className="h-3 w-1/6 animate-pulse rounded-full bg-[#f1f6f3]" />
          <span className="h-3 w-1/12 animate-pulse rounded-full bg-[#f1f6f3]" />
          <span className="ml-auto h-6 w-16 animate-pulse rounded-full bg-[#edf3f0]" />
        </div>
      ))}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div role="status" aria-label="Loading products" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((card) => (
        <div key={card} className="overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white shadow-sm">
          <div className="h-[160px] animate-pulse bg-[#edf3f0]" />
          <div className="space-y-2 p-4">
            <div className="h-3 w-3/4 animate-pulse rounded-full bg-[#edf3f0]" />
            <div className="h-3 w-1/2 animate-pulse rounded-full bg-[#f1f6f3]" />
            <div className="mt-4 h-3 w-2/5 animate-pulse rounded-full bg-[#edf3f0]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ filtered, onClear, action }: { filtered: boolean; onClear?: () => void; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f6ee] text-[#1f6a58]">
        <svg aria-hidden="true" className="h-7 w-7" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M21 8.5 12 3 3 8.5v7L12 21l9-5.5v-7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M3 8.5 12 14l9-5.5M12 14v7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </div>
      <p className="mt-4 text-base font-bold text-[#06201c]">
        {filtered ? "No products match your filters." : "No products found."}
      </p>
      <p className="mt-2 text-sm text-[#52736a]">
        {filtered
          ? "Try a different search term or reset the status filter."
          : "Create a product to get started."}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {filtered && onClear ? (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-11 items-center rounded-full border border-[#d7e5df] px-5 text-sm font-bold text-[#1f6a58] hover:bg-[#f4faf7]"
          >
            Clear filters
          </button>
        ) : null}
        {action}
      </div>
    </div>
  );
}

function mapProductToListItem(
  product: ProductDto,
  enterpriseNameMap: Record<string, string>,
  requestedDisplayCurrency?: string,
): ProductListItem {
  const displayPriceConverted = product.display_price !== undefined && product.display_price !== null;
  const displayCurrency = product.display_currency ?? (displayPriceConverted ? requestedDisplayCurrency : undefined);
  const status =
    product.publish_status?.trim().toLowerCase() === "deactivated"
      ? "Deactivated"
      : product.product_status === false
        ? "Inactive"
        : "Active";

  return {
    id: product.id,
    enterpriseId: product.enterprise_id,
    name: product.product_name || "Unnamed Product",
    description: product.product_description || "",
    category: product.product_category || "N/A",
    price: formatCurrency(
      product.display_price ?? product.product_price,
      displayPriceConverted
        ? displayCurrency ?? product.currency
        : product.currency,
    ),
    basePrice: formatCurrency(product.product_price, product.currency),
    ...(displayCurrency ? { displayCurrency } : {}),
    ...(requestedDisplayCurrency ? { requestedDisplayCurrency } : {}),
    displayPriceConverted,
    ...(product.sale_price !== undefined && product.sale_price !== null
      ? {
          salePrice: formatCurrency(
            product.display_sale_price ?? product.sale_price,
            product.display_sale_price !== undefined && product.display_sale_price !== null
              ? product.display_currency ?? requestedDisplayCurrency ?? product.currency
              : product.currency,
          ),
        }
      : {}),
    shippingNotice: product.ships_to_you === false,
    image: product.product_images || "",
    status,
    enterprise: enterpriseNameMap[product.enterprise_id] || "N/A",
    stock: product.stock_quantity !== undefined && product.stock_quantity !== null
      ? String(product.stock_quantity)
      : "N/A",
    sku: product.sku?.trim() || undefined,
    rating: typeof product.rating === "number" && Number.isFinite(product.rating) ? product.rating : null,
    reviewsCount: typeof product.reviews_count === "number" ? product.reviews_count : undefined,
  };
}

export default function ProductsListScreen({
  enterpriseFilterId,
  createHref = "/products/create",
  detailHrefBase = "/products",
  editHrefBase = "/products",
  enterpriseName,
  enterprisesLoader = getEnterprises,
  readOnly = false,
}: ProductsListScreenProps = {}) {
  const { t: productT } = useTranslation("productTaxClass");
  const searchParams = useSearchParams();
  const requestedDisplayCurrency = searchParams.get("display_currency") ?? undefined;
  const country = searchParams.get("country") ?? undefined;
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Active" | "Inactive" | "Deactivated">("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchProducts() {
    try {
      setIsLoading(true);
      setError(null);

      const productData = await getProducts({
        ...(requestedDisplayCurrency ? { display_currency: requestedDisplayCurrency } : {}),
        ...(country ? { country } : {}),
      });
      let enterpriseData: EnterpriseDto[] | { items?: EnterpriseDto[] } | null = [];

      try {
        enterpriseData = await enterprisesLoader();
      } catch {
        enterpriseData = [];
      }

      const nextEnterpriseNameMap = toEnterpriseList(enterpriseData).reduce<Record<string, string>>(
        (acc, enterprise) => {
        acc[enterprise.id] = resolveEnterpriseName(enterprise);
        return acc;
      },
      {});

      const filteredProducts = enterpriseFilterId
        ? productData.filter((product) => product.enterprise_id === enterpriseFilterId)
        : productData;

      setProducts(
        filteredProducts.map((product) =>
          mapProductToListItem(
            product,
            enterpriseName
              ? { [product.enterprise_id]: enterpriseName }
              : nextEnterpriseNameMap,
            requestedDisplayCurrency,
          ),
        ),
      );
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Unable to load products.");
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void fetchProducts();
  }, [country, requestedDisplayCurrency]);

  const displayedProducts = products.filter((product) => {
    if (statusFilter !== "all" && product.status !== statusFilter) return false;
    const query = searchTerm.trim().toLowerCase();
    if (!query) return true;
    return (
      product.name.toLowerCase().includes(query) ||
      (product.sku ?? "").toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query) ||
      product.enterprise.toLowerCase().includes(query) ||
      product.id.toLowerCase().includes(query)
    );
  });

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#06201c]">Product Management</h2>
          <p className="mt-1 text-sm text-[#52736a]">
            Manage all products across enterprise accounts
          </p>
        </div>
        {!readOnly ? (
          <Link
            href={createHref}
            className="inline-flex h-12 items-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm"
          >
            + Add Product
          </Link>
        ) : null}
      </div>

      <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by name, SKU or category..."
              aria-label="Search products"
              className="h-12 w-full rounded-2xl border border-[#d7e5df] bg-[#f9fcfa] pl-4 pr-11 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58] focus:ring-2 focus:ring-[#1f6a58]/15"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
                title="Clear search"
                className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full text-[#52736a] transition-colors hover:bg-[#e8f6ee] hover:text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"
              >
                <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "Active", "Inactive", "Deactivated"] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                className={`h-10 rounded-full border px-4 text-sm font-semibold ${
                  statusFilter === filter
                    ? "border-[#1f6a58] bg-[#e8f6ee] text-[#1f6a58]"
                    : "border-[#d7e5df] text-[#52736a] hover:bg-[#f4faf7]"
                }`}
              >
                {filter === "all" ? "All" : filter}
              </button>
            ))}
            <div className="ml-1 flex rounded-full border border-[#d7e5df] bg-[#f9fcfa] p-1" role="group" aria-label="View mode">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                title="List view"
                className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] ${
                  viewMode === "list" ? "bg-[#e8f6ee] text-[#1f6a58]" : "text-[#52736a] hover:bg-[#f4faf7]"
                }`}
              >
                <ListIcon />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                title="Grid view"
                className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] ${
                  viewMode === "grid" ? "bg-[#e8f6ee] text-[#1f6a58]" : "text-[#52736a] hover:bg-[#f4faf7]"
                }`}
              >
                <GridIcon />
              </button>
            </div>
          </div>
        </div>
      </div>

      {viewMode === "list" ? (
        <section className="mt-5 overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white shadow-sm">
          {isLoading ? (
            <ListSkeleton />
          ) : error ? (
            <div className="px-5 py-16 text-center">
              <p className="text-base font-bold text-[#06201c]">Unable to load products.</p>
              <p className="mt-2 text-sm text-[#52736a]">{error}</p>
              <button
                type="button"
                onClick={() => void fetchProducts()}
                className="mt-5 h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm"
              >
                Retry
              </button>
            </div>
          ) : displayedProducts.length === 0 ? (
            <div className="px-5 py-6">
              <EmptyState
                filtered={products.length > 0}
                onClear={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                }}
                action={
                  !readOnly && products.length === 0 ? (
                    <Link
                      href={createHref}
                      className="inline-flex h-11 items-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm"
                    >
                      + Add Product
                    </Link>
                  ) : null
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] table-fixed text-left">
              <thead className="bg-[#f8fbf9] text-[11px] uppercase tracking-[0.1em] text-[#7f9d94]">
                <tr>
                  <th className="w-[24%] px-3 py-3 font-bold">Product</th>
                  <th className="w-[20%] px-3 py-3 font-bold">Enterprise</th>
                  <th className="w-[12%] px-3 py-3 font-bold">Category</th>
                  <th className="w-[9%] px-3 py-3 font-bold">Price</th>
                  <th className="w-[9%] px-3 py-3 font-bold">Stock</th>
                  <th className="w-[8%] px-3 py-3 font-bold">SKU</th>
                  <th className="w-[12%] px-3 py-3 font-bold">Status</th>
                  <th className="w-[8%] px-3 py-3 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf3f0]">
                {displayedProducts.map((product, index) => (
                  <tr key={product.id} className="h-16 text-xs transition-colors duration-150 hover:bg-[#f4faf7]">
                    <td className="px-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e8f6ee] text-xs font-bold text-[#1f6a58]">
                          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
                            P{index + 1}
                          </span>
                          {product.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={parseProductImages(product.image)[0]}
                              alt=""
                              className="relative h-full w-full object-cover"
                              onError={(e) => { (e.currentTarget as HTMLElement).style.display = "none"; }}
                            />
                          ) : null}
                        </span>
                        <span title={product.name} className="truncate font-semibold text-[#06201c]">
                          {product.name}
                        </span>
                      </div>
                      <p className="ml-[46px] text-[11px] font-semibold text-[#805900]">{product.reviewsCount !== undefined && product.reviewsCount > 0 ? `${product.rating?.toFixed(1) ?? "No rating"} ★ (${product.reviewsCount})` : "No ratings yet"}</p>
                      {product.shippingNotice ? (
                        <p className="ml-[46px] mt-1 text-[11px] font-semibold text-[#805900]">
                          {productT("shipping.doesNotShipToCountry")}
                        </p>
                      ) : null}
                    </td>
                    <td className="truncate px-3 text-[#52736a]">{product.enterprise}</td>
                    <td className="truncate px-3 text-[#52736a]">{product.category}</td>
                    <td className="px-3 font-semibold text-[#06201c]">
                      <span>{product.price}</span>
                      {product.requestedDisplayCurrency ? (
                        <p className="mt-1 text-[10px] font-normal text-[#52736a]">
                          {product.displayPriceConverted
                            ? `${productT("price.displayedIn", { currency: product.displayCurrency ?? product.requestedDisplayCurrency })} ${productT("price.basePrice", { price: product.basePrice })}`
                            : productT("price.conversionUnavailable", {
                                currency: product.requestedDisplayCurrency,
                                price: product.basePrice,
                              })}
                        </p>
                      ) : null}
                      {product.salePrice ? (
                        <p className="mt-1 text-[10px] font-semibold text-[#52736a]">
                          {productT("price.salePrice", { price: product.salePrice })}
                        </p>
                      ) : null}
                    </td>
                    <td className="truncate px-3 text-[#52736a]">{product.stock}</td>
                    <td className="truncate px-3 text-[#52736a]">{product.sku ?? "—"}</td>
                    <td className="px-3">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClass(
                          product.status,
                        )}`}
                      >
                        {product.status}
                      </span>
                    </td>
                    <td className="px-3">
                      <div className="flex gap-1.5 text-[#52736a]">
                        <Link
                          href={`${detailHrefBase}/${product.id}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d7e5df] transition-colors hover:bg-[#f4faf7] hover:text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"
                          aria-label={`View ${product.name}`}
                          title="View Details"
                        >
                          <EyeIcon />
                        </Link>
                        {!readOnly ? (
                          <Link
                            href={`${editHrefBase}/${product.id}/edit`}
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d7e5df] transition-colors hover:bg-[#f4faf7] hover:text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"
                            aria-label={`Edit ${product.name}`}
                            title="Edit Product"
                          >
                            <EditIcon />
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="mt-5">
          {isLoading ? (
            <GridSkeleton />
          ) : error ? (
            <div className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
              <p className="text-base font-bold text-[#06201c]">Unable to load products.</p>
              <p className="mt-2 text-sm text-[#52736a]">{error}</p>
              <button
                type="button"
                onClick={() => void fetchProducts()}
                className="mt-5 h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm"
              >
                Retry
              </button>
            </div>
          ) : displayedProducts.length === 0 ? (
            <EmptyState
              filtered={products.length > 0}
              onClear={() => {
                setSearchTerm("");
                setStatusFilter("all");
              }}
              action={
                !readOnly && products.length === 0 ? (
                  <Link
                    href={createHref}
                    className="inline-flex h-11 items-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm"
                  >
                    + Add Product
                  </Link>
                ) : null
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {displayedProducts.map((product, index) => (
                <article
                  key={product.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white shadow-sm transition hover:shadow-md"
                >
                  <div>
                    <Link
                      href={`${detailHrefBase}/${product.id}`}
                      className="relative block h-[160px] overflow-hidden bg-gradient-to-br from-[#1f6a58] via-[#5a9a76] to-[#d5e2db]"
                      aria-label={`View ${product.name}`}
                    >
                      {product.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={parseProductImages(product.image)[0]}
                          alt={product.name}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          onError={(e) => { (e.currentTarget as HTMLElement).style.display = "none"; }}
                        />
                      ) : null}
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_25%,rgba(255,255,255,0.22)_0_1px,transparent_1px)] bg-[length:28px_28px]" />
                      <div className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-[#1f6a58] shadow-sm">
                        {product.category}
                      </div>
                      <div className="absolute bottom-4 left-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-xs font-bold text-[#1f6a58] shadow-sm">
                        P{index + 1}
                      </div>
                    </Link>

                    <div className="p-4 pb-2">
                      <Link href={`${detailHrefBase}/${product.id}`} className="hover:underline">
                        <h3 title={product.name} className="line-clamp-1 text-sm font-bold text-[#06201c]">{product.name}</h3>
                      </Link>
                      <p className="mt-1 text-xs font-semibold text-[#805900]">
                        {product.reviewsCount !== undefined && product.reviewsCount > 0
                          ? `${product.rating?.toFixed(1) ?? "No rating"} ★ · ${product.reviewsCount} ${product.reviewsCount === 1 ? "review" : "reviews"}`
                          : "No ratings yet"}
                      </p>
                      <p className="mt-1 truncate text-xs text-[#52736a]">{product.enterprise}</p>
                      {product.shippingNotice ? (
                        <p className="mt-1 text-xs font-semibold text-[#805900]">
                          {productT("shipping.doesNotShipToCountry")}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="border-t border-[#edf3f0] px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-bold text-[#06201c]">{product.price}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            product.status === "Active"
                              ? "bg-[#e8f6ee] text-[#16825b]"
                              : product.status === "Deactivated"
                                ? "bg-[#fff1f0] text-[#b42318]"
                                : "bg-[#f1f4f3] text-[#6b7f79]"
                          }`}
                        >
                          {product.status}
                        </span>
                      </div>
                      {product.requestedDisplayCurrency ? (
                        <p className="mt-1 text-[10px] text-[#52736a]">
                          {product.displayPriceConverted
                            ? `${productT("price.displayedIn", { currency: product.displayCurrency ?? product.requestedDisplayCurrency })} ${productT("price.basePrice", { price: product.basePrice })}`
                            : productT("price.conversionUnavailable", {
                                currency: product.requestedDisplayCurrency,
                                price: product.basePrice,
                              })}
                        </p>
                      ) : null}
                      {product.salePrice ? (
                        <p className="mt-1 text-[10px] font-semibold text-[#52736a]">
                          {productT("price.salePrice", { price: product.salePrice })}
                        </p>
                      ) : null}

                      <div className="flex shrink-0 items-center gap-1.5 text-[#52736a]">
                        <Link
                          href={`${detailHrefBase}/${product.id}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d7e5df] transition hover:bg-[#f4faf7] hover:text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"
                          aria-label={`View ${product.name}`}
                          title="View Details"
                        >
                          <EyeIcon />
                        </Link>
                        {!readOnly ? (
                          <Link
                            href={`${editHrefBase}/${product.id}/edit`}
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d7e5df] transition hover:bg-[#f4faf7] hover:text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"
                            aria-label={`Edit ${product.name}`}
                            title="Edit Product"
                          >
                            <EditIcon />
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
