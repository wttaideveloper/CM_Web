/** Character groups supported by the guided personal-ID format builder. */
export type PersonalIdCharacterSet =
  | "uppercase_letters"
  | "digits"
  | "letters"
  | "letters_and_digits";

/** A bounded character group and accepted length range in an ID format. */
export interface PersonalIdPatternSegment {
  characterSet: PersonalIdCharacterSet;
  minLength: number;
  maxLength: number;
}

const CHARACTER_SET_PATTERNS: Record<PersonalIdCharacterSet, string> = {
  uppercase_letters: "[A-Z]",
  digits: "[0-9]",
  letters: "[A-Za-z]",
  letters_and_digits: "[A-Za-z0-9]",
};
const CHARACTER_SET_BY_PATTERN: Record<string, PersonalIdCharacterSet> = {
  "A-Z": "uppercase_letters",
  "0-9": "digits",
  "A-Za-z": "letters",
  "A-Za-z0-9": "letters_and_digits",
};

const PATTERN_SEGMENT_REGEX =
  /\[(A-Za-z0-9|A-Z|A-Za-z|0-9)\](?:\{(\d+)(?:,(\d+))?\})?/y;
const MAX_PATTERN_LENGTH = 256;
const MAX_SEGMENTS = 12;
const MAX_SEGMENT_LENGTH = 64;

/** Returns whether a pattern uses syntax with matching Python and JavaScript behavior. */
export function isPortablePersonalIdPattern(pattern: string): boolean {
  if (pattern.includes("(?P")) return false;

  for (let index = 0; index < pattern.length; index += 1) {
    if (pattern[index] !== "\\") continue;

    let end = index + 1;
    while (pattern[end] === "\\") end += 1;
    const backslashCount = end - index;
    if (
      backslashCount % 2 === 1 &&
      ["A", "Z", "z"].includes(pattern[end] ?? "")
    ) {
      return false;
    }
    index = end - 1;
  }

  return true;
}

/** Builds the backend-compatible regex for guided personal-ID format segments. */
export function buildPersonalIdPattern(
  segments: readonly PersonalIdPatternSegment[],
): string | null {
  if (segments.length > MAX_SEGMENTS) return null;

  const parts: string[] = [];
  for (const segment of segments) {
    const characterPattern = CHARACTER_SET_PATTERNS[segment.characterSet];
    if (
      !characterPattern ||
      !Number.isInteger(segment.minLength) ||
      !Number.isInteger(segment.maxLength) ||
      segment.minLength < 1 ||
      segment.maxLength < segment.minLength ||
      segment.maxLength > MAX_SEGMENT_LENGTH
    ) {
      return null;
    }

    parts.push(
      `${characterPattern}{${segment.minLength}${
        segment.minLength === segment.maxLength
          ? ""
          : `,${segment.maxLength}`
      }}`,
    );
  }

  const pattern = parts.join("");
  return pattern.length <= MAX_PATTERN_LENGTH ? pattern : null;
}

/** Parses guided-pattern expressions while leaving arbitrary regexes untouched. */
export function parsePersonalIdPattern(
  pattern: string | null | undefined,
): PersonalIdPatternSegment[] | null {
  const source = pattern?.trim() ?? "";
  if (!source) return [];
  if (source.length > MAX_PATTERN_LENGTH) return null;

  const unanchored = source.replace(/^\^/, "").replace(/\$$/, "");
  if (!unanchored) return null;
  const segments: PersonalIdPatternSegment[] = [];
  let position = 0;

  while (position < unanchored.length) {
    PATTERN_SEGMENT_REGEX.lastIndex = position;
    const match = PATTERN_SEGMENT_REGEX.exec(unanchored);
    if (!match || match.index !== position) return null;

    const characterSet = CHARACTER_SET_BY_PATTERN[match[1] ?? ""];
    if (!characterSet) return null;

    const minLength = Number(match[2] ?? 1);
    const maxLength = Number(match[3] ?? match[2] ?? 1);
    if (
      minLength < 1 ||
      maxLength < minLength ||
      maxLength > MAX_SEGMENT_LENGTH
    ) {
      return null;
    }

    segments.push({ characterSet, minLength, maxLength });
    if (segments.length > MAX_SEGMENTS) return null;
    position = PATTERN_SEGMENT_REGEX.lastIndex;
  }

  return segments;
}

/** Checks regex syntax and enforces a bounded pattern length before saving. */
export function isValidPersonalIdPattern(pattern: string): boolean {
  if (
    !pattern ||
    pattern.length > MAX_PATTERN_LENGTH ||
    !isPortablePersonalIdPattern(pattern)
  ) {
    return false;
  }
  try {
    new RegExp(`^(?:${pattern})$`);
    return true;
  } catch {
    return false;
  }
}

/** Checks an example only when its pattern uses the safe guided segment syntax. */
export function isPersonalIdExampleValid(
  pattern: string,
  example: string,
): boolean | null {
  if (!example.trim() || !parsePersonalIdPattern(pattern)) return null;

  try {
    return new RegExp(`^(?:${pattern})$`).test(example.trim().toUpperCase());
  } catch {
    return false;
  }
}
