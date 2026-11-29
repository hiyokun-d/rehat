-- Illustrative default; the therapist sets the real pause length per patient per exercise.
ALTER TABLE "SafetyEnvelope" ADD COLUMN "pauseSeconds" INTEGER NOT NULL DEFAULT 10;
