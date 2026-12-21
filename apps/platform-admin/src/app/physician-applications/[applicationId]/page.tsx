import { PhysicianReviewDetail } from "@/components/physician-onboarding/PhysicianReviewDetail";
import PlatformAdminShell from "@/components/PlatformAdminShell";

export default async function PhysicianApplicationDetailPage({
  params,
}: {
  params: Promise<{ applicationId: string }>;
}) {
  const { applicationId } = await params;
  return (
    <PlatformAdminShell>
      <PhysicianReviewDetail applicationId={applicationId} />
    </PlatformAdminShell>
  );
}
