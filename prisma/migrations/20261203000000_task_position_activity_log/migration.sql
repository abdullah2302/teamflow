-- Position inside a column, so drag and drop can save the order.
ALTER TABLE "Task" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

-- Audit trail: who changed what, when.
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "workspace" TEXT NOT NULL,
    "project" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ActivityLog_workspace_createdAt_idx" ON "ActivityLog"("workspace", "createdAt");

CREATE INDEX "Task_projectId_status_position_idx" ON "Task"("projectId", "status", "position");
