import { z } from "zod";

export const CreateOrderSchema = z.object({
  amount: z.number().positive(),
  email: z.string().email(),
  courseName: z.string().min(1),
  couponCode: z.string().optional()
});

export const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  email: z.string().email(),
  studentName: z.string().min(1),
  courseName: z.string().min(1)
});

export const ValidateCouponSchema = z.object({
  couponCode: z.string().min(1),
  courseName: z.string().min(1)
});

export const SendEmailSchema = z.object({
  email: z.string().email(),
  studentName: z.string().min(1),
  courseName: z.string().min(1),
  registrationId: z.string().min(1),
  selectedLanguage: z.string().nullable().optional()
});
