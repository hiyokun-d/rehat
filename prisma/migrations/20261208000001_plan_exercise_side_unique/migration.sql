DROP INDEX IF EXISTS "PlanExercise_one_exercise_per_program";
CREATE UNIQUE INDEX "PlanExercise_one_exercise_side_per_program"
  ON "PlanExercise" ("programId", "exerciseId", "side")
  WHERE "deletedAt" IS NULL;
