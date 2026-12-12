-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('COMPANY_WEBSITE', 'LINKEDIN', 'BUSINESS_DIRECTORY', 'SEARCH_ENGINE', 'SOCIAL_MEDIA', 'NEWS_ARTICLE', 'REFERRAL', 'OTHER');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('UNVERIFIED', 'VERIFIED', 'NEEDS_REVIEW');

-- CreateEnum
CREATE TYPE "NoteType" AS ENUM ('GENERAL', 'BUSINESS_OVERVIEW', 'WEBSITE_OBSERVATION', 'TECHNOLOGY_OBSERVATION', 'SERVICE_OPPORTUNITY', 'VERIFICATION_REQUIRED');

-- CreateEnum
CREATE TYPE "ServiceConfidence" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateTable
CREATE TABLE "lead_sources" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "source_name" TEXT NOT NULL,
    "source_type" "SourceType" NOT NULL,
    "source_url" TEXT,
    "description" TEXT,
    "researched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_at" TIMESTAMP(3),
    "verified_by_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "research_notes" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "note_type" "NoteType" NOT NULL DEFAULT 'GENERAL',
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "research_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_services" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "service_category_id" TEXT NOT NULL,
    "assessment" TEXT,
    "confidence" "ServiceConfidence" NOT NULL DEFAULT 'LOW',
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_services_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lead_sources_lead_id_idx" ON "lead_sources"("lead_id");

-- CreateIndex
CREATE INDEX "lead_sources_lead_id_verification_status_idx" ON "lead_sources"("lead_id", "verification_status");

-- CreateIndex
CREATE INDEX "lead_sources_lead_id_is_archived_idx" ON "lead_sources"("lead_id", "is_archived");

-- CreateIndex
CREATE INDEX "lead_sources_verified_by_id_idx" ON "lead_sources"("verified_by_id");

-- CreateIndex
CREATE INDEX "lead_sources_created_at_idx" ON "lead_sources"("created_at");

-- CreateIndex
CREATE INDEX "research_notes_lead_id_idx" ON "research_notes"("lead_id");

-- CreateIndex
CREATE INDEX "research_notes_lead_id_verification_status_idx" ON "research_notes"("lead_id", "verification_status");

-- CreateIndex
CREATE INDEX "research_notes_lead_id_is_archived_idx" ON "research_notes"("lead_id", "is_archived");

-- CreateIndex
CREATE INDEX "research_notes_created_at_idx" ON "research_notes"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "service_categories_slug_key" ON "service_categories"("slug");

-- CreateIndex
CREATE INDEX "service_categories_is_active_idx" ON "service_categories"("is_active");

-- CreateIndex
CREATE INDEX "lead_services_lead_id_idx" ON "lead_services"("lead_id");

-- CreateIndex
CREATE INDEX "lead_services_service_category_id_idx" ON "lead_services"("service_category_id");

-- CreateIndex
CREATE INDEX "lead_services_lead_id_verification_status_idx" ON "lead_services"("lead_id", "verification_status");

-- CreateIndex
CREATE INDEX "lead_services_created_at_idx" ON "lead_services"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "lead_services_lead_id_service_category_id_key" ON "lead_services"("lead_id", "service_category_id");

-- AddForeignKey
ALTER TABLE "lead_sources" ADD CONSTRAINT "lead_sources_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_sources" ADD CONSTRAINT "lead_sources_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_sources" ADD CONSTRAINT "lead_sources_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_notes" ADD CONSTRAINT "research_notes_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_notes" ADD CONSTRAINT "research_notes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_notes" ADD CONSTRAINT "research_notes_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_services" ADD CONSTRAINT "lead_services_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_services" ADD CONSTRAINT "lead_services_service_category_id_fkey" FOREIGN KEY ("service_category_id") REFERENCES "service_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_services" ADD CONSTRAINT "lead_services_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
