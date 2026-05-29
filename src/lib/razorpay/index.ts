/**
 * Barrel re-export for the Razorpay integration.
 *
 * Usage:
 *   import { razorpay, PLANS } from '@/lib/razorpay'
 *   import { verifyPaymentSignature, verifyWebhookSignature } from '@/lib/razorpay'
 */

export { razorpay, PLANS } from './client'
export type { PlanKey } from './client'
export { verifyPaymentSignature, verifyWebhookSignature } from './verifySignature'
