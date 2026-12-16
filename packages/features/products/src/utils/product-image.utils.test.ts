import { describe, it, expect } from "vitest";
import { parseProductImages, serializeProductImages } from "./product-image.utils";

describe("product-image.utils", () => {
  it("keeps a single Base64 data URL intact without splitting on internal comma", () => {
    const dataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDA";
    const result = parseProductImages(dataUrl);
    expect(result).toHaveLength(1);
    expect(result[0]).toBe(dataUrl);
  });

  it("correctly separates multiple Base64 data URLs", () => {
    const dataUrl1 = "data:image/jpeg;base64,/9j/4AAQSkZJRg";
    const dataUrl2 = "data:image/png;base64,iVBORw0KGgo";
    const combined = `${dataUrl1}, ${dataUrl2}`;
    const result = parseProductImages(combined);
    expect(result).toHaveLength(2);
    expect(result[0]).toBe(dataUrl1);
    expect(result[1]).toBe(dataUrl2);
  });

  it("correctly parses standard HTTP/HTTPS URLs", () => {
    const urls = "https://example.com/1.jpg, https://example.com/2.jpg";
    const result = parseProductImages(urls);
    expect(result).toHaveLength(2);
    expect(result[0]).toBe("https://example.com/1.jpg");
    expect(result[1]).toBe("https://example.com/2.jpg");
  });

  it("handles mixed Base64 data URLs and HTTPS URLs", () => {
    const combined = "data:image/jpeg;base64,/9j/4AAQ, https://example.com/pic.jpg";
    const result = parseProductImages(combined);
    expect(result).toHaveLength(2);
    expect(result[0]).toBe("data:image/jpeg;base64,/9j/4AAQ");
    expect(result[1]).toBe("https://example.com/pic.jpg");
  });
});