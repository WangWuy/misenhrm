import { z } from "zod";

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const attendanceRecordUpdateSchema = z.object({
  checkInTime: z
    .string()
    .regex(TIME_REGEX, "Giờ check-in không hợp lệ")
    .nullable(),
  checkOutTime: z
    .string()
    .regex(TIME_REGEX, "Giờ check-out không hợp lệ")
    .nullable(),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự").optional().default(""),
}).superRefine((value, ctx) => {
  if (!value.checkInTime && !value.checkOutTime) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["checkInTime"],
      message: "Phải nhập ít nhất check-in hoặc check-out",
    });
  }

  if (value.checkInTime && value.checkOutTime) {
    const hIn = parseInt(value.checkInTime.split(":")[0], 10);
    const hOut = parseInt(value.checkOutTime.split(":")[0], 10);
    
    const dIn = new Date(`2000-01-01T${value.checkInTime}:00`);
    if (hIn < 6) dIn.setDate(dIn.getDate() + 1);

    const dOut = new Date(`2000-01-01T${value.checkOutTime}:00`);
    if (hOut < 6) dOut.setDate(dOut.getDate() + 1);

    if (dOut.getTime() < dIn.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkOutTime"],
        message: "Giờ check-out phải lớn hơn hoặc bằng check-in",
      });
    }
  }
});

export const attendanceRecordParamsSchema = z.object({
  id: z.coerce.number().int("ID nhân viên không hợp lệ"),
  date: z.string().regex(DATE_REGEX, "Ngày công không hợp lệ"),
});
