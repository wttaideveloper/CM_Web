"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { getTaxClassCatalog, listCurrencies } from "@ihp/commerce";

import { createDynamicAttribute } from "@ihp/attributes";
import { getEnterpriseLocations, getEnterprises } from "@ihp/enterprises";
import { formatCurrency } from "@ihp/shared";

import { createProduct, uploadProductMedia } from "../services/product.service";
import type { DynamicAttributeMedia } from "@ihp/attributes";
import { PRODUCT_CATEGORY_OPTIONS } from "../constants/product-category-options";
import { buildProductTaxClassPayload, getProductTaxClassOptions } from "../product-tax-class";
import { parseProductImages, serializeProductImages, extractImageName, extractMediaName, MAX_PRODUCT_IMAGES, MAX_PRODUCT_IMAGE_BYTES, MAX_PRODUCT_VIDEO_BYTES, isVideoMedia, type ProductImageItem } from "../utils/product-image.utils";
import type { ProductCreateScreenProps, ProductProviderOption } from "../types/product-screen-config.types";
import { clearProductCreateDraft, getProductCreateDraft, productCreateDraftKey, saveProductCreateDraft } from "../product-create-draft-memory";
import type { ProductKind } from "../types/product.types";
import { validateProductShipping } from "../utils/product-shipping";
import { ProductShippingFields } from "../components/ProductShippingFields";

const tabs = ["Product Info", "Pricing", "Images", "Review"];

type EnterpriseOption = {
  id: string;
  business_legal_name?: string | null;
  business_short_name?: string | null;
};

type LocationOption = {
  id: string;
  location_name?: string | null;
  city?: string | null;
  state?: string | null;
};

type CustomAttributeRow = {
  id: string;
  attribute_name: string;
  attribute_value: string;
  attribute_type: string;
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
  onChange: (next: string, media?: DynamicAttributeMedia[]) => void;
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

function resolveOptionValue(value: string, options: { value: string; label: string }[]) {
  const normalized = value.trim().toLowerCase();
  const match = options.find(
    (option) =>
      option.value.toLowerCase() === normalized || option.label.toLowerCase() === normalized,
  );

  return match?.value ?? "";
}

function resolveOptionLabel(value: string, options: { value: string; label: string }[]) {
  return options.find((option) => option.value === value)?.label || value || "Not provided";
}

function createAttributeRow(): CustomAttributeRow {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    attribute_name: "",
    attribute_value: "",
    attribute_type: "text",
    media: [],
  };
}

