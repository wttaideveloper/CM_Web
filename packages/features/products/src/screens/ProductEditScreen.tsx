"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { getTaxClassCatalog, listCurrencies } from "@ihp/commerce";

import {
  createDynamicAttribute,
  deleteDynamicAttribute,
  getDynamicAttributes,
  updateDynamicAttribute,
  type DynamicAttributeDto,
} from "@ihp/attributes";
import { getEnterpriseLocations, type EnterpriseLocationDto } from "@ihp/enterprises";

import { getProductById, updateProduct, uploadProductMedia } from "../services/product.service";
import { buildProductTaxClassPayload, getProductTaxClassOptions, normalizeProductTaxClass } from "../product-tax-class";
import { parseProductImages, serializeProductImages, extractImageName, extractMediaName, MAX_PRODUCT_IMAGES, MAX_PRODUCT_IMAGE_BYTES, MAX_PRODUCT_VIDEO_BYTES, isVideoMedia, isImageMedia, type ProductImageItem } from "../utils/product-image.utils";
import { PRODUCT_CATEGORY_OPTIONS } from "../constants/product-category-options";
import type { ProductDto } from "../types/product.types";
import type { ProductEditScreenProps, ProductProviderOption } from "../types/product-screen-config.types";
import type { ProductKind } from "../types/product.types";
import { normalizeProductShipping, validateProductShipping } from "../utils/product-shipping";
import { ProductShippingFields } from "../components/ProductShippingFields";

type ProductAttributeRow = {
  id?: string;
  attribute_name: string;
  attribute_value: string;
  attribute_type: string;
  isDeleted?: boolean;
  media?: import("@ihp/attributes").DynamicAttributeMedia[];
};

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-bold text-[#06201c]">{children}</span>;
}

function controlClass() {
  return "h-[46px] w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]";
}

function inputClass() {
  return `mt-1.5 ${controlClass()}`;
}

const ATTRIBUTE_TYPE_OPTIONS = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Yes / No" },
  { value: "date", label: "Date" },
  { value: "image", label: "Image" },
] as const;

