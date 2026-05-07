'use client'

import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from '@tanstack/react-query'
import { useState } from 'react'

export function Provider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () => {
      // Helper to dispatch global upgrade event on 402 or specific limit codes
      const handleGlobalError = (error: any) => {
        // Some APIs might throw an Error object with a `code` or `status` property,
        // or return a JSON object that the fetcher rejects with.
        const code = error?.code || error?.info?.code || error?.response?.data?.code
        const status = error?.status || error?.info?.status || error?.response?.status

        if (status === 402 || 
           (typeof code === 'string' && (code.includes('LIMIT_REACHED') || code === 'P0006'))) {
          
          let triggerType = 'collab_limit'
          if (code === 'PROJECT_LIMIT_REACHED_FREE') triggerType = 'project_limit'
          else if (code === 'P0006' || error?.message?.includes('save profile')) triggerType = 'save_profile_attempt'

          // Dispatch to the hook
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('DEVOCEAN-upgrade-trigger', { detail: triggerType }))
          }
        }
      }

      return new QueryClient({
        queryCache: new QueryCache({ onError: handleGlobalError }),
        mutationCache: new MutationCache({ onError: handleGlobalError }),
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: (failureCount, error: any) => {
              // Don't retry payment required / limit errors
              const status = error?.status || error?.info?.status
              if (status === 402) return false
              return failureCount < 1
            },
            refetchOnWindowFocus: false,
          },
        },
      })
    }
  )

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

