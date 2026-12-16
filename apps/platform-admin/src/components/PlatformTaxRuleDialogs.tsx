"use client";

import { ConfirmationDialog } from "@ihp/ui";
import { useTranslation } from "react-i18next";
import type { TaxRuleResponse } from "@ihp/commerce";
import { TAX_RULE_APPLIES_TO } from "./platform-tax-rule-editor";
import { friendlyTaxClassLabel } from "./stripe-tax-code-catalog";

interface PlatformTaxRuleDialogsProps {
  deactivationRule: TaxRuleResponse | null;
  deactivationPending: boolean;
  deactivationError: string | null;
  saveOpen: boolean;
  savePending: boolean;
  saveError: string | null;
  editing: boolean;
  name: string;
  taxType: string;
  country: string;
  state: string;
  rate: string;
  appliesTo: string;
  condition: string;
  onCancelDeactivation: () => void;
  onConfirmDeactivation: () => void;
  onCancelSave: () => void;
  onConfirmSave: () => void;
}

export default function PlatformTaxRuleDialogs(props: PlatformTaxRuleDialogsProps) {
  const { t } = useTranslation("platformTaxRules");
  return (
    <>
      <ConfirmationDialog
        open={props.deactivationRule !== null}
        title={t("rules.confirmDeactivateTitle")}
        description={props.deactivationRule ? t("rules.confirmDeactivateDescription", { name: props.deactivationRule.name }) : ""}
        confirmLabel={t("rules.disable")}
        destructive
        pending={props.deactivationPending}
        error={props.deactivationError}
        onCancel={props.onCancelDeactivation}
        onConfirm={props.onConfirmDeactivation}
      />
      <ConfirmationDialog
        open={props.saveOpen}
        title={t(props.editing ? "rules.confirmEditTitle" : "rules.confirmCreateTitle")}
        description={t(props.editing ? "rules.confirmEditDescription" : "rules.confirmCreateDescription", {
          name: props.name.trim(),
          taxType: t(`rules.taxTypes.${props.taxType}`),
          country: props.country,
          state: props.state.trim() || t("rules.allStates"),
          rate: props.rate.trim(),
          appliesTo: TAX_RULE_APPLIES_TO.includes(props.appliesTo as typeof TAX_RULE_APPLIES_TO[number])
            ? t(`rules.applicability.${props.appliesTo}`)
            : friendlyTaxClassLabel(props.appliesTo),
          condition: t(`rules.conditions.${props.condition}`),
        })}
        confirmLabel={t(props.editing ? "rules.confirmUpdate" : "rules.confirmCreate")}
        pending={props.savePending}
        error={props.saveError}
        onCancel={props.onCancelSave}
        onConfirm={() => { if (!props.savePending) props.onConfirmSave(); }}
      />
    </>
  );
}
