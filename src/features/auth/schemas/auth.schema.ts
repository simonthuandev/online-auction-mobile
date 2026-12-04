import { z } from 'zod';

const HTTP_URL_REGEX = /^https?:\/\/.+/i;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập email')
    .email('Email không đúng định dạng')
    .max(254, 'Email tối đa 254 ký tự'),
  password: z
    .string()
    .min(1, 'Vui lòng nhập mật khẩu')
    .max(72, 'Mật khẩu tối đa 72 ký tự'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập họ và tên')
    .max(100, 'Họ và tên tối đa 100 ký tự'),
  email: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập email')
    .email('Email không đúng định dạng')
    .max(254, 'Email tối đa 254 ký tự'),
  password: z
    .string()
    .min(8, 'Mật khẩu phải có ít nhất 8 ký tự')
    .max(72, 'Mật khẩu tối đa 72 ký tự'),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Họ và tên không được để trống')
    .max(100, 'Họ và tên tối đa 100 ký tự'),
  avatarUrl: z
    .string()
    .trim()
    .max(2048, 'URL ảnh đại diện tối đa 2048 ký tự')
    .refine(
      (value) => value === '' || HTTP_URL_REGEX.test(value),
      'URL ảnh phải bắt đầu bằng http:// hoặc https://'
    ),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

