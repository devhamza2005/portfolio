-- CreateEnum
CREATE TYPE "RoadmapStageStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED');

-- CreateTable
CREATE TABLE "roadmap_projects" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "projectId" TEXT,
    "techs" TEXT[],
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roadmap_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roadmap_stages" (
    "id" TEXT NOT NULL,
    "roadmapProjectId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "status" "RoadmapStageStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "description" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "roadmap_stages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roadmap_projects_key_key" ON "roadmap_projects"("key");

-- CreateIndex
CREATE INDEX "roadmap_projects_visible_order_idx" ON "roadmap_projects"("visible", "order");

-- CreateIndex
CREATE INDEX "roadmap_projects_projectId_idx" ON "roadmap_projects"("projectId");

-- CreateIndex
CREATE INDEX "roadmap_stages_roadmapProjectId_order_idx" ON "roadmap_stages"("roadmapProjectId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "roadmap_stages_roadmapProjectId_stage_key" ON "roadmap_stages"("roadmapProjectId", "stage");

-- AddForeignKey
ALTER TABLE "roadmap_projects" ADD CONSTRAINT "roadmap_projects_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmap_stages" ADD CONSTRAINT "roadmap_stages_roadmapProjectId_fkey" FOREIGN KEY ("roadmapProjectId") REFERENCES "roadmap_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
