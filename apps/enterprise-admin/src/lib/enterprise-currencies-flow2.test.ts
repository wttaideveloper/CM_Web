import { describe, expect, it } from "vitest";

import { CommerceApiError } from "@ihp/commerce";

import { getEnterpriseCurrencyErrorKey } from "./enterprise-currencies";

describe("Enterprise currency error mapping", () => {
  it("maps backend currency restriction, inactive currency, and not-found failures", () => {
    expect(getEnterpriseCurrencyErrorKey(new CommerceApiError(422, "Not allowed", { code: "CURRENCY_NOT_ALLOWED" }))).toBe("currencyNotAllowed");
    expect(getEnterpriseCurrencyErrorKey(new CommerceApiError(422, "The currency EUR is not supported"))).toBe("inactiveCurrencyRequest");
    expect(getEnterpriseCurrencyErrorKey(new CommerceApiError(404, "Not found"))).toBe("currencySettingsNotFound");
    expect(getEnterpriseCurrencyErrorKey(new Error("network error"))).toBe("paymentCurrencySaveFailed");
  });
});
