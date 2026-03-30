import { z } from "zod";

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const workScheduleFields = {
  name: z.string().trim().min(1, "Tên ca là bắt buộc").max(100, "Tên ca không được quá 100 ký tự"),
  startTime: z.string().regex(TIME_REGEX, "Giờ bắt đầu không hợp lệ"),
  endTime: z.string().regex(TIME_REGEX, "Giờ kết thúc không hợp lệ"),
  lunchStart: z.string().regex(TIME_REGEX, "Giờ nghỉ trưa bắt đầu không hợp lệ").nullable(),
  lunchEnd: z.string().regex(TIME_REGEX, "Giờ nghỉ trưa kết thúc không hợp lệ").nullable(),
  lunchPaid: z.boolean(),
  graceMinutes: z.number().int("Phút linh động vào phải là số nguyên").min(0).max(180),
  checkoutGraceMinutes: z.number().int("Phút linh động ra phải là số nguyên").min(0).max(180),
  missingCheckoutReminderEnabled: z.boolean(),
  missingCheckoutReminderTime: z.string().regex(TIME_REGEX, "Giờ nhắc checkout không hợp lệ").nullable(),
};

export const createWorkScheduleSchema = z.object(workScheduleFields);
export const updateWorkScheduleSchema = z.object(workScheduleFields);
