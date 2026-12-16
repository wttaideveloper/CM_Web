"use client";

import CurrentEnterpriseGuard from "@/components/CurrentEnterpriseGuard";
import EnterpriseAgreementsScreen from "@/components/EnterpriseAgreementsScreen";

/** Finance agreements route for Enterprise Admin. */
export default function EnterpriseFinanceAgreementsPage() {
  return (
    <CurrentEnterpriseGuard>
      {() => <EnterpriseAgreementsScreen />}
    </CurrentEnterpriseGuard>
  );
}
