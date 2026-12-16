export type EnterpriseNavigationIcon =
  | "dashboard"
  | "building"
  | "details"
  | "package"
  | "service"
  | "calendar"
  | "training"
  | "program"
  | "chart"
  | "finance"
  | "settings";

export type EnterpriseNavigationOwner = "enterprise-admin" | "shell";

export type EnterpriseNavigationItem = {
  label: string;
  href: string;
  icon: EnterpriseNavigationIcon;
  owner: EnterpriseNavigationOwner;
  activeMatch?: "prefix" | "exact" | "never";
};

export type EnterpriseNavigationGroup = {
  title: string;
  items: readonly EnterpriseNavigationItem[];
};

export const enterpriseNavigationGroups: readonly EnterpriseNavigationGroup[] = [
  {
    title: "MY ENTERPRISE",
    items: [
      { label: "Dashboard", href: "/admin/dashboard", icon: "dashboard", owner: "enterprise-admin" },
      {
        label: "My Enterprise",
        href: "/admin/enterprise",
        icon: "building",
        owner: "enterprise-admin",
        activeMatch: "exact",
      },
      { label: "Analytics", href: "/admin/analytics", icon: "chart", owner: "enterprise-admin" },
    ],
  },
  {
    title: "MY LISTINGS",
    items: [
      { label: "My Products", href: "/admin/products", icon: "package", owner: "enterprise-admin" },
      { label: "My Services", href: "/admin/services", icon: "service", owner: "enterprise-admin" },
      { label: "My Events", href: "/admin/events", icon: "calendar", owner: "enterprise-admin" },
      { label: "My Trainings", href: "/admin/trainings", icon: "training", owner: "enterprise-admin" },
      { label: "Calendar", href: "/admin/calendar", icon: "calendar", owner: "enterprise-admin" },
    ],
  },
  {
    title: "FINANCE",
    items: [
      { label: "Payments", href: "/admin/finance/payments", icon: "finance", owner: "enterprise-admin" },
      { label: "Refunds", href: "/admin/finance/refunds", icon: "finance", owner: "enterprise-admin" },
      { label: "Invoices", href: "/admin/finance/invoices", icon: "finance", owner: "enterprise-admin" },
      { label: "Settlements", href: "/admin/finance/settlements", icon: "finance", owner: "enterprise-admin" },
      { label: "Agreements", href: "/admin/finance/agreements", icon: "finance", owner: "enterprise-admin" },
      { label: "Subscriptions", href: "/admin/finance/subscriptions", icon: "finance", owner: "enterprise-admin" },
      { label: "Coupons", href: "/admin/finance/coupons", icon: "finance", owner: "enterprise-admin" },
      { label: "Reports", href: "/admin/finance/reports", icon: "chart", owner: "enterprise-admin" },
      { label: "Tax Profile", href: "/admin/finance/tax-profile", icon: "finance", owner: "enterprise-admin" },
    ],
  },
  {
    title: "CONTENT MANAGEMENT",
    items: [
      { label: "My Posts", href: "/admin/my-blogs", icon: "details", owner: "enterprise-admin" },
    ],
  },
  {
    title: "ACCOUNT",
    items: [
      { label: "Settings", href: "/admin/settings", icon: "settings", owner: "enterprise-admin" },
      {
        label: "Edit Enterprise",
        href: "/admin/enterprise/edit",
        icon: "details",
        owner: "enterprise-admin",
        activeMatch: "exact",
      },
    ],
  },
];
