"use client";

import { ShortId } from "@ihp/ui";

import { resolveEnterpriseCustomerDisplay, type EnterpriseCustomerRecord } from "../lib/enterprise-customer-display";

/** Displays the best customer label available without exposing an ID unless no name or email exists. */
export default function EnterpriseCustomerDisplay({ record, fallback }: { record: EnterpriseCustomerRecord; fallback: string }) {
  const customer = resolveEnterpriseCustomerDisplay(record);
  if (!customer) return fallback;
  return customer.kind === "id" ? <ShortId value={customer.value} /> : customer.value;
}
