import Razorpay from 'razorpay'

if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
  console.warn('Razorpay credentials not configured')
}

if (!process.env.RAZORPAY_DEV_PRO_PLAN_ID || !process.env.RAZORPAY_WORKSPACE_PLAN_ID) {
  console.warn('Razorpay plan IDs not configured')
}

/**
 * Server-only Razorpay client singleton.
 * Import only inside server components, API routes, or server actions.
 */
export const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'dummy_key',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'dummy_secret',
})

/**
 * DevOcean subscription plan definitions.
 *
 * plan_id    — Razorpay Plan ID created in the Razorpay Dashboard
 * amount_paise — billing amount in paise (1 INR = 100 paise)
 * name       — human-readable plan name
 */
export const PLANS = {
  developer_pro: {
    plan_id: process.env.RAZORPAY_DEV_PRO_PLAN_ID,
    amount_paise: 9900,       // ₹99 / month
    name: 'DevOcean Developer Pro',
  },
  workspace_plan: {
    plan_id: process.env.RAZORPAY_WORKSPACE_PLAN_ID,
    amount_paise: 39900,      // ₹399 / month
    name: 'DevOcean Workspace Plan',
  },
} as const

export type PlanKey = keyof typeof PLANS
