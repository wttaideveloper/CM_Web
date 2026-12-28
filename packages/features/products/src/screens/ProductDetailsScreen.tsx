"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";

import { getDynamicAttributes, type DynamicAttributeDto } from "@ihp/attributes";
import { getEnterprises, getLocationById, type EnterpriseDto, type EnterpriseLocationDto } from "@ihp/enterprises";
import { formatCurrency } from "@ihp/shared";

import { activateProduct, deactivateProduct, getProductById } from "../services/product.service";
import type { ProductDto } from "../types/product.types";
import { parseProductImages, isVideoMedia, isImageMedia } from "../utils/product-image.utils";
import type { ProductDetailsScreenProps } from "../types/product-screen-config.types";
import { ProductReviewsSummary } from "./ProductReviewsSummary";

function statusLabel(status: boolean) {
  return status === false ? "Inactive" : "Active";
}

function resolveEnterpriseName(enterprise: EnterpriseDto) {
  return (
    enterprise.business_legal_name ||
    enterprise.business_short_name ||
    enterprise.name ||
    "Unnamed Enterprise"
  );
}

function fallbackEnterpriseName(enterpriseId: string, enterpriseMap: Record<string, EnterpriseDto>) {
  const enterprise = enterpriseMap[enterpriseId];

  if (!enterprise) {
    return "Unknown Enterprise";
  }

  return resolveEnterpriseName(enterprise);
}

function resolveLocationSummary(location: EnterpriseLocationDto) {
  const locationName = location.location_name?.trim();
  const cityState = [location.city, location.state].filter(Boolean).join(", ");

  if (locationName && cityState) {
    return `${locationName} · ${cityState}`;
  }

  return locationName || cityState || "Not provided";
}

function formatMaybeNumber(value: number | null | undefined, suffix = "") {
  if (value === undefined || value === null || Number.isNaN(value)) {
    return "N/A";
  }

  return `${value}${suffix}`;
}

