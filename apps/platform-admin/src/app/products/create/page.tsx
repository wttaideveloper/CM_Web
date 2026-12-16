import { redirect } from "next/navigation";

/**
 * Super Admin product creation is not permitted. Merchant catalog changes are
 * made by the owning enterprise, so this route only redirects back to the
 * read-only global catalogue.
 */
export default function PlatformCreateProductPage() {
  redirect("/products");
}
