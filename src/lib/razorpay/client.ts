import Razorpay from 'razorpay'

export const RAZORPAY_PLAN_ID = process.env.RAZORPAY_PLAN_ID!
export const RAZORPAY_CURRENCY = 'INR' as const
export const PRO_PRICE_PAISE = 19900 // ₹199

/**
 * Lazily initializes the Razorpay client at runtime (not at build time).
 * This prevents Vercel build failures when env vars are set in the dashboard
 * but are not embedded in the build image itself.
 */
export function getRazorpayClient(): Razorpay {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Razorpay credentials missing from environment')
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  })
}

// Keep backward-compatible named export for existing imports
// NOTE: Every Razorpay resource you use MUST be listed here.
// If a resource is missing it will be `undefined` at runtime → crash.
export const razorpay = {
  get customers()     { return getRazorpayClient().customers },
  get subscriptions() { return getRazorpayClient().subscriptions },
  get orders()        { return getRazorpayClient().orders },
  get payments()      { return getRazorpayClient().payments },
} as unknown as Razorpay

