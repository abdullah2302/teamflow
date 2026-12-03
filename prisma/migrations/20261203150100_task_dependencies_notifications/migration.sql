-- Task dependency relationships and workspace notifications.
CREATE TYPE "NotificationType" AS ENUM (
    'TASK_ASSIGNED',
    'DEPENDENCY_UNBLOCKED',
    'DUE_SOON'
);

CREATE TABLE "TaskDependency" (
    "taskId" TEXT NOT NULL,
    "dependsOnId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskDependency_pkey" PRIMARY KEY ("taskId", "dependsOnId")
);

CREATE INDEX "TaskDependency_dependsOnId_idx"
    ON "TaskDependency"("dependsOnId");

CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "dedupeKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),
    "emailSentAt" TIMESTAMP(3),
    "emailError" TEXT,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Notification_dedupeKey_key"
    ON "Notification"("dedupeKey");

CREATE INDEX "Notification_memberId_readAt_createdAt_idx"
    ON "Notification"("memberId", "readAt", "createdAt");

CREATE INDEX "Notification_workspaceId_createdAt_idx"
    ON "Notification"("workspaceId", "createdAt");

ALTER TABLE "TaskDependency"
    ADD CONSTRAINT "TaskDependency_taskId_fkey"
    FOREIGN KEY ("taskId") REFERENCES "Task"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TaskDependency"
    ADD CONSTRAINT "TaskDependency_dependsOnId_fkey"
    FOREIGN KEY ("dependsOnId") REFERENCES "Task"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Notification"
    ADD CONSTRAINT "Notification_workspaceId_fkey"
    FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Notification"
    ADD CONSTRAINT "Notification_memberId_fkey"
    FOREIGN KEY ("memberId") REFERENCES "Member"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
