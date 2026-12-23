import { describe, expect, it } from "vitest";
import {
  buildPersonalIdPattern,
  isPersonalIdExampleValid,
  isPortablePersonalIdPattern,
  isValidPersonalIdPattern,
  parsePersonalIdPattern,
} from "../id-pattern";

describe("personal ID format patterns", () => {
  it("builds and parses a segmented ID format", () => {
    const segments = [
      { characterSet: "uppercase_letters" as const, minLength: 5, maxLength: 5 },
      { characterSet: "digits" as const, minLength: 4, maxLength: 4 },
      { characterSet: "uppercase_letters" as const, minLength: 1, maxLength: 1 },
    ];
    const pattern = buildPersonalIdPattern(segments);

    expect(pattern).toBe("[A-Z]{5}[0-9]{4}[A-Z]{1}");
    expect(parsePersonalIdPattern(pattern)).toEqual(segments);
    expect(isPersonalIdExampleValid(pattern ?? "", "ABCDE1234F")).toBe(true);
    expect(isPersonalIdExampleValid(pattern ?? "", "ABCDE12345")).toBe(false);
  });

  it("reads legacy anchored patterns and leaves unsupported regexes for advanced mode", () => {
    expect(
      parsePersonalIdPattern("^[A-Z]{5}[0-9]{4}[A-Z]$"),
    ).toEqual([
      { characterSet: "uppercase_letters", minLength: 5, maxLength: 5 },
      { characterSet: "digits", minLength: 4, maxLength: 4 },
      { characterSet: "uppercase_letters", minLength: 1, maxLength: 1 },
    ]);
    expect(parsePersonalIdPattern("\\d{6}")).toBeNull();
    expect(parsePersonalIdPattern("^$")).toBeNull();
    expect(isPersonalIdExampleValid("\\d{6}", "123456")).toBeNull();
  });

  it("rejects out-of-range segments and invalid regular expressions", () => {
    expect(
      buildPersonalIdPattern([
        { characterSet: "digits", minLength: 5, maxLength: 4 },
      ]),
    ).toBeNull();
    expect(isValidPersonalIdPattern("[")).toBe(false);
    expect(isValidPersonalIdPattern("[A-Z]{5}")).toBe(true);
  });

  it("identifies Python-only ID regex syntax without rejecting escaped literals", () => {
    expect(isPortablePersonalIdPattern("\\A[A-Z]{5}\\Z")).toBe(false);
    expect(isPortablePersonalIdPattern("(?P<id>[A-Z]{5})")).toBe(false);
    expect(isPortablePersonalIdPattern("\\\\A")).toBe(true);
    expect(isValidPersonalIdPattern("\\A[A-Z]{5}\\Z")).toBe(false);
  });

  it("supports variable-length segments", () => {
    const segments = [
      {
        characterSet: "letters_and_digits" as const,
        minLength: 8,
        maxLength: 12,
      },
    ];

    expect(buildPersonalIdPattern(segments)).toBe("[A-Za-z0-9]{8,12}");
    expect(parsePersonalIdPattern("[A-Za-z0-9]{8,12}")).toEqual(segments);
  });
});
