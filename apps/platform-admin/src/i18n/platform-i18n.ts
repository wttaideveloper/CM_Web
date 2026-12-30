import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";

import platformEnglish from "./locales/en/platform";
import platformTaxRulesEnglish from "./locales/en/platform-tax-rules";
import { productTaxClassEnglish } from "@ihp/products";
import { platformConfigurationEnglish } from "@ihp/platform-configuration/locales/en";
import physicianOnboardingEnglish from "@ihp/physician-onboarding/locales/en/physicianOnboarding.json";
import { onboardingFormsEnglish } from "@ihp/onboarding-forms";

// Keep Platform Admin's namespace isolated from any other app using the i18next singleton.
const platformI18n = createInstance();
export const platformI18nReady = platformI18n.use(initReactI18next).init({
  resources: { en: { platform: platformEnglish, platformConfiguration: platformConfigurationEnglish, productTaxClass: productTaxClassEnglish, platformTaxRules: platformTaxRulesEnglish, physicianOnboarding: physicianOnboardingEnglish, onboardingForms: onboardingFormsEnglish } },
  lng: "en",
  fallbackLng: "en",
  defaultNS: "platform",
  initAsync: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export default platformI18n;
