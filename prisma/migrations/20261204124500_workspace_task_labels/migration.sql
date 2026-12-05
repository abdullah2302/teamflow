CREATE TYPE "LabelColor" AS ENUM ('VIOLET', 'BLUE', 'LIME', 'AMBER', 'ROSE', 'SLATE');

CREATE TABLE "WorkspaceLabel" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" "LabelColor" NOT NULL DEFAULT 'VIOLET',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkspaceLabel_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TaskLabelAssignment" (
    "taskId" TEXT NOT NULL,
    "labelId" TEXT NOT NULL,

    CONSTRAINT "TaskLabelAssignment_pkey" PRIMARY KEY ("taskId", "labelId")
);

CREATE UNIQUE INDEX "WorkspaceLabel_workspaceId_name_key"
    ON "WorkspaceLabel"("workspaceId", "name");
CREATE INDEX "WorkspaceLabel_workspaceId_idx"
    ON "WorkspaceLabel"("workspaceId");
CREATE INDEX "TaskLabelAssignment_labelId_idx"
    ON "TaskLabelAssignment"("labelId");

ALTER TABLE "WorkspaceLabel"
    ADD CONSTRAINT "WorkspaceLabel_workspaceId_fkey"
    FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TaskLabelAssignment"
    ADD CONSTRAINT "TaskLabelAssignment_taskId_fkey"
    FOREIGN KEY ("taskId") REFERENCES "Task"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TaskLabelAssignment"
    ADD CONSTRAINT "TaskLabelAssignment_labelId_fkey"
    FOREIGN KEY ("labelId") REFERENCES "WorkspaceLabel"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
