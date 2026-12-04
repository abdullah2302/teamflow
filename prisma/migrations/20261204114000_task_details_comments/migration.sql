ALTER TABLE "Task"
    ADD COLUMN "description" TEXT NOT NULL DEFAULT '';

ALTER TABLE "ActivityLog"
    ADD COLUMN "taskId" TEXT;

CREATE INDEX "ActivityLog_taskId_createdAt_idx"
    ON "ActivityLog"("taskId", "createdAt");

CREATE TABLE "TaskComment" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskComment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TaskComment_taskId_createdAt_idx"
    ON "TaskComment"("taskId", "createdAt");

ALTER TABLE "TaskComment"
    ADD CONSTRAINT "TaskComment_taskId_fkey"
    FOREIGN KEY ("taskId") REFERENCES "Task"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
