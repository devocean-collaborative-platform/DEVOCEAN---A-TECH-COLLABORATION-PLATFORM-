'use client'

import posthog from 'posthog-js'
import { PostHogProvider as PHProvider } from 'posthog-js/react'
import { useEffect } from 'react'

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
    const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://eu.posthog.com'

    if (key && key !== 'phc_...') {
      posthog.init(key, {
        api_host: host,
        person_profiles: 'always',
        capture_pageview: true, // Automatically capture pageviews
        capture_pageleave: true,
        autocapture: true, // Automatically capture clicks and interactions
        session_recording: {
          maskAllInputs: false, // Set to true if you want to mask all user input
          maskInputOptions: {
            password: true,
          }
        }
      })
    }
  }, [])

  return <PHProvider client={posthog}>{children}</PHProvider>
}