export default function ProductCreateScreen({
  mode = "super-admin",
  redirectTo,
  enterpriseId: ownerEnterpriseId,
  enterpriseName: ownerEnterpriseName,
  tenantId: ownerTenantId,
  enterprisesLoader = getEnterprises,
  enterpriseLocationsLoader = getEnterpriseLocations,
  providerOptionsLoader,
  countryOptionsLoader,
}: ProductCreateScreenProps = {}) {
  const { t: taxClassT } = useTranslation("productTaxClass");
  const router = useRouter();
  const isEnterpriseAdmin = mode === "enterprise-admin";
  const currenciesQuery = useQuery({ queryKey: ["product-currencies"], queryFn: () => listCurrencies(), retry: false, staleTime: 30_000 });
  const countryCatalogQuery = useQuery({
    queryKey: ["commerce-country-catalog"],
    queryFn: () => countryOptionsLoader ? countryOptionsLoader() : Promise.resolve([]),
    enabled: Boolean(countryOptionsLoader),
    retry: false,
    staleTime: 300_000,
  });
  const currencyOptions = currenciesQuery.data?.items?.filter((currency) => currency.is_active).map((currency) => ({ value: currency.code, label: currency.code })) ?? [];
  const draftKey = productCreateDraftKey(mode, ownerTenantId, ownerEnterpriseId);
  const [restoredDraft] = useState(() => draftKey ? getProductCreateDraft(draftKey) : null);
  const hydratedDraftKey = useRef(restoredDraft && draftKey ? draftKey : null);
  const skipDraftSaveForKey = useRef<string | null>(null);
  const [activeTab, setActiveTab] = useState(restoredDraft?.activeTab ?? tabs[0]);
  const [enterpriseId, setEnterpriseId] = useState(() =>
    restoredDraft?.enterpriseId ?? (isEnterpriseAdmin ? ownerEnterpriseId ?? "" : ""),
  );
  const [productName, setProductName] = useState(restoredDraft?.productName ?? "");
  const [productDescription, setProductDescription] = useState(restoredDraft?.productDescription ?? "");
  const [productCategory, setProductCategory] = useState(restoredDraft?.productCategory ?? "Equipment");
  const [productPrice, setProductPrice] = useState(restoredDraft?.productPrice ?? "");
  const [productImages, setProductImages] = useState(restoredDraft?.productImages ?? "");
  const [imageItems, setImageItems] = useState<ProductImageItem[]>(() =>
    parseProductImages(restoredDraft?.productImages ?? "").map((url, i) => ({ url, name: extractImageName(url, i) })),
  );
  const [imageUrlDraft, setImageUrlDraft] = useState("");
  const [draggingImages, setDraggingImages] = useState(false);

  useEffect(() => {
    setProductImages(serializeProductImages(imageItems.map((img) => img.url)));
  }, [imageItems]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [locationId, setLocationId] = useState(restoredDraft?.locationId ?? "");
  const [providerUserId, setProviderUserId] = useState(restoredDraft?.providerUserId ?? "");
  const [providerName, setProviderName] = useState(restoredDraft?.providerName ?? "");
  const [sku, setSku] = useState(restoredDraft?.sku ?? "");
  const [barcodeUpc, setBarcodeUpc] = useState(restoredDraft?.barcodeUpc ?? "");
  const [weight, setWeight] = useState(restoredDraft?.weight ?? "");
  const [dimensions, setDimensions] = useState(restoredDraft?.dimensions ?? "");
  const [salePrice, setSalePrice] = useState(restoredDraft?.salePrice ?? "");
  const [costPrice, setCostPrice] = useState(restoredDraft?.costPrice ?? "");
  const [taxClass, setTaxClass] = useState(restoredDraft?.taxClass ?? "");
  const taxClassesQuery = useQuery({ queryKey: ["commerce-tax-class-catalog"], queryFn: () => getTaxClassCatalog(), retry: false, staleTime: 30_000 });
  const taxClassOptions = getProductTaxClassOptions(taxClassesQuery.data?.items ?? [], taxClass, taxClassT("unavailableCurrent"));
  const taxClassRequired = taxClassesQuery.data?.require_tax_class === true && Number(productPrice) > 0;
  const [stockQuantity, setStockQuantity] = useState(restoredDraft?.stockQuantity ?? "");
  const [lowStockAlertThreshold, setLowStockAlertThreshold] = useState(restoredDraft?.lowStockAlertThreshold ?? "");
  const [stockManagement, setStockManagement] = useState(restoredDraft?.stockManagement ?? "");
  const [currency, setCurrency] = useState(restoredDraft?.currency ?? "");
  const [publishStatus, setPublishStatus] = useState(restoredDraft?.publishStatus ?? "");
  const [productKind, setProductKind] = useState<ProductKind>(restoredDraft?.productKind ?? "physical");
  const [shipsGlobally, setShipsGlobally] = useState(restoredDraft?.shipsGlobally ?? true);
  const [shippingCountries, setShippingCountries] = useState<string[]>(restoredDraft?.shippingCountries ?? []);
  const [customAttributes, setCustomAttributes] = useState<CustomAttributeRow[]>(restoredDraft?.customAttributes ?? []);
  const [enterpriseOptions, setEnterpriseOptions] = useState<EnterpriseOption[]>([]);
  const [locationOptions, setLocationOptions] = useState<LocationOption[]>([]);
  const [providerOptions, setProviderOptions] = useState<ProductProviderOption[]>([]);
  const [isLoadingProviders, setIsLoadingProviders] = useState(false);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [isLoadingEnterprises, setIsLoadingEnterprises] = useState(true);
  const [isLoadingLocations, setIsLoadingLocations] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const previousEnterpriseId = useRef(enterpriseId);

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

  useEffect(() => {
    if (!draftKey || !isEnterpriseAdmin || hydratedDraftKey.current === draftKey) return;
    const draft = getProductCreateDraft(draftKey);
    hydratedDraftKey.current = draftKey;
    if (!draft) return;
    skipDraftSaveForKey.current = draftKey;
    setActiveTab(draft.activeTab);
    setEnterpriseId(draft.enterpriseId);
    setProductName(draft.productName);
    setProductDescription(draft.productDescription);
    setProductCategory(draft.productCategory);
    setProductPrice(draft.productPrice);
    setProductImages(draft.productImages);
    setImageItems(parseProductImages(draft.productImages).map((url, i) => ({ url, name: extractImageName(url, i) })));
    setLocationId(draft.locationId);
    setProviderUserId(draft.providerUserId);
    setProviderName(draft.providerName);
    setSku(draft.sku);
    setBarcodeUpc(draft.barcodeUpc);
    setWeight(draft.weight);
    setDimensions(draft.dimensions);
    setSalePrice(draft.salePrice);
    setCostPrice(draft.costPrice);
    setTaxClass(draft.taxClass);
    setStockQuantity(draft.stockQuantity);
    setLowStockAlertThreshold(draft.lowStockAlertThreshold);
    setStockManagement(draft.stockManagement);
    setCurrency(draft.currency);
    setPublishStatus(draft.publishStatus);
    setProductKind(draft.productKind);
    setShipsGlobally(draft.shipsGlobally);
    setShippingCountries(draft.shippingCountries);
    setCustomAttributes(draft.customAttributes);
  }, [draftKey, isEnterpriseAdmin]);
  useEffect(() => {
    if (!draftKey || !isEnterpriseAdmin) return;
    if (hydratedDraftKey.current !== draftKey) return;
    if (skipDraftSaveForKey.current === draftKey) {
      skipDraftSaveForKey.current = null;
      return;
    }
    saveProductCreateDraft(draftKey, {
      activeTab, enterpriseId, productName, productDescription, productCategory, productPrice,
      productImages, locationId, providerUserId, providerName, sku, barcodeUpc, weight,
      dimensions, salePrice, costPrice, taxClass, stockQuantity, lowStockAlertThreshold,
      stockManagement, currency, publishStatus, customAttributes, productKind, shipsGlobally, shippingCountries,
    });
  }, [activeTab, barcodeUpc, costPrice, currency, customAttributes, dimensions, draftKey, enterpriseId, isEnterpriseAdmin, locationId, lowStockAlertThreshold, productCategory, productDescription, productImages, productKind, productName, productPrice, providerName, providerUserId, publishStatus, salePrice, shippingCountries, shipsGlobally, sku, stockManagement, stockQuantity, taxClass, weight]);
  const selectedEnterprise = enterpriseOptions.find((enterprise) => enterprise.id === enterpriseId);
  const parsedReviewPrice = Number(productPrice);
  const reviewCustomAttributes = customAttributes.filter(
    (attribute) => attribute.attribute_name.trim() && attribute.attribute_value.trim(),
  );
  const reviewTaxClass = resolveOptionLabel(taxClass, taxClassOptions);
  const reviewStockManagement = resolveOptionLabel(stockManagement, stockManagementOptions);
  const reviewCurrency = resolveOptionLabel(currency, currencyOptions);
  const reviewPublishStatus = resolveOptionLabel(publishStatus, publishStatusOptions);
  const selectedLocation = locationOptions.find((location) => location.id === locationId);
  const isReviewComplete =
    Boolean(enterpriseId.trim()) &&
    Boolean(productName.trim()) &&
    Boolean(productDescription.trim()) &&
    Boolean(productCategory.trim()) &&
    Number.isFinite(parsedReviewPrice);
  const reviewProductPrice =
    productPrice.trim() && Number.isFinite(parsedReviewPrice)
      ? formatCurrency(parsedReviewPrice, currency)
      : "Not provided";
  const reviewEnterpriseName =
    (isEnterpriseAdmin
      ? ownerEnterpriseName || "Unnamed Enterprise"
      : selectedEnterprise?.business_legal_name ||
        selectedEnterprise?.business_short_name ||
        "Unnamed Enterprise");
  const reviewLocationName = selectedLocation
    ? [
        selectedLocation.location_name?.trim(),
        [selectedLocation.city, selectedLocation.state].filter(Boolean).join(", "),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  async function fetchEnterprises() {
    if (isEnterpriseAdmin) {
      if (!ownerEnterpriseId) {
        setEnterpriseOptions([]);
        setEnterpriseId("");
        setError("No enterprise is linked to this organization yet.");
        setIsLoadingEnterprises(false);
        return;
      }

      setEnterpriseOptions([
        {
          id: ownerEnterpriseId,
          business_legal_name: ownerEnterpriseName,
          business_short_name: ownerEnterpriseName,
        },
      ]);
      setEnterpriseId(ownerEnterpriseId);
      setIsLoadingEnterprises(false);
      return;
    }

    try {
      setIsLoadingEnterprises(true);
      setError(null);

      const data = await enterprisesLoader();
      setEnterpriseOptions(data);
      setEnterpriseId((current) => current || data[0]?.id || "");
    } catch (fetchError) {
      setError("Enterprise information couldn't be loaded. Please try again.");
      setEnterpriseOptions([]);
    } finally {
      setIsLoadingEnterprises(false);
    }
  }

  async function fetchLocations(nextEnterpriseId: string) {
    if (!nextEnterpriseId) {
      setLocationOptions([]);
      setLocationId("");
      setLocationError(null);
      return;
    }

    try {
      setIsLoadingLocations(true);
      setLocationError(null);
      setLocationOptions([]);

      const data = await enterpriseLocationsLoader(nextEnterpriseId);
      setLocationOptions(data);
    } catch (fetchError) {
      setLocationOptions([]);
      setLocationError("Location information couldn't be loaded. Please try again.");
    } finally {
      setIsLoadingLocations(false);
    }
  }

  async function fetchProviders() {
    if (!isEnterpriseAdmin || !providerOptionsLoader) {
      setProviderOptions([]);
      return;
    }

    try {
      setIsLoadingProviders(true);
      setProviderError(null);
      const providers = await providerOptionsLoader(enterpriseId.trim());
      setProviderOptions(providers);
      if (!providerUserId && providers.length === 1 && providers[0].businessType === "individual_provider") {
        setProviderUserId(providers[0].userId);
        setProviderName(providers[0].fullName);
      }
    } catch (fetchError) {
      setProviderOptions([]);
      setProviderError(fetchError instanceof Error ? fetchError.message : "Provider information couldn't be loaded. Please try again.");
    } finally {
      setIsLoadingProviders(false);
    }
  }

  useEffect(() => {
    void fetchEnterprises();
  }, [isEnterpriseAdmin, ownerEnterpriseId, ownerEnterpriseName]);

  useEffect(() => {
    if (previousEnterpriseId.current !== enterpriseId) {
      previousEnterpriseId.current = enterpriseId;
      setLocationId("");
    }
    void fetchLocations(enterpriseId.trim());
  }, [enterpriseId]);

  useEffect(() => {
    const resolvedEnterpriseId = enterpriseId.trim();
    if (!isEnterpriseAdmin || !providerOptionsLoader || !resolvedEnterpriseId) {
      setProviderOptions([]);
      setProviderError(null);
      setProviderUserId("");
      setProviderName("");
      setIsLoadingProviders(false);
      return;
    }

    let cancelled = false;
    setIsLoadingProviders(true);
    setProviderOptions([]);
    setProviderError(null);
    setProviderUserId("");
    setProviderName("");

    void providerOptionsLoader(resolvedEnterpriseId)
      .then((providers) => {
        if (!cancelled) {
          setProviderOptions(providers);
          if (providers.length === 1 && providers[0].businessType === "individual_provider") {
            setProviderUserId(providers[0].userId);
            setProviderName(providers[0].fullName);
          }
        }
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setProviderOptions([]);
          setProviderError(fetchError instanceof Error ? fetchError.message : "Provider information couldn't be loaded. Please try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProviders(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isEnterpriseAdmin, providerOptionsLoader, enterpriseId]);

  async function handleSubmit(saveAsDraft = false) {
    const trimmedEnterpriseId = enterpriseId.trim();
    const trimmedTenantId = ownerTenantId?.trim();
    const trimmedProductName = productName.trim();
    const trimmedProductDescription = productDescription.trim();
    const trimmedProductCategory = productCategory.trim();
    const parsedProductPrice = Number(productPrice);
    const trimmedSku = optionalText(sku);
    const trimmedBarcodeUpc = optionalText(barcodeUpc);
    const parsedWeight = optionalNumber(weight);
    const trimmedDimensions = optionalText(dimensions);
    const parsedSalePrice = optionalNumber(salePrice);
    const parsedCostPrice = optionalNumber(costPrice);
    const taxClassPayload = buildProductTaxClassPayload(taxClass);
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

    if (
      !trimmedEnterpriseId ||
      !trimmedProductName ||
      !trimmedProductDescription ||
      !trimmedProductCategory ||
      !Number.isFinite(parsedProductPrice) ||
      (isEnterpriseAdmin && !trimmedTenantId)
    ) {
      setError(saveAsDraft ? "Complete the required product details before saving this draft." : "Please complete all required product fields.");
      return;
    }

    if (!shippingValidation.valid) {
      setError(
        shippingValidation.error === "shippingCountriesRequired"
          ? taxClassT("shipping.shippingCountriesRequired")
          : shippingValidation.error,
      );
      setActiveTab("Product Info");
      return;
    }

    const isDraft = saveAsDraft || trimmedPublishStatus?.toLowerCase() === "draft";
    if (!isDraft && parsedProductPrice > 0) {
      if ((!taxClassesQuery.data || taxClassesQuery.isError || taxClassesQuery.isPending) && !taxClass.trim()) {
        setError("Tax requirements couldn't be checked. Try again before publishing this paid product.");
        setActiveTab("Pricing");
        return;
      }
      if (taxClassesQuery.data?.require_tax_class && !taxClass.trim()) {
        setError("Choose a tax class before publishing this paid product.");
        setActiveTab("Pricing");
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

    if (isSubmitting) {
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const createdProduct = await createProduct({
        ...(isEnterpriseAdmin && trimmedTenantId ? { tenant_id: trimmedTenantId } : {}),
        enterprise_id: trimmedEnterpriseId,
        ...(locationId.trim() ? { location_id: locationId.trim() } : {}),
        ...(providerUserId.trim() ? { provider_user_id: providerUserId.trim() } : {}),
        ...(providerName.trim() ? { provider_name: providerName.trim() } : {}),
        product_name: trimmedProductName,
        product_description: trimmedProductDescription,
        product_category: trimmedProductCategory,
        product_price: parsedProductPrice,
        product_images: productImages.trim(),
        product_status: true,
        ...shippingValidation.fields,
        ...(trimmedSku ? { sku: trimmedSku } : {}),
        ...(trimmedBarcodeUpc ? { barcode_upc: trimmedBarcodeUpc } : {}),
        ...(parsedWeight !== undefined ? { weight: parsedWeight } : {}),
        ...(trimmedDimensions ? { dimensions: trimmedDimensions } : {}),
        ...(parsedSalePrice !== undefined ? { sale_price: parsedSalePrice } : {}),
        ...(parsedCostPrice !== undefined ? { cost_price: parsedCostPrice } : {}),
        ...taxClassPayload,
        ...(parsedStockQuantity !== undefined ? { stock_quantity: parsedStockQuantity } : {}),
        ...(parsedLowStockAlertThreshold !== undefined
          ? { low_stock_alert_threshold: parsedLowStockAlertThreshold }
          : {}),
        ...(trimmedStockManagement ? { stock_management: trimmedStockManagement } : {}),
        ...(trimmedCurrency ? { currency: trimmedCurrency } : {}),
        ...(saveAsDraft ? { publish_status: "draft" } : trimmedPublishStatus ? { publish_status: trimmedPublishStatus } : {}),
      });

      const attributesToSave = customAttributes
        .filter(
          (attribute) => attribute.attribute_name.trim() && attribute.attribute_value.trim(),
        )
        .map((attribute) =>
          createDynamicAttribute({
            entity_type: "product",
            entity_id: createdProduct.id,
            attribute_name: attribute.attribute_name.trim(),
            attribute_value: attribute.attribute_value.trim(),
            attribute_type: attribute.attribute_type === "image" ? "text" : attribute.attribute_type,
            ...(attribute.media && attribute.media.length > 0 ? { media: attribute.media } : {}),
          }),
        );

      if (attributesToSave.length > 0) {
        try {
          await Promise.all(attributesToSave);
        } catch {
          setError("Product was created, but some additional attributes could not be saved.");
          await new Promise((resolve) => setTimeout(resolve, 900));
        }
      }

      if (draftKey) clearProductCreateDraft(draftKey);
      router.push(redirectTo || (isEnterpriseAdmin ? "/admin/products" : "/products"));
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "The product couldn't be created. Please check the details and try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            aria-label="Back"
            onClick={() => router.push(redirectTo || (isEnterpriseAdmin ? "/admin/products" : "/products"))}
            className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border border-[#d7e5df] text-[#52736a]"
          >
            &larr;
          </button>
          <div>
            <h2 className="text-2xl font-bold text-[#06201c]">Create Product</h2>
            <p className="mt-1 text-sm text-[#52736a]">
              Add a new product to the marketplace
            </p>
          </div>
        </div>
        <button type="button" onClick={() => void handleSubmit(true)} disabled={isSubmitting} className="h-12 rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#52736a] disabled:cursor-not-allowed disabled:opacity-60">
          Save Draft
        </button>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto rounded-2xl border border-[#e1ebe6] bg-white p-2 shadow-sm">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`h-10 whitespace-nowrap rounded-xl px-4 text-sm font-bold ${
              activeTab === tab
                ? "bg-[#e9f4ee] text-[#1f6a58]"
                : "text-[#52736a] hover:bg-[#f4faf7]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <section className="mt-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        {activeTab === "Product Info" ? (
          <>
            <div className="mb-4">
              <h3 className="text-lg font-bold text-[#06201c]">Product Information</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Enter marketplace details and product identifiers.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <FieldLabel>Product Name*</FieldLabel>
                <input
                  type="text"
                  placeholder="Premium Yoga Mat"
                  value={productName}
                  onChange={(event) => setProductName(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <label className="block">
                <FieldLabel>Category*</FieldLabel>
                <select
                  className={inputClass()}
                  value={productCategory}
                  onChange={(event) => setProductCategory(event.target.value)}
                >
                  {PRODUCT_CATEGORY_OPTIONS.map(
                    (option) => (
                      <option key={option}>{option}</option>
                    ),
                  )}
                </select>
              </label>
              <label className="block">
                <FieldLabel>Enterprise*</FieldLabel>
                {isEnterpriseAdmin ? (
                  <input
                    type="text"
                    value={ownerEnterpriseName || "Unnamed Enterprise"}
                    readOnly
                    className={inputClass()}
                  />
                ) : (
                  <select
                    className={inputClass()}
                    value={enterpriseId}
                    onChange={(event) => setEnterpriseId(event.target.value)}
                    disabled={isLoadingEnterprises || enterpriseOptions.length === 0}
                  >
                    <option value="">
                      {isLoadingEnterprises ? "Loading enterprises..." : "Select enterprise"}
                    </option>
                    {enterpriseOptions.map((enterprise) => (
                      <option key={enterprise.id} value={enterprise.id}>
                        {enterprise.business_legal_name ||
                          enterprise.business_short_name ||
                          "Unnamed Enterprise"}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <label className="block">
                <FieldLabel>Location</FieldLabel>
                <select
                  className={inputClass()}
                  value={locationId}
                  onChange={(event) => setLocationId(event.target.value)}
                  disabled={
                    !enterpriseId.trim() ||
                    isLoadingLocations ||
                    locationOptions.length === 0 ||
                    Boolean(locationError)
                  }
                >
                  <option value="">
                    {!enterpriseId.trim()
                      ? "Select enterprise first"
                      : isLoadingLocations
                        ? "Loading locations..."
                        : locationOptions.length === 0
                          ? "No locations available"
                          : "Select location"}
                  </option>
                  {locationOptions.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.location_name ||
                        [location.city, location.state].filter(Boolean).join(", ") ||
                        "Unnamed Location"}
                    </option>
                  ))}
                </select>
                {locationError ? (
                  <p className="mt-1.5 text-xs font-medium text-[#b42318]">{locationError}</p>
                ) : null}
              </label>
              {isEnterpriseAdmin ? (
                <label className="block">
                  <FieldLabel>Provider</FieldLabel>
                  <select
                    className={inputClass()}
                    value={providerUserId}
                    onChange={(event) => {
                      const selected = providerOptions.find(
                        (provider) => provider.userId === event.target.value,
                      );
                      setProviderUserId(event.target.value);
                      setProviderName(selected?.fullName ?? "");
                    }}
                    disabled={isLoadingProviders || providerOptions.length === 0}
                  >
                    <option value="">
                      {isLoadingProviders
                        ? "Loading providers..."
                        : providerOptions.length === 0
                          ? "No providers available"
                          : "Select provider"}
                    </option>
                    {providerOptions.map((provider) => (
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
                </label>
              ) : null}
              <label className="block">
                <FieldLabel>SKU</FieldLabel>
                <input
                  type="text"
                  placeholder="PYM-001"
                  value={sku}
                  onChange={(event) => setSku(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <label className="block">
                <FieldLabel>Barcode/UPC</FieldLabel>
                <input
                  type="text"
                  placeholder="012345678905"
                  value={barcodeUpc}
                  onChange={(event) => setBarcodeUpc(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <label className="block">
                <FieldLabel>Weight (kg)</FieldLabel>
                <input
                  type="text"
                  placeholder="1.2"
                  value={weight}
                  onChange={(event) => setWeight(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <label className="block md:col-span-2">
                <FieldLabel>Dimensions (L x W x H cm)</FieldLabel>
                <input
                  type="text"
                  placeholder="183 x 61 x 0.6"
                  value={dimensions}
                  onChange={(event) => setDimensions(event.target.value)}
                  className={inputClass()}
                />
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
              <label className="block md:col-span-2">
                <FieldLabel>Description*</FieldLabel>
                <textarea
                  placeholder="Describe product benefits, materials, and use cases."
                  value={productDescription}
                  onChange={(event) => setProductDescription(event.target.value)}
                  className="mt-1.5 min-h-24 w-full resize-none rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                />
              </label>
            </div>
          </>
        ) : null}

        {activeTab === "Pricing" ? (
          <>
            <div className="mb-4">
              <h3 className="text-lg font-bold text-[#06201c]">Pricing &amp; Inventory</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Configure product pricing, tax, and stock controls.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <FieldLabel>Base Price*</FieldLabel>
                <input
                  type="text"
                  placeholder="89.99"
                  value={productPrice}
                  onChange={(event) => setProductPrice(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <label className="block">
                <FieldLabel>Sale / Promo Price</FieldLabel>
                <input
                  type="text"
                  placeholder="79.99 (optional)"
                  value={salePrice}
                  onChange={(event) => setSalePrice(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <label className="block">
                <FieldLabel>Cost Price (internal)</FieldLabel>
                <input
                  type="text"
                  placeholder="32.00"
                  value={costPrice}
                  onChange={(event) => setCostPrice(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <div>
                <label className="block">
                  <FieldLabel>{taxClassT("fieldLabel")}{taxClassRequired ? " *" : ""}</FieldLabel>
                  <select
                    className={inputClass()}
                    value={taxClass}
                    disabled={taxClassesQuery.isPending || taxClassesQuery.isError}
                    aria-describedby="create-product-tax-class-help"
                    onChange={(event) => setTaxClass(event.target.value)}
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
                <span id="create-product-tax-class-help" className="mt-1 block text-xs text-[#52736a]">{taxClassT("explanation")}</span>
              </div>
              <label className="block">
                <FieldLabel>Stock Quantity</FieldLabel>
                <input
                  type="text"
                  placeholder="100"
                  value={stockQuantity}
                  onChange={(event) => setStockQuantity(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <label className="block">
                <FieldLabel>Low Stock Alert Threshold</FieldLabel>
                <input
                  type="text"
                  placeholder="10"
                  value={lowStockAlertThreshold}
                  onChange={(event) => setLowStockAlertThreshold(event.target.value)}
                  className={inputClass()}
                />
              </label>
              <label className="block">
                <FieldLabel>Stock Management</FieldLabel>
                <select
                  className={inputClass()}
                  value={stockManagement}
                  onChange={(event) =>
                    setStockManagement(
                      resolveOptionValue(event.target.value, stockManagementOptions),
                    )
                  }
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
                  className={inputClass()}
                  value={currency}
                  disabled={currenciesQuery.isPending || currenciesQuery.isError}
                  onChange={(event) => setCurrency(resolveOptionValue(event.target.value, currencyOptions))}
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
            </div>
          </>
        ) : null}

        {activeTab === "Images" ? (
          <>
            <div className="mb-4">
              <h3 className="text-lg font-bold text-[#06201c]">Product Media (Photos & Videos)</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Upload marketplace-ready product photos and videos.
              </p>
            </div>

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
              className={`rounded-2xl border border-dashed p-6 text-center transition-colors ${
                draggingImages ? "border-[#1f6a58] bg-[#eff8f3]" : "border-[#b8d1c7] bg-[#f9fcfa]"
              }`}
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8f6ee] text-[#1f6a58]">
                <svg
                  aria-hidden="true"
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M12 16V4m0 0-4 4m4-4 4 4"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M4 16v3h16v-3"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <p className="mt-3 text-sm font-bold text-[#06201c]">
                Drag &amp; drop product media here
              </p>
              <p className="mt-1 text-sm text-[#52736a]">
                Images (PNG, JPG, WEBP) up to 5MB &middot; Videos (MP4, WEBM, MOV) up to 25MB &middot; Up to 10 items &middot; First
                image becomes primary
              </p>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="mt-4 h-[46px] rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#1f6a58]">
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

            <div className="mt-4">
              <FieldLabel>Add image by URL</FieldLabel>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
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
                  placeholder="https://example.com/product.jpg or .mp4"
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
                <p className="mt-2 text-xs text-[#52736a]">
                  {imageItems.length} of {MAX_PRODUCT_IMAGES} images selected. The first image is the primary image.
                </p>
              ) : null}
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-3 md:grid-cols-4">
              {imageItems.map((item, index) => (
                <div
                  key={`${item.url.slice(0, 32)}-${index}`}
                  className="group relative overflow-hidden rounded-xl border border-[#e1ebe6] bg-[#f8fafc] shadow-xs"
                >
                  <div className="relative h-24 w-full">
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
                      <span className="absolute bottom-1 left-1 rounded bg-[#1f6a58] px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs">
                        Primary
                      </span>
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
                  </div>
                  <div className="p-1.5">
                    <p className="truncate text-center text-xs font-medium text-[#52736a]" title={item.name}>
                      {item.name}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {activeTab === "Review" ? (
          <>
            <div className="mb-4">
              <h3 className="text-lg font-bold text-[#06201c]">Review &amp; Publish</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Confirm product details before publishing.
              </p>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1fr_0.8fr]">
              <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    ["Product Name", productName.trim() || "Not provided"],
                    ["Category", productCategory.trim() || "Not provided"],
                    ["Enterprise", reviewEnterpriseName],
                    ["Location", reviewLocationName || "Not selected"],
                    ["Price", reviewProductPrice],
                    ["Stock", stockQuantity ? String(stockQuantity) : "0"],
                    ["Status", isReviewComplete ? "Ready to publish" : "Incomplete"],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                        {label}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#06201c]">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                    Additional Attributes
                  </p>
                  {reviewCustomAttributes.length === 0 ? (
                    <p className="mt-2 text-sm text-[#52736a]">No additional attributes</p>
                  ) : (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {reviewCustomAttributes.map((attribute) => (
                        <div key={attribute.id} className="rounded-xl bg-[#f9fcfa] p-3">
                          <p className="text-sm font-bold text-[#06201c]">
                            {attribute.attribute_name.trim()}
                          </p>
                          <p className="mt-1 text-sm text-[#52736a]">
                            {attribute.attribute_value.trim()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 rounded-2xl border border-[#e1ebe6] bg-white p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                      Product Media ({parseProductImages(productImages).length})
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("Images")}
                      className="text-xs font-semibold text-[#1f6a58] hover:underline"
                    >
                      Edit Images →
                    </button>
                  </div>

                  {parseProductImages(productImages).length === 0 ? (
                    <p className="mt-2 text-sm text-[#52736a]">No images uploaded</p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-3">
                      {parseProductImages(productImages).map((url, index) => (
                        <div
                          key={`${url.slice(0, 32)}-${index}`}
                          className="relative h-20 w-20 overflow-hidden rounded-xl border border-[#e1ebe6] bg-[#f8fafc] shadow-xs"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt={`Review preview ${index + 1}`} className="h-full w-full object-cover" />
                          {index === 0 && (
                            <span className="absolute bottom-1 left-1 rounded bg-[#1f6a58] px-1.5 py-0.5 text-[9px] font-bold text-white">
                              Primary
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                      Tax Class
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#06201c]">{reviewTaxClass}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                      Stock Management
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#06201c]">
                      {reviewStockManagement}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                      Currency
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#06201c]">{reviewCurrency}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                      Publish Status
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#06201c]">
                      {reviewPublishStatus}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#edf3f0] bg-white p-5">
                <h4 className="text-base font-bold text-[#06201c]">
                  All fields complete
                </h4>
                <p className="mt-2 text-sm leading-5 text-[#52736a]">
                  Product is ready to publish to the marketplace.
                </p>
                <label className="mt-4 block">
                  <FieldLabel>Publish Status</FieldLabel>
                  <select
                    className={inputClass()}
                  value={publishStatus}
                  onChange={(event) =>
                    setPublishStatus(resolveOptionValue(event.target.value, publishStatusOptions))
                  }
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
            </div>
          </>
        ) : null}

        <div className="mt-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-bold text-[#06201c]">Additional Attributes</h3>
              <p className="mt-1 text-sm text-[#52736a]">
                Add optional custom attributes for this product.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCustomAttributes((current) => [...current, createAttributeRow()])}
              className="h-[46px] rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#1f6a58]"
            >
              + Add Attribute
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {customAttributes.length === 0 ? (
              <p className="text-sm text-[#52736a]">No additional attributes</p>
            ) : (
              customAttributes.map((attribute) => (
                <div
                  key={attribute.id}
                  className="grid gap-3 rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 lg:grid-cols-[1fr_1fr_180px_auto]"
                >
                  <label className="block">
                    <FieldLabel>Attribute Name</FieldLabel>
                    <input
                      type="text"
                      placeholder="Color"
                      value={attribute.attribute_name}
                      onChange={(event) =>
                        setCustomAttributes((current) =>
                          current.map((item) =>
                            item.id === attribute.id
                              ? { ...item, attribute_name: event.target.value }
                              : item,
                          ),
                        )
                      }
                      className={inputClass()}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Attribute Value</FieldLabel>
                    <AttributeValueField
                      attributeType={attribute.attribute_type}
                      value={attribute.attribute_value}
                      onChange={(next, media) =>
                        setCustomAttributes((current) =>
                          current.map((item) =>
                            item.id === attribute.id
                              ? { ...item, attribute_value: next, media: media ?? item.media }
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
                            item.id === attribute.id
                              ? { ...item, attribute_type: event.target.value, attribute_value: "", media: [] }
                              : item,
                          ),
                        )
                      }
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
                      onClick={() =>
                        setCustomAttributes((current) => current.filter((item) => item.id !== attribute.id))
                      }
                      className="h-[46px] rounded-full border border-[#f3d0cb] px-4 text-sm font-semibold text-[#b42318]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {error ? (
          <div role="alert" className="mt-4 rounded-2xl border border-[#f3d0cb] bg-[#fff6f5] px-4 py-3 text-sm text-[#b42318]">
            {error}
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-3 border-t border-[#edf3f0] pt-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => void handleSubmit(true)} disabled={isSubmitting} className="h-[46px] rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#52736a] disabled:cursor-not-allowed disabled:opacity-60">
            Save Draft
          </button>
          <button
            type="button"
            onClick={() =>
              activeTab === "Review"
                ? void handleSubmit()
                : setActiveTab(tabs[Math.min(tabs.indexOf(activeTab) + 1, tabs.length - 1)])
            }
            disabled={isSubmitting}
            className="h-[46px] rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-70"
          >
            {activeTab === "Review"
              ? isSubmitting
                ? "Publishing..."
                : "Publish Product"
              : "Continue →"}
          </button>
        </div>
      </section>
    </>
  );
}
