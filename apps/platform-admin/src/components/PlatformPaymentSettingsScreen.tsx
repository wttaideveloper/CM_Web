"use client";

import PlatformGatewayStatusPanel from "./PlatformGatewayStatusPanel";
import PlatformPaymentPolicyPanel from "./PlatformPaymentPolicyPanel";
import PlatformServiceFeePolicyPanel from "./PlatformServiceFeePolicyPanel";
import PlatformCommissionOverridesPanel from "./PlatformCommissionOverridesPanel";

/** Renders Super Admin payment policy and gateway status settings. */
export default function PlatformPaymentSettingsScreen() {
  return (
    <div className="space-y-5">
      <PlatformPaymentPolicyPanel />
      <PlatformServiceFeePolicyPanel />
      <PlatformCommissionOverridesPanel />
      <PlatformGatewayStatusPanel />
    </div>
  );
}
