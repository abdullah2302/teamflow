import { getProjectActivityLog } from "@/features/projects/queries";
import { ActivityList } from "@/features/overview/components/ActivityList";

/**
 * Project-scoped audit trail, rendered on the activity route.
 */
export async function ProjectActivityPanel({
  workspace,
  projectSlug,
}: {
  workspace: string;
  projectSlug: string;
}) {
  const items = await getProjectActivityLog(workspace, projectSlug);
  return (
    <div className="sticker overflow-hidden">
      <ActivityList items={items} />
    </div>
  );
}
