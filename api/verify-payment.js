import crypto from "crypto";
import { supabaseAdmin } from "./services/supabaseClient.js";
import { sendSuccess, sendError } from "./utils/responseHandler.js";
import { VerifyPaymentSchema } from "./utils/validators.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const validatedData = VerifyPaymentSchema.parse(req.body);
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      email,
      studentName,
      courseName,
    } = validatedData;

    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      console.error("Invalid signature detected:", { expectedSignature, razorpay_signature });
      return res.status(400).json({ success: false, error: "Invalid signature" });
    }

    const { data: registration, error: findError } = await supabaseAdmin
      .from("student_registrations")
      .select("id, selected_language, applied_coupon")
      .eq("email", email)
      .eq("order_id", razorpay_order_id)
      .eq("payment_status", "pending")
      .single();

    if (findError || !registration) {
      return res.status(400).json({ success: false, error: "Registration not found" });
    }

    const registrationId = registration.id;

    const { error: updateError } = await supabaseAdmin
      .from("student_registrations")
      .update({
        payment_status: "paid",
        payment_id: razorpay_payment_id,
      })
      .eq("id", registrationId);

    if (updateError) return res.status(500).json({ success: false, error: "Database update failed" });

    if (registration.applied_coupon) {
      const { data: couponToUpdate } = await supabaseAdmin
        .from("coupons")
        .select("id, used_count")
        .eq("code", registration.applied_coupon)
        .single();

      if (couponToUpdate) {
        await supabaseAdmin
          .from("coupons")
          .update({ used_count: couponToUpdate.used_count + 1 })
          .eq("id", couponToUpdate.id);
      }
    }

    try {
      const protocol = req.headers["x-forwarded-proto"] || (req.headers.host.includes("localhost") ? "http" : "https");
      const emailRes = await fetch(`${protocol}://${req.headers.host}/api/send-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email, 
          studentName, 
          courseName, 
          registrationId,
          selectedLanguage: registration.selected_language
        }),
      });
    } catch (emailErr) {
      console.error("Email call error:", emailErr);
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ success: false, error: error.errors });
    console.error("Payment verification failed:", error);
    return res.status(500).json({ success: false, error: "Verification failed" });
  }
}
