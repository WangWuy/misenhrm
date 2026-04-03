import sequelize from "../config/database";

export async function ensureEmployeeShiftAssignmentSchema(): Promise<void> {
  await sequelize.query(`
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'EmployeeShiftAssignments'
      AND column_name = 'workScheduleId'
      AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE "EmployeeShiftAssignments"
    ALTER COLUMN "workScheduleId" DROP NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'EmployeeShiftAssignments'
      AND column_name = 'assignmentType'
  ) THEN
    ALTER TABLE "EmployeeShiftAssignments"
    ADD COLUMN "assignmentType" VARCHAR(10) NOT NULL DEFAULT 'work';
  END IF;

  UPDATE "EmployeeShiftAssignments"
  SET "assignmentType" = 'work'
  WHERE "assignmentType" IS NULL
    OR "assignmentType" NOT IN ('work', 'off');

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'EmployeeShiftAssignments'
      AND column_name = 'assignmentType'
      AND is_nullable = 'YES'
  ) THEN
    ALTER TABLE "EmployeeShiftAssignments"
    ALTER COLUMN "assignmentType" SET NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'employee_shift_assignment_type_check'
  ) THEN
    ALTER TABLE "EmployeeShiftAssignments"
    ADD CONSTRAINT "employee_shift_assignment_type_check"
    CHECK ("assignmentType" IN ('work', 'off'));
  END IF;
END
$$;
  `);
}
