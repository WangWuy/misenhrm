import { z } from "zod";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const nullableTime = z.string().regex(TIME_REGEX, "Giờ không hợp lệ (HH:mm)").nullable().optional();
const assignmentTypeSchema = z.enum(["work", "off"]).default("work");
const nullableScheduleId = z.number().int("workScheduleId phải là số nguyên").positive("workScheduleId không hợp lệ").nullable().optional();

function requireScheduleForWork(
  value: { assignmentType?: "work" | "off"; workScheduleId?: number | null },
  ctx: z.RefinementCtx
) {
  const assignmentType = value.assignmentType ?? "work";
  if (assignmentType === "work" && !value.workScheduleId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["workScheduleId"],
      message: "Phải chọn ca làm việc khi không phải ngày nghỉ",
    });
  }
}

export const assignShiftSchema = z.object({
  assignmentType: assignmentTypeSchema,
  workScheduleId: nullableScheduleId,
  date: z.string().regex(DATE_REGEX, "Ngày không hợp lệ (YYYY-MM-DD)"),
  overrideStartTime: nullableTime,
  overrideEndTime: nullableTime,
  overrideLunchStart: nullableTime,
  overrideLunchEnd: nullableTime,
}).superRefine(requireScheduleForWork);

export const bulkAssignShiftSchema = z.object({
  assignmentType: assignmentTypeSchema,
  workScheduleId: nullableScheduleId,
  dates: z
    .array(z.string().regex(DATE_REGEX, "Ngày không hợp lệ (YYYY-MM-DD)"))
    .min(1, "Phải có ít nhất 1 ngày")
    .max(366, "Không được vượt quá 366 ngày"),
  overrideStartTime: nullableTime,
  overrideEndTime: nullableTime,
  overrideLunchStart: nullableTime,
  overrideLunchEnd: nullableTime,
}).superRefine(requireScheduleForWork);

export const batchShiftSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("apply"),
    assignmentType: assignmentTypeSchema,
    dates: z
      .array(z.string().regex(DATE_REGEX, "Ngày không hợp lệ (YYYY-MM-DD)"))
      .min(1, "Phải có ít nhất 1 ngày")
      .max(366, "Không được vượt quá 366 ngày"),
    workScheduleId: nullableScheduleId,
    overrideStartTime: nullableTime,
    overrideEndTime: nullableTime,
    overrideLunchStart: nullableTime,
    overrideLunchEnd: nullableTime,
  }).superRefine(requireScheduleForWork),
  z.object({
    mode: z.literal("reset"),
    dates: z
      .array(z.string().regex(DATE_REGEX, "Ngày không hợp lệ (YYYY-MM-DD)"))
      .min(1, "Phải có ít nhất 1 ngày")
      .max(366, "Không được vượt quá 366 ngày"),
  }),
]);
