import { z } from "zod";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const nullableTime = z.string().regex(TIME_REGEX, "Giờ không hợp lệ (HH:mm)").nullable().optional();

export const assignShiftSchema = z.object({
  workScheduleId: z.number().int("workScheduleId phải là số nguyên").positive("workScheduleId không hợp lệ"),
  date: z.string().regex(DATE_REGEX, "Ngày không hợp lệ (YYYY-MM-DD)"),
  overrideStartTime: nullableTime,
  overrideEndTime: nullableTime,
});

export const bulkAssignShiftSchema = z.object({
  workScheduleId: z.number().int("workScheduleId phải là số nguyên").positive("workScheduleId không hợp lệ"),
  dates: z
    .array(z.string().regex(DATE_REGEX, "Ngày không hợp lệ (YYYY-MM-DD)"))
    .min(1, "Phải có ít nhất 1 ngày")
    .max(366, "Không được vượt quá 366 ngày"),
  overrideStartTime: nullableTime,
  overrideEndTime: nullableTime,
});

export const batchShiftSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("apply"),
    dates: z
      .array(z.string().regex(DATE_REGEX, "Ngày không hợp lệ (YYYY-MM-DD)"))
      .min(1, "Phải có ít nhất 1 ngày")
      .max(366, "Không được vượt quá 366 ngày"),
    workScheduleId: z.number().int("workScheduleId phải là số nguyên").positive("workScheduleId không hợp lệ"),
    overrideStartTime: nullableTime,
    overrideEndTime: nullableTime,
  }),
  z.object({
    mode: z.literal("reset"),
    dates: z
      .array(z.string().regex(DATE_REGEX, "Ngày không hợp lệ (YYYY-MM-DD)"))
      .min(1, "Phải có ít nhất 1 ngày")
      .max(366, "Không được vượt quá 366 ngày"),
  }),
]);
