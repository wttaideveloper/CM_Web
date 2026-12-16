"use client";

import CurrentEnterpriseGuard from "@/components/CurrentEnterpriseGuard";
import EnterpriseSubscriptionsScreen from "@/components/EnterpriseSubscriptionsScreen";

/** Hosts subscription administration in the authenticated Enterprise context. */
export default function EnterpriseFinanceSubscriptionsPage() {
  return (
    <CurrentEnterpriseGuard>
      {({ enterpriseId }) => <EnterpriseSubscriptionsScreen enterpriseId={enterpriseId} />}
    </CurrentEnterpriseGuard>
  );
}
