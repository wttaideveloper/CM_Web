"use client";

import { useTranslation } from "react-i18next";
import type { CountryRuleInput } from "@ihp/physician-onboarding/types";

type CountryRuleFlagFields = Pick<
  CountryRuleInput,
  | "active"
  | "requires_expiry"
  | "requires_license_document"
  | "requires_identity_document"
  | "requires_personal_id"
>;

/** Props for country-level activation and document requirements. */
interface CountryRuleFlagsProps {
  value: CountryRuleFlagFields;
  onChange: (value: Partial<CountryRuleFlagFields>) => void;
}

/** Renders the activation and requirement toggles for a country rule. */
export function CountryRuleFlags({ value, onChange }: CountryRuleFlagsProps) {
  const { t } = useTranslation("physicianOnboarding");

  return (
    <div className="space-y-3">
      <div className="space-y-0.5">
        <label className="flex items-center gap-2 text-sm font-medium text-[#06201c]">
          <input
            type="checkbox"
            checked={value.active}
            onChange={(event) => onChange({ active: event.target.checked })}
          />
          {t("common.active")}
        </label>
        <p className="pl-6 text-xs text-[#52736a]">{t("setup.help.flagActive")}</p>
      </div>
      <div className="space-y-0.5">
        <label className="flex items-center gap-2 text-sm font-medium text-[#06201c]">
          <input
            type="checkbox"
            checked={value.requires_expiry}
            onChange={(event) =>
              onChange({ requires_expiry: event.target.checked })
            }
          />
          {t("setup.requiresExpiry")}
        </label>
        <p className="pl-6 text-xs text-[#52736a]">{t("setup.help.flagRequiresExpiry")}</p>
      </div>
      <div className="space-y-0.5">
        <label className="flex items-center gap-2 text-sm font-medium text-[#06201c]">
          <input
            type="checkbox"
            checked={value.requires_license_document}
            onChange={(event) =>
              onChange({ requires_license_document: event.target.checked })
            }
          />
          {t("setup.requiresLicenseDoc")}
        </label>
        <p className="pl-6 text-xs text-[#52736a]">{t("setup.help.flagRequiresLicenseDoc")}</p>
      </div>
      <div className="space-y-0.5">
        <label className="flex items-center gap-2 text-sm font-medium text-[#06201c]">
          <input
            type="checkbox"
            checked={value.requires_identity_document}
            onChange={(event) =>
              onChange({ requires_identity_document: event.target.checked })
            }
          />
          {t("setup.requiresIdentityDoc")}
        </label>
        <p className="pl-6 text-xs text-[#52736a]">{t("setup.help.flagRequiresIdentityDoc")}</p>
      </div>
      <div className="space-y-0.5">
        <label className="flex items-center gap-2 text-sm font-medium text-[#06201c]">
          <input
            type="checkbox"
            checked={value.requires_personal_id}
            onChange={(event) =>
              onChange({ requires_personal_id: event.target.checked })
            }
          />
          {t("setup.requiresPersonalId")}
        </label>
        <p className="pl-6 text-xs text-[#52736a]">{t("setup.help.flagRequiresPersonalId")}</p>
      </div>
    </div>
  );
}
