import { redirect } from "next/navigation";

export default function EnterpriseProductOrdersPage() {
  redirect("/admin/products?view=orders");
}