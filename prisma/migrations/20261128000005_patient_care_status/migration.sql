-- Patient care status: archive patients (finished, transferred, stopped, deceased) instead of
-- deleting them. Additive only: existing patients become ACTIVE, nothing is dropped.
CREATE TYPE "PatientCareStatus" AS ENUM ('ACTIVE', 'SELF_MANAGED', 'TRANSFERRED', 'STOPPED', 'DECEASED');

ALTER TABLE "Profile"
  ADD COLUMN "careStatus" "PatientCareStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "careStatusAt" TIMESTAMP(3),
  ADD COLUMN "careStatusNote" TEXT;

CREATE INDEX "Profile_therapistId_careStatus_idx" ON "Profile"("therapistId", "careStatus");
