import Razorpay from "razorpay";
import { supabaseAdmin } from "./services/supabaseClient.js";
import { sendSuccess, sendError } from "./utils/responseHandler.js";
import { CreateOrderSchema } from "./utils/validators.js";

const COURSE_PRICES = {
  "App Development with React Native": 19499,
  "Programming Languages": 8499,
  "Full Stack Web Development": 21999,
  "App Development with Flutter": 19499,
  "Ethical Hacking & Cybersecurity": 14999
};

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const validatedData = CreateOrderSchema.parse(req.body);
    const { amount, email, courseName, couponCode } = validatedData;

    const originalPrice = COURSE_PRICES[courseName];
    if (!originalPrice) return sendError(res, "Invalid course name.", 400);

    let finalAmount = originalPrice;

    if (couponCode) {
      const { data: coupon, error: couponErr } = await supabaseAdmin
        .from("coupons")
        .select("*")
        .eq("code", couponCode.toUpperCase())
        .single();

      if (coupon && !couponErr) {
        let isValid = true;
        if (!coupon.is_active) isValid = false;
        if (coupon.expiry_date && new Date(coupon.expiry_date) < new Date()) isValid = false;
        if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) isValid = false;
        if (coupon.applicable_course_ids && coupon.applicable_course_ids.length > 0 && !coupon.applicable_course_ids.includes(courseName)) isValid = false;

        if (isValid) {
          let discountAmount = 0;
          if (coupon.discount_type === "percentage") {
            discountAmount = Math.floor((originalPrice * coupon.discount_value) / 100);
          } else if (coupon.discount_type === "fixed") {
            discountAmount = coupon.discount_value;
          }
          finalAmount = Math.max(0, originalPrice - discountAmount);
        }
      }
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const options = {
      amount: finalAmount * 100, // Convert to paise
      currency: "INR",
      receipt: `course_${Date.now()}`,
    };

    const order = await razorpay.orders.create(options);

    const { data: records, error: fetchErr } = await supabaseAdmin
      .from("student_registrations")
      .select("id")
      .eq("email", email)
      .eq("course_name", courseName)
      .eq("payment_status", "pending")
      .order("created_at", { ascending: false })
      .limit(1);

    if (fetchErr || !records || records.length === 0) {
      return sendError(res, "No pending registration found", 400);
    }

    const updateData = { order_id: order.id };
    if (couponCode) updateData.applied_coupon = couponCode.toUpperCase();

    const { error: updateErr } = await supabaseAdmin
      .from("student_registrations")
      .update(updateData)
      .eq("id", records[0].id);

    if (updateErr) return sendError(res, "Failed to bind order to registration", 500);

    return res.status(200).json(order); // Maintain backward compatibility with client expecting straight JSON for now
  } catch (error) {
    if (error.name === 'ZodError') return sendError(res, error.errors, 400);
    return sendError(res, "Failed to create order");
  }
}