/** Renders the attribute value control that matches the selected attribute type. */
function AttributeValueField({
  attributeType,
  value,
  onChange,
  disabled,
}: {
  attributeType: string;
  value: string;
  onChange: (next: string, media?: import("@ihp/attributes").DynamicAttributeMedia[]) => void;
  disabled?: boolean;
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const shared = { value, disabled, className: inputClass() };

  if (attributeType === "boolean") {
    return (
      <select {...shared} onChange={(event) => onChange(event.target.value)}>
        <option value="">Select…</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    );
  }

  if (attributeType === "date") {
    return <input {...shared} type="date" onChange={(event) => onChange(event.target.value)} />;
  }

  if (attributeType === "number") {
    return (
      <input {...shared} type="number" min="0" step="any" onChange={(event) => onChange(event.target.value)} />
    );
  }

  if (attributeType === "image") {
    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;

      if (!file.type.startsWith("image/")) {
        setUploadError("Only image files are supported.");
        return;
      }
      if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
        setUploadError(`Image exceeds ${Math.round(MAX_PRODUCT_IMAGE_BYTES / (1024 * 1024))}MB limit.`);
        return;
      }

      setIsUploading(true);
      setUploadError(null);
      try {
        const uploaded = await uploadProductMedia(file);
        onChange(uploaded.url, [
          {
            url: uploaded.url,
            type: "image",
            name: uploaded.name,
            size: uploaded.size,
            mime: uploaded.type,
          },
        ]);
      } catch (e) {
        setUploadError("The image couldn't be uploaded. Please try again.");
      } finally {
        setIsUploading(false);
      }
    };

    return (
      <div className="space-y-2">
        {value ? (
          <div className="relative overflow-hidden rounded-xl border border-[#e1ebe6] bg-[#f8fafc]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt="Attribute preview"
              className="h-24 w-full object-cover"
              onError={(e) => { (e.currentTarget as HTMLElement).style.display = "none"; }}
            />
          </div>
        ) : null}
        <div className="flex gap-2">
          <input
            {...shared}
            type="url"
            placeholder="https://... or upload below"
            onChange={(event) => {
              const nextUrl = event.target.value;
              onChange(
                nextUrl,
                nextUrl
                  ? [
                      {
                        url: nextUrl,
                        type: "image",
                        name: extractImageName(nextUrl, 0),
                        size: 0,
                        mime: "image/*",
                      },
                    ]
                  : [],
              );
            }}
            className={inputClass()}
          />
          <button
            type="button"
            disabled={disabled || isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-[46px] shrink-0 items-center justify-center rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] hover:bg-[#f4faf7] disabled:opacity-50"
          >
            {isUploading ? "Uploading…" : "Upload"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
        {uploadError ? (
          <p className="text-xs font-medium text-[#b42318]">{uploadError}</p>
        ) : null}
      </div>
    );
  }

  return (
    <input
      {...shared}
      type="text"
      placeholder="Forest Green"
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function optionalText(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function optionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const stockManagementOptions = [
  { value: "track_inventory", label: "Track inventory" },
  { value: "no_tracking", label: "No tracking (unlimited)" },
  { value: "preorder", label: "Preorder" },
];

const publishStatusOptions = [
  { value: "published", label: "Publish immediately" },
  { value: "draft", label: "Save as draft" },
  { value: "scheduled", label: "Schedule for later" },
];

const categoryOptions = PRODUCT_CATEGORY_OPTIONS;

function normalizeOptionValue(value: string | undefined, options: { value: string; label: string }[]) {
  if (!value) {
    return "";
  }

  const normalized = value.trim().toLowerCase();
  const match = options.find(
    (option) =>
      option.value.toLowerCase() === normalized || option.label.toLowerCase() === normalized,
  );

  return match?.value ?? value.trim();
}

function hasCategoryOption(value: string) {
  return categoryOptions.some((option) => option === value);
}

function resolveLocationLabel(location: EnterpriseLocationDto) {
  const locationName = location.location_name?.trim();
  const cityState = [location.city, location.state].filter(Boolean).join(", ");

  if (locationName && cityState) {
    return `${locationName} · ${cityState}`;
  }

  return locationName || cityState || "Unnamed Location";
}

function createAttributeRow(attribute?: DynamicAttributeDto): ProductAttributeRow {
  const hasImageMedia = (attribute?.media ?? []).some((item) => item.type === "image");
  const valueIsImage = Boolean(attribute?.attribute_value && isImageMedia(attribute.attribute_value));
  const frontendType =
    hasImageMedia || valueIsImage ? "image" : (attribute?.attribute_type ?? "text");

  return {
    id: attribute?.id,
    attribute_name: attribute?.attribute_name ?? "",
    attribute_value: attribute?.attribute_value ?? "",
    attribute_type: frontendType,
    isDeleted: false,
    media: attribute?.media ?? [],
  };
}

export default function ProductEditScreen({
  enterpriseFilterId,
  listHref = "/products",
  detailHrefBase = "/products",
  enterpriseLocationsLoader = getEnterpriseLocations,
  providerOptionsLoader,
  countryOptionsLoader,
}: ProductEditScreenProps = {}) {
  const { t: taxClassT } = useTranslation("productTaxClass");
  const router = useRouter();
  const currenciesQuery = useQuery({ queryKey: ["product-currencies"], queryFn: () => listCurrencies(), retry: false, staleTime: 30_000 });
  const countryCatalogQuery = useQuery({
    queryKey: ["commerce-country-catalog"],
    queryFn: () => countryOptionsLoader ? countryOptionsLoader() : Promise.resolve([]),
    enabled: Boolean(countryOptionsLoader),
    retry: false,
    staleTime: 300_000,
  });
  const currencyOptions = currenciesQuery.data?.items?.filter((currency) => currency.is_active).map((currency) => ({ value: currency.code, label: currency.code })) ?? [];
  const params = useParams<{ id: string }>();
  const [product, setProduct] = useState<ProductDto | null>(null);
  const [productName, setProductName] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [productImages, setProductImages] = useState("");
  const [imageItems, setImageItems] = useState<ProductImageItem[]>(() => parseProductImages("").map((url, i) => ({ url, name: extractImageName(url, i) })));
  const [imageUrlDraft, setImageUrlDraft] = useState("");
  const [draggingImages, setDraggingImages] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setProductImages(serializeProductImages(imageItems.map((img) => img.url)));
  }, [imageItems]);
  const [sku, setSku] = useState("");
  const [barcodeUpc, setBarcodeUpc] = useState("");
  const [weight, setWeight] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [taxClass, setTaxClass] = useState("");
  const taxClassesQuery = useQuery({ queryKey: ["commerce-tax-class-catalog"], queryFn: () => getTaxClassCatalog(), retry: false, staleTime: 30_000 });
  const taxClassOptions = getProductTaxClassOptions(taxClassesQuery.data?.items ?? [], taxClass, taxClassT("unavailableCurrent"));
  const taxClassRequired = taxClassesQuery.data?.require_tax_class === true && Number(productPrice) > 0;
  const [stockQuantity, setStockQuantity] = useState("");
  const [lowStockAlertThreshold, setLowStockAlertThreshold] = useState("");
  const [stockManagement, setStockManagement] = useState("");
  const [currency, setCurrency] = useState("");
  const [publishStatus, setPublishStatus] = useState("");
  const [productKind, setProductKind] = useState<ProductKind>("physical");
  const [shipsGlobally, setShipsGlobally] = useState(true);
  const [shippingCountries, setShippingCountries] = useState<string[]>([]);
  const [productStatus, setProductStatus] = useState(true);
  const [customAttributes, setCustomAttributes] = useState<ProductAttributeRow[]>([]);
  const [locationId, setLocationId] = useState("");
  const [providerUserId, setProviderUserId] = useState("");
  const [providerName, setProviderName] = useState("");
  const [locationOptions, setLocationOptions] = useState<EnterpriseLocationDto[]>([]);
  const [eligibleProviderOptions, setEligibleProviderOptions] = useState<readonly ProductProviderOption[]>([]);
  const [hasLoadedProviderOptions, setHasLoadedProviderOptions] = useState(false);
  const [isLoadingLocations, setIsLoadingLocations] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [isLoadingProviders, setIsLoadingProviders] = useState(false);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const providerOptionsForSelect = useMemo(() => {
    if (!hasLoadedProviderOptions || !providerUserId) return eligibleProviderOptions;
    if (eligibleProviderOptions.some((provider) => provider.userId === providerUserId)) return eligibleProviderOptions;
    return [{
      userId: providerUserId,
      fullName: providerName || providerUserId,
    }, ...eligibleProviderOptions];
  }, [eligibleProviderOptions, hasLoadedProviderOptions, providerName, providerUserId]);
  const providerPreviouslyMissing = useMemo(
    () => hasLoadedProviderOptions && Boolean(providerUserId)
      && !eligibleProviderOptions.some((provider) => provider.userId === providerUserId),
    [eligibleProviderOptions, hasLoadedProviderOptions, providerUserId],
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addImageFiles = async (files: File[]) => {
    if (files.length === 0) return;

    const accepted: File[] = [];
    const oversized: string[] = [];
    const rejected: Array<{ name: string; reason: string }> = [];

    for (const file of files) {
      const isImage = file.type.startsWith("image/");
      const isVideo = ["video/mp4", "video/webm", "video/quicktime"].includes(file.type);
      if (!isImage && !isVideo) {
        rejected.push({ name: file.name, reason: `Unsupported format (${file.type || "unknown"}).` });
        continue;
      }
      const limit = isImage ? MAX_PRODUCT_IMAGE_BYTES : MAX_PRODUCT_VIDEO_BYTES;
      if (file.size > limit) {
        oversized.push(file.name);
        rejected.push({ name: file.name, reason: `Exceeds ${Math.round(limit / (1024 * 1024))}MB size limit.` });
        continue;
      }
      accepted.push(file);
    }

    if (oversized.length > 0) {
      setError(`These files exceed the size limit and were skipped: ${oversized.join(", ")}`);
    }
    if (rejected.length > 0 && rejected.some((item) => !oversized.includes(item.name))) {
      setError(`Unsupported file types were skipped: ${rejected.filter((item) => !oversized.includes(item.name)).map((item) => item.name).join(", ")}`);
    }
    if (accepted.length === 0) return;

    try {
      const results = await Promise.allSettled(accepted.map((file) => uploadProductMedia(file)));
      const uploaded: ProductImageItem[] = [];
      const uploadRejected: string[] = [];

      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          uploaded.push({
            url: result.value.url,
            name: result.value.name || accepted[index].name,
          });
        } else {
          uploadRejected.push(accepted[index].name);
        }
      });

      if (uploadRejected.length > 0) {
        setError(`These files could not be uploaded: ${uploadRejected.join(", ")}`);
      }
      if (uploaded.length === 0) return;

      const merged = [...imageItems, ...uploaded];
      if (merged.length > MAX_PRODUCT_IMAGES) {
        setError(`Only ${MAX_PRODUCT_IMAGES} media items can be attached. Extra items were skipped.`);
      }
      setImageItems(merged.slice(0, MAX_PRODUCT_IMAGES));
    } catch (e) {
      setError("The selected media couldn't be uploaded. Please try again.");
    }
  };

  const addImageUrl = () => {
    const url = imageUrlDraft.trim();
    if (!/^https?:\/\//i.test(url)) {
      setError("Enter a valid image URL starting with http:// or https://.");
      return;
    }
    if (imageItems.length >= MAX_PRODUCT_IMAGES) {
      setError(`You can add up to ${MAX_PRODUCT_IMAGES} images.`);
      return;
    }
    setError(null);
    setImageItems((prev) => [...prev, { url, name: extractImageName(url, prev.length) }]);
    setImageUrlDraft("");
  };

  async function fetchLocations(enterpriseId: string, nextLocationId?: string | null) {
    if (!enterpriseId) {
      setLocationOptions([]);
      setLocationId("");
      setLocationError(null);
      return;
    }

    try {
      setIsLoadingLocations(true);
      setLocationError(null);

      const data = await enterpriseLocationsLoader(enterpriseId);
      setLocationOptions(data);
      setLocationId(nextLocationId ?? "");
    } catch (fetchError) {
      setLocationOptions([]);
      setLocationId(nextLocationId ?? "");
      setLocationError("Location information couldn't be loaded. Please try again.");
    } finally {
      setIsLoadingLocations(false);
    }
  }

  async function fetchProviders() {
    if (!providerOptionsLoader) {
      setEligibleProviderOptions([]);
      setHasLoadedProviderOptions(true);
      return;
    }

    try {
      setIsLoadingProviders(true);
      setProviderError(null);
      setHasLoadedProviderOptions(false);
      const loadedProviders = await providerOptionsLoader(
        enterpriseFilterId?.trim() || undefined,
      );
      setEligibleProviderOptions(loadedProviders);
      setHasLoadedProviderOptions(true);
    } catch (fetchError) {
      setEligibleProviderOptions([]);
      setHasLoadedProviderOptions(true);
      setProviderError(fetchError instanceof Error ? fetchError.message : "Provider information couldn't be loaded. Please try again.");
    } finally {
      setIsLoadingProviders(false);
    }
  }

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

      const data = await getProductById(params.id);

      if (enterpriseFilterId && data.enterprise_id !== enterpriseFilterId) {
        setProduct(null);
        setLocationOptions([]);
        setLocationId("");
        setLocationError(null);
        setAccessDenied("This product belongs to another enterprise.");
        return;
      }

      setProduct(data);
      const shipping = normalizeProductShipping(data);
      setProductKind(shipping.product_kind);
      setShipsGlobally(shipping.ships_globally);
      setShippingCountries(shipping.shipping_countries ?? []);
      setProductName(data.product_name || "");
      setProductDescription(data.product_description || "");
      setProductCategory(data.product_category || "");
      setProductPrice(String(data.product_price ?? ""));
      setProductImages(data.product_images || "");
      setImageItems(parseProductImages(data.product_images || "").map((url, i) => ({ url, name: extractImageName(url, i) })));
      setSku(data.sku || "");
      setBarcodeUpc(data.barcode_upc || "");
      setWeight(String(data.weight ?? ""));
      setDimensions(data.dimensions || "");
      setSalePrice(String(data.sale_price ?? ""));
      setCostPrice(String(data.cost_price ?? ""));
      setTaxClass(normalizeProductTaxClass(data.tax_class));
      setStockQuantity(String(data.stock_quantity ?? ""));
      setLowStockAlertThreshold(String(data.low_stock_alert_threshold ?? ""));
      setStockManagement(normalizeOptionValue(data.stock_management ?? undefined, stockManagementOptions));
      setCurrency(normalizeOptionValue(data.currency ?? undefined, currencyOptions));
      setPublishStatus(normalizeOptionValue(data.publish_status ?? undefined, publishStatusOptions));
      setProductStatus(data.product_status !== false);
      setLocationId(data.location_id ?? "");
      setProviderUserId(data.provider_user_id ?? "");
      setProviderName(data.provider_name ?? "");
      setLocationError(null);
      void fetchLocations(data.enterprise_id, data.location_id ?? "");
      void fetchProviders();

      try {
        const attributes = await getDynamicAttributes("product", data.id);
        setCustomAttributes(attributes.map((attribute) => createAttributeRow(attribute)));
      } catch {
        setCustomAttributes([]);
      }
    } catch (fetchError) {
      setError("Product details couldn't be loaded. Please try again.");
      setProduct(null);
      setLocationOptions([]);
      setLocationId("");
      setLocationError(null);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void fetchProduct();
  }, [params.id]);

  async function handleSave() {
    const trimmedName = productName.trim();
    const trimmedDescription = productDescription.trim();
    const trimmedCategory = productCategory.trim();
    const parsedPrice = Number(productPrice);
    const trimmedSku = optionalText(sku);
    const trimmedBarcodeUpc = optionalText(barcodeUpc);
    const parsedWeight = optionalNumber(weight);
    const trimmedDimensions = optionalText(dimensions);
    const parsedSalePrice = optionalNumber(salePrice);
    const parsedCostPrice = optionalNumber(costPrice);
    const taxClassPayload = buildProductTaxClassPayload(taxClass, true);
    const parsedStockQuantity = optionalNumber(stockQuantity);
    const parsedLowStockAlertThreshold = optionalNumber(lowStockAlertThreshold);
    const trimmedStockManagement = optionalText(stockManagement);
    const trimmedCurrency = optionalText(currency);
    const trimmedPublishStatus = optionalText(publishStatus);
    const shippingValidation = validateProductShipping(
      productKind,
      shipsGlobally,
      shippingCountries,
      countryCatalogQuery.data?.map((country) => country.code),
    );

    if (!trimmedName || !trimmedDescription || !trimmedCategory || !Number.isFinite(parsedPrice)) {
      setError("Please complete all required product fields.");
      return;
    }

    if (!shippingValidation.valid) {
      setError(
        shippingValidation.error === "shippingCountriesRequired"
          ? taxClassT("shipping.shippingCountriesRequired")
          : shippingValidation.error,
      );
      return;
    }

    if (parsedPrice > 0) {
      if ((!taxClassesQuery.data || taxClassesQuery.isError || taxClassesQuery.isPending) && !taxClass.trim()) {
        setError("Tax requirements couldn't be checked. Try again before saving this paid product.");
        return;
      }
      if (taxClassesQuery.data?.require_tax_class && !taxClass.trim()) {
        setError("Choose a tax class before saving this paid product.");
        return;
      }
    }

    if (currenciesQuery.isPending || currenciesQuery.isError || !currenciesQuery.data || currencyOptions.length === 0) {
      setError("Available currencies couldn't be checked. Please try again before saving.");
      return;
    }

    if (trimmedCurrency && !currencyOptions.some((option) => option.value === trimmedCurrency)) {
      setError("Choose a currently available currency before saving.");
      return;
    }

    if (!params.id || isSubmitting) {
      return;
    }

    if (!product || accessDenied) {
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      await updateProduct(params.id, {
        enterprise_id: enterpriseFilterId ?? product.enterprise_id,
        product_name: trimmedName,
        product_description: trimmedDescription,
        product_category: trimmedCategory,
        product_price: parsedPrice,
        product_images: productImages.trim(),
        product_status: productStatus,
        ...shippingValidation.fields,
        location_id: locationId.trim() || null,
        provider_user_id: providerUserId.trim() || null,
        provider_name: providerName.trim() || null,
        sku: trimmedSku || null,
        barcode_upc: trimmedBarcodeUpc || null,
        weight: parsedWeight !== undefined ? parsedWeight : null,
        dimensions: trimmedDimensions || null,
        sale_price: parsedSalePrice !== undefined ? parsedSalePrice : null,
        cost_price: parsedCostPrice !== undefined ? parsedCostPrice : null,
        ...taxClassPayload,
        stock_quantity: parsedStockQuantity !== undefined ? parsedStockQuantity : null,
        low_stock_alert_threshold: parsedLowStockAlertThreshold !== undefined ? parsedLowStockAlertThreshold : null,
        stock_management: trimmedStockManagement || null,
        currency: trimmedCurrency || null,
        publish_status: trimmedPublishStatus || null,
      });

      const attributeOperations: Promise<unknown>[] = [];

      customAttributes.forEach((attribute) => {
        if (attribute.isDeleted) {
          if (attribute.id) {
            attributeOperations.push(deleteDynamicAttribute(attribute.id));
          }
          return;
        }

        const trimmedAttributeName = attribute.attribute_name.trim();
        const trimmedAttributeValue = attribute.attribute_value.trim();

        if (!trimmedAttributeName || !trimmedAttributeValue) {
          return;
        }

        if (attribute.id) {
          attributeOperations.push(
            updateDynamicAttribute(attribute.id, {
              attribute_name: trimmedAttributeName,
              attribute_value: trimmedAttributeValue,
              attribute_type: attribute.attribute_type === "image" ? "text" : attribute.attribute_type,
              ...(attribute.media && attribute.media.length > 0 ? { media: attribute.media } : {}),
            }),
          );
          return;
        }

        attributeOperations.push(
          createDynamicAttribute({
            entity_type: "product",
            entity_id: params.id,
            attribute_name: trimmedAttributeName,
            attribute_value: trimmedAttributeValue,
            attribute_type: attribute.attribute_type === "image" ? "text" : attribute.attribute_type,
            ...(attribute.media && attribute.media.length > 0 ? { media: attribute.media } : {}),
          }),
        );
      });

      const results = await Promise.allSettled(attributeOperations);
      const hasAttributeFailure = results.some((result) => result.status === "rejected");

      if (hasAttributeFailure) {
        setError("Product was updated, but some additional attributes could not be saved.");
        return;
      }

      router.push(listHref);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "The product couldn't be updated. Please check the details and try again.",
      );
    } finally {
      setIsSubmitting(false);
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

  if (error && !product) {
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

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href={`${detailHrefBase}/${params.id}`}
            className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border border-[#d7e5df] text-[#52736a]"
          >
            &larr;
          </Link>
          <div>
            <h2 className="text-2xl font-bold text-[#06201c]">Edit Product</h2>
            <p className="mt-1 text-sm text-[#52736a]">Update product details</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Link
            href={`${detailHrefBase}/${params.id}`}
            className="inline-flex h-12 items-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-bold text-[#1f6a58] shadow-sm"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSubmitting}
            className="inline-flex h-12 items-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm disabled:opacity-60"
          >
            {isSubmitting ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      <section className="mt-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <FieldLabel>Product Name*</FieldLabel>
            <input
              type="text"
              value={productName}
              onChange={(event) => setProductName(event.target.value)}
              className={inputClass()}
            />
          </label>

          <label className="block">
            <FieldLabel>Category*</FieldLabel>
            <select
              value={productCategory}
              onChange={(event) => setProductCategory(event.target.value)}
              className={inputClass()}
            >
              <option value="">Select category</option>
              {!hasCategoryOption(productCategory) && productCategory ? (
                <option value={productCategory}>{productCategory}</option>
              ) : null}
              {categoryOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <FieldLabel>Location</FieldLabel>
            <select
              value={locationId}
              onChange={(event) => setLocationId(event.target.value)}
              className={inputClass()}
              disabled={isLoadingLocations || locationOptions.length === 0}
            >
              <option value="">
                {isLoadingLocations
                  ? "Loading locations..."
                  : locationOptions.length === 0
                    ? "No locations available"
                    : "Select location"}
              </option>
              {locationOptions.map((location) => (
                <option key={location.id} value={location.id}>
                  {resolveLocationLabel(location)}
                </option>
              ))}
            </select>
            {locationError ? (
              <p className="mt-1.5 text-xs font-medium text-[#b42318]">{locationError}</p>
            ) : null}
          </label>

          <label className="block">
            <FieldLabel>Provider</FieldLabel>
            <select
              value={providerUserId}
              onChange={(event) => {
                const selected = providerOptionsForSelect.find(
                  (provider) => provider.userId === event.target.value,
                );
                setProviderUserId(event.target.value);
                setProviderName(selected?.fullName ?? "");
              }}
              className={inputClass()}
              disabled={isLoadingProviders || providerOptionsForSelect.length === 0}
            >
              <option value="">
                {isLoadingProviders
                  ? "Loading providers..."
                  : providerOptionsForSelect.length === 0
                    ? "No providers available"
                    : "Select provider"}
              </option>
              {providerOptionsForSelect.map((provider) => (
                <option key={provider.userId} value={provider.userId}>
                  {provider.fullName}
                </option>
              ))}
            </select>
            {providerError ? (
              <p className="mt-1.5 text-xs font-medium text-[#b42318]">
                {providerError === "PROVIDER_SUSPENDED"
                  ? taxClassT("shipping.providerSuspended")
                  : providerError === "ENTERPRISE_INACTIVE"
                    ? taxClassT("shipping.enterpriseInactive")
                    : providerError === "PROVIDER_NOT_APPROVED"
                      ? taxClassT("shipping.providerNotApproved")
                    : providerError === "PROVIDER_CHECK_UNAVAILABLE"
                      ? taxClassT("shipping.providerCheckUnavailable")
                      : providerError === "PROVIDER_FORBIDDEN"
                        ? taxClassT("shipping.providerForbidden")
                        : providerError === "ENTERPRISE_NOT_FOUND"
                          ? taxClassT("shipping.enterpriseNotFound")
                      : providerError}
                {providerError !== "PROVIDER_SUSPENDED" && providerError !== "ENTERPRISE_INACTIVE" && providerError !== "PROVIDER_NOT_APPROVED" ? (
                  <button type="button" onClick={() => void fetchProviders()} className="ml-2 font-semibold underline">
                    {taxClassT("shipping.retryEligibleProviders")}
                  </button>
                ) : null}
              </p>
            ) : null}
            {providerPreviouslyMissing && !providerError ? (
              <p className="mt-1.5 text-xs font-medium text-amber-800" role="status">
                {taxClassT("shipping.savedProviderNoLongerEligible")}
              </p>
            ) : null}
          </label>

          <label className="block md:col-span-2">
            <FieldLabel>Description*</FieldLabel>
            <textarea
              value={productDescription}
              onChange={(event) => setProductDescription(event.target.value)}
              className="mt-1.5 min-h-28 w-full resize-none rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
            />
          </label>

          <label className="block">
            <FieldLabel>Price*</FieldLabel>
            <input
              type="number"
              step="0.01"
              value={productPrice}
              onChange={(event) => setProductPrice(event.target.value)}
              className={inputClass()}
            />
          </label>

          <label className="block">
            <FieldLabel>Status*</FieldLabel>
            <select
              value={productStatus ? "Active" : "Inactive"}
              onChange={(event) => setProductStatus(event.target.value === "Active")}
              className={inputClass()}
            >
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </label>

          <ProductShippingFields
            productKind={productKind}
            shipsGlobally={shipsGlobally}
            shippingCountries={shippingCountries}
            translate={taxClassT}
            countryOptions={countryCatalogQuery.data}
            countryOptionsLoading={countryCatalogQuery.isPending}
            countryOptionsError={countryCatalogQuery.isError}
            onRetryCountryOptions={() => void countryCatalogQuery.refetch()}
            onProductKindChange={(value) => {
              setProductKind(value);
              if (value === "digital") {
                setShipsGlobally(true);
                setShippingCountries([]);
              }
            }}
            onShipsGloballyChange={(value) => {
              setShipsGlobally(value);
              if (value) setShippingCountries([]);
            }}
            onShippingCountriesChange={setShippingCountries}
          />

          <div className="block md:col-span-2">
            <FieldLabel>Product Media (Photos & Videos)</FieldLabel>
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDraggingImages(true);
              }}
              onDragLeave={() => setDraggingImages(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDraggingImages(false);
                void addImageFiles(Array.from(event.dataTransfer.files));
              }}
              className={`mt-1.5 rounded-2xl border border-dashed p-4 text-center transition-colors ${
                draggingImages ? "border-[#1f6a58] bg-[#eff8f3]" : "border-[#b8d1c7] bg-[#f9fcfa]"
              }`}
            >
              <p className="text-sm font-bold text-[#06201c]">Drag &amp; drop product media here</p>
              <p className="mt-1 text-xs text-[#52736a]">
                PNG or JPG up to 5MB each &middot; Up to {MAX_PRODUCT_IMAGES} images &middot; First image becomes primary
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex h-10 items-center rounded-full border border-[#d7e5df] bg-white px-4 text-sm font-semibold text-[#1f6a58] hover:bg-[#f4faf7]"
              >
                Browse Files
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={(event) => {
                  const files = Array.from(event.target.files ?? []);
                  event.target.value = "";
                  void addImageFiles(files);
                }}
              />
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={imageUrlDraft}
                onChange={(event) => setImageUrlDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addImageUrl();
                  }
                }}
                placeholder="Or paste an image URL (https://...)"
                aria-label="Image URL"
                className={inputClass()}
              />
              <button
                type="button"
                onClick={addImageUrl}
                className="inline-flex h-[46px] shrink-0 items-center justify-center rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#1f6a58] hover:bg-[#f4faf7]"
              >
                Add URL
              </button>
            </div>

            {imageItems.length > 0 ? (
              <>
                <div className="mt-3 grid gap-3 sm:grid-cols-4">
                  {imageItems.map((item, index) => (
                    <div key={`${item.url.slice(0, 32)}-${index}`} className="relative h-20 overflow-hidden rounded-xl border border-[#e1ebe6] bg-[#f8fafc]">
                      {isVideoMedia(item.url) ? (
                        <video src={item.url} muted preload="metadata" className="h-full w-full object-cover" />
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={item.url}
                          alt={item.name}
                          className="h-full w-full object-cover"
                          onError={(e) => { (e.currentTarget as HTMLElement).style.display = "none"; }}
                        />
                      )}
                      {isVideoMedia(item.url) && (
                        <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          Video
                        </span>
                      )}
                      {index === 0 && (
                        <span className="absolute bottom-1 left-1 rounded bg-[#1f6a58] px-1.5 py-0.5 text-[9px] font-bold text-white">Primary</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setImageItems((prev) => prev.filter((_, i) => i !== index))}
                        className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-xs font-bold text-[#b42318] shadow-sm transition-colors hover:bg-[#fff1f0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b42318]"
                        aria-label={`Remove ${item.name}`}
                        title="Remove image"
                      >
                        ✕
                      </button>
                      <div className="absolute bottom-0 left-0 right-0 bg-black/40 px-1 py-0.5">
                        <p className="truncate text-center text-[9px] font-medium text-white" title={item.name}>{item.name}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[#52736a]">
                  {imageItems.length} of {MAX_PRODUCT_IMAGES} images selected. The first image is the primary image.
                </p>
              </>
            ) : null}
          </div>
          <label className="block">
            <FieldLabel>SKU</FieldLabel>
            <input
              type="text"
              value={sku}
              onChange={(event) => setSku(event.target.value)}
              className={inputClass()}
            />
          </label>
          <label className="block">
            <FieldLabel>Barcode/UPC</FieldLabel>
            <input
              type="text"
              value={barcodeUpc}
              onChange={(event) => setBarcodeUpc(event.target.value)}
              className={inputClass()}
            />
          </label>
          <label className="block">
            <FieldLabel>Weight (kg)</FieldLabel>
            <input
              type="text"
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
              className={inputClass()}
            />
          </label>
          <label className="block md:col-span-2">
            <FieldLabel>Dimensions (L x W x H cm)</FieldLabel>
            <input
              type="text"
              value={dimensions}
              onChange={(event) => setDimensions(event.target.value)}
              className={inputClass()}
            />
          </label>
          <label className="block">
            <FieldLabel>Sale / Promo Price</FieldLabel>
            <input
              type="text"
              value={salePrice}
              onChange={(event) => setSalePrice(event.target.value)}
              className={inputClass()}
            />
          </label>
          <label className="block">
            <FieldLabel>Cost Price (internal)</FieldLabel>
            <input
              type="text"
              value={costPrice}
              onChange={(event) => setCostPrice(event.target.value)}
              className={inputClass()}
            />
          </label>
          <div>
            <label className="block">
              <FieldLabel>{taxClassT("fieldLabel")}{taxClassRequired ? " *" : ""}</FieldLabel>
              <select
                value={taxClass}
                disabled={taxClassesQuery.isPending || taxClassesQuery.isError}
                aria-describedby="edit-product-tax-class-help"
                onChange={(event) => setTaxClass(event.target.value)}
                className={inputClass()}
              >
                <option value="">{taxClassT("placeholder")}</option>
                {taxClassOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {taxClassesQuery.isPending ? <p role="status" className="mt-1 text-xs text-[#52736a]">{taxClassT("loading")}</p> : null}
            {taxClassesQuery.isError ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{taxClassT("loadFailed")} <button type="button" onClick={() => void taxClassesQuery.refetch()} className="underline">{taxClassT("retry")}</button></p> : null}
            <span id="edit-product-tax-class-help" className="mt-1 block text-xs text-[#52736a]">{taxClassT("explanation")}</span>
          </div>
          <label className="block">
            <FieldLabel>Stock Quantity</FieldLabel>
            <input
              type="text"
              value={stockQuantity}
              onChange={(event) => setStockQuantity(event.target.value)}
              className={inputClass()}
            />
          </label>
          <label className="block">
            <FieldLabel>Low Stock Alert Threshold</FieldLabel>
            <input
              type="text"
              value={lowStockAlertThreshold}
              onChange={(event) => setLowStockAlertThreshold(event.target.value)}
              className={inputClass()}
            />
          </label>
          <label className="block">
            <FieldLabel>Stock Management</FieldLabel>
            <select
              value={stockManagement}
              onChange={(event) =>
                setStockManagement(normalizeOptionValue(event.target.value, stockManagementOptions))
              }
              className={inputClass()}
            >
              <option value="">Select stock management</option>
              {stockManagementOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <FieldLabel>Currency</FieldLabel>
            <select
              value={currency}
              disabled={currenciesQuery.isPending || currenciesQuery.isError}
              onChange={(event) => setCurrency(normalizeOptionValue(event.target.value, currencyOptions))}
              className={inputClass()}
            >
              <option value="">Select currency</option>
              {currency && !currencyOptions.some((option) => option.value === currency) ? (
                <option value={currency} disabled>{currency} — currently unavailable</option>
              ) : null}
              {currencyOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {currenciesQuery.isPending ? <span role="status" className="mt-1 block text-xs text-[#52736a]">Loading available currencies...</span> : null}
            {currenciesQuery.isError ? <span role="alert" className="mt-1 block text-xs text-[#b42318]">Available currencies couldn't be loaded. <button type="button" onClick={() => void currenciesQuery.refetch()} className="underline">Try again</button></span> : null}
            {!currenciesQuery.isPending && !currenciesQuery.isError && currenciesQuery.data && currencyOptions.length === 0 ? <span role="alert" className="mt-1 block text-xs text-[#b42318]">No currencies are currently available. Contact your administrator.</span> : null}
          </label>
          <label className="block">
            <FieldLabel>Publish Status</FieldLabel>
            <select
              value={publishStatus}
              onChange={(event) =>
                setPublishStatus(normalizeOptionValue(event.target.value, publishStatusOptions))
              }
              className={inputClass()}
            >
              <option value="">Select publish status</option>
              {publishStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-bold text-[#06201c]">Additional Attributes</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Update custom attributes for this product.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setCustomAttributes((current) => [
                  ...current,
                  {
                    attribute_name: "",
                    attribute_value: "",
                    attribute_type: "text",
                  },
                ])
              }
              className="h-[46px] rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#1f6a58]"
            >
              + Add Attribute
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {customAttributes.length === 0 ? (
              <p className="text-sm text-[#52736a]">No additional attributes</p>
            ) : (
              customAttributes.map((attribute, index) => (
                <div
                  key={attribute.id || `new-${index}`}
                  className={`grid gap-3 rounded-2xl border p-4 lg:grid-cols-[1fr_1fr_180px_auto] ${
                    attribute.isDeleted
                      ? "border-[#f3d0cb] bg-[#fff6f5] opacity-75"
                      : "border-[#edf3f0] bg-[#f9fcfa]"
                  }`}
                >
                  <label className="block">
                    <FieldLabel>Attribute Name</FieldLabel>
                    <input
                      type="text"
                      value={attribute.attribute_name}
                      onChange={(event) =>
                        setCustomAttributes((current) =>
                          current.map((item) =>
                            item === attribute
                              ? { ...item, attribute_name: event.target.value, isDeleted: false }
                              : item,
                          ),
                        )
                      }
                      className={inputClass()}
                      disabled={attribute.isDeleted}
                      placeholder="Color"
                    />
                  </label>

                  <label className="block">
                    <FieldLabel>Attribute Value</FieldLabel>
                    <AttributeValueField
                      attributeType={attribute.attribute_type}
                      value={attribute.attribute_value}
                      disabled={attribute.isDeleted}
                      onChange={(next, media) =>
                        setCustomAttributes((current) =>
                          current.map((item) =>
                            item === attribute
                              ? { ...item, attribute_value: next, media: media ?? item.media, isDeleted: false }
                              : item,
                          ),
                        )
                      }
                    />
                  </label>

                  <label className="block">
                    <FieldLabel>Attribute Type</FieldLabel>
                    <select
                      className={inputClass()}
                      value={attribute.attribute_type}
                      onChange={(event) =>
                        setCustomAttributes((current) =>
                          current.map((item) =>
                            item === attribute
                              ? {
                                  ...item,
                                  attribute_type: event.target.value,
                                  attribute_value: "",
                                  media: [],
                                  isDeleted: false,
                                }
                              : item,
                          ),
                        )
                      }
                      disabled={attribute.isDeleted}
                    >
                      {ATTRIBUTE_TYPE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (attribute.id) {
                          setCustomAttributes((current) =>
                            current.map((item) =>
                              item === attribute
                                ? { ...item, isDeleted: !item.isDeleted }
                                : item,
                            ),
                          );
                          return;
                        }

                        setCustomAttributes((current) =>
                          current.filter((item) => item !== attribute),
                        );
                      }}
                      className={`h-[46px] rounded-full border px-4 text-sm font-semibold ${
                        attribute.isDeleted
                          ? "border-[#d7e5df] text-[#1f6a58]"
                          : "border-[#f3d0cb] text-[#b42318]"
                      }`}
                    >
                      {attribute.isDeleted ? "Undo Remove" : "Remove"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {error ? (
          <p role="alert" className="mt-4 text-sm font-semibold text-[#b42318]">{error}</p>
        ) : null}
      </section>
    </>
  );
}
