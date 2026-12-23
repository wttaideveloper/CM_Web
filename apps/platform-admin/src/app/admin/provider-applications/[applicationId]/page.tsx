import { redirect } from "next/navigation";

export default async function LegacyProviderApplicationPage({
  params,
}: {
  params: Promise<{ applicationId: string }>;
}) {
  const { applicationId } = await params;
  redirect(`/physician-applications/${encodeURIComponent(applicationId)}`);
}
