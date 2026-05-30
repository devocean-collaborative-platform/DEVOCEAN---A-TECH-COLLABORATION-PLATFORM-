'use client'

import { useState, useCallback, useEffect } from 'react'

interface RazorpayOptions {
  key: string
  subscription_id: string
  name: string
  description: string
  image?: string
  handler: (response: any) => void
  prefill?: {
    name?: string
    email?: string
    contact?: string
  }
  notes?: Record<string, string>
  theme?: {
    color?: string
  }
  modal?: {
    ondismiss?: () => void
  }
}

interface RazorpayInstance {
  open: () => void
  on: (event: string, handler: (response: any) => void) => void
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance
  }
}

export function useRazorpay() {
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    // Check if already loaded
    if (document.getElementById('razorpay-checkout-js')) {
      setIsLoaded(true)
      return
    }

    const script = document.createElement('script')
    script.id = 'razorpay-checkout-js'
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => setIsLoaded(true)
    document.body.appendChild(script)

    return () => {
      // Don't remove script on unmount as it might be used by other components
    }
  }, [])

  const displayRazorpay = useCallback(
    (options: Omit<RazorpayOptions, 'key'> & { key?: string }) => {
      if (!isLoaded || typeof window === 'undefined' || !window.Razorpay) {
        console.error('Razorpay SDK not loaded')
        return
      }

      const key = options.key || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID

      if (!key) {
        console.error('Razorpay key not found')
        return
      }

      const rzp = new window.Razorpay({
        ...options,
        key,
      })

      rzp.on('payment.failed', function (response: any) {
        console.error('Payment failed', response.error)
      })

      rzp.open()
    },
    [isLoaded]
  )

  return { displayRazorpay, isLoaded }
}
