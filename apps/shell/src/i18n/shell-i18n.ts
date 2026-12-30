import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import shellEnglish from "./locales/en/shell";
import { enterpriseEventsEnglish } from "@ihp/enterprise-events";
import { enterpriseTrainingsEnglish } from "@ihp/enterprise-trainings";
import { productTaxClassEnglish } from "@ihp/products";
import { groupChatSpeechEnglish } from "@ihp/messaging/locales/en";
import { platformConfigurationEnglish } from "@ihp/platform-configuration/locales/en";
import physicianOnboardingEnglish from "@ihp/physician-onboarding/locales/en/physicianOnboarding.json";
import enterpriseOnboardingEnglish from "./locales/en/enterprise-onboarding";
import { onboardingFormsEnglish } from "@ihp/onboarding-forms";

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: {
      en: {
        shell: shellEnglish,
        enterpriseEvents: enterpriseEventsEnglish,
        enterpriseTrainings: enterpriseTrainingsEnglish,
        productTaxClass: productTaxClassEnglish,
        groupChatSpeech: groupChatSpeechEnglish,
        platformConfiguration: platformConfigurationEnglish,
        physicianOnboarding: physicianOnboardingEnglish,
        enterpriseOnboarding: enterpriseOnboardingEnglish,
        onboardingForms: onboardingFormsEnglish,
      },
    },
    lng: "en",
    fallbackLng: "en",
    defaultNS: "shell",
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
}

i18n.addResourceBundle("en", "enterpriseEvents", enterpriseEventsEnglish, true, true);
i18n.addResourceBundle("en", "enterpriseTrainings", enterpriseTrainingsEnglish, true, true);
i18n.addResourceBundle("en", "productTaxClass", productTaxClassEnglish, true, true);
i18n.addResourceBundle("en", "groupChatSpeech", groupChatSpeechEnglish, true, true);
i18n.addResourceBundle("en", "enterpriseOnboarding", enterpriseOnboardingEnglish, true, true);
i18n.addResourceBundle("en", "onboardingForms", onboardingFormsEnglish, true, true);
i18n.addResourceBundle("en", "platformConfiguration", platformConfigurationEnglish, true, true);
i18n.addResourceBundle("en", "physicianOnboarding", physicianOnboardingEnglish, true, true);

export default i18n;
