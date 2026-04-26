import crypto from 'crypto'

// ---------------------------------------------------------------------------
// Payment verification
// Called after the Razorpay checkout modal closes successfully.
// Validates that the payment_id + subscription_id pair was signed by Razorpay.
// ---------------------------------------------------------------------------
export function verifyPaymentSignature(params: {
  razorpay_payment_id: string
  razorpay_subscription_id: string
  razorpay_signature: string
}): boolean {
  const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } =
    params

  const body = razorpay_payment_id + '|' + razorpay_subscription_id

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(body)
    .digest('hex')

  return expectedSignature === razorpay_signature
}

// ---------------------------------------------------------------------------
// Webhook verification
// Called in the POST /api/webhooks/razorpay route handler.
// `body` must be the raw request body string (NOT parsed JSON).
// `signature` comes from the X-Razorpay-Signature request header.
// ---------------------------------------------------------------------------
export function verifyWebhookSignature(
  body: string,
  signature: string
): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(body)
    .digest('hex')

  return expectedSignature === signature
}

