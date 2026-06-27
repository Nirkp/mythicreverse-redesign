export function sendSuccess(res, data = {}, statusCode = 200) {
  return res.status(statusCode).json({ success: true, ...data });
}

export function sendError(res, error = "An error occurred", statusCode = 500) {
  console.error("[API Error]:", error);
  const errorMessage = typeof error === 'string' ? error : error.message || "Unknown error";
  return res.status(statusCode).json({ success: false, error: errorMessage });
}
