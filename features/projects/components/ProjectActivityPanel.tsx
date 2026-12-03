import { getActivityLog } from "@/features/projects/queries";
import { ActivityList } from "@/features/overview/components/ActivityList";

/**
 * Audit trail panel for the project page. Reads the real ActivityLog table
 * (who, what, when) written by every task Server Action.
 */
export async function ProjectActivityPanel({ workspace }: { workspace: string }) {
  const items = await getActivityLog(workspace);
  return (
    <div className="sticker overflow-hidden">
      <h3 className="font-display border-line border-b-2 px-5 py-4 text-lg font-extrabold">
        Activity log
      </h3>
      <ActivityList items={items} />
    </div>
  );
}
