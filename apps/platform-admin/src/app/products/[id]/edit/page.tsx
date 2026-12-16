import { redirect } from "next/navigation";

/**
 * Super Admin product editing is not permitted. Merchant catalog changes are
 * made by the owning enterprise, so this route only redirects back to the
 * read-only global catalogue.
 */
export default function PlatformEditProductPage() {
  redirect("/products");
}
