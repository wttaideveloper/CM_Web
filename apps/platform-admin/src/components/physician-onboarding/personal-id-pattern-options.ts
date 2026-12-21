import type { PersonalIdCharacterSet } from "@ihp/physician-onboarding/id-pattern";

/** Localized options available in the guided personal-ID format builder. */
export const PERSONAL_ID_CHARACTER_SET_OPTIONS = [
  {
    value: "uppercase_letters",
    labelKey: "setup.patternCharacters.uppercase",
    singularLabelKey: "setup.patternCharacters.uppercaseSingular",
  },
  {
    value: "digits",
    labelKey: "setup.patternCharacters.digits",
    singularLabelKey: "setup.patternCharacters.digitSingular",
  },
  {
    value: "letters",
    labelKey: "setup.patternCharacters.letters",
    singularLabelKey: "setup.patternCharacters.letterSingular",
  },
  {
    value: "letters_and_digits",
    labelKey: "setup.patternCharacters.lettersAndDigits",
    singularLabelKey: "setup.patternCharacters.letterOrDigitSingular",
  },
] as const satisfies readonly {
  value: PersonalIdCharacterSet;
  labelKey: string;
  singularLabelKey: string;
}[];
