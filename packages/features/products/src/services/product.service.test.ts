import { afterEach, describe, expect, it, vi } from "vitest";
import { createProduct, getProductById, getProducts, searchProducts } from "./product.service";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("product service", () => {
  it("forwards display currency and buyer country for collection, detail, and search reads", async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) =>
      new Response(
        JSON.stringify(String(input).includes("/products/product-id?")
          ? {
              id: "product-id",
              enterprise_id: "enterprise-id",
              product_name: "Product",
              product_description: "Description",
              product_category: "Other",
              product_price: 10,
              product_images: "",
              product_status: true,
            }
          : { items: [] }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await getProducts({ display_currency: "EUR", country: "IN" });
    await getProductById("product-id", { display_currency: "EUR", country: "IN" });
    await searchProducts({ query: "mat", display_currency: "EUR", country: "IN" });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/v1/products/?display_currency=EUR&country=IN",
      "/api/v1/products/product-id?display_currency=EUR&country=IN",
      "/api/v1/search/products?query=mat&display_currency=EUR&country=IN",
    ]);
  });

  it("keeps backend unknown-country validation details available to the form", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        detail: [{ msg: "Value error, Unknown countries: ZZ" }],
      }), { status: 422, headers: { "content-type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(createProduct({
      enterprise_id: "enterprise-id",
      product_name: "Product",
      product_description: "Description",
      product_category: "Other",
      product_price: 10,
      product_images: "",
      product_status: true,
    })).rejects.toThrow("Unknown countries: ZZ");
  });
});
