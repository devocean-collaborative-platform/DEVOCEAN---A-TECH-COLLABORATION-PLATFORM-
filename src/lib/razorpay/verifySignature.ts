import crypto from 'crypto'

/**
 * Verifies a Razorpay payment signature after a successful subscription checkout.
 *
 * The signature is computed as:
 *   HMAC-SHA256(razorpay_payment_id + "|" + razorpay_subscription_id, KEY_SECRET)
 *
 * @see https://razorpay.com/docs/payments/subscriptions/subscription-integration/#step-3-handle-payment-capture
 */
export function verifyPaymentSignature(params: {
  razorpay_payment_id: string
  razorpay_subscription_id: string
  razorpay_signature: string
}): boolean {
  const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = params

  const body = `${razorpay_payment_id}|${razorpay_subscription_id}`

  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(body)
    .digest('hex')

  return crypto.timingSafeEqual(
    Buffer.from(expected, 'hex'),
    Buffer.from(razorpay_signature, 'hex'),
  )
}

/**
 * Verifies a Razorpay payment signature after a successful manual order checkout.
 *
 * The signature is computed as:
 *   HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, KEY_SECRET)
 */
export function verifyOrderSignature(params: {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}): boolean {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = params

  const body = `${razorpay_order_id}|${razorpay_payment_id}`

  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(body)
    .digest('hex')

  return crypto.timingSafeEqual(
    Buffer.from(expected, 'hex'),
    Buffer.from(razorpay_signature, 'hex'),
  )
}

/**
 * Verifies a Razorpay webhook signature.
 *
 * Razorpay sends `X-Razorpay-Signature` in the request headers.
 * Pass the raw request body (as a string) and that header value here.
 *
 * @see https://razorpay.com/docs/webhooks/validate-test/
 */
export function verifyWebhookSignature(body: string, sig: string): boolean {
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(body)
    .digest('hex')

  // Use timingSafeEqual to prevent timing-attack leakage
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(sig, 'hex'),
    )
  } catch {
    // Buffer lengths differ → invalid signature
    return false
  }
}