function ProductGalleryPreview({ images, productName }: { images: string[]; productName: string }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});

  const activeIndex = Math.max(0, Math.min(selectedIdx, images.length - 1));
  const activeImage = images[activeIndex];

  if (!activeImage || images.length === 0) {
    return (
      <div
        className="flex h-full min-h-[260px] w-full items-center justify-center rounded-2xl border border-[#dcebe2] bg-[linear-gradient(180deg,#eff8f2,#e3f2e8)] shadow-sm"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(180deg,#eff8f2,#e3f2e8)",
          backgroundSize: "24px 24px, 100% 100%",
        }}
      >
        <div className="rounded-2xl border border-[#cfe3d7] bg-white/80 px-5 py-4 text-center text-[#1f6a58] shadow-sm backdrop-blur-sm">
          <span className="text-sm font-bold">No media available</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-[#e1ebe6] bg-[#f8fafc] shadow-sm">
        {brokenUrls[activeImage] ? (
          <div className="flex h-[260px] w-full items-center justify-center text-sm text-[#b42318]">
            Media failed to load. The file may be unsupported or truncated.
          </div>
        ) : isVideoMedia(activeImage) ? (
          <video
            src={activeImage}
            controls
            playsInline
            className="max-h-[380px] w-full object-contain bg-black"
            onError={() => setBrokenUrls((prev) => ({ ...prev, [activeImage]: true }))}
          />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={activeImage}
            alt={productName}
            className="max-h-[380px] w-full object-contain bg-white"
            onError={() => setBrokenUrls((prev) => ({ ...prev, [activeImage]: true }))}
          />
        )}
        <span className="absolute left-3 top-3 rounded-full bg-[#1f6a58] px-3 py-1 text-xs font-bold text-white shadow-sm">
          {activeIndex === 0 ? "Primary Media" : `Media ${activeIndex + 1}`}
        </span>
      </div>

      {images.length > 1 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {images.map((img, idx) => (
            <button
              key={`${img.slice(0, 32)}-${idx}`}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-label={`Select media ${idx + 1}`}
              className={`relative h-16 w-16 overflow-hidden rounded-xl border-2 transition-all ${
                activeIndex === idx
                  ? "border-[#1f6a58] ring-2 ring-[#1f6a58]/30"
                  : "border-[#d7e5df] opacity-70 hover:opacity-100"
              }`}
            >
              {brokenUrls[img] ? (
                <div className="flex h-full w-full items-center justify-center text-[8px] text-[#b42318]">!</div>
              ) : isVideoMedia(img) ? (
                <video src={img} muted preload="metadata" className="h-full w-full object-cover" />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={img}
                  alt={`Thumbnail ${idx + 1}`}
                  className="h-full w-full object-cover"
                  onError={() => setBrokenUrls((prev) => ({ ...prev, [img]: true }))}
                />
              )}
              {isVideoMedia(img) && (
                <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 py-0.5 text-[8px] font-bold text-white">
                  ▶
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{label}</p>
      <p className="mt-2 text-sm font-semibold text-[#06201c]">{value}</p>
    </div>
  );
}

export default function ProductDetailsScreen({
  enterpriseFilterId,
  listHref = "/products",
  editHrefBase = "/products",
  enterprisesLoader = getEnterprises,
  enterpriseLocationLoader = getLocationById,
  readOnly = false,
  blogsTab,
}: ProductDetailsScreenProps = {}) {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { t: productT } = useTranslation("productTaxClass");
  const requestedDisplayCurrency = searchParams.get("display_currency") ?? undefined;
  const country = searchParams.get("country") ?? undefined;
  const [product, setProduct] = useState<ProductDto | null>(null);
  const [enterpriseMap, setEnterpriseMap] = useState<Record<string, EnterpriseDto>>({});
  const [locationSummary, setLocationSummary] = useState<string>("Not provided");
  const [dynamicAttributes, setDynamicAttributes] = useState<DynamicAttributeDto[]>([]);
  const [attributesError, setAttributesError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  async function fetchProduct() {
    if (!params.id) {
      setError("Missing product id.");
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      setAccessDenied(null);

      const [productData, enterpriseData] = await Promise.all([
        getProductById(params.id, {
          ...(requestedDisplayCurrency ? { display_currency: requestedDisplayCurrency } : {}),
          ...(country ? { country } : {}),
        }),
        enterprisesLoader(),
      ]);

      if (enterpriseFilterId && productData.enterprise_id !== enterpriseFilterId) {
        setProduct(null);
        setEnterpriseMap({});
        setLocationSummary("Not provided");
        setLocationError(null);
        setIsLoadingLocation(false);
        setDynamicAttributes([]);
        setAttributesError(null);
        setAccessDenied("This product belongs to another enterprise.");
        return;
      }

      const nextEnterpriseMap = enterpriseData.reduce<Record<string, EnterpriseDto>>((acc, enterprise) => {
        acc[enterprise.id] = enterprise;
        return acc;
      }, {});

      setProduct(productData);
      setEnterpriseMap(nextEnterpriseMap);
      setDynamicAttributes([]);
      setAttributesError(null);
      setLocationSummary("Not provided");
      setLocationError(null);
      const productLocationId = productData.location_id?.trim();
      setIsLoadingLocation(Boolean(productLocationId));

      if (productLocationId) {
        void (async () => {
          try {
            const locationData = await enterpriseLocationLoader(productLocationId);
            setLocationSummary(resolveLocationSummary(locationData));
          } catch {
            setLocationError("Unable to load location");
            setLocationSummary("Unable to load location");
          } finally {
            setIsLoadingLocation(false);
          }
        })();
      }

      void (async () => {
        try {
          const attributesData = await getDynamicAttributes("product", productData.id);
          setDynamicAttributes(attributesData);
        } catch {
          setDynamicAttributes([]);
          setAttributesError("Unable to load additional attributes.");
        }
      })();
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Unable to load product.");
      setProduct(null);
      setEnterpriseMap({});
      setLocationSummary("Not provided");
      setLocationError(null);
      setIsLoadingLocation(false);
      setDynamicAttributes([]);
      setAttributesError(null);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void fetchProduct();
  }, [params.id, country, requestedDisplayCurrency]);

  useEffect(() => {
    if (!product || window.location.hash !== "#product-reviews") return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("product-reviews")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [product]);

  async function handleDeactivate() {
    if (!product || isTogglingStatus) {
      return;
    }

    const confirmed = window.confirm("Are you sure you want to deactivate this product?");
    if (!confirmed) {
      return;
    }

    try {
      setIsTogglingStatus(true);
      const updatedProduct = await deactivateProduct(product.id);
      setProduct(updatedProduct);
    } catch {
      window.alert("Unable to deactivate product.");
    } finally {
      setIsTogglingStatus(false);
    }
  }
  async function handleActivate() {
    if (!product || isTogglingStatus) {
      return;
    }

    const confirmed = window.confirm("Are you sure you want to activate this product?");
    if (!confirmed) {
      return;
    }

    try {
      setIsTogglingStatus(true);
      const updatedProduct = await activateProduct(product.id);
      setProduct(updatedProduct);
    } catch {
      window.alert("Unable to activate product.");
    } finally {
      setIsTogglingStatus(false);
    }
  }

  if (isLoading) {
    return (
      <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
          <p className="text-base font-bold text-[#06201c]">Loading product...</p>
          <p className="mt-2 text-sm text-[#52736a]">Please wait while we fetch the latest data.</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
          <p className="text-base font-bold text-[#06201c]">Unable to load product.</p>
          <p className="mt-2 text-sm text-[#52736a]">{error}</p>
          <button
            type="button"
            onClick={() => void fetchProduct()}
            className="mt-5 h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm"
          >
            Retry
          </button>
      </section>
    );
  }

  if (accessDenied) {
    return (
      <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
          <p className="text-base font-bold text-[#06201c]">Access denied.</p>
          <p className="mt-2 text-sm text-[#52736a]">{accessDenied}</p>
          <Link
            href={listHref}
            className="mt-5 inline-flex h-11 items-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm"
          >
            Back to Products
          </Link>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
          <p className="text-base font-bold text-[#06201c]">Unable to load product.</p>
      </section>
    );
  }

  const productStatus = statusLabel(product.product_status);
  const enterpriseName = fallbackEnterpriseName(product.enterprise_id, enterpriseMap);
  const locationValue = locationError
    ? locationError
    : isLoadingLocation
      ? "Loading location..."
      : locationSummary;
  const productImage = product.product_images?.trim() || "";

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#06201c]">
            {product.product_name || "Unnamed Product"}
          </h2>
          <p className="mt-1 text-sm text-[#52736a]">Product details</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {!readOnly ? <Link
            href={`${editHrefBase}/${product.id}/edit`}
            className="inline-flex h-12 items-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-bold text-[#1f6a58] shadow-sm transition-colors hover:bg-[#f4faf7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"
          >
            Edit Product
          </Link> : null}
          {!readOnly && productStatus !== "Active" ? (
            <button
              type="button"
              onClick={() => void handleActivate()}
              disabled={isTogglingStatus}
              className="inline-flex h-12 items-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-bold text-[#16825b] shadow-sm transition-colors hover:bg-[#f4faf7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] disabled:opacity-60"
            >
              Activate
            </button>
          ) : !readOnly ? (
            <button
              type="button"
              onClick={() => void handleDeactivate()}
              disabled={isTogglingStatus}
              className="inline-flex h-12 items-center rounded-full border border-[#efd4d1] bg-white px-5 text-sm font-bold text-[#b42318] shadow-sm transition-colors hover:bg-[#fff1f0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b42318] disabled:opacity-60"
            >
              Deactivate
            </button>
          ) : null}
          <Link
            href={listHref}
            className="inline-flex h-12 items-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-bold text-[#1f6a58] shadow-sm transition-colors hover:bg-[#f4faf7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"
          >
            Back to Products
          </Link>
        </div>
      </div>

      <section className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              productStatus === "Active"
                ? "bg-[#e8f6ee] text-[#16825b]"
                : "bg-[#fff1f0] text-[#b42318]"
            }`}
          >
            {productStatus}
          </span>
          <span className="rounded-full bg-[#f1f4f3] px-3 py-1 text-xs font-bold text-[#6b7f79]">
            {product.product_category || "N/A"}
          </span>
          {product.ships_to_you === false ? (
            <span className="rounded-full bg-[#fff7e6] px-3 py-1 text-xs font-bold text-[#805900]">
              {productT("shipping.doesNotShipToCountry")}
            </span>
          ) : null}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <DetailRow label="Product Name" value={product.product_name || "N/A"} />
          <DetailRow label="Category" value={product.product_category || "N/A"} />
          <DetailRow label="Price" value={formatCurrency(product.product_price, product.currency)} />
          {requestedDisplayCurrency || product.display_currency ? (
            <DetailRow
              label={productT("price.displayPrice")}
              value={
                product.display_price !== undefined && product.display_price !== null
                  ? productT("price.displayValue", {
                      price: formatCurrency(
                        product.display_price,
                        product.display_currency ?? requestedDisplayCurrency ?? product.currency,
                      ),
                      currency: product.display_currency ?? requestedDisplayCurrency ?? product.currency ?? "",
                    })
                  : productT("price.conversionUnavailable", {
                      currency: requestedDisplayCurrency ?? product.display_currency,
                      price: formatCurrency(product.product_price, product.currency),
                    })
              }
            />
          ) : null}
          <DetailRow label="Enterprise" value={enterpriseName} />
          <DetailRow label="Provider" value={product.provider_name || product.provider_user_id || "N/A"} />
          <DetailRow label="Location" value={locationValue} />
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <DetailRow label="SKU" value={product.sku || "N/A"} />
          <DetailRow label="Barcode / UPC" value={product.barcode_upc || "N/A"} />
          <DetailRow label="Weight" value={formatMaybeNumber(product.weight, " kg")} />
          <DetailRow label="Dimensions" value={product.dimensions || "N/A"} />
          <DetailRow
            label="Sale Price"
            value={
              product.sale_price !== undefined && product.sale_price !== null
                ? formatCurrency(product.sale_price, product.currency)
                : "N/A"
            }
          />
          {requestedDisplayCurrency || product.display_currency ? (
            <DetailRow
              label={productT("price.displaySalePrice")}
              value={
                product.sale_price === undefined || product.sale_price === null
                  ? "N/A"
                  : product.display_sale_price !== undefined && product.display_sale_price !== null
                    ? productT("price.displayValue", {
                        price: formatCurrency(
                          product.display_sale_price,
                          product.display_currency ?? requestedDisplayCurrency ?? product.currency,
                        ),
                        currency: product.display_currency ?? requestedDisplayCurrency ?? product.currency ?? "",
                      })
                    : productT("price.conversionUnavailable", {
                        currency: requestedDisplayCurrency ?? product.display_currency,
                        price: formatCurrency(product.sale_price, product.currency),
                      })
              }
            />
          ) : null}
          <DetailRow
            label="Cost Price"
            value={
              product.cost_price !== undefined && product.cost_price !== null
                ? formatCurrency(product.cost_price, product.currency)
                : "N/A"
            }
          />
          <DetailRow
            label="Stock Quantity"
            value={formatMaybeNumber(product.stock_quantity)}
          />
          <DetailRow
            label="Low Stock Alert"
            value={formatMaybeNumber(product.low_stock_alert_threshold)}
          />
          <DetailRow label="Tax Class" value={product.tax_class || "N/A"} />
          <DetailRow label="Stock Management" value={product.stock_management || "N/A"} />
          <DetailRow label="Currency" value={product.currency || "N/A"} />
          <DetailRow label="Publish Status" value={product.publish_status || "N/A"} />
        </div>

        <div className="mt-4 rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
            Description
          </p>
          <p className="mt-2 text-sm leading-6 text-[#52736a]">
            {product.product_description || "N/A"}
          </p>
        </div>

        <ProductReviewsSummary product={product} />

        <div className="mt-4">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
            Product Media
          </p>
          <div className="mt-2">
            <ProductGalleryPreview
              images={parseProductImages(product.product_images)}
              productName={product.product_name || "Product image"}
            />
          </div>
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#06201c]">Additional Attributes</h3>
            <p className="mt-1 text-sm text-[#52736a]">
              Extra product details supplied through dynamic attributes.
            </p>
          </div>
        </div>

        {attributesError ? (
          <p className="mt-4 text-sm text-[#b42318]">{attributesError}</p>
        ) : dynamicAttributes.length === 0 ? (
          <p className="mt-4 text-sm text-[#52736a]">No additional attributes added yet.</p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {dynamicAttributes.map((attribute) => {
              const mediaImage = attribute.media?.find((item) => item.type === "image");
              const imageUrl =
                mediaImage?.url ||
                (attribute.attribute_type === "image" || isImageMedia(attribute.attribute_value)
                  ? attribute.attribute_value
                  : "");
              const isImage = Boolean(imageUrl);
              return (
                <div
                  key={attribute.id}
                  className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#06201c]">
                        {attribute.attribute_name || "Unnamed attribute"}
                      </p>
                      {isImage ? (
                        <div className="mt-2 overflow-hidden rounded-xl border border-[#e1ebe6] bg-[#f8fafc]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imageUrl}
                            alt={attribute.attribute_name || "Attribute image"}
                            className="h-32 w-full object-cover"
                            onError={(e) => { (e.currentTarget as HTMLElement).style.display = "none"; }}
                          />
                        </div>
                      ) : (
                        <p className="mt-1 text-sm text-[#52736a]">
                          {attribute.attribute_value || "N/A"}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      {blogsTab ? <div className="mt-5">{blogsTab(product)}</div> : null}
    </>
  );
}
