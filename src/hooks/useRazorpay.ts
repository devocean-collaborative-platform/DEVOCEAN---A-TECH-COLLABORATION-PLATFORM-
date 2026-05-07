'use client'

import { useCallback, useRef } from 'react'
import { toast } from 'sonner'

// ─────────────────────────────────────────────────────────────────────────────
// Razorpay Checkout types (loaded dynamically from Checkout.js)
// ─────────────────────────────────────────────────────────────────────────────
interface RazorpayOptions {
  key: string
  subscription_id: string
  name: string
  description: string
  image?: string
  prefill?: { name?: string; email?: string }
  theme?: { color: string }
  handler: (response: RazorpaySuccessResponse) => void
  modal?: { ondismiss?: () => void }
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string
  razorpay_subscription_id: string
  razorpay_signature: string
}

interface RazorpayInstance {
  open: () => void
  close: () => void
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Hook: useRazorpay
// Handles script loading, subscription creation, and checkout modal.
// ─────────────────────────────────────────────────────────────────────────────

interface UseRazorpayOptions {
  /** Called after payment is verified server-side. */
  onSuccess?: () => void
  /** Called if the user closes the modal without paying. */
  onDismiss?: () => void
}

export function useRazorpay(options?: UseRazorpayOptions) {
  const scriptLoadedRef = useRef(false)

  // ── Load Razorpay Checkout.js dynamically ──────────────────────────────────
  const loadScript = useCallback((): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (scriptLoadedRef.current || typeof window.Razorpay !== 'undefined') {
        scriptLoadedRef.current = true
        resolve()
        return
      }

      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      script.onload = () => {
        scriptLoadedRef.current = true
        resolve()
      }
      script.onerror = () => reject(new Error('Failed to load Razorpay Checkout'))
      document.body.appendChild(script)
    })
  }, [])

  // ── Main: initiate subscription ────────────────────────────────────────────
  const subscribe = useCallback(async () => {
    try {
      // 1. Load the Razorpay script
      await loadScript()

      // 2. Call our backend to create a Razorpay subscription
      const res = await fetch('/api/payments/subscribe', { method: 'POST' })
      const data = await res.json()

      if (!res.ok) {
        if (data.error === 'ALREADY_PRO') {
          toast.info('You are already subscribed to DEVOCEAN Pro!')
          return
        }
        toast.error(data.message || 'Failed to start subscription')
        return
      }

      // 3. Open the Razorpay checkout modal
      const rzp = new window.Razorpay({
        key: data.key_id,
        subscription_id: data.subscription_id,
        name: 'DEVOCEAN',
        description: 'DEVOCEAN Pro — Monthly Subscription',
        image: '/logo-original.png',
        prefill: {
          name: data.user_name ?? '',
          email: data.user_email ?? '',
        },
        theme: { color: '#7c3aed' }, // Violet — matches DEVOCEAN branding
        handler: async (response: RazorpaySuccessResponse) => {
          // 4. Verify signature on backend
          try {
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_subscription_id: response.razorpay_subscription_id,
                razorpay_signature: response.razorpay_signature,
              }),
            })

            if (verifyRes.ok) {
              toast.success('Welcome to DEVOCEAN Pro! 🚀')
              options?.onSuccess?.()
            } else {
              toast.error('Payment verification failed. Contact support.')
            }
          } catch {
            toast.error('Verification request failed. Please check your connection.')
          }
        },
        modal: {
          ondismiss: () => {
            toast.info('Payment cancelled')
            options?.onDismiss?.()
          },
        },
      })

      rzp.open()
    } catch (err) {
      console.error('[useRazorpay] subscribe error:', err)
      toast.error('Something went wrong. Please try again.')
    }
  }, [loadScript, options])

  return { subscribe }
}

