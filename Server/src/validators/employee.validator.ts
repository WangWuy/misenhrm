import { z } from "zod";
import { UserRole } from "../constants/permissions.constant";

const PHONE_REGEX = /^[0-9+\-\s()]{9,15}$/;

const nullableTrimmedString = (maxLength: number) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((value) => {
      if (typeof value !== "string") return null;
      const trimmed = value.trim();
      return trimmed.length ? trimmed : null;
    })
    .pipe(z.string().max(maxLength).nullable());

const nullablePhone = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
  })
  .pipe(z.string().regex(PHONE_REGEX, "Số điện thoại không hợp lệ").nullable());

const nullableDate = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
  })
  .pipe(
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải có định dạng YYYY-MM-DD")
      .nullable()
  );

const nullableNumber = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (value === null || value === undefined || value === "") return null;
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isNaN(parsed) ? Number.NaN : parsed;
  })
  .pipe(z.number().int("Giá trị phải là số nguyên").min(0, "Giá trị không hợp lệ").nullable());

const roleSchema = z
  .union([z.number(), z.string(), z.undefined()])
  .transform((value) => {
    if (value === undefined || value === "") return undefined;
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isNaN(parsed) ? Number.NaN : parsed;
  })
  .pipe(
    z
      .number()
      .int("Role phải là số nguyên")
      .refine(
        (role) => [UserRole.MANAGER, UserRole.EMPLOYEE].includes(role),
        "Role không hợp lệ"
      )
      .optional()
  );

export const createEmployeeSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(8, "Mật khẩu phải có ít nhất 8 ký tự").max(72, "Mật khẩu không được quá 72 ký tự"),
  fullName: z.string().trim().min(1, "Họ tên là bắt buộc").max(255, "Họ tên không được quá 255 ký tự"),
  phone: nullablePhone,
  role: roleSchema,
  position: nullableTrimmedString(255),
  employeeCode: nullableTrimmedString(20),
  fingerprintId: nullableNumber,
  hireDate: nullableDate,
});

export const updateEmployeeSchema = z.object({
  email: z.string().email("Email không hợp lệ").optional(),
  password: z
    .string()
    .min(8, "Mật khẩu phải có ít nhất 8 ký tự")
    .max(72, "Mật khẩu không được quá 72 ký tự")
    .optional(),
  fullName: z.string().trim().min(1, "Họ tên là bắt buộc").max(255, "Họ tên không được quá 255 ký tự").optional(),
  phone: nullablePhone.optional(),
  role: roleSchema,
  status: z.number().int().min(-1).max(1).optional(),
  position: nullableTrimmedString(255).optional(),
  employeeCode: nullableTrimmedString(20).optional(),
  fingerprintId: nullableNumber.optional(),
  hireDate: nullableDate.optional(),
  resignDate: nullableDate.optional(),
});
